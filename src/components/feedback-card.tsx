import {
  BookmarkCheck,
  Languages,
  Lightbulb,
  MessageSquareMore,
  Sparkles,
} from "lucide-react";
import type { FeedbackPayload } from "@/lib/schemas";

interface FeedbackCardProps {
  feedback: FeedbackPayload;
  attemptNo: number;
  inputMode?: "voice" | "text";
  confirmedText?: string | null;
  isMock?: boolean;
  showAnswerExcerpt?: boolean;
}

export function FeedbackCard({
  feedback,
  attemptNo,
  inputMode,
  confirmedText,
  isMock = false,
  showAnswerExcerpt = false,
}: FeedbackCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            Feedback Percobaan #{attemptNo}
          </span>
          {inputMode && (
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              {inputMode === "voice" ? "Via Suara" : "Via Ketik"}
            </span>
          )}
        </div>

        {isMock && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
            <Sparkles className="h-3.5 w-3.5" />
            Output Contoh (Mode Mock)
          </span>
        )}
      </div>

      {showAnswerExcerpt && confirmedText && (
        <div className="mt-4 rounded-xl bg-slate-50 p-3.5">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
            Jawaban Kamu
          </p>
          <p className="mt-1 text-sm leading-relaxed text-slate-700">
            “{confirmedText}”
          </p>
        </div>
      )}

      <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
        {/* 1. Language Correction */}
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-indigo-800 uppercase">
            <Languages className="h-4 w-4 text-indigo-600" />
            Koreksi Bahasa
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-800">
            {feedback.languageCorrection}
          </p>
        </div>

        {/* 2. Content Suggestion */}
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-emerald-800 uppercase">
            <Lightbulb className="h-4 w-4 text-emerald-600" />
            Saran Isi & Peran
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-800">
            {feedback.contentSuggestion}
          </p>
        </div>

        {/* 3. Follow-Up Question */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-700 uppercase">
            <MessageSquareMore className="h-4 w-4 text-slate-600" />
            Pertanyaan Lanjutan Recruiter
          </div>
          <p className="mt-2 text-sm font-medium leading-relaxed text-slate-900">
            “{feedback.followUpQuestion}”
          </p>
        </div>

        {/* 4. Review Phrase */}
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-amber-900 uppercase">
            <BookmarkCheck className="h-4 w-4 text-amber-700" />
            Frasa untuk Dicoba Ulang
          </div>
          <p className="mt-2 font-mono text-sm font-semibold text-amber-950">
            {feedback.reviewPhrase}
          </p>
        </div>
      </div>
    </div>
  );
}
