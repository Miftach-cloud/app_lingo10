"use client";

import { useState } from "react";
import { ArrowLeft, Loader2, Send, Sparkles } from "lucide-react";

interface TranscriptEditorProps {
  initialText: string;
  inputMode: "voice" | "text";
  isMockTranscript?: boolean;
  isSubmitting?: boolean;
  disabled?: boolean;
  canGoBackToRecorder?: boolean;
  onBackToRecorder?: () => void;
  onConfirmSubmit: (confirmedText: string) => Promise<void> | void;
}

export function TranscriptEditor({
  initialText,
  inputMode,
  isMockTranscript = false,
  isSubmitting = false,
  disabled = false,
  canGoBackToRecorder = false,
  onBackToRecorder,
  onConfirmSubmit,
}: TranscriptEditorProps) {
  const [text, setText] = useState(initialText);

  const trimmed = text.trim();
  const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
  const charCount = text.length;
  const isTooShort = trimmed.length < 5;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isTooShort || isSubmitting || disabled) return;
    await onConfirmSubmit(trimmed);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {inputMode === "voice"
              ? "Periksa & Konfirmasi Transkrip"
              : "Ketik Jawaban Interview-mu"}
          </h3>
          <p className="mt-0.5 text-sm text-slate-600">
            {inputMode === "voice"
              ? "Rapikan kata yang keliru terbaca sebelum meminta feedback AI. Evaluasi hanya membaca teks yang kamu konfirmasi."
              : "Tulis jawabanmu dalam bahasa Inggris seperti saat berbicara di interview (3–5 kalimat)."}
          </p>
        </div>

        {isMockTranscript && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
            <Sparkles className="h-3.5 w-3.5" />
            Transkrip Contoh (Mode Mock)
          </span>
        )}
      </div>

      <div className="mt-4">
        <label htmlFor="confirmed-transcript" className="sr-only">
          Teks jawaban bahasa Inggris
        </label>
        <textarea
          id="confirmed-transcript"
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={isSubmitting || disabled}
          maxLength={4000}
          placeholder="Example: In my final semester, I built a campus event web app with three teammates. I was responsible for..."
          className="w-full rounded-xl border border-slate-300 bg-slate-50/40 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none disabled:opacity-60"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            {wordCount} kata • {charCount}/4.000 karakter
          </span>
          {wordCount > 0 && wordCount < 15 && (
            <span className="font-medium text-amber-700">
              Tips: coba tambahkan peran spesifikmu & hasil proyek (target 40–100 kata).
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
        <button
          type="submit"
          disabled={isTooShort || isSubmitting || disabled}
          className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Menganalisis Jawaban...
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              Konfirmasi & Minta Feedback
            </>
          )}
        </button>

        {canGoBackToRecorder && onBackToRecorder && (
          <button
            type="button"
            onClick={onBackToRecorder}
            disabled={isSubmitting}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali ke Rekam Suara
          </button>
        )}
      </div>
    </form>
  );
}
