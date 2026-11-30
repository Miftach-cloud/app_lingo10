"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Keyboard,
  Loader2,
  Mic,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  Upload,
} from "lucide-react";

interface AudioRecorderProps {
  maxSeconds?: number;
  maxBytes?: number;
  disabled?: boolean;
  isSubmitting?: boolean;
  localOnly?: boolean;
  onSubmitAudio?: (payload: {
    file: File;
    durationSeconds: number;
    mimeType: string;
  }) => Promise<void> | void;
  onSwitchToTyping?: () => void;
}

const PREFERRED_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4;codecs=mp4a.40.2",
  "audio/mp4",
  "audio/ogg;codecs=opus",
  "audio/ogg",
] as const;

function negotiateMimeType(): string {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return "";
  }
  if (typeof MediaRecorder.isTypeSupported !== "function") {
    return "";
  }
  for (const candidate of PREFERRED_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(candidate)) {
      return candidate;
    }
  }
  return "";
}

function getBaseMimeType(rawType: string): string {
  const base = rawType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (base.startsWith("audio/")) return base;
  if (base === "video/webm") return "audio/webm";
  if (base === "video/mp4") return "audio/mp4";
  return "audio/webm";
}

function getExtensionFromMime(baseMime: string): string {
  if (baseMime.includes("mp4") || baseMime.includes("m4a")) return "m4a";
  if (baseMime.includes("ogg")) return "ogg";
  if (baseMime.includes("wav")) return "wav";
  return "webm";
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function AudioRecorder({
  maxSeconds = 60,
  maxBytes = 4_000_000,
  disabled = false,
  isSubmitting = false,
  localOnly = false,
  onSubmitAudio,
  onSwitchToTyping,
}: AudioRecorderProps) {
  const [recorderState, setRecorderState] = useState<
    "idle" | "recording" | "recorded"
  >("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [recordedDuration, setRecordedDuration] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedMime, setRecordedMime] = useState<string>("audio/webm");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [limitReached, setLimitReached] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number>(0);
  const previewUrlRef = useRef<string | null>(null);

  const releaseMicrophone = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
  }, []);

  const clearPreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      releaseMicrophone();
      clearPreviewUrl();
    };
  }, [releaseMicrophone, clearPreviewUrl]);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        releaseMicrophone();
        setRecorderState("idle");
      }
    } else {
      releaseMicrophone();
    }
  }, [releaseMicrophone]);

  const startRecording = async () => {
    if (disabled || isSubmitting) return;

    setErrorMsg(null);
    setLimitReached(false);

    if (
      typeof window === "undefined" ||
      typeof MediaRecorder === "undefined" ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setErrorMsg(
        "Browser atau koneksi ini belum mendukung perekaman mikrofon (di HP, pastikan membuka lewat HTTPS). Kamu tetap bisa lanjut dengan mengetik jawaban.",
      );
      return;
    }

    clearPreviewUrl();
    setRecordedBlob(null);
    setRecordedDuration(0);
    setElapsedSeconds(0);
    chunksRef.current = [];

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
    } catch (error) {
      const errName = error instanceof Error ? error.name : "";
      if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
        setErrorMsg(
          "Izin mikrofon ditolak. Aktifkan izin mikrofon di browser, atau langsung ketik jawabanmu di bawah.",
        );
      } else if (errName === "NotFoundError") {
        setErrorMsg(
          "Mikrofon tidak terdeteksi di perangkat ini. Kamu bisa langsung mengetik jawabanmu.",
        );
      } else {
        setErrorMsg(
          "Gagal mengakses mikrofon. Pastikan tidak sedang dipakai aplikasi lain, atau lanjutkan dengan mengetik.",
        );
      }
      return;
    }

    streamRef.current = stream;

    try {
      const negotiatedMime = negotiateMimeType();
      const recorder = negotiatedMime
        ? new MediaRecorder(stream, { mimeType: negotiatedMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        releaseMicrophone();
        setRecorderState("idle");
        setErrorMsg(
          "Terjadi gangguan saat merekam suara. Coba rekam ulang atau lanjutkan dengan mengetik.",
        );
      };

      recorder.onstop = () => {
        const rawMime =
          recorder.mimeType ||
          negotiatedMime ||
          chunksRef.current[0]?.type ||
          "audio/webm";
        const cleanMime = getBaseMimeType(rawMime);
        const finalBlob = new Blob(chunksRef.current, { type: cleanMime });
        const duration = Math.min(
          maxSeconds,
          Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)),
        );

        // Immediately release microphone hardware indicator once stopped
        releaseMicrophone();

        if (finalBlob.size === 0) {
          setRecorderState("idle");
          setErrorMsg(
            "Rekaman kosong. Coba tekan rekam lagi dan bicara minimal 2–3 detik, atau ketik jawabanmu.",
          );
          return;
        }

        if (finalBlob.size > maxBytes) {
          const maxMb = (maxBytes / 1_000_000).toFixed(1);
          setRecorderState("idle");
          setErrorMsg(
            `Ukuran rekaman melebihi ${maxMb} MB. Coba rekam jawaban yang lebih ringkas atau ketik jawabanmu.`,
          );
          return;
        }

        const objectUrl = URL.createObjectURL(finalBlob);
        previewUrlRef.current = objectUrl;
        setPreviewUrl(objectUrl);
        setRecordedBlob(finalBlob);
        setRecordedMime(cleanMime);
        setRecordedDuration(duration);
        setElapsedSeconds(duration);
        setRecorderState("recorded");
      };

      startedAtRef.current = Date.now();
      // Passing 250ms timeslice improves chunk flushing reliability on Safari/mobile
      recorder.start(250);
      setRecorderState("recording");

      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000);
        if (elapsed >= maxSeconds) {
          setElapsedSeconds(maxSeconds);
          setLimitReached(true);
          stopRecording();
        } else {
          setElapsedSeconds(elapsed);
        }
      }, 250);
    } catch {
      releaseMicrophone();
      setRecorderState("idle");
      setErrorMsg(
        "Browser ini tidak mendukung format perekaman audio yang tersedia. Silakan lanjutkan dengan mengetik jawabanmu.",
      );
    }
  };

  const resetRecording = () => {
    if (isSubmitting) return;
    releaseMicrophone();
    clearPreviewUrl();
    setRecordedBlob(null);
    setRecordedDuration(0);
    setElapsedSeconds(0);
    setLimitReached(false);
    setErrorMsg(null);
    setRecorderState("idle");
  };

  const handleSubmit = async () => {
    if (!recordedBlob || !onSubmitAudio || isSubmitting || disabled) return;
    const ext = getExtensionFromMime(recordedMime);
    const audioFile = new File([recordedBlob], `answer.${ext}`, {
      type: recordedMime,
    });
    await onSubmitAudio({
      file: audioFile,
      durationSeconds: Math.max(1, Math.min(maxSeconds, recordedDuration)),
      mimeType: recordedMime,
    });
  };

  const progressPercent = Math.min(100, (elapsedSeconds / maxSeconds) * 100);
  const remainingSeconds = Math.max(0, maxSeconds - elapsedSeconds);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {localOnly ? "Latihan Rekam Suara (Lokal)" : "Rekam Jawaban Suaramu"}
          </h3>
          <p className="mt-0.5 text-sm text-slate-600">
            {localOnly
              ? "Rekam dan putar ulang suaramu di perangkat ini tanpa memakai kuota AI."
              : `Jawab dalam bahasa Inggris maksimal ${maxSeconds} detik.`}
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold ${
            recorderState === "recording"
              ? remainingSeconds <= 10
                ? "bg-rose-100 text-rose-700"
                : "bg-indigo-100 text-indigo-700"
              : "bg-slate-100 text-slate-700"
          }`}
        >
          {recorderState === "recording" && (
            <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
          )}
          {formatTimer(elapsedSeconds)} / {formatTimer(maxSeconds)}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-200 ${
            recorderState === "recording"
              ? remainingSeconds <= 10
                ? "bg-rose-500"
                : "bg-indigo-600"
              : "bg-emerald-500"
          }`}
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {limitReached && (
        <p className="mt-2 text-xs font-medium text-amber-700">
          Rekaman otomatis berhenti di batas {maxSeconds} detik dan mikrofon telah dilepas.
        </p>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-4 flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{errorMsg}</span>
          </div>
          {onSwitchToTyping && (
            <div>
              <button
                type="button"
                onClick={onSwitchToTyping}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-800"
              >
                <Keyboard className="h-4 w-4" />
                Lanjut dengan Mengetik Jawaban
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Recorder Controls */}
      <div className="mt-5 flex flex-col gap-3">
        {recorderState === "idle" && (
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={startRecording}
              disabled={disabled || isSubmitting}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2.5 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Mic className="h-5 w-5" />
              Mulai Rekam Jawaban
            </button>
            {onSwitchToTyping && (
              <button
                type="button"
                onClick={onSwitchToTyping}
                disabled={disabled || isSubmitting}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Keyboard className="h-4 w-4" />
                Ketik Jawaban
              </button>
            )}
          </div>
        )}

        {recorderState === "recording" && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-center">
            <p className="text-sm font-medium text-indigo-900">
              Sedang merekam... bicara dengan jelas dalam bahasa Inggris.
            </p>
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-rose-700 sm:w-auto"
            >
              <Square className="h-4 w-4 fill-current" />
              Selesai Merekam ({remainingSeconds}d tersisa)
            </button>
          </div>
        )}

        {recorderState === "recorded" && previewUrl && (
          <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-emerald-900">
              <span className="inline-flex items-center gap-1.5">
                <Play className="h-3.5 w-3.5" />
                Rekaman siap ({recordedDuration} detik •{" "}
                {((recordedBlob?.size ?? 0) / 1024).toFixed(0)} KB)
              </span>
              <span className="text-emerald-700">Mikrofon sudah dilepas</span>
            </div>

            <audio
              controls
              src={previewUrl}
              className="h-10 w-full"
              preload="metadata"
            />

            <div className="flex flex-col gap-2.5 sm:flex-row">
              {!localOnly && onSubmitAudio && (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={disabled || isSubmitting}
                  className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Memproses Transkrip...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      Kirim & Transkripsikan
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={resetRecording}
                disabled={isSubmitting}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" />
                Rekam Ulang
              </button>

              {onSwitchToTyping && (
                <button
                  type="button"
                  onClick={onSwitchToTyping}
                  disabled={isSubmitting}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Keyboard className="h-4 w-4" />
                  Ketik Saja
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Privacy Notice */}
      <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <p>
          {localOnly
            ? "Audio latihan mandiri hanya disimpan sementara di memori browsermu dan tidak dikirim ke server mana pun."
            : "Privasi audio: rekaman hanya dikirim ke penyedia transkripsi saat kamu menekan ‘Kirim & Transkripsikan’ dan tidak disimpan di database Lingo10. Hanya teks transkrip & feedback yang disimpan untuk riwayat yang bisa kamu hapus kapan saja."}
        </p>
      </div>
    </div>
  );
}
