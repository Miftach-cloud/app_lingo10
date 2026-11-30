import { NextResponse } from "next/server";
import { getScenarioById } from "@/content/scenarios";
import { getServerConfig } from "@/lib/config";
import {
  buildSessionSummary,
  fetchGlobalAiCapacity,
  getQuotaDateWib,
} from "@/lib/quota";
import {
  CreateSessionSchema,
  type PracticeAttemptRow,
  type PracticeSessionRow,
} from "@/lib/schemas";
import { getServerAuthContext } from "@/lib/supabase/server";

interface GetOrCreateSessionRpcResult {
  outcome: "created" | "existing" | "deleted_today";
  scenarioMismatch: boolean;
  session: PracticeSessionRow | null;
  attempts: PracticeAttemptRow[];
}

export async function GET() {
  const auth = await getServerAuthContext();
  const config = getServerConfig();
  const quotaDate = getQuotaDateWib();

  if (!auth.configured) {
    return NextResponse.json(
      {
        error:
          "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY di .env.local.",
        code: "SUPABASE_NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }

  if (!auth.user) {
    return NextResponse.json(
      { error: "Silakan masuk terlebih dahulu.", code: "UNAUTHORIZED" },
      { status: 401 },
    );
  }

  const [{ data: sessions, error: sessionsError }, capacity] = await Promise.all([
    auth.supabase
      .from("practice_sessions")
      .select(
        "id, user_id, scenario_id, quota_date, status, started_at, completed_at, created_at, updated_at, practice_attempts(*)",
      )
      .eq("user_id", auth.user.id)
      .is("deleted_at", null)
      .order("started_at", { ascending: false })
      .limit(30),
    fetchGlobalAiCapacity(auth.supabase, quotaDate),
  ]);

  if (sessionsError) {
    return NextResponse.json(
      {
        error: "Gagal memuat daftar sesi latihan.",
        code: "DB_ERROR",
      },
      { status: 500 },
    );
  }

  const normalizedSessions = (sessions ?? []).map((row) => {
    const rawAttempts = Array.isArray(row.practice_attempts)
      ? (row.practice_attempts as PracticeAttemptRow[])
      : [];
    const attempts = [...rawAttempts].sort(
      (a, b) => a.attempt_no - b.attempt_no,
    );
    const session: PracticeSessionRow = {
      id: row.id,
      user_id: row.user_id,
      scenario_id: row.scenario_id,
      quota_date: row.quota_date,
      status: row.status,
      started_at: row.started_at,
      completed_at: row.completed_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };

    return {
      session,
      attempts,
      summary: buildSessionSummary(session, attempts),
    };
  });

  return NextResponse.json({
    quotaDate,
    capacity,
    limits: {
      dailyFreeSessionsPerUser: config.dailyFreeSessionsPerUser,
      maxRecordingsPerSession: config.maxRecordingsPerSession,
      maxAudioSeconds: config.maxAudioSeconds,
      maxAudioBytes: config.maxAudioBytes,
      aiMode: config.aiMode,
    },
    sessions: normalizedSessions,
  });
}

export async function POST(request: Request) {
  const auth = await getServerAuthContext();
  const config = getServerConfig();
  const quotaDate = getQuotaDateWib();

  if (!auth.configured) {
    return NextResponse.json(
      {
        error:
          "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY di .env.local.",
        code: "SUPABASE_NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }

  if (!auth.user) {
    return NextResponse.json(
      { error: "Silakan masuk untuk memulai simulasi AI.", code: "UNAUTHORIZED" },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Body permintaan harus berupa JSON yang valid.", code: "INVALID_JSON" },
      { status: 400 },
    );
  }

  const parsed = CreateSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Data skenario tidak valid.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 },
    );
  }

  const scenario = getScenarioById(parsed.data.scenarioId);
  if (!scenario) {
    return NextResponse.json(
      { error: "Skenario tidak ditemukan.", code: "SCENARIO_NOT_FOUND" },
      { status: 404 },
    );
  }

  if (!scenario.aiEnabled) {
    return NextResponse.json(
      {
        error: `Simulasi AI untuk "${scenario.titleId}" segera hadir. Saat ini kamu bisa melatihnya di mode Latihan Mandiri atau memulai Simulasi AI di skenario Cerita Proyek.`,
        code: "SCENARIO_AI_DISABLED",
      },
      { status: 400 },
    );
  }

  // Check if user already has today's session before gating on global capacity
  // so users can always resume or review their own existing session.
  const [{ data: existingToday }, capacity] = await Promise.all([
    auth.supabase
      .from("practice_sessions")
      .select("id")
      .eq("user_id", auth.user.id)
      .eq("quota_date", quotaDate)
      .is("deleted_at", null)
      .maybeSingle(),
    fetchGlobalAiCapacity(auth.supabase, quotaDate),
  ]);

  if (!existingToday && !capacity.available) {
    return NextResponse.json(
      {
        error:
          "Kapasitas simulasi AI hari ini sudah penuh. Kamu tetap bisa menggunakan mode Latihan Mandiri (pertanyaan, audio, rubrik, dan contoh jawaban) tanpa batas.",
        code: "GLOBAL_CAPACITY_EXHAUSTED",
        capacity,
      },
      { status: 429 },
    );
  }

  const { data: rpcData, error: rpcError } = await auth.supabase.rpc(
    "get_or_create_daily_session",
    {
      p_scenario_id: scenario.id,
      p_quota_date: quotaDate,
    },
  );

  if (rpcError || !rpcData) {
    return NextResponse.json(
      {
        error:
          "Gagal membuat atau mengambil sesi hari ini. Pastikan migration SQL di supabase/migrations sudah dijalankan.",
        code: "DB_ERROR",
      },
      { status: 500 },
    );
  }

  const result = rpcData as GetOrCreateSessionRpcResult;

  if (result.outcome === "deleted_today" || !result.session) {
    return NextResponse.json(
      {
        error:
          "Jatah 1 simulasi AI hari ini sudah dipakai (sesi hari ini telah dihapus dari riwayat). Kamu masih bisa berlatih di mode Latihan Mandiri, dan jatah AI direset pukul 00:00 WIB.",
        code: "DAILY_QUOTA_USED",
        capacity,
      },
      { status: 409 },
    );
  }

  const attempts = Array.isArray(result.attempts) ? result.attempts : [];

  return NextResponse.json(
    {
      created: result.outcome === "created",
      scenarioMismatch: Boolean(result.scenarioMismatch),
      session: result.session,
      attempts,
      summary: buildSessionSummary(result.session, attempts),
      capacity,
      limits: {
        dailyFreeSessionsPerUser: config.dailyFreeSessionsPerUser,
        maxRecordingsPerSession: config.maxRecordingsPerSession,
        maxAudioSeconds: config.maxAudioSeconds,
        maxAudioBytes: config.maxAudioBytes,
        aiMode: config.aiMode,
      },
    },
    { status: result.outcome === "created" ? 201 : 200 },
  );
}
