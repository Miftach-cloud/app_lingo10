import type { SupabaseClient } from "@supabase/supabase-js";
import { getServerConfig } from "@/lib/config";
import type {
  GlobalCapacityStatus,
  PracticeAttemptRow,
  PracticeSessionRow,
  SessionSummary,
} from "@/lib/schemas";

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/x-m4a",
  "audio/m4a",
  "audio/ogg",
  "audio/wav",
  "audio/wave",
  "audio/x-wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/aac",
]);

export function getQuotaDateWib(
  date: Date = new Date(),
  timezone: string = getServerConfig().timezone,
): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value ?? "2026";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";

  return `${year}-${month}-${day}`;
}

export function formatQuotaDateIndonesian(quotaDate: string): string {
  const [year, month, day] = quotaDate.split("-").map(Number);
  if (!year || !month || !day) return quotaDate;
  const utcDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(utcDate);
}

/**
 * Deterministic server-side idempotency key per (session, attempt, callType).
 * Guarantees accidental double-clicks, retries, or page reloads cannot trigger
 * duplicate billable provider calls for the same attempt step.
 */
export function buildIdempotencyKey(
  sessionId: string,
  attemptNo: number,
  callType: "transcribe" | "feedback",
): string {
  return `${sessionId}:attempt-${attemptNo}:${callType}`;
}

export function normalizeAudioMimeType(rawMimeType: string | undefined | null): string {
  if (!rawMimeType) return "";
  return rawMimeType.split(";")[0]?.trim().toLowerCase() ?? "";
}

export function validateAudioUpload(params: {
  size: number;
  mimeType: string;
  durationSeconds: number;
}): { ok: true; normalizedMimeType: string } | { ok: false; error: string } {
  const config = getServerConfig();
  const normalizedMimeType = normalizeAudioMimeType(params.mimeType);

  if (!normalizedMimeType || !ALLOWED_AUDIO_MIME_TYPES.has(normalizedMimeType)) {
    return {
      ok: false,
      error: `Format audio tidak didukung (${normalizedMimeType || "tidak dikenal"}). Gunakan rekaman browser (WebM/MP4/OGG/WAV) atau ketik jawabanmu.`,
    };
  }

  if (!Number.isFinite(params.size) || params.size <= 0) {
    return {
      ok: false,
      error: "File audio kosong. Coba rekam ulang atau lanjutkan dengan mengetik.",
    };
  }

  if (params.size > config.maxAudioBytes) {
    const maxMb = (config.maxAudioBytes / 1_000_000).toFixed(1);
    return {
      ok: false,
      error: `Ukuran audio melebihi batas maksimal ${maxMb} MB. Rekam jawaban yang lebih ringkas atau ketik jawabanmu.`,
    };
  }

  if (
    !Number.isFinite(params.durationSeconds) ||
    params.durationSeconds <= 0 ||
    params.durationSeconds > config.maxAudioSeconds
  ) {
    return {
      ok: false,
      error: `Durasi rekaman harus antara 1 sampai ${config.maxAudioSeconds} detik.`,
    };
  }

  return { ok: true, normalizedMimeType };
}

export async function fetchGlobalAiCapacity(
  supabase: SupabaseClient,
  quotaDate: string = getQuotaDateWib(),
): Promise<GlobalCapacityStatus> {
  const config = getServerConfig();
  const { data, error } = await supabase.rpc("get_global_ai_capacity", {
    p_quota_date: quotaDate,
    p_global_limit: config.globalDailyAiCallLimit,
  });

  if (error || !data || typeof data !== "object") {
    return {
      quotaDate,
      used: 0,
      limit: config.globalDailyAiCallLimit,
      remaining: config.globalDailyAiCallLimit,
      available: true,
    };
  }

  const parsed = data as Partial<GlobalCapacityStatus>;
  return {
    quotaDate: parsed.quotaDate ?? quotaDate,
    used: typeof parsed.used === "number" ? parsed.used : 0,
    limit: typeof parsed.limit === "number" ? parsed.limit : config.globalDailyAiCallLimit,
    remaining:
      typeof parsed.remaining === "number"
        ? parsed.remaining
        : config.globalDailyAiCallLimit,
    available: typeof parsed.available === "boolean" ? parsed.available : true,
  };
}

export function buildSessionSummary(
  session: PracticeSessionRow,
  attempts: PracticeAttemptRow[],
): SessionSummary {
  const sortedAttempts = [...attempts].sort((a, b) => a.attempt_no - b.attempt_no);
  const completedAttempts = sortedAttempts.filter((a) => a.feedback !== null);
  const reviewPhrases = Array.from(
    new Set(
      completedAttempts
        .map((a) => a.feedback?.reviewPhrase?.trim())
        .filter((phrase): phrase is string => Boolean(phrase)),
    ),
  );
  const latestWithFeedback = completedAttempts[completedAttempts.length - 1] ?? null;

  return {
    sessionId: session.id,
    scenarioId: session.scenario_id,
    quotaDate: session.quota_date,
    status: session.status,
    completedAt: session.completed_at,
    totalAttempts: sortedAttempts.length,
    completedAttempts: completedAttempts.length,
    hasRetry: completedAttempts.length >= 2,
    hasMockOutput: sortedAttempts.some((a) => a.is_mock),
    reviewPhrases,
    latestFeedback: latestWithFeedback?.feedback ?? null,
    attempts: sortedAttempts,
  };
}
