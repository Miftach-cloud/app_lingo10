import { NextResponse } from "next/server";
import { buildSessionSummary } from "@/lib/quota";
import {
  SessionIdParamSchema,
  type PracticeAttemptRow,
  type PracticeSessionRow,
} from "@/lib/schemas";
import { getServerAuthContext } from "@/lib/supabase/server";

interface RouteContext {
  params: Promise<{ sessionId: string }>;
}

interface CompleteRpcResult {
  outcome: "completed" | "not_found";
  session?: PracticeSessionRow;
  attempts?: PracticeAttemptRow[];
}

export async function POST(_request: Request, context: RouteContext) {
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
  const parsedSessionId = SessionIdParamSchema.safeParse(sessionId);
  if (!parsedSessionId.success) {
    return NextResponse.json(
      { error: "ID sesi tidak valid.", code: "INVALID_SESSION_ID" },
      { status: 400 },
    );
  }

  const { data, error } = await auth.supabase.rpc("complete_practice_session", {
    p_session_id: parsedSessionId.data,
  });

  if (error || !data) {
    return NextResponse.json(
      { error: "Gagal menyelesaikan sesi.", code: "DB_ERROR" },
      { status: 500 },
    );
  }

  const result = data as CompleteRpcResult;
  if (result.outcome === "not_found" || !result.session) {
    return NextResponse.json(
      { error: "Sesi tidak ditemukan atau bukan milik akun ini.", code: "NOT_FOUND" },
      { status: 404 },
    );
  }

  const attempts = Array.isArray(result.attempts) ? result.attempts : [];
  const summary = buildSessionSummary(result.session, attempts);

  return NextResponse.json({
    session: result.session,
    attempts,
    summary,
  });
}
