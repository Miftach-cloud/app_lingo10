import { getScenarioById } from "@/content/scenarios";
import { getServerConfig } from "@/lib/config";
import { runMockFeedback, runMockTranscription } from "@/lib/ai/mock";
import { FeedbackSchema, type FeedbackPayload } from "@/lib/schemas";

const PROVIDER_TIMEOUT_MS = 25_000;

export class AiProviderTimeoutError extends Error {
  readonly code = "PROVIDER_TIMEOUT";
  constructor(message = "Penyedia AI melebihi batas waktu pemrosesan.") {
    super(message);
    this.name = "AiProviderTimeoutError";
  }
}

export class AiProviderError extends Error {
  readonly code: string;
  constructor(message: string, code = "PROVIDER_ERROR") {
    super(message);
    this.name = "AiProviderError";
    this.code = code;
  }
}

export interface TranscriptionOutput {
  transcript: string;
  provider: string;
  model: string;
  isMock: boolean;
  audioSeconds: number;
}

export interface FeedbackOutput {
  feedback: FeedbackPayload;
  provider: string;
  model: string;
  isMock: boolean;
  inputTokens: number | null;
  outputTokens: number | null;
}

export function getActiveProviderMeta(callType: "transcribe" | "feedback"): {
  mode: "mock" | "live";
  provider: string;
  model: string;
} {
  const config = getServerConfig();
  if (config.aiMode === "mock") {
    return {
      mode: "mock",
      provider: "mock",
      model:
        callType === "transcribe" ? "mock-transcriber-v1" : "mock-coach-v1",
    };
  }

  const provider = config.aiProvider || "unconfigured";
  const defaultModel =
    provider === "openai"
      ? callType === "transcribe"
        ? "gpt-4o-mini-transcribe"
        : "gpt-4o-mini"
      : provider === "gemini"
        ? "gemini-2.5-flash"
        : "unconfigured";

  const configuredModel =
    callType === "transcribe"
      ? config.aiTranscriptionModel
      : config.aiFeedbackModel;

  return {
    mode: "live",
    provider,
    model: configuredModel || defaultModel,
  };
}

function isAbortOrTimeoutError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return error.name === "TimeoutError" || error.name === "AbortError";
}

function extensionForMime(mimeType: string): string {
  switch (mimeType) {
    case "audio/mp4":
    case "audio/m4a":
    case "audio/x-m4a":
      return "m4a";
    case "audio/ogg":
      return "ogg";
    case "audio/wav":
    case "audio/wave":
    case "audio/x-wav":
      return "wav";
    case "audio/mpeg":
    case "audio/mp3":
      return "mp3";
    default:
      return "webm";
  }
}

function buildFeedbackPrompts(params: {
  scenarioId: string;
  answerText: string;
  attemptNo: number;
}) {
  const scenario = getScenarioById(params.scenarioId);
  const openingQuestion =
    scenario?.openingQuestion ??
    "Tell me about a project you’re proud of. What was your role?";
  const rubricSummary =
    scenario?.rubric.map((r) => `- ${r.label}: ${r.description}`).join("\n") ??
    "- Explain context, specific personal role, concrete action, and measurable result.";

  const systemPrompt = [
    "You are an English job interview coach for Indonesian university students and fresh graduates.",
    "Evaluate the candidate's confirmed English answer based ONLY on the text provided.",
    "Do NOT predict or score pronunciation. Focus strictly on English clarity/grammar and interview content relevance.",
    "If the answer lacks concrete role or measurable detail, ask a direct follow-up question.",
    "Return ONLY valid JSON matching these exact 4 string keys:",
    '- "languageCorrection": 1 concrete English grammar or phrasing improvement (in English, concise).',
    '- "contentSuggestion": 1 actionable suggestion on interview content/role/impact (in friendly, clear Indonesian).',
    '- "followUpQuestion": 1 realistic English interviewer follow-up question.',
    '- "reviewPhrase": 1 short reusable English sentence starter or phrase to practice next.',
  ].join("\n");

  const userPrompt = [
    `Interview Question: "${openingQuestion}"`,
    `Attempt Number: ${params.attemptNo}`,
    `Rubric:\n${rubricSummary}`,
    `Candidate Confirmed Answer:\n"""\n${params.answerText}\n"""`,
  ].join("\n\n");

  return { systemPrompt, userPrompt };
}

function parseJsonFeedback(rawText: string): FeedbackPayload {
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new AiProviderError(
      "Respons model AI tidak berupa JSON yang valid.",
      "INVALID_JSON_OUTPUT",
    );
  }

  const result = FeedbackSchema.safeParse(parsed);
  if (!result.success) {
    throw new AiProviderError(
      "Respons model AI tidak sesuai format feedback yang diharapkan.",
      "INVALID_FEEDBACK_SCHEMA",
    );
  }

  return result.data;
}

async function transcribeWithOpenAi(params: {
  audioBuffer: ArrayBuffer;
  mimeType: string;
  durationSeconds: number;
  apiKey: string;
  model: string;
}): Promise<TranscriptionOutput> {
  const ext = extensionForMime(params.mimeType);
  const blob = new Blob([params.audioBuffer], { type: params.mimeType });
  const formData = new FormData();
  formData.append("file", blob, `answer.${ext}`);
  formData.append("model", params.model);
  formData.append("language", "en");

  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: formData,
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
  } catch (error) {
    if (isAbortOrTimeoutError(error)) {
      throw new AiProviderTimeoutError();
    }
    throw new AiProviderError(
      "Gagal terhubung ke layanan transkripsi OpenAI.",
      "OPENAI_NETWORK_ERROR",
    );
  }

  if (!response.ok) {
    throw new AiProviderError(
      `Layanan transkripsi gagal (HTTP ${response.status}).`,
      `OPENAI_HTTP_${response.status}`,
    );
  }

  const data = (await response.json()) as { text?: unknown };
  const transcript = typeof data.text === "string" ? data.text.trim() : "";

  if (!transcript) {
    throw new AiProviderError(
      "Audio tidak mengandung suara yang dapat ditranskripsikan. Coba rekam lebih dekat atau ketik jawabanmu.",
      "EMPTY_TRANSCRIPT",
    );
  }

  return {
    transcript,
    provider: "openai",
    model: params.model,
    isMock: false,
    audioSeconds: Math.max(1, Math.round(params.durationSeconds)),
  };
}

async function transcribeWithGemini(params: {
  audioBuffer: ArrayBuffer;
  mimeType: string;
  durationSeconds: number;
  apiKey: string;
  model: string;
}): Promise<TranscriptionOutput> {
  const base64Audio = Buffer.from(params.audioBuffer).toString("base64");
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model,
  )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: "Transcribe the spoken English interview answer verbatim. Return ONLY the plain transcript text without timestamps, notes, or formatting.",
              },
              {
                inlineData: {
                  mimeType: params.mimeType,
                  data: base64Audio,
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0,
        },
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
  } catch (error) {
    if (isAbortOrTimeoutError(error)) {
      throw new AiProviderTimeoutError();
    }
    throw new AiProviderError(
      "Gagal terhubung ke layanan transkripsi Gemini.",
      "GEMINI_NETWORK_ERROR",
    );
  }

  if (!response.ok) {
    throw new AiProviderError(
      `Layanan transkripsi gagal (HTTP ${response.status}).`,
      `GEMINI_HTTP_${response.status}`,
    );
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const transcript =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join(" ")
      .trim() ?? "";

  if (!transcript) {
    throw new AiProviderError(
      "Audio tidak mengandung suara yang dapat ditranskripsikan. Coba rekam ulang atau ketik jawabanmu.",
      "EMPTY_TRANSCRIPT",
    );
  }

  return {
    transcript,
    provider: "gemini",
    model: params.model,
    isMock: false,
    audioSeconds: Math.max(1, Math.round(params.durationSeconds)),
  };
}

async function generateFeedbackWithOpenAi(params: {
  scenarioId: string;
  answerText: string;
  attemptNo: number;
  apiKey: string;
  model: string;
}): Promise<FeedbackOutput> {
  const { systemPrompt, userPrompt } = buildFeedbackPrompts(params);

  let response: Response;
  try {
    response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: params.model,
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
  } catch (error) {
    if (isAbortOrTimeoutError(error)) {
      throw new AiProviderTimeoutError();
    }
    throw new AiProviderError(
      "Gagal terhubung ke model feedback OpenAI.",
      "OPENAI_NETWORK_ERROR",
    );
  }

  if (!response.ok) {
    throw new AiProviderError(
      `Layanan feedback AI gagal (HTTP ${response.status}).`,
      `OPENAI_HTTP_${response.status}`,
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };

  const content = data.choices?.[0]?.message?.content ?? "";
  const feedback = parseJsonFeedback(content);

  return {
    feedback,
    provider: "openai",
    model: params.model,
    isMock: false,
    inputTokens: data.usage?.prompt_tokens ?? null,
    outputTokens: data.usage?.completion_tokens ?? null,
  };
}

async function generateFeedbackWithGemini(params: {
  scenarioId: string;
  answerText: string;
  attemptNo: number;
  apiKey: string;
  model: string;
}): Promise<FeedbackOutput> {
  const { systemPrompt, userPrompt } = buildFeedbackPrompts(params);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model,
  )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            required: [
              "languageCorrection",
              "contentSuggestion",
              "followUpQuestion",
              "reviewPhrase",
            ],
            properties: {
              languageCorrection: { type: "STRING" },
              contentSuggestion: { type: "STRING" },
              followUpQuestion: { type: "STRING" },
              reviewPhrase: { type: "STRING" },
            },
          },
        },
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
  } catch (error) {
    if (isAbortOrTimeoutError(error)) {
      throw new AiProviderTimeoutError();
    }
    throw new AiProviderError(
      "Gagal terhubung ke model feedback Gemini.",
      "GEMINI_NETWORK_ERROR",
    );
  }

  if (!response.ok) {
    throw new AiProviderError(
      `Layanan feedback AI gagal (HTTP ${response.status}).`,
      `GEMINI_HTTP_${response.status}`,
    );
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
    };
  };

  const content =
    data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("") ?? "";
  const feedback = parseJsonFeedback(content);

  return {
    feedback,
    provider: "gemini",
    model: params.model,
    isMock: false,
    inputTokens: data.usageMetadata?.promptTokenCount ?? null,
    outputTokens: data.usageMetadata?.candidatesTokenCount ?? null,
  };
}

export async function transcribeAudio(params: {
  scenarioId: string;
  attemptNo: number;
  audioBuffer: ArrayBuffer;
  mimeType: string;
  durationSeconds: number;
}): Promise<TranscriptionOutput> {
  const config = getServerConfig();
  const meta = getActiveProviderMeta("transcribe");

  if (meta.mode === "mock") {
    return runMockTranscription({
      scenarioId: params.scenarioId,
      attemptNo: params.attemptNo,
      durationSeconds: params.durationSeconds,
    });
  }

  if (!config.aiApiKey) {
    throw new AiProviderError(
      "AI_API_KEY belum diisi di server untuk mode live.",
      "MISSING_AI_API_KEY",
    );
  }

  if (config.aiProvider === "openai") {
    return transcribeWithOpenAi({
      audioBuffer: params.audioBuffer,
      mimeType: params.mimeType,
      durationSeconds: params.durationSeconds,
      apiKey: config.aiApiKey,
      model: meta.model,
    });
  }

  if (config.aiProvider === "gemini") {
    return transcribeWithGemini({
      audioBuffer: params.audioBuffer,
      mimeType: params.mimeType,
      durationSeconds: params.durationSeconds,
      apiKey: config.aiApiKey,
      model: meta.model,
    });
  }

  throw new AiProviderError(
    `AI_PROVIDER tidak didukung: "${config.aiProvider || "(kosong)"}". Gunakan "openai" atau "gemini".`,
    "UNSUPPORTED_AI_PROVIDER",
  );
}

export async function generateInterviewFeedback(params: {
  scenarioId: string;
  answerText: string;
  attemptNo: number;
}): Promise<FeedbackOutput> {
  const config = getServerConfig();
  const meta = getActiveProviderMeta("feedback");

  if (meta.mode === "mock") {
    return runMockFeedback(params);
  }

  if (!config.aiApiKey) {
    throw new AiProviderError(
      "AI_API_KEY belum diisi di server untuk mode live.",
      "MISSING_AI_API_KEY",
    );
  }

  if (config.aiProvider === "openai") {
    return generateFeedbackWithOpenAi({
      scenarioId: params.scenarioId,
      answerText: params.answerText,
      attemptNo: params.attemptNo,
      apiKey: config.aiApiKey,
      model: meta.model,
    });
  }

  if (config.aiProvider === "gemini") {
    return generateFeedbackWithGemini({
      scenarioId: params.scenarioId,
      answerText: params.answerText,
      attemptNo: params.attemptNo,
      apiKey: config.aiApiKey,
      model: meta.model,
    });
  }

  throw new AiProviderError(
    `AI_PROVIDER tidak didukung: "${config.aiProvider || "(kosong)"}". Gunakan "openai" atau "gemini".`,
    "UNSUPPORTED_AI_PROVIDER",
  );
}
