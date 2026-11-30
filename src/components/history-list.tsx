"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { getScenarioById } from "@/content/scenarios";
import { FeedbackCard } from "@/components/feedback-card";
import type { PracticeAttemptRow, PracticeSessionRow } from "@/lib/schemas";

export interface HistorySessionItem {
  session: PracticeSessionRow;
  attempts: PracticeAttemptRow[];
  quotaDateLabel: string;
  isToday: boolean;
}

interface HistoryListProps {
  initialItems: HistorySessionItem[];
}

export function HistoryList({ initialItems }: HistoryListProps) {
  const [items, setItems] = useState<HistorySessionItem[]>(initialItems);
  const [expandedId, setExpandedId] = useState<string | null>(
    initialItems[0]?.session.id ?? null,
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDelete = async (sessionId: string) => {
    if (deletingId) return;
    setErrorMsg(null);
    setDeletingId(sessionId);

    try {
      const response = await fetch(`/api/sessions/${sessionId}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        setErrorMsg(data.error ?? "Gagal menghapus riwayat sesi.");
        return;
      }

      setItems((prev) => prev.filter((item) => item.session.id !== sessionId));
      setConfirmDeleteId(null);
      if (expandedId === sessionId) {
        setExpandedId(null);
      }
    } catch {
      setErrorMsg("Koneksi terputus saat menghapus riwayat. Coba lagi.");
    } finally {
      setDeletingId(null);
    }
  };

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <p className="text-base font-bold text-slate-900">
          Belum Ada Riwayat Simulasi
        </p>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
          Mulai satu sesi simulasi AI untuk melihat transkrip jawaban dan feedback yang tersimpan di
          sini.
        </p>
        <Link
          href="/practice/project-story"
          className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          Mulai Simulasi Cerita Proyek
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
        >
          {errorMsg}
        </div>
      )}

      {items.map(({ session, attempts, quotaDateLabel, isToday }) => {
        const scenario = getScenarioById(session.scenario_id);
        const isExpanded = expandedId === session.id;
        const completedCount = attempts.filter((a) => a.feedback !== null).length;
        const hasMock = attempts.some((a) => a.is_mock);

        return (
          <article
            key={session.id}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
          >
            <div className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-slate-900">
                      {scenario?.titleId ?? session.scenario_id}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        session.status === "completed"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-indigo-50 text-indigo-700"
                      }`}
                    >
                      {session.status === "completed" ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Selesai
                        </>
                      ) : (
                        <>
                          <Clock className="h-3.5 w-3.5" />
                          Berlangsung
                        </>
                      )}
                    </span>
                    {hasMock && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                        <Sparkles className="h-3 w-3" />
                        Mock
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {quotaDateLabel} WIB
                    </span>
                    <span>•</span>
                    <span>
                      {completedCount} feedback tersimpan ({attempts.length} percobaan)
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isToday && session.status === "in_progress" && (
                    <Link
                      href={`/practice/${session.scenario_id}`}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                    >
                      Lanjutkan
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(isExpanded ? null : session.id)
                    }
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    {isExpanded ? (
                      <>
                        Tutup
                        <ChevronUp className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        Detail
                        <ChevronDown className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>

                  {confirmDeleteId === session.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === session.id}
                        onClick={() => handleDelete(session.id)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-50"
                      >
                        {deletingId === session.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          "Ya, Hapus"
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === session.id}
                        onClick={() => setConfirmDeleteId(null)}
                        className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(session.id)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                      title="Hapus transkrip dan feedback sesi ini"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Hapus</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {isExpanded && (
              <div className="space-y-4 border-t border-slate-100 bg-slate-50/70 p-5">
                {attempts.length === 0 ? (
                  <p className="text-sm text-slate-600">
                    Belum ada percobaan jawaban yang selesai di sesi ini.
                  </p>
                ) : (
                  attempts.map((attempt) =>
                    attempt.feedback ? (
                      <FeedbackCard
                        key={attempt.id}
                        feedback={attempt.feedback}
                        attemptNo={attempt.attempt_no}
                        inputMode={attempt.input_mode}
                        confirmedText={
                          attempt.confirmed_text ?? attempt.transcript_text
                        }
                        isMock={attempt.is_mock}
                        showAnswerExcerpt
                      />
                    ) : (
                      <div
                        key={attempt.id}
                        className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700"
                      >
                        <p className="text-xs font-semibold text-slate-500 uppercase">
                          Percobaan #{attempt.attempt_no} • Status:{" "}
                          {attempt.processing_status}
                        </p>
                        {(attempt.confirmed_text || attempt.transcript_text) && (
                          <p className="mt-1.5 text-slate-800">
                            “{attempt.confirmed_text ?? attempt.transcript_text}”
                          </p>
                        )}
                      </div>
                    ),
                  )
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
