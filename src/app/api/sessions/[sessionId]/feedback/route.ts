import { NextResponse } from "next/server";
import {
  AiProviderError,
  AiProviderTimeoutError,
  generateInterviewFeedback,
  getActiveProviderMeta,
} from "@/lib/ai/provider";
import { getServerConfig } from "@/lib/config";
import { buildIdempotencyKey, getQuotaDateWib } from "@/lib/quota";
import {
  FeedbackRequestSchema,
  FeedbackSchema,
  SessionIdParamSchema,
  type PracticeAttemptRow,
} from "@/lib/schemas";
import { getServerAuthContext } from "@/lib/supabase/server";

interface RouteContext {
  params: Promise<{ sessionId: string }>;
}

interface ReserveRpcResult {
  outcome:
    | "reserved"
    | "replay_succeeded"
    | "in_progress"
    | "previous_timeout"
    | "previous_failed"
    | "quota_exceeded"
    | "not_found"
    | "session_completed"
    | "session_expired"
    | "attempt_limit_exceeded"
    | "invalid_call_type";
  usageId?: string;
  attemptId?: string;
  attempt?: PracticeAttemptRow;
  remainingAfterReserve?: number;
}

export async function POST(request: Request, context: RouteContext) {
  const auth = await getServerAuthContext();
  const config = getServerConfig();
  const quotaDate = getQuotaDateWib();

  if (!auth.configured) {
    return NextResponse.json(
      { error: "Supabase belum dikonfigurasi.", code: "SUPABASE_NOT_CONFIGURED" },
      { status: 503 },
    );
  }

  if (!auth.user) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu.", code: "UNAUTHORIZED" },
      { status: 401 },
    );
  }

  const { sessionId } = await context.params;
  const parsedSessionId = SessionIdParamSchema.safeParse(sessionId);
  if (!parsedSessionId.success) {
    return NextResponse.json(
      { error: "ID sesi tidak valid.", code: "INVALID_SESSION_ID" },
      { status: 400 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body permintaan harus berupa JSON yang valid.", code: "INVALID_JSON" },
      { status: 400 },
    );
  }

  const parsedBody = FeedbackRequestSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return NextResponse.json(
      {
        error:
          parsedBody.error.issues[0]?.message ??
          "Input jawaban tidak valid.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 },
    );
  }

  const { attemptNo, answerText, inputMode } = parsedBody.data;
  if (attemptNo > config.maxRecordingsPerSession) {
    return NextResponse.json(
      {
        error: `Batas maksimal ${config.maxRecordingsPerSession} percobaan per sesi telah tercapai.`,
        code: "ATTEMPT_LIMIT_EXCEEDED",
      },
      { status: 400 },
    );
  }

  const { data: sessionRow, error: sessionError } = await auth.supabase
    .from("practice_sessions")
    .select("id, scenario_id, quota_date, status")
    .eq("id", parsedSessionId.data)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (sessionError) {
    return NextResponse.json(
      { error: "Gagal memverifikasi sesi.", code: "DB_ERROR" },
      { status: 500 },
    );
  }

  if (!sessionRow) {
    return NextResponse.json(
      { error: "Sesi tidak ditemukan atau bukan milik akun ini.", code: "NOT_FOUND" },
      { status: 404 },
    );
  }

  const providerMeta = getActiveProviderMeta("feedback");
  const idempotencyKey = buildIdempotencyKey(
    parsedSessionId.data,
    attemptNo,
    "feedback",
  );

  const { data: reserveData, error: reserveError } = await auth.supabase.rpc(
    "reserve_ai_call",
    {
      p_session_id: parsedSessionId.data,
      p_attempt_no: attemptNo,
      p_call_type: "feedback",
      p_idempotency_key: idempotencyKey,
      p_quota_date: quotaDate,
      p_global_limit: config.globalDailyAiCallLimit,
      p_max_attempts: config.maxRecordingsPerSession,
      p_provider: providerMeta.provider,
      p_model: providerMeta.model,
      p_input_mode: inputMode,
      p_audio_seconds: null,
      p_audio_bytes: null,
      p_confirmed_text: answerText,
    },
  );

  if (reserveError || !reserveData) {
    return NextResponse.json(
      {
        error: "Gagal memesan kapasitas evaluasi AI di server.",
        code: "DB_ERROR",
      },
      { status: 500 },
    );
  }

  const reservation = reserveData as ReserveRpcResult;

  if (reservation.outcome === "not_found") {
    return NextResponse.json(
      { error: "Sesi tidak ditemukan.", code: "NOT_FOUND" },
      { status: 404 },
    );
  }

  if (reservation.outcome === "session_completed") {
    return NextResponse.json(
      {
        error: "Sesi ini sudah selesai dan tidak dapat mengevaluasi percobaan baru.",
        code: "SESSION_COMPLETED",
      },
      { status: 409 },
    );
  }

  if (reservation.outcome === "session_expired") {
    return NextResponse.json(
      {
        error:
          "Sesi ini berasal dari tanggal WIB sebelumnya. Mulai sesi baru hari ini atau pakai Latihan Mandiri.",
        code: "SESSION_EXPIRED",
      },
      { status: 409 },
    );
  }

  if (reservation.outcome === "attempt_limit_exceeded") {
    return NextResponse.json(
      {
        error: `Maksimal ${config.maxRecordingsPerSession} percobaan per sesi.`,
        code: "ATTEMPT_LIMIT_EXCEEDED",
      },
      { status: 400 },
    );
  }

  if (reservation.outcome === "quota_exceeded") {
    return NextResponse.json(
      {
        error:
          "Kapasitas AI harian sudah habis. Kamu tetap bisa membandingkan jawabanmu dengan rubrik dan contoh jawaban di mode Latihan Mandiri.",
        code: "GLOBAL_CAPACITY_EXHAUSTED",
      },
      { status: 429 },
    );
  }

  if (reservation.outcome === "in_progress") {
    return NextResponse.json(
      {
        error:
          "Feedback untuk percobaan ini sedang diproses. Tunggu sebentar agar tidak mengirim panggilan ganda.",
        code: "IN_PROGRESS",
        attempt: reservation.attempt ?? null,
      },
      { status: 409 },
    );
  }

  if (reservation.outcome === "replay_succeeded" && reservation.attempt?.feedback) {
    const validatedReplay = FeedbackSchema.safeParse(reservation.attempt.feedback);
    if (validatedReplay.success) {
      return NextResponse.json({
        feedback: validatedReplay.data,
        attempt: reservation.attempt,
        isMock: reservation.attempt.is_mock,
        replayed: true,
      });
    }
  }

  if (
    reservation.outcome === "previous_timeout" ||
    reservation.outcome === "previous_failed"
  ) {
    return NextResponse.json(
      {
        error:
          "Permintaan feedback untuk percobaan ini sebelumnya gagal atau timeout. Agar tidak mengirim panggilan AI ganda secara otomatis, kamu bisa lanjut ke percobaan berikutnya, menyelesaikan sesi, atau memakai mode Latihan Mandiri.",
        code: "PREVIOUS_CALL_UNCERTAIN",
        attempt: reservation.attempt ?? null,
      },
      { status: 409 },
    );
  }

  const usageId = reservation.usageId;
  if (!usageId) {
    return NextResponse.json(
      { error: "Reservasi kuota tidak valid.", code: "RESERVATION_ERROR" },
      { status: 500 },
    );
  }

  try {
    const result = await generateInterviewFeedback({
      scenarioId: sessionRow.scenario_id,
      answerText,
      attemptNo,
    });

    // Double-check model output against Zod schema before persisting
    const validatedFeedback = FeedbackSchema.parse(result.feedback);

    const { data: finalizedData } = await auth.supabase.rpc("finalize_ai_call", {
      p_usage_id: usageId,
      p_status: "succeeded",
      p_transcript_text: null,
      p_confirmed_text: answerText,
      p_feedback: validatedFeedback,
      p_is_mock: result.isMock,
      p_attempt_status: "completed",
      p_error_code: null,
      p_error_message: null,
      p_audio_seconds: null,
      p_input_tokens: result.inputTokens,
      p_output_tokens: result.outputTokens,
    });

    const finalizedAttempt = (
      finalizedData as { attempt?: PracticeAttemptRow } | null
    )?.attempt;

    return NextResponse.json({
      feedback: validatedFeedback,
      attempt: finalizedAttempt ?? null,
      isMock: result.isMock,
      replayed: false,
      remainingCapacity: reservation.remainingAfterReserve ?? null,
    });
  } catch (error) {
    const isTimeout = error instanceof AiProviderTimeoutError;
    const errorCode =
      error instanceof AiProviderTimeoutError || error instanceof AiProviderError
        ? error.code
        : "FEEDBACK_UNKNOWN_ERROR";
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Gagal menghasilkan feedback AI.";

    await auth.supabase.rpc("finalize_ai_call", {
      p_usage_id: usageId,
      p_status: isTimeout ? "timeout" : "failed",
      p_transcript_text: null,
      p_confirmed_text: answerText,
      p_feedback: null,
      p_is_mock: providerMeta.mode === "mock",
      p_attempt_status: "failed",
      p_error_code: errorCode,
      p_error_message: errorMessage,
      p_audio_seconds: null,
      p_input_tokens: null,
      p_output_tokens: null,
    });

    return NextResponse.json(
      {
        error: isTimeout
          ? "Evaluasi AI kehabisan waktu (timeout). Kami tidak mengirim ulang otomatis agar kuota tidak terpotong ganda. Kamu bisa tetap melihat rubrik di Latihan Mandiri atau melanjutkan sesi ini."
          : `${errorMessage} Kamu tetap bisa memakai rubrik & contoh jawaban di mode Latihan Mandiri.`,
        code: isTimeout ? "PROVIDER_TIMEOUT" : "FEEDBACK_FAILED",
      },
      { status: isTimeout ? 504 : 502 },
    );
  }
}
