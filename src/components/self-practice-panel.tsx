"use client";

import { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Sparkles,
} from "lucide-react";
import type { Scenario } from "@/content/scenarios";
import { AudioRecorder } from "@/components/audio-recorder";

interface SelfPracticePanelProps {
  scenario: Scenario;
}

export function SelfPracticePanel({ scenario }: SelfPracticePanelProps) {
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [showSample, setShowSample] = useState(false);

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 text-sm text-emerald-900">
        <p className="font-semibold">Mode Latihan Mandiri — Selalu Tersedia</p>
        <p className="mt-1 text-emerald-800">
          Berlatih kapan saja tanpa memakai kuota AI. Dengarkan pertanyaan, cek rubrik STAR,
          latihan rekam lokal untuk mendengarkan suaramu sendiri, lalu bandingkan dengan contoh jawaban.
        </p>
      </div>

      {/* Local-only voice rehearsal */}
      <AudioRecorder
        maxSeconds={scenario.targetDurationSeconds}
        localOnly
      />

      {/* Interactive Rubric Checklist */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Rubrik Penilaian Mandiri
            </h3>
            <p className="mt-0.5 text-sm text-slate-600">
              Centang poin yang sudah berhasil kamu sebutkan dalam jawabanmu.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {checkedIds.length} / {scenario.rubric.length} terpenuhi
          </span>
        </div>

        <ul className="mt-4 space-y-2.5">
          {scenario.rubric.map((item) => {
            const isChecked = checkedIds.includes(item.id);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => toggleCheck(item.id)}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                    isChecked
                      ? "border-emerald-300 bg-emerald-50/60"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  {isChecked ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-300" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">
                      {item.label}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                    <p className="mt-1.5 font-mono text-xs text-indigo-700">
                      Contoh: “{item.exampleMarker}”
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Useful Phrases */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-600" />
          <h3 className="text-base font-semibold text-slate-900">
            Frasa Pembuka yang Bisa Dipakai
          </h3>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {scenario.usefulPhrases.map((entry) => (
            <div
              key={entry.phrase}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
            >
              <p className="font-mono text-sm font-semibold text-slate-900">
                {entry.phrase}
              </p>
              <p className="mt-1 text-xs text-slate-600">{entry.meaningId}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Collapsible Sample Answer */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <button
          type="button"
          onClick={() => setShowSample((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-indigo-600" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Contoh Jawaban Kuat (45–60 detik)
              </h3>
              <p className="text-xs text-slate-600">
                Buka setelah kamu mencoba menjawab sendiri terlebih dahulu.
              </p>
            </div>
          </div>
          {showSample ? (
            <ChevronUp className="h-5 w-5 shrink-0 text-slate-500" />
          ) : (
            <ChevronDown className="h-5 w-5 shrink-0 text-slate-500" />
          )}
        </button>

        {showSample && (
          <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
            <blockquote className="rounded-xl border-l-4 border-indigo-500 bg-indigo-50/40 p-4 text-sm leading-relaxed text-slate-800">
              “{scenario.sampleAnswer}”
            </blockquote>

            <div>
              <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Kenapa jawaban ini efektif?
              </p>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                {scenario.sampleAnswerNotesId.map((note) => (
                  <li key={note} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
