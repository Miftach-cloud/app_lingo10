import { NextResponse } from "next/server";
import { buildSessionSummary, getQuotaDateWib } from "@/lib/quota";
import {
  SessionIdParamSchema,
  type PracticeAttemptRow,
  type PracticeSessionRow,
} from "@/lib/schemas";
import { getServerAuthContext } from "@/lib/supabase/server";

interface RouteContext {
  params: Promise<{ sessionId: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const auth = await getServerAuthContext();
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
  const parsedId = SessionIdParamSchema.safeParse(sessionId);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "ID sesi tidak valid.", code: "INVALID_SESSION_ID" },
      { status: 400 },
    );
  }

  const { data: row, error } = await auth.supabase
    .from("practice_sessions")
    .select(
      "id, user_id, scenario_id, quota_date, status, started_at, completed_at, created_at, updated_at, practice_attempts(*)",
    )
    .eq("id", parsedId.data)
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Gagal mengambil data sesi.", code: "DB_ERROR" },
      { status: 500 },
    );
  }

  if (!row) {
    return NextResponse.json(
      { error: "Sesi tidak ditemukan.", code: "NOT_FOUND" },
      { status: 404 },
    );
  }

  const rawAttempts = Array.isArray(row.practice_attempts)
    ? (row.practice_attempts as PracticeAttemptRow[])
    : [];
  const attempts = [...rawAttempts].sort((a, b) => a.attempt_no - b.attempt_no);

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

  return NextResponse.json({
    session,
    attempts,
    summary: buildSessionSummary(session, attempts),
  });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const auth = await getServerAuthContext();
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
  const parsedId = SessionIdParamSchema.safeParse(sessionId);
  if (!parsedId.success) {
    return NextResponse.json(
      { error: "ID sesi tidak valid.", code: "INVALID_SESSION_ID" },
      { status: 400 },
    );
  }

  const { data, error } = await auth.supabase.rpc("delete_practice_session", {
    p_session_id: parsedId.data,
    p_today_quota_date: getQuotaDateWib(),
  });

  if (error) {
    return NextResponse.json(
      { error: "Gagal menghapus riwayat sesi.", code: "DB_ERROR" },
      { status: 500 },
    );
  }

  const outcome = (data as { outcome?: string } | null)?.outcome;
  if (outcome === "not_found") {
    return NextResponse.json(
      { error: "Sesi tidak ditemukan.", code: "NOT_FOUND" },
      { status: 404 },
    );
  }

  return NextResponse.json({
    deleted: true,
    sessionId: parsedId.data,
  });
}
