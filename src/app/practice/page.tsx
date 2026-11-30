import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Sparkles,
} from "lucide-react";
import { getScenarioById, SCENARIOS } from "@/content/scenarios";
import { getServerConfig } from "@/lib/config";
import {
  fetchGlobalAiCapacity,
  formatQuotaDateIndonesian,
  getQuotaDateWib,
} from "@/lib/quota";
import { getServerAuthContext } from "@/lib/supabase/server";

async function PracticeQuotaBanner() {
  await connection();
  const auth = await getServerAuthContext();
  const config = getServerConfig();
  const quotaDate = getQuotaDateWib();
  const quotaDateLabel = formatQuotaDateIndonesian(quotaDate);

  if (!auth.configured) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-950">
        <p className="font-semibold">
          Mode Pratinjau Lokal (Supabase belum diisi di .env.local)
        </p>
        <p className="mt-1 text-amber-900">
          Kamu sudah bisa langsung mencoba mode <strong>Latihan Mandiri</strong> (pertanyaan,
          audio, rubrik, contoh jawaban, dan rekam suara lokal) di semua skenario. Isi konfigurasi
          Supabase untuk mengaktifkan login & Simulasi AI.
        </p>
      </div>
    );
  }

  const capacity = await fetchGlobalAiCapacity(auth.supabase, quotaDate);

  let todaySession: {
    id: string;
    scenario_id: string;
    status: "in_progress" | "completed";
  } | null = null;

  if (auth.user) {
    const { data } = await auth.supabase
      .from("practice_sessions")
      .select("id, scenario_id, status")
      .eq("user_id", auth.user.id)
      .eq("quota_date", quotaDate)
      .is("deleted_at", null)
      .maybeSingle();

    if (data) {
      todaySession = data as {
        id: string;
        scenario_id: string;
        status: "in_progress" | "completed";
      };
    }
  }

  const activeScenario = todaySession
    ? getScenarioById(todaySession.scenario_id)
    : undefined;

  return (
    <div className="space-y-3">
      {!capacity.available && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">
              Kapasitas AI global hari ini ({quotaDateLabel} WIB) sedang habis
            </p>
            <p className="mt-1 text-amber-900">
              Semua skenario tetap bisa kamu pakai lewat mode <strong>Latihan Mandiri</strong> tanpa
              batasan kuota. Kapasitas AI direset setiap pukul 00:00 WIB.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3 sm:p-5">
        <div className="flex items-start gap-3">
          <Calendar className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Tanggal Kuota (WIB)
            </p>
            <p className="mt-0.5 text-sm font-bold text-slate-900">
              {quotaDateLabel}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Jatah Harian Akunmu
            </p>
            {!auth.user ? (
              <p className="mt-0.5 text-sm text-slate-700">
                <Link
                  href="/login?next=/practice"
                  className="font-bold text-indigo-600 hover:underline"
                >
                  Masuk
                </Link>{" "}
                untuk 1 simulasi AI/hari
              </p>
            ) : !todaySession ? (
              <p className="mt-0.5 text-sm font-bold text-emerald-700">
                1 sesi gratis tersedia
              </p>
            ) : todaySession.status === "completed" ? (
              <p className="mt-0.5 text-sm font-semibold text-slate-700">
                Selesai ({activeScenario?.titleId ?? todaySession.scenario_id})
              </p>
            ) : (
              <p className="mt-0.5 text-sm font-bold text-indigo-700">
                <Link
                  href={`/practice/${todaySession.scenario_id}`}
                  className="hover:underline"
                >
                  Lanjutkan: {activeScenario?.titleId ?? todaySession.scenario_id} →
                </Link>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-start gap-3">
          <CheckCircle2
            className={`mt-0.5 h-5 w-5 shrink-0 ${
              capacity.available ? "text-emerald-600" : "text-amber-600"
            }`}
          />
          <div>
            <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Kapasitas AI Global
            </p>
            <p className="mt-0.5 text-sm font-bold text-slate-900">
              {capacity.remaining} / {capacity.limit} panggilan tersisa
              {config.aiMode === "mock" && (
                <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                  MOCK
                </span>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PracticeHubPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
          Pilih Skenario Latihan
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Mulai simulasi AI untuk mendapatkan transkrip dan feedback personal, atau pilih mode{" "}
          <strong>Latihan Mandiri</strong> kapan saja tanpa memakai kuota.
        </p>
      </div>

      <div className="mt-6">
        <Suspense
          fallback={
            <div className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          }
        >
          <PracticeQuotaBanner />
        </Suspense>
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-3">
        {SCENARIOS.map((scenario) => (
          <article
            key={scenario.id}
            className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition ${
              scenario.aiEnabled
                ? "border-indigo-200 ring-1 ring-indigo-100"
                : "border-slate-200"
            }`}
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    scenario.aiEnabled
                      ? "bg-indigo-50 text-indigo-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {scenario.badgeText}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  ≤ {scenario.targetDurationSeconds}d
                </span>
              </div>

              <h2 className="mt-4 text-lg font-bold text-slate-950">
                {scenario.titleId}
              </h2>
              <p className="text-xs font-medium text-slate-500">
                {scenario.titleEn}
              </p>

              <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs font-medium leading-relaxed text-slate-800">
                “{scenario.openingQuestion}”
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                {scenario.shortDescriptionId}
              </p>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100">
              <Link
                href={`/practice/${scenario.id}`}
                className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                  scenario.aiEnabled
                    ? "bg-indigo-600 text-white hover:bg-indigo-700"
                    : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                {scenario.aiEnabled ? (
                  <>
                    Mulai Simulasi / Mandiri
                    <ArrowRight className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    <BookOpen className="h-4 w-4" />
                    Buka Latihan Mandiri
                  </>
                )}
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
