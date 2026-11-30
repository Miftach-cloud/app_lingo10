import { NextResponse } from "next/server";
import {
  AiProviderError,
  AiProviderTimeoutError,
  getActiveProviderMeta,
  transcribeAudio,
} from "@/lib/ai/provider";
import { getServerConfig } from "@/lib/config";
import {
  buildIdempotencyKey,
  getQuotaDateWib,
  validateAudioUpload,
} from "@/lib/quota";
import {
  SessionIdParamSchema,
  TranscribeMetaSchema,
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
  used?: number;
  limit?: number;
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

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      {
        error: "Permintaan harus menggunakan multipart/form-data dengan file audio.",
        code: "INVALID_FORM_DATA",
      },
      { status: 400 },
    );
  }

  const audioEntry = formData.get("audio");
  if (!(audioEntry instanceof File)) {
    return NextResponse.json(
      {
        error: "File audio tidak ditemukan. Rekam jawabanmu atau pilih mode mengetik.",
        code: "MISSING_AUDIO",
        allowTypingFallback: true,
      },
      { status: 400 },
    );
  }

  const metaParsed = TranscribeMetaSchema.safeParse({
    attemptNo: formData.get("attemptNo"),
    durationSeconds: formData.get("durationSeconds"),
  });

  if (!metaParsed.success) {
    return NextResponse.json(
      {
        error:
          metaParsed.error.issues[0]?.message ??
          "Metadata percobaan atau durasi audio tidak valid.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 },
    );
  }

  const { attemptNo, durationSeconds } = metaParsed.data;
  if (attemptNo > config.maxRecordingsPerSession) {
    return NextResponse.json(
      {
        error: `Batas maksimal ${config.maxRecordingsPerSession} percobaan per sesi telah tercapai.`,
        code: "ATTEMPT_LIMIT_EXCEEDED",
      },
      { status: 400 },
    );
  }

  const audioValidation = validateAudioUpload({
    size: audioEntry.size,
    mimeType: audioEntry.type,
    durationSeconds,
  });

  if (!audioValidation.ok) {
    return NextResponse.json(
      {
        error: audioValidation.error,
        code: "INVALID_AUDIO",
        allowTypingFallback: true,
      },
      { status: 400 },
    );
  }

  // Verify session ownership on the server before reserving capacity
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

  const providerMeta = getActiveProviderMeta("transcribe");
  const idempotencyKey = buildIdempotencyKey(
    parsedSessionId.data,
    attemptNo,
    "transcribe",
  );

  // Atomically check idempotency and reserve global daily capacity before calling provider
  const { data: reserveData, error: reserveError } = await auth.supabase.rpc(
    "reserve_ai_call",
    {
      p_session_id: parsedSessionId.data,
      p_attempt_no: attemptNo,
      p_call_type: "transcribe",
      p_idempotency_key: idempotencyKey,
      p_quota_date: quotaDate,
      p_global_limit: config.globalDailyAiCallLimit,
      p_max_attempts: config.maxRecordingsPerSession,
      p_provider: providerMeta.provider,
      p_model: providerMeta.model,
      p_input_mode: "voice",
      p_audio_seconds: Math.max(1, Math.round(durationSeconds)),
      p_audio_bytes: audioEntry.size,
      p_confirmed_text: null,
    },
  );

  if (reserveError || !reserveData) {
    return NextResponse.json(
      {
        error: "Gagal memesan kapasitas transkripsi di server.",
        code: "DB_ERROR",
        allowTypingFallback: true,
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
        error: "Sesi ini sudah diselesaikan dan tidak dapat menerima rekaman baru.",
        code: "SESSION_COMPLETED",
      },
      { status: 409 },
    );
  }

  if (reservation.outcome === "session_expired") {
    return NextResponse.json(
      {
        error:
          "Sesi ini berasal dari tanggal WIB sebelumnya. Mulai sesi baru hari ini atau gunakan Latihan Mandiri.",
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
          "Kapasitas AI harian sudah penuh. Kamu masih bisa mengetik catatan atau beralih ke mode Latihan Mandiri.",
        code: "GLOBAL_CAPACITY_EXHAUSTED",
        allowTypingFallback: true,
      },
      { status: 429 },
    );
  }

  if (reservation.outcome === "in_progress") {
    return NextResponse.json(
      {
        error:
          "Transkripsi untuk percobaan ini sedang diproses. Tunggu sebentar agar tidak mengirim panggilan ganda.",
        code: "IN_PROGRESS",
        attempt: reservation.attempt ?? null,
      },
      { status: 409 },
    );
  }

  if (reservation.outcome === "replay_succeeded" && reservation.attempt) {
    return NextResponse.json({
      transcript: reservation.attempt.transcript_text ?? "",
      attempt: reservation.attempt,
      isMock: reservation.attempt.is_mock,
      replayed: true,
    });
  }

  if (
    reservation.outcome === "previous_timeout" ||
    reservation.outcome === "previous_failed"
  ) {
    return NextResponse.json(
      {
        error:
          "Permintaan transkripsi untuk percobaan ini sebelumnya gagal atau timeout. Untuk mencegah panggilan AI ganda, silakan ketik jawabanmu di bawah ini.",
        code: "PREVIOUS_CALL_UNCERTAIN",
        allowTypingFallback: true,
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

  // Process audio in memory only — never persist audio bytes to DB or storage.
  try {
    const audioBuffer = await audioEntry.arrayBuffer();
    const transcription = await transcribeAudio({
      scenarioId: sessionRow.scenario_id,
      attemptNo,
      audioBuffer,
      mimeType: audioValidation.normalizedMimeType,
      durationSeconds,
    });

    const { data: finalizedData } = await auth.supabase.rpc("finalize_ai_call", {
      p_usage_id: usageId,
      p_status: "succeeded",
      p_transcript_text: transcription.transcript,
      p_confirmed_text: null,
      p_feedback: null,
      p_is_mock: transcription.isMock,
      p_attempt_status: "transcribed",
      p_error_code: null,
      p_error_message: null,
      p_audio_seconds: transcription.audioSeconds,
      p_input_tokens: null,
      p_output_tokens: null,
    });

    const finalizedAttempt = (
      finalizedData as { attempt?: PracticeAttemptRow } | null
    )?.attempt;

    return NextResponse.json({
      transcript: transcription.transcript,
      attempt: finalizedAttempt ?? null,
      isMock: transcription.isMock,
      replayed: false,
      remainingCapacity: reservation.remainingAfterReserve ?? null,
    });
  } catch (error) {
    const isTimeout = error instanceof AiProviderTimeoutError;
    const errorCode =
      error instanceof AiProviderTimeoutError || error instanceof AiProviderError
        ? error.code
        : "TRANSCRIBE_UNKNOWN_ERROR";
    const errorMessage =
      error instanceof Error
        ? error.message
        : "Gagal memproses transkripsi audio.";

    await auth.supabase.rpc("finalize_ai_call", {
      p_usage_id: usageId,
      p_status: isTimeout ? "timeout" : "failed",
      p_transcript_text: null,
      p_confirmed_text: null,
      p_feedback: null,
      p_is_mock: providerMeta.mode === "mock",
      p_attempt_status: "failed",
      p_error_code: errorCode,
      p_error_message: errorMessage,
      p_audio_seconds: Math.max(1, Math.round(durationSeconds)),
      p_input_tokens: null,
      p_output_tokens: null,
    });

    return NextResponse.json(
      {
        error: isTimeout
          ? "Transkripsi kehabisan waktu (timeout). Kami tidak mengirim ulang otomatis agar kuota tidak terpotong ganda. Silakan ketik jawabanmu untuk melanjutkan sesi ini."
          : `${errorMessage} Kamu tetap bisa mengetik jawabanmu untuk melanjutkan.`,
        code: isTimeout ? "PROVIDER_TIMEOUT" : "TRANSCRIBE_FAILED",
        allowTypingFallback: true,
      },
      { status: isTimeout ? 504 : 502 },
    );
  }
}
