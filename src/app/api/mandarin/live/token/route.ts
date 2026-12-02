import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildBaoLiveInstructions,
  getGeminiLiveVoice,
  getOpenAiRealtimeVoice,
  LIVE_TOOL_SCHEMAS,
} from "@/lib/mandarin/live-prompt";

import { BaoCharacterSchema, DEFAULT_CHARACTER } from "@/lib/mandarin/bao-character";
import { pickRandomOpeningPhrase } from "@/lib/mandarin/live-openings";

const TokenRequestSchema = z.object({
  character: BaoCharacterSchema.default(DEFAULT_CHARACTER),
  petName: z.string().trim().min(1).max(24).default("Zhao Lusi"),
  personality: z
    .enum(["cheerful", "funny", "professional", "hungry", "calm", "strict", "custom"])
    .default("cheerful"),
  customLabel: z.string().max(32).optional().default(""),
  customStyle: z.string().max(160).optional().default(""),
  coachLang: z.enum(["id", "en"]).default("id"),
  topicId: z.enum(["onboarding", "daily", "food", "travel"]).default("onboarding"),
  unitId: z.string().max(40).optional().default(""),
  preferredProvider: z.enum(["auto", "gemini", "openai"]).optional().default("auto"),
  excludeHanzi: z.array(z.string().max(40)).max(30).optional().default([]),
});

function resolveRealtimeKeys() {
  const geminiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    (process.env.AI_PROVIDER?.trim().toLowerCase() === "gemini"
      ? process.env.AI_API_KEY?.trim() ?? ""
      : "");

  const openaiKey =
    process.env.OPENAI_API_KEY?.trim() ||
    (process.env.AI_PROVIDER?.trim().toLowerCase() === "openai"
      ? process.env.AI_API_KEY?.trim() ?? ""
      : "");

  const configuredProvider = (process.env.REALTIME_PROVIDER ?? "auto")
    .trim()
    .toLowerCase();

  const availableProviders: Array<"gemini" | "openai"> = [];
  if (geminiKey) availableProviders.push("gemini");
  if (openaiKey) availableProviders.push("openai");

  let activeProvider: "gemini" | "openai" | "preview" = "preview";
  if (configuredProvider === "openai" && openaiKey) {
    activeProvider = "openai";
  } else if (configuredProvider === "gemini" && geminiKey) {
    activeProvider = "gemini";
  } else if (geminiKey) {
    activeProvider = "gemini";
  } else if (openaiKey) {
    activeProvider = "openai";
  }

  return {
    geminiKey,
    openaiKey,
    availableProviders,
    activeProvider,
    geminiModel:
      process.env.GEMINI_LIVE_MODEL?.trim() ||
      "gemini-3.1-flash-live-preview",
    openaiModel: process.env.OPENAI_REALTIME_MODEL?.trim() || "gpt-realtime",
  };
}

export async function GET() {
  const cfg = resolveRealtimeKeys();
  return NextResponse.json({
    configured: cfg.activeProvider !== "preview",
    activeProvider: cfg.activeProvider,
    availableProviders: cfg.availableProviders,
  });
}

export async function POST(request: Request) {
  let rawBody: unknown = {};
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  const parsed = TokenRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parameter sesi live tidak valid." },
      { status: 400 },
    );
  }

  const params = parsed.data;
  const cfg = resolveRealtimeKeys();

  let targetProvider: "gemini" | "openai" | "preview" = cfg.activeProvider;
  if (params.preferredProvider === "gemini" && cfg.geminiKey) {
    targetProvider = "gemini";
  } else if (params.preferredProvider === "openai" && cfg.openaiKey) {
    targetProvider = "openai";
  }

  const openingPhrase = pickRandomOpeningPhrase({
    topicId: params.topicId,
    unitId: params.unitId || undefined,
    excludeHanzi: params.excludeHanzi,
  });

  const instructions = buildBaoLiveInstructions({
    petName: params.petName,
    character: params.character,
    personality: params.personality,
    customLabel: params.customLabel,
    customStyle: params.customStyle,
    coachLang: params.coachLang,
    topicId: params.topicId,
    unitId: params.unitId || undefined,
    openingPhrase,
  });

  if (targetProvider === "preview") {
    return NextResponse.json({
      provider: "preview",
      availableProviders: cfg.availableProviders,
      openingPhrase,
      message:
        "Mode Pratinjau aktif. Tambahkan GEMINI_API_KEY (gratis via Google AI Studio) atau OPENAI_API_KEY di .env.local untuk mengaktifkan Native Realtime Speech-to-Speech.",
    });
  }

  if (targetProvider === "gemini") {
    try {
      const ai = new GoogleGenAI({
        apiKey: cfg.geminiKey,
        httpOptions: { apiVersion: "v1alpha" },
      });

      const expireTime = new Date(Date.now() + 20 * 60 * 1000).toISOString();
      const newSessionExpireTime = new Date(
        Date.now() + 2 * 60 * 1000,
      ).toISOString();

      const authToken = await ai.authTokens.create({
        config: {
          uses: 1,
          expireTime,
          newSessionExpireTime,
        },
      });

      if (!authToken.name) {
        throw new Error("Token ephemeral Gemini tidak dikembalikan.");
      }

      const voice =
        process.env.GEMINI_LIVE_VOICE?.trim() ||
        getGeminiLiveVoice(params.personality);

      return NextResponse.json({
        provider: "gemini",
        token: authToken.name,
        wsUrl:
          "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained",
        model: cfg.geminiModel,
        voice,
        instructions,
        openingPhrase,
        availableProviders: cfg.availableProviders,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Gagal membuat token Gemini Live API.";
      return NextResponse.json(
        {
          error: `Gagal menghubungkan Gemini Live API: ${message}`,
          code: "GEMINI_TOKEN_ERROR",
        },
        { status: 502 },
      );
    }
  }

  // OpenAI Realtime API via Ephemeral Client Secret
  try {
    const voice =
      process.env.OPENAI_REALTIME_VOICE?.trim() ||
      getOpenAiRealtimeVoice(params.personality);

    const response = await fetch(
      "https://api.openai.com/v1/realtime/client_secrets",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.openaiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          session: {
            type: "realtime",
            model: cfg.openaiModel,
            instructions,
            audio: {
              output: { voice },
            },
            tools: [
              { type: "function", ...LIVE_TOOL_SCHEMAS.set_expression },
              { type: "function", ...LIVE_TOOL_SCHEMAS.check_guess },
              {
                type: "function",
                ...LIVE_TOOL_SCHEMAS.show_phrase_card,
              },
              {
                type: "function",
                ...LIVE_TOOL_SCHEMAS.update_hint,
              },
            ],
            tool_choice: "auto",
          },
        }),
        signal: AbortSignal.timeout(15_000),
      },
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return NextResponse.json(
        {
          error: `Gagal membuat sesi OpenAI Realtime (HTTP ${response.status}). ${detail.slice(0, 160)}`,
          code: "OPENAI_TOKEN_ERROR",
        },
        { status: 502 },
      );
    }

    const data = (await response.json()) as {
      value?: string;
      client_secret?: { value?: string };
    };
    const token = data.value ?? data.client_secret?.value ?? "";

    if (!token) {
      return NextResponse.json(
        {
          error: "OpenAI Realtime tidak mengembalikan client secret.",
          code: "OPENAI_EMPTY_TOKEN",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({
      provider: "openai",
      token,
      callsUrl: "https://api.openai.com/v1/realtime/calls",
      model: cfg.openaiModel,
      voice,
      instructions,
      openingPhrase,
      availableProviders: cfg.availableProviders,
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menghubungkan OpenAI Realtime API.";
    return NextResponse.json(
      {
        error: `Gagal menghubungkan OpenAI Realtime: ${message}`,
        code: "OPENAI_NETWORK_ERROR",
      },
      { status: 502 },
    );
  }
}
