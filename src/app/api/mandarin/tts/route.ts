import { NextResponse } from "next/server";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { z } from "zod";
import {
  getPersona,
  resolveNeuralVoice,
  type PetPersonality,
} from "@/lib/mandarin/personas";

const TtsRequestSchema = z.object({
  text: z.string().trim().min(1, "Teks tidak boleh kosong.").max(900, "Maksimal 900 karakter."),
  voice: z.string().max(120).optional().default(""),
  rate: z.number().min(0.5).max(1.3).optional().default(0.85),
  pitch: z.number().min(-12).max(16).optional().default(0),
  personality: z
    .enum(["cheerful", "funny", "professional", "hungry", "calm", "strict", "custom"])
    .optional()
    .default("cheerful"),
  customStyle: z.string().max(160).optional().default(""),
});

interface CacheEntry {
  audio: Uint8Array;
  contentType: string;
  provider: string;
  voice: string;
}

// Keep recent synthesized phrases in memory so repeated taps play instantly.
const MAX_CACHE_ENTRIES = 200;
const audioCache = new Map<string, CacheEntry>();

function getCached(key: string): CacheEntry | undefined {
  const entry = audioCache.get(key);
  if (!entry) return undefined;
  // Refresh LRU order
  audioCache.delete(key);
  audioCache.set(key, entry);
  return entry;
}

function setCached(key: string, entry: CacheEntry) {
  if (audioCache.has(key)) {
    audioCache.delete(key);
  } else if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey) audioCache.delete(oldestKey);
  }
  audioCache.set(key, entry);
}

function escapeXml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function formatEdgeRate(baseRate: number, personality: PetPersonality): string {
  const persona = getPersona(personality);
  const combined = Math.min(1.45, Math.max(0.55, baseRate + persona.rateOffset));
  const pct = Math.round((combined - 1) * 100);
  return `${pct >= 0 ? "+" : ""}${pct}%`;
}

function formatEdgePitch(userPitchHz: number, personality: PetPersonality): string {
  const persona = getPersona(personality);
  const combinedHz = Math.round(
    Math.min(20, Math.max(-18, userPitchHz + persona.pitchOffsetHz)),
  );
  return `${combinedHz >= 0 ? "+" : ""}${combinedHz}Hz`;
}

async function synthesizeWithEdge(params: {
  text: string;
  voice: string;
  ratePct: string;
  pitchHz: string;
}): Promise<CacheEntry> {
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 10_000,
    synthesisTimeoutMs: 20_000,
  });

  try {
    await tts.setMetadata(
      params.voice,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3,
    );

    const safeText = escapeXml(params.text);
    const { audioStream } = tts.toStream(safeText, {
      rate: params.ratePct,
      pitch: params.pitchHz,
    });

    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    const buffer = Buffer.concat(chunks);
    if (buffer.length === 0) {
      throw new Error("Edge TTS mengembalikan audio kosong.");
    }

    return {
      audio: new Uint8Array(buffer),
      contentType: "audio/mpeg",
      provider: "edge-neural",
      voice: params.voice,
    };
  } finally {
    try {
      tts.close();
    } catch {
      // Ignore close cleanup errors
    }
  }
}

async function synthesizeWithOpenAi(params: {
  text: string;
  rate: number;
  personality: PetPersonality;
  customStyle: string;
}): Promise<CacheEntry> {
  const apiKey =
    process.env.OPENAI_API_KEY?.trim() || process.env.AI_API_KEY?.trim() || "";
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY belum diisi.");
  }

  const persona = getPersona(params.personality);
  const model = process.env.TTS_MODEL?.trim() || "gpt-4o-mini-tts";
  const voice = process.env.OPENAI_TTS_VOICE?.trim() || "coral";
  const speed = Math.min(1.5, Math.max(0.5, params.rate + persona.rateOffset));
  const instructions = [
    "Speak natural, clear Mandarin Chinese (Putonghua) as a female speaker in her early 20s.",
    persona.voiceInstructions,
    params.customStyle.trim()
      ? `Additional personality/mood direction: ${params.customStyle.trim()}.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const response = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      voice,
      input: params.text,
      instructions,
      speed,
      response_format: "mp3",
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    throw new Error(`OpenAI TTS gagal (HTTP ${response.status}).`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return {
    audio: new Uint8Array(arrayBuffer),
    contentType: "audio/mpeg",
    provider: "openai-tts",
    voice,
  };
}

async function synthesizeWithElevenLabs(params: {
  text: string;
  personality: PetPersonality;
}): Promise<CacheEntry> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim() || "";
  const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || "";
  if (!apiKey || !voiceId) {
    throw new Error("ELEVENLABS_API_KEY atau ELEVENLABS_VOICE_ID belum diisi.");
  }

  const modelId = process.env.ELEVENLABS_MODEL_ID?.trim() || "eleven_flash_v2_5";
  const expressive =
    params.personality === "funny" ||
    params.personality === "hungry" ||
    params.personality === "strict";

  const response = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
    {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text: params.text,
        model_id: modelId,
        voice_settings: {
          stability: expressive ? 0.35 : 0.6,
          similarity_boost: 0.78,
          style: expressive ? 0.55 : 0.2,
          use_speaker_boost: true,
        },
      }),
      signal: AbortSignal.timeout(20_000),
    },
  );

  if (!response.ok) {
    throw new Error(`ElevenLabs TTS gagal (HTTP ${response.status}).`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return {
    audio: new Uint8Array(arrayBuffer),
    contentType: "audio/mpeg",
    provider: "elevenlabs",
    voice: voiceId,
  };
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Permintaan audio tidak valid." },
      { status: 400 },
    );
  }

  const parsed = TtsRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Parameter audio tidak valid." },
      { status: 400 },
    );
  }

  const { text, voice, rate, pitch, personality, customStyle } = parsed.data;
  const preferredProvider = (process.env.TTS_PROVIDER ?? "edge")
    .trim()
    .toLowerCase();

  const resolvedVoice = resolveNeuralVoice(voice, personality);
  const ratePct = formatEdgeRate(rate, personality);
  const pitchHz = formatEdgePitch(pitch, personality);
  const cacheKey = `${preferredProvider}|${resolvedVoice}|${ratePct}|${pitchHz}|${personality}|${customStyle}|${text}`;

  const hit = getCached(cacheKey);
  if (hit) {
    return new NextResponse(Buffer.from(hit.audio), {
      status: 200,
      headers: {
        "Content-Type": hit.contentType,
        "Cache-Control": "public, max-age=86400",
        "X-TTS-Provider": hit.provider,
        "X-TTS-Voice": hit.voice,
        "X-TTS-Cache": "HIT",
      },
    });
  }

  try {
    let result: CacheEntry;

    if (preferredProvider === "openai") {
      try {
        result = await synthesizeWithOpenAi({
          text,
          rate,
          personality,
          customStyle,
        });
      } catch {
        // Automatic fallback to free Edge Neural TTS if OpenAI key is missing or quota fails
        result = await synthesizeWithEdge({
          text,
          voice: resolvedVoice,
          ratePct,
          pitchHz,
        });
      }
    } else if (preferredProvider === "elevenlabs") {
      try {
        result = await synthesizeWithElevenLabs({ text, personality });
      } catch {
        result = await synthesizeWithEdge({
          text,
          voice: resolvedVoice,
          ratePct,
          pitchHz,
        });
      }
    } else {
      result = await synthesizeWithEdge({
        text,
        voice: resolvedVoice,
        ratePct,
        pitchHz,
      });
    }

    setCached(cacheKey, result);

    return new NextResponse(Buffer.from(result.audio), {
      status: 200,
      headers: {
        "Content-Type": result.contentType,
        "Cache-Control": "public, max-age=86400",
        "X-TTS-Provider": result.provider,
        "X-TTS-Voice": result.voice,
        "X-TTS-Cache": "MISS",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menghasilkan suara Mandarin di server.";
    return NextResponse.json(
      { error: message, code: "TTS_SYNTHESIS_FAILED" },
      { status: 502 },
    );
  }
}
