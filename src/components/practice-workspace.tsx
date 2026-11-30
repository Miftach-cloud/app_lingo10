"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  Clock,
  Flag,
  History,
  Keyboard,
  Loader2,
  Lock,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { getScenarioById, type Scenario } from "@/content/scenarios";
import { AudioRecorder } from "@/components/audio-recorder";
import { FeedbackCard } from "@/components/feedback-card";
import { PromptAudioPlayer } from "@/components/prompt-audio-player";
import { SelfPracticePanel } from "@/components/self-practice-panel";
import { TranscriptEditor } from "@/components/transcript-editor";
import type {
  FeedbackPayload,
  GlobalCapacityStatus,
  PracticeAttemptRow,
  PracticeSessionRow,
  SessionSummary,
} from "@/lib/schemas";

interface PracticeWorkspaceProps {
  scenario: Scenario;
  hasStaticAudio: boolean;
  supabaseConfigured: boolean;
  isAuthenticated: boolean;
  quotaDateLabel: string;
  aiMode: "mock" | "live";
  limits: {
    maxRecordingsPerSession: number;
    maxAudioSeconds: number;
    maxAudioBytes: number;
  };
  initialCapacity: GlobalCapacityStatus;
  initialTodaySession: PracticeSessionRow | null;
  initialTodayAttempts: PracticeAttemptRow[];
  initialTodaySummary: SessionSummary | null;
}

type ActiveTab = "ai" | "self";
type SimulationStep = "ready" | "record" | "review" | "feedback" | "summary";

function deriveInitialState(
  scenarioId: string,
  session: PracticeSessionRow | null,
  attempts: PracticeAttemptRow[],
): {
  step: SimulationStep;
  attemptNo: number;
  draftText: string;
  inputMode: "voice" | "text";
  isMockTranscript: boolean;
  activeFeedback: FeedbackPayload | null;
  activeFeedbackIsMock: boolean;
} {
  if (!session || session.scenario_id !== scenarioId) {
    return {
      step: "ready",
      attemptNo: 1,
      draftText: "",
      inputMode: "voice",
      isMockTranscript: false,
      activeFeedback: null,
      activeFeedbackIsMock: false,
    };
  }

  if (session.status === "completed") {
    return {
      step: "summary",
      attemptNo: Math.max(1, attempts.length),
      draftText: "",
      inputMode: "voice",
      isMockTranscript: false,
      activeFeedback: null,
      activeFeedbackIsMock: false,
    };
  }

  const sorted = [...attempts].sort((a, b) => a.attempt_no - b.attempt_no);
  const latest = sorted[sorted.length - 1];

  if (!latest) {
    return {
      step: "record",
      attemptNo: 1,
      draftText: "",
      inputMode: "voice",
      isMockTranscript: false,
      activeFeedback: null,
      activeFeedbackIsMock: false,
    };
  }

  if (latest.feedback) {
    return {
      step: "feedback",
      attemptNo: latest.attempt_no,
      draftText: latest.confirmed_text ?? latest.transcript_text ?? "",
      inputMode: latest.input_mode,
      isMockTranscript: latest.is_mock,
      activeFeedback: latest.feedback,
      activeFeedbackIsMock: latest.is_mock,
    };
  }

  if (latest.processing_status === "transcribed" && latest.transcript_text) {
    return {
      step: "review",
      attemptNo: latest.attempt_no,
      draftText: latest.transcript_text,
      inputMode: "voice",
      isMockTranscript: latest.is_mock,
      activeFeedback: null,
      activeFeedbackIsMock: false,
    };
  }

  return {
    step: "record",
    attemptNo: latest.attempt_no,
    draftText: latest.confirmed_text ?? latest.transcript_text ?? "",
    inputMode: latest.input_mode,
    isMockTranscript: latest.is_mock,
    activeFeedback: null,
    activeFeedbackIsMock: false,
  };
}

export function PracticeWorkspace({
  scenario,
  hasStaticAudio,
  supabaseConfigured,
  isAuthenticated,
  quotaDateLabel,
  aiMode,
  limits,
  initialCapacity,
  initialTodaySession,
  initialTodayAttempts,
  initialTodaySummary,
}: PracticeWorkspaceProps) {
  const defaultTab: ActiveTab = scenario.aiEnabled ? "ai" : "self";
  const [activeTab, setActiveTab] = useState<ActiveTab>(defaultTab);

  const [session, setSession] = useState<PracticeSessionRow | null>(
    initialTodaySession,
  );
  const [attempts, setAttempts] = useState<PracticeAttemptRow[]>(
    initialTodayAttempts,
  );
  const [summary, setSummary] = useState<SessionSummary | null>(
    initialTodaySummary,
  );
  const [capacity, setCapacity] =
    useState<GlobalCapacityStatus>(initialCapacity);

  const initialDerived = useMemo(
    () => deriveInitialState(scenario.id, initialTodaySession, initialTodayAttempts),
    [scenario.id, initialTodaySession, initialTodayAttempts],
  );

  const [step, setStep] = useState<SimulationStep>(initialDerived.step);
  const [currentAttemptNo, setCurrentAttemptNo] = useState<number>(
    initialDerived.attemptNo,
  );
  const [draftText, setDraftText] = useState<string>(initialDerived.draftText);
  const [inputMode, setInputMode] = useState<"voice" | "text">(
    initialDerived.inputMode,
  );
  const [isMockTranscript, setIsMockTranscript] = useState<boolean>(
    initialDerived.isMockTranscript,
  );
  const [activeFeedback, setActiveFeedback] = useState<FeedbackPayload | null>(
    initialDerived.activeFeedback,
  );
  const [activeFeedbackIsMock, setActiveFeedbackIsMock] = useState<boolean>(
    initialDerived.activeFeedbackIsMock,
  );
  const [editorSeed, setEditorSeed] = useState<number>(0);

  const [isStartingSession, setIsStartingSession] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isGeneratingFeedback, setIsGeneratingFeedback] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);

  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    allowTypingFallback?: boolean;
    suggestSelfPractice?: boolean;
  } | null>(null);

  const isSessionForOtherScenario = Boolean(
    session && session.scenario_id !== scenario.id,
  );
  const otherScenario = isSessionForOtherScenario
    ? getScenarioById(session!.scenario_id)
    : undefined;

  const previousCompletedAttempt = useMemo(() => {
    const completed = attempts
      .filter((a) => a.feedback !== null && a.attempt_no < currentAttemptNo)
      .sort((a, b) => a.attempt_no - b.attempt_no);
    return completed[completed.length - 1] ?? null;
  }, [attempts, currentAttemptNo]);

  const upsertAttempt = (updated: PracticeAttemptRow | null | undefined) => {
    if (!updated) return;
    setAttempts((prev) => {
      const others = prev.filter((item) => item.attempt_no !== updated.attempt_no);
      return [...others, updated].sort((a, b) => a.attempt_no - b.attempt_no);
    });
  };

  const handleStartOrResumeSession = async () => {
    if (isStartingSession) return;
    setErrorBanner(null);
    setIsStartingSession(true);

    try {
      const response = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenarioId: scenario.id }),
      });

      const data = await response.json();

      if (data.capacity) {
        setCapacity(data.capacity);
      }

      if (!response.ok) {
        setErrorBanner({
          message:
            data.error ?? "Gagal memulai sesi simulasi AI. Coba lagi sebentar.",
          suggestSelfPractice:
            data.code === "GLOBAL_CAPACITY_EXHAUSTED" ||
            data.code === "DAILY_QUOTA_USED",
        });
        return;
      }

      const returnedSession = data.session as PracticeSessionRow;
      const returnedAttempts = (data.attempts ?? []) as PracticeAttemptRow[];
      setSession(returnedSession);
      setAttempts(returnedAttempts);
      if (data.summary) {
        setSummary(data.summary as SessionSummary);
      }

      if (data.scenarioMismatch) {
        return;
      }

      const derived = deriveInitialState(
        scenario.id,
        returnedSession,
        returnedAttempts,
      );
      setStep(derived.step === "ready" ? "record" : derived.step);
      setCurrentAttemptNo(derived.attemptNo);
      setDraftText(derived.draftText);
      setInputMode(derived.inputMode);
      setIsMockTranscript(derived.isMockTranscript);
      setActiveFeedback(derived.activeFeedback);
      setActiveFeedbackIsMock(derived.activeFeedbackIsMock);
      setEditorSeed((n) => n + 1);
    } catch {
      setErrorBanner({
        message:
          "Koneksi terputus saat memulai sesi. Periksa internetmu atau pakai mode Latihan Mandiri.",
        suggestSelfPractice: true,
      });
    } finally {
      setIsStartingSession(false);
    }
  };

  const handleTranscribeAudio = async (payload: {
    file: File;
    durationSeconds: number;
    mimeType: string;
  }) => {
    if (!session || isTranscribing) return;

    setErrorBanner(null);
    setIsTranscribing(true);

    try {
      const formData = new FormData();
      formData.append("audio", payload.file);
      formData.append("attemptNo", String(currentAttemptNo));
      formData.append("durationSeconds", String(payload.durationSeconds));

      const response = await fetch(`/api/sessions/${session.id}/transcribe`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.code === "GLOBAL_CAPACITY_EXHAUSTED") {
          setCapacity((prev) => ({ ...prev, remaining: 0, available: false }));
        }
        setErrorBanner({
          message:
            data.error ??
            "Gagal mentranskripsikan audio. Kamu bisa langsung mengetik jawabanmu.",
          allowTypingFallback: Boolean(data.allowTypingFallback ?? true),
          suggestSelfPractice: data.code === "GLOBAL_CAPACITY_EXHAUSTED",
        });
        return;
      }

      upsertAttempt(data.attempt as PracticeAttemptRow | null);
      if (typeof data.remainingCapacity === "number") {
        setCapacity((prev) => ({
          ...prev,
          remaining: data.remainingCapacity,
          available: data.remainingCapacity > 0,
        }));
      }

      setDraftText(data.transcript ?? "");
      setInputMode("voice");
      setIsMockTranscript(Boolean(data.isMock));
      setEditorSeed((n) => n + 1);
      setStep("review");
    } catch {
      setErrorBanner({
        message:
          "Koneksi terputus saat mengirim audio. Agar tidak mengirim panggilan AI ganda, kamu bisa lanjut mengetik jawabanmu di bawah.",
        allowTypingFallback: true,
      });
    } finally {
      setIsTranscribing(false);
    }
  };

  const switchToTypingEditor = () => {
    setErrorBanner(null);
    setInputMode("text");
    setIsMockTranscript(false);
    setEditorSeed((n) => n + 1);
    setStep("review");
  };

  const handleConfirmFeedback = async (confirmedText: string) => {
    if (!session || isGeneratingFeedback) return;

    setErrorBanner(null);
    setIsGeneratingFeedback(true);

    try {
      const response = await fetch(`/api/sessions/${session.id}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attemptNo: currentAttemptNo,
          answerText: confirmedText,
          inputMode,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.code === "GLOBAL_CAPACITY_EXHAUSTED") {
          setCapacity((prev) => ({ ...prev, remaining: 0, available: false }));
        }
        setErrorBanner({
          message:
            data.error ??
            "Gagal mendapatkan feedback AI. Kamu tetap bisa membandingkan jawabanmu dengan rubrik di Latihan Mandiri.",
          suggestSelfPractice: true,
        });
        return;
      }

      upsertAttempt(data.attempt as PracticeAttemptRow | null);
      if (typeof data.remainingCapacity === "number") {
        setCapacity((prev) => ({
          ...prev,
          remaining: data.remainingCapacity,
          available: data.remainingCapacity > 0,
        }));
      }

      setDraftText(confirmedText);
      setActiveFeedback(data.feedback as FeedbackPayload);
      setActiveFeedbackIsMock(Boolean(data.isMock));
      setStep("feedback");
    } catch {
      setErrorBanner({
        message:
          "Koneksi terputus saat menunggu feedback. Jangan khawatir — coba muat ulang sesi ini atau buka mode Latihan Mandiri.",
        suggestSelfPractice: true,
      });
    } finally {
      setIsGeneratingFeedback(false);
    }
  };

  const handleStartRetryAttempt = () => {
    if (currentAttemptNo >= limits.maxRecordingsPerSession) return;
    setErrorBanner(null);
    setCurrentAttemptNo((prev) => prev + 1);
    setDraftText("");
    setInputMode("voice");
    setIsMockTranscript(false);
    setActiveFeedback(null);
    setActiveFeedbackIsMock(false);
    setEditorSeed((n) => n + 1);
    setStep("record");
  };

  const handleCompleteSession = async () => {
    if (!session || isCompleting) return;
    setErrorBanner(null);
    setIsCompleting(true);

    try {
      const response = await fetch(`/api/sessions/${session.id}/complete`, {
        method: "POST",
      });
      const data = await response.json();

      if (!response.ok) {
        setErrorBanner({
          message: data.error ?? "Gagal menyelesaikan sesi.",
        });
        return;
      }

      setSession(data.session as PracticeSessionRow);
      setAttempts((data.attempts ?? []) as PracticeAttemptRow[]);
      setSummary(data.summary as SessionSummary);
      setStep("summary");
    } catch {
      setErrorBanner({
        message: "Koneksi terputus saat menyelesaikan sesi. Coba tekan sekali lagi.",
      });
    } finally {
      setIsCompleting(false);
    }
  };

  const stepIndex =
    step === "ready"
      ? 0
      : step === "record"
        ? 1
        : step === "review"
          ? 2
          : step === "feedback"
            ? 3
            : 4;

  const canRetry = currentAttemptNo < limits.maxRecordingsPerSession;
  const completedAttemptsCount = attempts.filter((a) => a.feedback !== null).length;

  return (
    <div className="space-y-6">
      {/* Interview Question Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              {scenario.titleId}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              <Clock className="h-3.5 w-3.5" />
              Target ≤ {scenario.targetDurationSeconds} detik
            </span>
          </div>

          {aiMode === "mock" && scenario.aiEnabled && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
              <Sparkles className="h-3.5 w-3.5" />
              Server Mode Mock
            </span>
          )}
        </div>

        <h1 className="mt-4 text-xl font-bold leading-snug text-slate-900 sm:text-2xl">
          “{scenario.openingQuestion}”
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {scenario.openingQuestionHintId}
        </p>

        <div className="mt-4">
          <PromptAudioPlayer
            text={scenario.openingQuestion}
            audioFile={scenario.audioFile}
            hasStaticAudio={hasStaticAudio}
          />
        </div>
      </section>

      {/* Mode Switcher */}
      <div
        role="tablist"
        aria-label="Mode latihan"
        className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "ai"}
          onClick={() => setActiveTab("ai")}
          className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
            activeTab === "ai"
              ? "bg-indigo-600 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <Sparkles className="h-4 w-4" />
          Simulasi AI
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "self"}
          onClick={() => setActiveTab("self")}
          className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition ${
            activeTab === "self"
              ? "bg-emerald-600 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          Latihan Mandiri
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === "self" ? (
        <SelfPracticePanel scenario={scenario} />
      ) : (
        <div className="space-y-5">
          {/* Global Capacity Exhausted Warning BEFORE starting */}
          {!capacity.available && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                <div className="space-y-2">
                  <p className="font-semibold">
                    Kapasitas AI global hari ini ({quotaDateLabel}) sedang habis
                  </p>
                  <p className="text-amber-900">
                    Batas harian beta ({capacity.limit} panggilan AI) telah tercapai dan akan
                    direset pukul 00:00 WIB. Kamu tetap bisa melatih skenario ini lewat mode{" "}
                    <strong>Latihan Mandiri</strong> sekarang juga.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab("self")}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-900"
                  >
                    Buka Latihan Mandiri
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Scenario not yet enabled for AI simulation */}
          {!scenario.aiEnabled ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
              <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                Tahap MVP Beta
              </span>
              <h2 className="mt-3 text-lg font-bold text-slate-900">
                Simulasi AI untuk “{scenario.titleId}” Segera Hadir
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
                Di versi beta awal, simulasi AI difokuskan pada skenario{" "}
                <strong>Cerita Proyek</strong> dulu. Kamu bisa langsung melatih skenario ini di
                mode Latihan Mandiri atau coba Simulasi AI Cerita Proyek.
              </p>
              <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setActiveTab("self")}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
                >
                  Mulai Latihan Mandiri
                </button>
                <Link
                  href="/practice/project-story"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                >
                  Coba Simulasi AI Cerita Proyek
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ) : !supabaseConfigured ? (
            <div className="rounded-2xl border border-amber-200 bg-white p-6 shadow-xs">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div className="space-y-2 text-sm text-slate-700">
                  <h2 className="text-base font-bold text-slate-900">
                    Supabase Belum Dikonfigurasi di .env.local
                  </h2>
                  <p>
                    Untuk mencoba alur Simulasi AI lengkap (login, kuota harian WIB, transkrip,
                    feedback, dan riwayat), isi{" "}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                      NEXT_PUBLIC_SUPABASE_URL
                    </code>{" "}
                    dan{" "}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
                    </code>{" "}
                    lalu jalankan migration SQL di{" "}
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
                      supabase/migrations/
                    </code>
                    .
                  </p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab("self")}
                      className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                    >
                      Gunakan Latihan Mandiri Sekarang
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : !isAuthenticated ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-slate-900">
                Masuk untuk Memulai Simulasi AI
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
                Akun digunakan untuk menjaga jatah 1 simulasi AI gratis per hari (WIB) dan menyimpan
                riwayat latihanmu secara privat.
              </p>
              <div className="mt-5 flex flex-col justify-center gap-2.5 sm:flex-row">
                <Link
                  href={`/login?next=/practice/${scenario.id}`}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  Masuk dengan Email
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveTab("self")}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Pakai Latihan Mandiri Dulu
                </button>
              </div>
            </div>
          ) : isSessionForOtherScenario ? (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5 text-sm text-indigo-950">
              <p className="font-semibold">
                Sesi AI hari ini ({quotaDateLabel}) sudah aktif di skenario{" "}
                “{otherScenario?.titleId ?? session?.scenario_id}”
              </p>
              <p className="mt-1 text-indigo-900">
                Setiap akun mendapat 1 simulasi AI per hari (WIB). Kamu bisa melanjutkan sesi
                tersebut atau melatih skenario ini di mode Latihan Mandiri.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link
                  href={`/practice/${session?.scenario_id}`}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
                >
                  Lanjutkan Sesi Hari Ini
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setActiveTab("self")}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-indigo-300 bg-white px-4 py-2 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-50"
                >
                  Latihan Mandiri Skenario Ini
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Stepper Bar (shown once session started) */}
              {step !== "ready" && (
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-600">
                    <span>
                      Percobaan {Math.min(currentAttemptNo, limits.maxRecordingsPerSession)} dari{" "}
                      {limits.maxRecordingsPerSession}
                    </span>
                    <span>Tanggal kuota: {quotaDateLabel} WIB</span>
                  </div>
                  <ol className="mt-2.5 grid grid-cols-4 gap-1.5">
                    {[
                      { num: 1, label: "Jawab" },
                      { num: 2, label: "Transkrip" },
                      { num: 3, label: "Feedback" },
                      { num: 4, label: "Ringkasan" },
                    ].map((item) => {
                      const active = stepIndex === item.num;
                      const done = stepIndex > item.num;
                      return (
                        <li
                          key={item.num}
                          className={`rounded-lg px-2 py-1.5 text-center text-xs font-semibold ${
                            active
                              ? "bg-indigo-600 text-white"
                              : done
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {item.num}. {item.label}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {/* Error / Recovery Banner */}
              {errorBanner && (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                    <div className="space-y-3">
                      <p className="leading-relaxed">{errorBanner.message}</p>
                      <div className="flex flex-wrap gap-2">
                        {errorBanner.allowTypingFallback && step === "record" && (
                          <button
                            type="button"
                            onClick={switchToTypingEditor}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-800"
                          >
                            <Keyboard className="h-4 w-4" />
                            Lanjut dengan Mengetik
                          </button>
                        )}
                        {errorBanner.suggestSelfPractice && (
                          <button
                            type="button"
                            onClick={() => setActiveTab("self")}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-800 transition hover:bg-rose-100"
                          >
                            Buka Latihan Mandiri
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 0: Ready to Start */}
              {step === "ready" && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-bold text-slate-900">
                      Siap Memulai Simulasi Hari Ini?
                    </h2>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      Sisa kapasitas AI global: {capacity.remaining}/{capacity.limit} panggilan
                    </span>
                  </div>

                  <ul className="mt-4 space-y-2 text-sm text-slate-600">
                    <li>
                      • Kamu mendapat <strong>1 sesi simulasi gratis hari ini</strong> (reset 00:00
                      WIB), berisi hingga <strong>{limits.maxRecordingsPerSession}x percobaan</strong>{" "}
                      untuk jawab ulang berdasarkan feedback.
                    </li>
                    <li>
                      • Durasi rekaman maksimal <strong>{limits.maxAudioSeconds} detik</strong>. Jika
                      mikrofon bermasalah, kamu bisa mengetik jawaban kapan saja.
                    </li>
                    {aiMode === "mock" && (
                      <li className="text-amber-800">
                        • Saat ini server berjalan dalam <strong>Mode Contoh (Mock)</strong>:
                        transkrip dan feedback contoh ditampilkan untuk menguji seluruh alur tanpa
                        biaya API.
                      </li>
                    )}
                  </ul>

                  <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                    <button
                      type="button"
                      onClick={handleStartOrResumeSession}
                      disabled={isStartingSession || (!session && !capacity.available)}
                      className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isStartingSession ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Menyiapkan Sesi...
                        </>
                      ) : (
                        <>
                          Mulai Simulasi AI
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("self")}
                      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      Lihat Rubrik & Contoh Dulu
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 1: Record (or switch to type) */}
              {step === "record" && (
                <div className="space-y-4">
                  {/* Retry Coaching Prompt when on Attempt 2+ */}
                  {previousCompletedAttempt?.feedback && (
                    <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-sm text-indigo-950">
                      <p className="text-xs font-bold tracking-wide text-indigo-700 uppercase">
                        Fokus Perbaikan untuk Percobaan #{currentAttemptNo}
                      </p>
                      <p className="mt-1.5">
                        <strong>Coba pakai frasa:</strong>{" "}
                        <span className="font-mono font-semibold">
                          {previousCompletedAttempt.feedback.reviewPhrase}
                        </span>
                      </p>
                      <p className="mt-1 text-indigo-900">
                        <strong>Saran sebelumnya:</strong>{" "}
                        {previousCompletedAttempt.feedback.contentSuggestion}
                      </p>
                      <p className="mt-1 text-indigo-900">
                        <strong>Pertanyaan lanjutan yang bisa sekalian kamu jawab:</strong> “
                        {previousCompletedAttempt.feedback.followUpQuestion}”
                      </p>
                    </div>
                  )}

                  <AudioRecorder
                    key={`recorder-${currentAttemptNo}`}
                    maxSeconds={limits.maxAudioSeconds}
                    maxBytes={limits.maxAudioBytes}
                    isSubmitting={isTranscribing}
                    onSubmitAudio={handleTranscribeAudio}
                    onSwitchToTyping={switchToTypingEditor}
                  />

                  {completedAttemptsCount > 0 && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={handleCompleteSession}
                        disabled={isCompleting || isTranscribing}
                        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        Selesaikan Sesi dengan Hasil Sebelumnya
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 2: Edit & Confirm Transcript */}
              {step === "review" && (
                <TranscriptEditor
                  key={`editor-${currentAttemptNo}-${editorSeed}`}
                  initialText={draftText}
                  inputMode={inputMode}
                  isMockTranscript={isMockTranscript}
                  isSubmitting={isGeneratingFeedback}
                  canGoBackToRecorder={inputMode === "text"}
                  onBackToRecorder={() => {
                    setErrorBanner(null);
                    setStep("record");
                  }}
                  onConfirmSubmit={handleConfirmFeedback}
                />
              )}

              {/* STEP 3: Read Feedback & Retry or Complete */}
              {step === "feedback" && activeFeedback && (
                <div className="space-y-4">
                  <FeedbackCard
                    feedback={activeFeedback}
                    attemptNo={currentAttemptNo}
                    inputMode={inputMode}
                    confirmedText={draftText}
                    isMock={activeFeedbackIsMock}
                    showAnswerExcerpt
                  />

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <h3 className="text-sm font-bold text-slate-900">
                      Langkah Selanjutnya
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {canRetry
                        ? `Jawab ulang sekali lagi untuk menerapkan koreksi bahasa & frasa di atas (sisa ${
                            limits.maxRecordingsPerSession - currentAttemptNo
                          }x percobaan).`
                        : "Semua percobaan di sesi ini sudah selesai. Lihat ringkasan lengkap hasil latihanmu."}
                    </p>

                    <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                      {canRetry && (
                        <button
                          type="button"
                          onClick={handleStartRetryAttempt}
                          disabled={isCompleting || !capacity.available}
                          className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <RefreshCw className="h-4 w-4" />
                          Jawab Ulang (Percobaan {currentAttemptNo + 1}/
                          {limits.maxRecordingsPerSession})
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleCompleteSession}
                        disabled={isCompleting}
                        className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                          canRetry
                            ? "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                            : "flex-1 bg-emerald-600 text-white hover:bg-emerald-700"
                        }`}
                      >
                        {isCompleting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Menyusun Ringkasan...
                          </>
                        ) : (
                          <>
                            <Flag className="h-4 w-4" />
                            Selesaikan Sesi & Lihat Ringkasan
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4: Session Summary */}
              {step === "summary" && summary && (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4" />
                        Sesi Selesai
                      </span>
                      {summary.hasMockOutput && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                          <Sparkles className="h-3.5 w-3.5" />
                          Mengandung Output Contoh (Mock)
                        </span>
                      )}
                    </div>

                    <h2 className="mt-3 text-xl font-bold text-slate-900">
                      Ringkasan Latihan — {scenario.titleId}
                    </h2>
                    <p className="mt-1 text-sm text-slate-700">
                      Kamu menyelesaikan{" "}
                      <strong>{summary.completedAttempts} percobaan</strong> pada{" "}
                      {quotaDateLabel} WIB
                      {summary.hasRetry
                        ? ", termasuk jawab ulang untuk memperbaiki jawaban pertama!"
                        : "."}
                    </p>

                    {summary.reviewPhrases.length > 0 && (
                      <div className="mt-4 rounded-xl bg-white p-4">
                        <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-600 uppercase">
                          <BookmarkCheck className="h-4 w-4 text-indigo-600" />
                          Frasa Kunci untuk Dihafal
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {summary.reviewPhrases.map((phrase) => (
                            <span
                              key={phrase}
                              className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 font-mono text-xs font-semibold text-amber-950"
                            >
                              {phrase}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-5 flex flex-wrap gap-2.5">
                      <Link
                        href="/history"
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                      >
                        <History className="h-4 w-4" />
                        Buka Riwayat Latihan
                      </Link>
                      <button
                        type="button"
                        onClick={() => setActiveTab("self")}
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-50"
                      >
                        Lanjut Latihan Mandiri
                      </button>
                      <Link
                        href="/practice"
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        Pilih Skenario Lain
                      </Link>
                    </div>
                  </div>

                  {/* All Attempts Review */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold tracking-wide text-slate-600 uppercase">
                      Detail Setiap Percobaan
                    </h3>
                    {summary.attempts
                      .filter((attempt) => attempt.feedback !== null)
                      .map((attempt) => (
                        <FeedbackCard
                          key={attempt.id}
                          feedback={attempt.feedback!}
                          attemptNo={attempt.attempt_no}
                          inputMode={attempt.input_mode}
                          confirmedText={
                            attempt.confirmed_text ?? attempt.transcript_text
                          }
                          isMock={attempt.is_mock}
                          showAnswerExcerpt
                        />
                      ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
