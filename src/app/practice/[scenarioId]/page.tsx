import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { getScenarioById, SCENARIOS, type Scenario } from "@/content/scenarios";
import { PracticeWorkspace } from "@/components/practice-workspace";
import { getServerConfig } from "@/lib/config";
import {
  buildSessionSummary,
  fetchGlobalAiCapacity,
  formatQuotaDateIndonesian,
  getQuotaDateWib,
} from "@/lib/quota";
import type {
  GlobalCapacityStatus,
  PracticeAttemptRow,
  PracticeSessionRow,
  SessionSummary,
} from "@/lib/schemas";
import { getServerAuthContext } from "@/lib/supabase/server";

export function generateStaticParams() {
  return SCENARIOS.map((scenario) => ({
    scenarioId: scenario.id,
  }));
}

function checkStaticAudioExists(audioFile: string): boolean {
  const relativePath = audioFile.replace(/^\/+/, "");
  const fullPath = path.join(process.cwd(), "public", relativePath);
  return fs.existsSync(fullPath);
}

async function ScenarioPracticeLoader({ scenario }: { scenario: Scenario }) {
  await connection();
  const auth = await getServerAuthContext();
  const config = getServerConfig();
  const quotaDate = getQuotaDateWib();
  const quotaDateLabel = formatQuotaDateIndonesian(quotaDate);
  const hasStaticAudio = checkStaticAudioExists(scenario.audioFile);

  let capacity: GlobalCapacityStatus = {
    quotaDate,
    used: 0,
    limit: config.globalDailyAiCallLimit,
    remaining: config.globalDailyAiCallLimit,
    available: true,
  };

  let todaySession: PracticeSessionRow | null = null;
  let todayAttempts: PracticeAttemptRow[] = [];
  let todaySummary: SessionSummary | null = null;

  if (auth.configured) {
    capacity = await fetchGlobalAiCapacity(auth.supabase, quotaDate);

    if (auth.user) {
      const { data: sessionRow } = await auth.supabase
        .from("practice_sessions")
        .select(
          "id, user_id, scenario_id, quota_date, status, started_at, completed_at, created_at, updated_at, practice_attempts(*)",
        )
        .eq("user_id", auth.user.id)
        .eq("quota_date", quotaDate)
        .is("deleted_at", null)
        .maybeSingle();

      if (sessionRow) {
        const rawAttempts = Array.isArray(sessionRow.practice_attempts)
          ? (sessionRow.practice_attempts as PracticeAttemptRow[])
          : [];
        todayAttempts = [...rawAttempts].sort(
          (a, b) => a.attempt_no - b.attempt_no,
        );
        todaySession = {
          id: sessionRow.id,
          user_id: sessionRow.user_id,
          scenario_id: sessionRow.scenario_id,
          quota_date: sessionRow.quota_date,
          status: sessionRow.status,
          started_at: sessionRow.started_at,
          completed_at: sessionRow.completed_at,
          created_at: sessionRow.created_at,
          updated_at: sessionRow.updated_at,
        };
        todaySummary = buildSessionSummary(todaySession, todayAttempts);
      }
    }
  }

  return (
    <PracticeWorkspace
      scenario={scenario}
      hasStaticAudio={hasStaticAudio}
      supabaseConfigured={auth.configured}
      isAuthenticated={Boolean(auth.user)}
      quotaDateLabel={quotaDateLabel}
      aiMode={config.aiMode}
      limits={{
        maxRecordingsPerSession: config.maxRecordingsPerSession,
        maxAudioSeconds: config.maxAudioSeconds,
        maxAudioBytes: config.maxAudioBytes,
      }}
      initialCapacity={capacity}
      initialTodaySession={todaySession}
      initialTodayAttempts={todayAttempts}
      initialTodaySummary={todaySummary}
    />
  );
}

interface ScenarioPracticePageProps {
  params: Promise<{ scenarioId: string }>;
}

export default async function ScenarioPracticePage({
  params,
}: ScenarioPracticePageProps) {
  const { scenarioId } = await params;
  const scenario = getScenarioById(scenarioId);

  if (!scenario) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="mb-5">
        <Link
          href="/practice"
          className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-slate-950"
        >
          <ArrowLeft className="h-4 w-4" />
          Semua Skenario
        </Link>
      </div>

      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        }
      >
        <ScenarioPracticeLoader scenario={scenario} />
      </Suspense>
    </div>
  );
}
