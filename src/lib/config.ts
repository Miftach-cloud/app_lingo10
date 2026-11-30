export type AiMode = "mock" | "live";
export type AiProviderName = "openai" | "gemini" | "";

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return parsed;
}

export function getPublicSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? "";

  return {
    url,
    publishableKey,
    isConfigured: Boolean(url && publishableKey),
  };
}

export function getServerConfig() {
  const rawMode = (process.env.AI_MODE ?? "mock").trim().toLowerCase();
  const aiMode: AiMode = rawMode === "live" ? "live" : "mock";

  const rawProvider = (process.env.AI_PROVIDER ?? "").trim().toLowerCase();
  const aiProvider: AiProviderName =
    rawProvider === "openai" || rawProvider === "gemini" ? rawProvider : "";

  return {
    aiMode,
    aiProvider,
    aiApiKey: process.env.AI_API_KEY?.trim() ?? "",
    aiTranscriptionModel: process.env.AI_TRANSCRIPTION_MODEL?.trim() ?? "",
    aiFeedbackModel: process.env.AI_FEEDBACK_MODEL?.trim() ?? "",
    timezone: process.env.APP_TIMEZONE?.trim() || "Asia/Jakarta",
    dailyFreeSessionsPerUser: parsePositiveInt(
      process.env.DAILY_FREE_SESSIONS_PER_USER,
      1,
    ),
    maxRecordingsPerSession: parsePositiveInt(
      process.env.MAX_RECORDINGS_PER_SESSION,
      3,
    ),
    maxAudioSeconds: parsePositiveInt(process.env.MAX_AUDIO_SECONDS, 60),
    maxAudioBytes: parsePositiveInt(process.env.MAX_AUDIO_BYTES, 4_000_000),
    globalDailyAiCallLimit: parsePositiveInt(
      process.env.GLOBAL_DAILY_AI_CALL_LIMIT,
      30,
    ),
  };
}
