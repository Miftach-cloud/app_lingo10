import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { AlertCircle, ShieldCheck } from "lucide-react";
import { HistoryList, type HistorySessionItem } from "@/components/history-list";
import { formatQuotaDateIndonesian, getQuotaDateWib } from "@/lib/quota";
import type { PracticeAttemptRow, PracticeSessionRow } from "@/lib/schemas";
import { getServerAuthContext } from "@/lib/supabase/server";

async function HistoryContent() {
  await connection();
  const auth = await getServerAuthContext();

  if (!auth.configured) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-xs">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div className="space-y-2 text-sm text-slate-700">
            <p className="font-bold text-slate-900">
              Riwayat Membutuhkan Konfigurasi Supabase
            </p>
            <p>
              Isi{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                NEXT_PUBLIC_SUPABASE_URL
              </code>{" "}
              dan{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
              </code>{" "}
              di <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">.env.local</code>{" "}
              untuk menyimpan dan melihat riwayat latihanmu.
            </p>
            <div className="pt-1">
              <Link
                href="/practice"
                className="text-sm font-semibold text-indigo-600 hover:underline"
              >
                Kembali ke halaman Latihan →
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!auth.user) {
    redirect("/login?next=/history");
  }

  const todayQuotaDate = getQuotaDateWib();

  const { data: rows, error } = await auth.supabase
    .from("practice_sessions")
    .select(
      "id, user_id, scenario_id, quota_date, status, started_at, completed_at, created_at, updated_at, practice_attempts(*)",
    )
    .eq("user_id", auth.user.id)
    .is("deleted_at", null)
    .order("started_at", { ascending: false })
    .limit(30);

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
        Gagal memuat riwayat latihan. Pastikan migration SQL di{" "}
        <code className="rounded bg-rose-100 px-1 py-0.5 text-xs">
          supabase/migrations/202611300001_init_lingo10.sql
        </code>{" "}
        sudah dijalankan di proyek Supabase kamu.
      </div>
    );
  }

  const items: HistorySessionItem[] = (rows ?? []).map((row) => {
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
      quotaDateLabel: formatQuotaDateIndonesian(session.quota_date),
      isToday: session.quota_date === todayQuotaDate,
    };
  });

  return <HistoryList initialItems={items} />;
}

export default function HistoryPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
            Riwayat Latihan
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Tinjau kembali transkrip jawaban dan feedback AI dari sesi-sesi sebelumnya.
          </p>
        </div>
      </div>

      <div className="mb-6 flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600 shadow-xs">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <p>
          <strong>Privasi riwayat:</strong> Hanya teks transkrip dan feedback milik akunmu yang
          disimpan (file audio tidak pernah disimpan). Kamu bisa menghapus riwayat sesi kapan saja
          dengan tombol <strong>Hapus</strong>.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        }
      >
        <HistoryContent />
      </Suspense>
    </div>
  );
}
