"use client";

import "./live-companion.css";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Captions,
  CheckCircle2,
  Keyboard,
  Lightbulb,
  Monitor,
  PanelRight,
  Send,
  Settings2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { PetAvatar } from "@/components/mandarin/pet-avatar";
import {
  connectGeminiLiveSession,
  connectOpenAiRealtimeSession,
  type GeminiTokenPayload,
  type LiveSessionState,
  type OpenAiTokenPayload,
  type RealtimeVoiceController,
} from "@/lib/mandarin/live-client";
import {
  buildPreviewGreeting,
  generateSmartPreviewReply,
  getLiveTopic,
  LIVE_TOPICS,
  type CoachLanguage,
  type LiveHint,
  type LivePhraseCard,
  type LiveTopicId,
  type PreviewReply,
} from "@/lib/mandarin/live-prompt";
import {
  getPersona,
  resolveBilingualLiveVoice,
} from "@/lib/mandarin/personas";
import {
  saveSession,
  speechOptionsFromProgress,
  todayKey,
  updateProgress,
  useProgress,
} from "@/lib/mandarin/progress";
import { useMandarinSpeech } from "@/lib/mandarin/speech";

interface TranscriptItem {
  id: string;
  role: "assistant" | "user";
  text: string;
}

interface ProviderCapability {
  configured: boolean;
  activeProvider: "gemini" | "openai" | "preview";
  availableProviders: Array<"gemini" | "openai">;
}

type BrowserRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: {
    results: {
      length: number;
      [index: number]: { [index: number]: { transcript: string } };
    };
  }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

type BrowserRecognitionWindow = Window & {
  SpeechRecognition?: new () => BrowserRecognition;
  webkitSpeechRecognition?: new () => BrowserRecognition;
};

const TARGET_TURNS = 8;

export function LiveCompanion() {
  const { progress } = useProgress();
  const cardSpeech = useMandarinSpeech();

  const [capability, setCapability] = useState<ProviderCapability>({
    configured: false,
    activeProvider: "preview",
    availableProviders: [],
  });
  const [preferredProvider, setPreferredProvider] = useState<
    "auto" | "gemini" | "openai"
  >("auto");
  const [coachLang, setCoachLang] = useState<CoachLanguage>("id");
  const [topicId, setTopicId] = useState<LiveTopicId>("onboarding");

  const [inCall, setInCall] = useState(false);
  const [activeEngine, setActiveEngine] = useState<
    "gemini" | "openai" | "preview"
  >("preview");
  const [sessionState, setSessionState] = useState<LiveSessionState>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const topic = useMemo(() => getLiveTopic(topicId), [topicId]);
  const [phraseCard, setPhraseCard] = useState<LivePhraseCard | null>(
    topic.starterCard,
  );
  const [hint, setHint] = useState<LiveHint>(topic.starterHint);

  const [showCard, setShowCard] = useState(true);
  const [showHint, setShowHint] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [showDrawer, setShowDrawer] = useState(false);
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [muted, setMuted] = useState(false);
  const [hidePinyin, setHidePinyin] = useState(false);

  const [transcript, setTranscript] = useState<TranscriptItem[]>([]);
  const [turnCount, setTurnCount] = useState(0);
  const [typedInput, setTypedInput] = useState("");
  const [callEndedSummary, setCallEndedSummary] = useState<{
    turns: number;
    xpEarned: number;
    topicTitle: string;
  } | null>(null);

  // Realtime controller & Preview audio/mic refs
  const controllerRef = useRef<RealtimeVoiceController | null>(null);
  const holdingRef = useRef(false);
  const holdStartedAtRef = useRef(0);
  const mutedRef = useRef(false);
  const turnCountRef = useRef(0);

  // Preview-mode speech recognition + mic meter + reusable audio player
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioUrlRef = useRef<string | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);
  const previewRecognitionRef = useRef<BrowserRecognition | null>(null);
  const previewRecognizedTextRef = useRef("");
  const previewRecognitionErrorRef = useRef<string | null>(null);
  const previewMicStreamRef = useRef<MediaStream | null>(null);
  const previewMicCtxRef = useRef<AudioContext | null>(null);
  const previewMeterRafRef = useRef<number | null>(null);
  const previewReleaseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const persona = getPersona(progress.pet.personality);
  const personaLabel =
    progress.pet.personality === "custom" && progress.pet.customLabel.trim()
      ? progress.pet.customLabel.trim()
      : persona.label;

  useEffect(() => {
    let active = true;
    fetch("/api/mandarin/live/token")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ProviderCapability | null) => {
        if (active && data) setCapability(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const appendCaption = useCallback(
    (role: "assistant" | "user", text: string, isDelta: boolean) => {
      const clean = isDelta ? text : text.trim();
      if (!clean) return;

      setTranscript((prev) => {
        const last = prev[prev.length - 1];
        if (isDelta && last && last.role === role) {
          const updated = [...prev];
          updated[updated.length - 1] = {
            ...last,
            text: `${last.text}${clean}`,
          };
          return updated;
        }
        return [
          ...prev,
          { id: `${Date.now()}-${Math.random()}`, role, text: clean.trim() },
        ];
      });
    },
    [],
  );

  const stopPreviewSpeech = useCallback(() => {
    if (previewAbortRef.current) {
      previewAbortRef.current.abort();
      previewAbortRef.current = null;
    }
    if (previewAudioRef.current) {
      const audio = previewAudioRef.current;
      audio.onplaying = null;
      audio.onended = null;
      audio.onerror = null;
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // Ignore pause cleanup
      }
    }
  }, []);

  const stopPreviewMicMeter = useCallback(() => {
    if (previewMeterRafRef.current !== null) {
      cancelAnimationFrame(previewMeterRafRef.current);
      previewMeterRafRef.current = null;
    }
    if (previewMicCtxRef.current) {
      void previewMicCtxRef.current.close().catch(() => {});
      previewMicCtxRef.current = null;
    }
    if (previewMicStreamRef.current) {
      previewMicStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      previewMicStreamRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopPreviewRecognition = useCallback(() => {
    if (previewReleaseTimerRef.current) {
      clearTimeout(previewReleaseTimerRef.current);
      previewReleaseTimerRef.current = null;
    }
    if (previewRecognitionRef.current) {
      try {
        previewRecognitionRef.current.onresult = null;
        previewRecognitionRef.current.onerror = null;
        previewRecognitionRef.current.onend = null;
        previewRecognitionRef.current.abort();
      } catch {
        // Ignore recognition abort errors
      }
      previewRecognitionRef.current = null;
    }
  }, []);

  const cleanupCall = useCallback(() => {
    holdingRef.current = false;
    stopPreviewSpeech();
    stopPreviewRecognition();
    stopPreviewMicMeter();
    if (previewAudioUrlRef.current) {
      URL.revokeObjectURL(previewAudioUrlRef.current);
      previewAudioUrlRef.current = null;
    }
    if (controllerRef.current) {
      controllerRef.current.disconnect();
      controllerRef.current = null;
    }
    cardSpeech.stop();
    setAudioLevel(0);
    setSessionState("idle");
  }, [
    cardSpeech,
    stopPreviewMicMeter,
    stopPreviewRecognition,
    stopPreviewSpeech,
  ]);

  useEffect(() => {
    return () => {
      stopPreviewSpeech();
      stopPreviewRecognition();
      stopPreviewMicMeter();
      controllerRef.current?.disconnect();
      controllerRef.current = null;
    };
  }, [stopPreviewMicMeter, stopPreviewRecognition, stopPreviewSpeech]);

  const speakPreviewReply = useCallback(
    async (reply: PreviewReply) => {
      stopPreviewSpeech();
      setPhraseCard(reply.card);
      setHint(reply.hint);
      setShowCard(true);
      appendCaption("assistant", reply.text, false);

      if (mutedRef.current) {
        setSessionState("ready");
        return;
      }

      setSessionState("thinking");
      const controller = new AbortController();
      previewAbortRef.current = controller;

      try {
        const bilingualVoice = resolveBilingualLiveVoice(
          progress.pet.personality,
        );
        const response = await fetch("/api/mandarin/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: reply.text.slice(0, 295),
            voice: bilingualVoice,
            rate: Math.max(0.85, progress.rate),
            pitch: progress.pitch,
            personality: progress.pet.personality,
            customStyle: progress.pet.customStyle,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const blob = await response.blob();
        if (controller.signal.aborted) return;

        if (previewAudioUrlRef.current) {
          URL.revokeObjectURL(previewAudioUrlRef.current);
        }
        const url = URL.createObjectURL(blob);
        previewAudioUrlRef.current = url;

        const audio = new Audio(url);
        audio.muted = mutedRef.current;
        audio.onplaying = () => {
          if (holdingRef.current) return;
          setSessionState("speaking");
          setAudioLevel(0.45);
        };
        audio.onended = () => {
          setAudioLevel(0);
          if (!holdingRef.current) setSessionState("ready");
        };
        audio.onerror = () => {
          setAudioLevel(0);
          if (!holdingRef.current) setSessionState("ready");
          setErrorMsg(
            "Audio Bao gagal diputar. Pastikan tab browser tidak di-mute.",
          );
        };
        previewAudioRef.current = audio;

        await audio.play();
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setAudioLevel(0);
        setSessionState("ready");
        if (err instanceof DOMException && err.name === "NotAllowedError") {
          setErrorMsg(
            "Browser memblokir autoplay audio. Klik ikon speaker pada kartu atau izinkan suara di situs ini.",
          );
        } else {
          setErrorMsg(
            "Gagal memutar suara Bao dari server. Periksa koneksi internetmu.",
          );
        }
      } finally {
        if (previewAbortRef.current === controller) {
          previewAbortRef.current = null;
        }
      }
    },
    [
      appendCaption,
      progress.pet.customStyle,
      progress.pet.personality,
      progress.pitch,
      progress.rate,
      stopPreviewSpeech,
    ],
  );

  const startLiveCall = async () => {
    setErrorMsg(null);
    setCallEndedSummary(null);
    setTranscript([]);
    setTurnCount(0);
    turnCountRef.current = 0;
    setPhraseCard(topic.starterCard);
    setHint(topic.starterHint);
    setShowCard(true);
    setShowHint(false);
    setInCall(true);
    setSessionState("connecting");

    try {
      const response = await fetch("/api/mandarin/live/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          petName: progress.pet.name,
          personality: progress.pet.personality,
          customLabel: progress.pet.customLabel,
          customStyle: progress.pet.customStyle,
          coachLang,
          topicId,
          preferredProvider,
        }),
      });

      const data = (await response.json()) as
        | GeminiTokenPayload
        | OpenAiTokenPayload
        | { provider: "preview"; message?: string }
        | { error: string };

      if (!response.ok || "error" in data) {
        throw new Error(
          "error" in data ? data.error : "Gagal memulai sesi Live Call.",
        );
      }

      if (data.provider === "preview") {
        setActiveEngine("preview");
        const greeting = buildPreviewGreeting(
          progress.pet.name,
          progress.pet.personality,
          coachLang,
          topicId,
        );
        await speakPreviewReply(greeting);
        return;
      }

      const callbacks = {
        onStateChange: (next: LiveSessionState) => setSessionState(next),
        onAudioLevel: (lvl: number) => setAudioLevel(lvl),
        onPhraseCard: (card: LivePhraseCard) => {
          setPhraseCard(card);
          setShowCard(true);
        },
        onHint: (nextHint: LiveHint) => setHint(nextHint),
        onCaption: (ev: {
          role: "assistant" | "user";
          text: string;
          isDelta: boolean;
        }) => appendCaption(ev.role, ev.text, ev.isDelta),
        onError: (msg: string) => setErrorMsg(msg),
      };

      const controller =
        data.provider === "gemini"
          ? await connectGeminiLiveSession(data, callbacks)
          : await connectOpenAiRealtimeSession(data, callbacks);

      controller.setMuted(mutedRef.current);
      controllerRef.current = controller;
      setActiveEngine(data.provider);
    } catch (error) {
      cleanupCall();
      const rawMessage =
        error instanceof Error ? error.message : "Gagal memulai Live Call.";
      const friendly =
        error instanceof Error && error.name === "NotAllowedError"
          ? "Izin mikrofon ditolak browser. Aktifkan mikrofon untuk berbicara langsung dengan Bao."
          : rawMessage;
      setErrorMsg(friendly);
      setInCall(false);
    }
  };

  const startPreviewMicAndRecognition = useCallback(async () => {
    previewRecognizedTextRef.current = "";
    previewRecognitionErrorRef.current = null;

    // 1. Start live mic volume meter so the orb ring reacts to user's real voice
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        if (!holdingRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        previewMicStreamRef.current = stream;
        const ctx = new AudioContext();
        previewMicCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        const samples = new Float32Array(analyser.fftSize);
        const loop = () => {
          if (!holdingRef.current) return;
          analyser.getFloatTimeDomainData(samples);
          let sumSq = 0;
          for (let i = 0; i < samples.length; i++) {
            sumSq += samples[i] * samples[i];
          }
          setAudioLevel(
            Math.min(1, Math.sqrt(sumSq / samples.length) * 4.5),
          );
          previewMeterRafRef.current = requestAnimationFrame(loop);
        };
        previewMeterRafRef.current = requestAnimationFrame(loop);
      } catch (err) {
        if (err instanceof Error && err.name === "NotAllowedError") {
          previewRecognitionErrorRef.current = "not-allowed";
        }
      }
    }

    // 2. Start browser SpeechRecognition to capture what the user actually said
    const win = window as BrowserRecognitionWindow;
    const RecognitionCtor =
      win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      previewRecognitionErrorRef.current = "unsupported";
      return;
    }

    try {
      const rec = new RecognitionCtor();
      // Use Mandarin recognition if practicing Chinese phrases, or coach language
      rec.lang = "zh-CN";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event) => {
        const combined = Array.from(
          { length: event.results.length },
          (_, i) => event.results[i][0].transcript,
        )
          .join(" ")
          .trim();
        if (combined) {
          previewRecognizedTextRef.current = combined;
        }
      };
      rec.onerror = (event) => {
        if (event.error !== "aborted" && event.error !== "no-speech") {
          previewRecognitionErrorRef.current = event.error;
        }
      };
      previewRecognitionRef.current = rec;
      rec.start();
    } catch {
      previewRecognitionErrorRef.current = "start-failed";
    }
  }, []);

  const handleHoldStart = useCallback(() => {
    if (!inCall || sessionState === "connecting") return;
    if (holdingRef.current) return;
    holdingRef.current = true;
    holdStartedAtRef.current = Date.now();
    setErrorMsg(null);

    if (activeEngine === "preview") {
      stopPreviewSpeech();
      cardSpeech.stop();
      stopPreviewRecognition();
      setSessionState("listening");
      void startPreviewMicAndRecognition();
      return;
    }

    controllerRef.current?.startTalking();
  }, [
    activeEngine,
    cardSpeech,
    inCall,
    sessionState,
    startPreviewMicAndRecognition,
    stopPreviewRecognition,
    stopPreviewSpeech,
  ]);

  const handleHoldEnd = useCallback(() => {
    if (!holdingRef.current) return;
    holdingRef.current = false;

    if (activeEngine === "preview") {
      stopPreviewMicMeter();
      setSessionState("thinking");

      const rec = previewRecognitionRef.current;
      if (rec) {
        try {
          rec.stop();
        } catch {
          // Ignore stop errors
        }
      }

      // Give SpeechRecognition ~450ms to flush the final spoken words
      previewReleaseTimerRef.current = setTimeout(() => {
        previewRecognitionRef.current = null;
        const spoken = previewRecognizedTextRef.current.trim();
        const recErr = previewRecognitionErrorRef.current;

        if (!spoken) {
          setSessionState("ready");
          setShowKeyboard(true);
          if (recErr === "not-allowed") {
            setErrorMsg(
              "Izin mikrofon ditolak browser. Aktifkan mikrofon, atau balas lewat kotak 'Ketik saja' di bawah.",
            );
          } else if (
            recErr === "network" ||
            recErr === "service-not-allowed" ||
            recErr === "unsupported"
          ) {
            setErrorMsg(
              "Browser ini (mis. Brave) memblokir layanan SpeechRecognition lokal tanpa API key. Gunakan kotak ketik di bawah sekarang, atau isi GEMINI_API_KEY di .env.local agar audio mikrofon langsung masuk ke Gemini Live!",
            );
          } else {
            setErrorMsg(
              "Suara belum tertangkap jelas. Tahan orb sedikit lebih lama saat berbicara, atau langsung ketik balasanmu di bawah.",
            );
          }
          return;
        }

        turnCountRef.current += 1;
        setTurnCount(turnCountRef.current);
        appendCaption("user", spoken, false);

        const reply = generateSmartPreviewReply({
          userText: spoken,
          petName: progress.pet.name,
          personality: progress.pet.personality,
          coachLang,
          topicId,
          turnIndex: turnCountRef.current,
        });
        void speakPreviewReply(reply);
      }, 450);
      return;
    }

    const heldMs = Date.now() - holdStartedAtRef.current;
    if (heldMs < 220) {
      controllerRef.current?.stopTalking();
      setErrorMsg("Tahan tombol orb lebih lama sambil berbicara, baru lepaskan saat selesai.");
      return;
    }

    turnCountRef.current += 1;
    setTurnCount(turnCountRef.current);
    controllerRef.current?.stopTalking();
  }, [
    activeEngine,
    appendCaption,
    coachLang,
    progress.pet.name,
    progress.pet.personality,
    speakPreviewReply,
    stopPreviewMicMeter,
    topicId,
  ]);

  // Allow holding Spacebar on desktop for Hold-to-Speak
  useEffect(() => {
    if (!inCall || showKeyboard) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;
      event.preventDefault();
      handleHoldStart();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      if (!holdingRef.current) return;
      event.preventDefault();
      handleHoldEnd();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [handleHoldEnd, handleHoldStart, inCall, showKeyboard]);

  const handleSendTyped = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = typedInput.trim();
    if (!clean || !inCall) return;
    setErrorMsg(null);
    setTypedInput("");
    turnCountRef.current += 1;
    setTurnCount(turnCountRef.current);

    if (activeEngine === "preview") {
      appendCaption("user", clean, false);
      const reply = generateSmartPreviewReply({
        userText: clean,
        petName: progress.pet.name,
        personality: progress.pet.personality,
        coachLang,
        topicId,
        turnIndex: turnCountRef.current,
      });
      void speakPreviewReply(reply);
      return;
    }

    controllerRef.current?.sendText(clean);
  };

  const toggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    controllerRef.current?.setMuted(next);
    if (previewAudioRef.current) {
      previewAudioRef.current.muted = next;
    }
    if (next) {
      cardSpeech.stop();
    }
  };

  const handleEndCall = () => {
    const completedTurns = turnCountRef.current;
    cleanupCall();
    setInCall(false);
    setShowDrawer(false);
    setShowKeyboard(false);

    if (completedTurns > 0) {
      const xpEarned = Math.min(80, completedTurns * 15);
      updateProgress((p) => ({
        ...p,
        xp: p.xp + xpEarned,
        activities: {
          ...p.activities,
          [todayKey()]: (p.activities[todayKey()] ?? 0) + 1,
        },
      }));
      saveSession(
        `Live Call: ${topic.titleId}`,
        Math.min(completedTurns, TARGET_TURNS),
        TARGET_TURNS,
      );
      setCallEndedSummary({
        turns: completedTurns,
        xpEarned,
        topicTitle: topic.titleId,
      });
    }
  };

  const latestAssistantCaption = [...transcript]
    .reverse()
    .find((item) => item.role === "assistant")?.text;
  const latestUserCaption = [...transcript]
    .reverse()
    .find((item) => item.role === "user")?.text;

  const progressRatio = Math.min(1, turnCount / TARGET_TURNS);
  const ringCircumference = 2 * Math.PI * 11;
  const ringDashOffset = ringCircumference * (1 - progressRatio);

  const isOrbView =
    sessionState === "ready" ||
    sessionState === "listening" ||
    sessionState === "thinking";
  const isListening = sessionState === "listening";
  const isThinking = sessionState === "thinking";
  const isSpeaking = sessionState === "speaking";

  return (
    <div className={`live-stage live-theme-${progress.pet.color}`}>
      {/* Minimalist Top Bar (Tenmin-inspired) */}
      <header className="live-topbar">
        <div className="live-brand-group">
          {!inCall ? (
            <Link
              href="/"
              className="live-back-btn"
              aria-label="Kembali ke beranda"
            >
              <ArrowLeft size={18} />
            </Link>
          ) : null}
          <span className="live-wordmark">Lingo10</span>
          <span
            className={`live-mode-chip ${
              inCall && activeEngine !== "preview"
                ? "live-real"
                : capability.configured
                  ? "live-real"
                  : ""
            }`}
          >
            <span className="live-dot" />
            {inCall
              ? activeEngine === "gemini"
                ? "Gemini Live"
                : activeEngine === "openai"
                  ? "OpenAI Realtime"
                  : "Mode Pratinjau"
              : capability.activeProvider === "gemini"
                ? "Gemini Live Siap"
                : capability.activeProvider === "openai"
                  ? "OpenAI Realtime Siap"
                  : "Pratinjau Interaktif"}
          </span>
        </div>

        <div className="live-top-actions">
          <button
            type="button"
            className="live-lang-toggle"
            disabled={inCall}
            title="Bahasa pengantar Bao saat live call"
            onClick={() => setCoachLang((l) => (l === "id" ? "en" : "id"))}
          >
            {coachLang === "id" ? "ID + 中文" : "EN + 中文"}
          </button>

          {/* Circular Progress Ring (matches top-right of Tenmin) */}
          <div
            className="live-progress-ring"
            title={`${turnCount}/${TARGET_TURNS} giliran obrolan`}
            aria-label={`Progres sesi ${turnCount} dari ${TARGET_TURNS} giliran`}
          >
            <svg viewBox="0 0 28 28" width="28" height="28">
              <circle
                cx="14"
                cy="14"
                r="11"
                fill="none"
                stroke="#e4e7ef"
                strokeWidth="2.5"
              />
              <circle
                cx="14"
                cy="14"
                r="11"
                fill="none"
                stroke="#6366f1"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
                transform="rotate(-90 14 14)"
              />
            </svg>
          </div>

          <button
            type="button"
            className="live-top-icon"
            aria-label="Buka transkrip dan pengaturan live"
            onClick={() => setShowDrawer(true)}
          >
            <PanelRight size={19} />
          </button>
        </div>
      </header>

      {/* Main Centered Canvas */}
      <main className="live-canvas">
        {!inCall ? (
          <div className="live-lobby">
            {callEndedSummary && (
              <div className="live-summary-toast" role="status">
                <CheckCircle2 size={18} />
                <span>
                  Sesi <strong>{callEndedSummary.topicTitle}</strong> selesai ·{" "}
                  {callEndedSummary.turns} giliran (+{callEndedSummary.xpEarned}{" "}
                  XP tersimpan!)
                </span>
              </div>
            )}

            <div className="live-lobby-pet">
              <div className="live-aura" />
              <PetAvatar pet={progress.pet} happy className="live-pet-svg" />
            </div>

            <div className="live-lobby-copy">
              <span className="pill green">
                {persona.emoji} {progress.pet.name} · {personaLabel}
              </span>
              <h1>Ngobrol suara real-time bareng {progress.pet.name}.</h1>
              <p>
                Tahan tombol orb untuk berbicara, dengarkan balasan suara cewek
                20-an bilingual, dan lihat kartu frasa Mandarin muncul otomatis
                saat belajar.
              </p>
            </div>

            {/* Topic Picker */}
            <div className="live-topic-grid">
              {LIVE_TOPICS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={topicId === item.id}
                  className={`live-topic-card ${topicId === item.id ? "selected" : ""}`}
                  onClick={() => {
                    setTopicId(item.id);
                    setPhraseCard(item.starterCard);
                    setHint(item.starterHint);
                  }}
                >
                  <span className="live-topic-emoji">{item.emoji}</span>
                  <div>
                    <strong>{item.titleId}</strong>
                    <small>{item.subtitleId}</small>
                  </div>
                </button>
              ))}
            </div>

            {capability.availableProviders.length === 2 && (
              <div className="live-provider-switch">
                <span>Mesin Realtime:</span>
                {(["auto", "gemini", "openai"] as const).map((prov) => (
                  <button
                    key={prov}
                    type="button"
                    className={`filter-chip ${preferredProvider === prov ? "selected" : ""}`}
                    onClick={() => setPreferredProvider(prov)}
                  >
                    {prov === "auto"
                      ? "Otomatis"
                      : prov === "gemini"
                        ? "Gemini Live"
                        : "OpenAI Realtime"}
                  </button>
                ))}
              </div>
            )}

            {errorMsg && (
              <p className="notice warning" role="alert">
                {errorMsg}
              </p>
            )}

            <div className="live-lobby-actions">
              <button
                type="button"
                className="live-start-btn"
                onClick={startLiveCall}
              >
                <Sparkles size={18} />
                {capability.configured
                  ? `Mulai Live Call (${capability.activeProvider === "openai" ? "OpenAI" : "Gemini"})`
                  : "Coba Live Call (Mode Pratinjau)"}
              </button>
              <Link href="/pet" className="btn secondary">
                <Settings2 size={16} />
                Ganti Karakter Bao
              </Link>
            </div>

            {!capability.configured && (
              <button
                type="button"
                className="live-setup-banner"
                onClick={() => setShowDrawer(true)}
              >
                💡 Ingin Bao membalas bebas real-time seperti Tenmin asli (dan
                langsung dengar suara mikrofon di Brave/Chrome/HP)? Klik di sini
                untuk pasang <code>GEMINI_API_KEY</code> (gratis) atau{" "}
                <code>OPENAI_API_KEY</code>.
              </button>
            )}
          </div>
        ) : (
          <div className="live-call-stage">
            {/* Floating Flashcard above the Orb (matches Tenmin 00:04) */}
            <div
              className={`live-card-slot ${showCard && phraseCard ? "visible" : ""}`}
            >
              {showCard && phraseCard && (
                <div className="live-phrase-card">
                  <p lang="zh-CN" className="live-card-hanzi hanzi">
                    {phraseCard.hanzi}
                  </p>
                  {!hidePinyin && phraseCard.pinyin && (
                    <p className="live-card-pinyin">{phraseCard.pinyin}</p>
                  )}
                  <p className="live-card-meaning">{phraseCard.meaning}</p>

                  <div className="live-card-buttons">
                    <button
                      type="button"
                      className="live-card-pill"
                      aria-label={`Putar ulang ${phraseCard.hanzi}`}
                      title="Dengarkan pelafalan Mandarin"
                      onClick={() =>
                        void cardSpeech.speak(
                          phraseCard.hanzi,
                          speechOptionsFromProgress(progress),
                        )
                      }
                    >
                      <Volume2 size={18} />
                    </button>
                    <button
                      type="button"
                      className={`live-card-pill ${muted ? "active" : ""}`}
                      aria-label={
                        muted ? "Aktifkan suara Bao" : "Bisukan suara Bao"
                      }
                      title={
                        muted ? "Suara Bao dibisukan" : "Bisukan suara Bao"
                      }
                      onClick={toggleMute}
                    >
                      {muted ? (
                        <VolumeX size={18} />
                      ) : (
                        <Volume2 size={18} style={{ opacity: 0.45 }} />
                      )}
                    </button>
                    <button
                      type="button"
                      className={`live-card-pill ${hidePinyin ? "active" : ""}`}
                      title="Sembunyikan/tampilkan pinyin"
                      onClick={() => setHidePinyin((v) => !v)}
                    >
                      {hidePinyin ? "Pinyin Off" : "Pinyin"}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Center Stage: Morphing Bao <-> Hold-to-Speak Orb */}
            <div className="live-center-stage">
              {isOrbView ? (
                <div className="live-orb-wrapper">
                  {/* First-turn curved hint arrow matching Tenmin 00:01-00:03 */}
                  {sessionState === "ready" && turnCount === 0 && (
                    <div className="live-hold-hint" aria-hidden="true">
                      <span>Tahan untuk Bicara</span>
                      <svg
                        width="44"
                        height="34"
                        viewBox="0 0 44 34"
                        fill="none"
                      >
                        <path
                          d="M4 6C20 4 32 12 36 28"
                          stroke="#2b2f3a"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                        <path
                          d="M30 23L36.5 29.5L40 21"
                          stroke="#2b2f3a"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  )}

                  <button
                    type="button"
                    className={`live-orb-button ${isListening ? "listening" : ""} ${
                      isThinking ? "thinking" : ""
                    }`}
                    aria-label="Tahan untuk berbicara dengan Bao"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      handleHoldStart();
                    }}
                    onPointerUp={handleHoldEnd}
                    onPointerCancel={handleHoldEnd}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    {/* Animated Rotating Progress Ring while Holding (Tenmin 00:03-00:05) */}
                    {isListening && (
                      <svg
                        className="live-orb-ring"
                        viewBox="0 0 180 180"
                        style={{
                          transform: `scale(${1 + audioLevel * 0.08})`,
                        }}
                      >
                        <circle
                          cx="90"
                          cy="90"
                          r="82"
                          fill="none"
                          stroke="url(#lingoOrbRingGrad)"
                          strokeWidth="9"
                          strokeLinecap="round"
                          strokeDasharray="340 175"
                        />
                        <defs>
                          <linearGradient
                            id="lingoOrbRingGrad"
                            x1="0"
                            y1="0"
                            x2="1"
                            y2="1"
                          >
                            <stop offset="0%" stopColor="#6366f1" />
                            <stop offset="100%" stopColor="#a5b4fc" />
                          </linearGradient>
                        </defs>
                      </svg>
                    )}

                    <span
                      className="live-orb-sphere"
                      style={{
                        transform: isListening
                          ? `scale(${0.92 + audioLevel * 0.09})`
                          : undefined,
                      }}
                    >
                      {/* Cute squinting thinking eyes matching Tenmin 00:07 */}
                      {isThinking && (
                        <span className="live-thinking-eyes" aria-hidden="true">
                          <i />
                          <i />
                        </span>
                      )}
                    </span>
                  </button>

                  <p className="live-state-caption" role="status">
                    {isListening
                      ? "Mendengarkan… lepaskan saat selesai"
                      : isThinking
                        ? `${progress.pet.name} sedang merespons…`
                        : "Tahan orb (atau Spasi) untuk berbicara"}
                  </p>
                </div>
              ) : (
                <div className="live-bao-speaking">
                  <div
                    className="live-speaking-aura"
                    style={{
                      transform: `scale(${1 + audioLevel * 0.32})`,
                      opacity: isSpeaking ? 0.55 + audioLevel * 0.4 : 0.3,
                    }}
                  />
                  <button
                    type="button"
                    className="live-bao-tap"
                    aria-label="Tahan untuk menyela dan berbicara"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      handleHoldStart();
                    }}
                    onPointerUp={handleHoldEnd}
                    onPointerCancel={handleHoldEnd}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <PetAvatar
                      pet={progress.pet}
                      talking={isSpeaking}
                      happy={isSpeaking}
                      className="live-pet-svg"
                    />
                  </button>
                  <p className="live-state-caption" role="status">
                    {sessionState === "connecting"
                      ? `Menghubungkan ke ${progress.pet.name}…`
                      : `${progress.pet.name} sedang berbicara… (tahan Bao untuk menyela)`}
                  </p>
                </div>
              )}
            </div>

            {/* Optional Hint Popover (💡 button) */}
            {showHint && (
              <div className="live-hint-popover" role="status">
                <div className="row between">
                  <span className="pill green">💡 IDE JAWABAN MANDARIN</span>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Dengarkan contoh hint"
                    onClick={() =>
                      void cardSpeech.speak(
                        hint.hanzi,
                        speechOptionsFromProgress(progress),
                      )
                    }
                  >
                    <Volume2 size={16} />
                  </button>
                </div>
                <p lang="zh-CN" className="hanzi live-hint-hanzi">
                  {hint.hanzi}
                </p>
                <p className="pinyin">{hint.pinyin}</p>
                <p className="live-hint-meaning">{hint.meaning}</p>
                {hint.note && <small>{hint.note}</small>}
              </div>
            )}

            {/* Live Bilingual Subtitles (CC button) */}
            {showCaptions && (latestAssistantCaption || latestUserCaption) && (
              <div className="live-caption-pill" role="status">
                {latestAssistantCaption && (
                  <p>
                    <strong>{progress.pet.name}:</strong>{" "}
                    {latestAssistantCaption}
                  </p>
                )}
                {latestUserCaption && (
                  <p className="live-caption-user">
                    <strong>Kamu:</strong> {latestUserCaption}
                  </p>
                )}
              </div>
            )}

            {(errorMsg || cardSpeech.error) && (
              <p className="notice warning live-inline-error" role="alert">
                {errorMsg ?? cardSpeech.error}
              </p>
            )}

            {/* Quiet-Room / Fallback Keyboard Bar */}
            {showKeyboard && (
              <form className="live-keyboard-bar" onSubmit={handleSendTyped}>
                <input
                  value={typedInput}
                  onChange={(e) => setTypedInput(e.target.value)}
                  placeholder="Ketik balasan (contoh: 你好, 我叫 Agus, aku lapar)…"
                  maxLength={240}
                />
                <button
                  type="submit"
                  className="live-send-btn"
                  disabled={!typedInput.trim()}
                  aria-label="Kirim pesan"
                >
                  <Send size={16} />
                </button>
              </form>
            )}

            {/* Bottom Floating 4-Button Pill Dock (matches Tenmin 00:00-01:17!) */}
            <div className="live-dock-wrap">
              <div
                className="live-dock"
                role="toolbar"
                aria-label="Kontrol live call"
              >
                <button
                  type="button"
                  className={`live-dock-btn ${showCard ? "active" : ""}`}
                  aria-pressed={showCard}
                  aria-label="Tampilkan atau sembunyikan kartu frasa"
                  title="Kartu Frasa"
                  onClick={() => setShowCard((v) => !v)}
                >
                  <Monitor size={20} />
                </button>
                <button
                  type="button"
                  className={`live-dock-btn ${showHint ? "hint-active" : ""}`}
                  aria-pressed={showHint}
                  aria-label="Tampilkan ide jawaban"
                  title="Ide Jawaban (Hint)"
                  onClick={() => setShowHint((v) => !v)}
                >
                  <Lightbulb size={20} />
                </button>
                <button
                  type="button"
                  className={`live-dock-btn ${showCaptions ? "active" : ""}`}
                  aria-pressed={showCaptions}
                  aria-label="Tampilkan atau sembunyikan subtitle"
                  title="Subtitle (CC)"
                  onClick={() => setShowCaptions((v) => !v)}
                >
                  <Captions size={20} />
                </button>
                <button
                  type="button"
                  className="live-dock-btn end-call"
                  aria-label="Akhiri sesi live call"
                  title="Akhiri Sesi"
                  onClick={handleEndCall}
                >
                  <X size={21} />
                </button>
              </div>

              <button
                type="button"
                className="live-kbd-toggle"
                onClick={() => setShowKeyboard((v) => !v)}
              >
                <Keyboard size={14} />
                {showKeyboard ? "Tutup ketik" : "Ketik saja"}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Slide-Over Transcript & Realtime Setup Drawer */}
      {showDrawer && (
        <>
          <button
            type="button"
            className="live-drawer-backdrop"
            aria-label="Tutup panel"
            onClick={() => setShowDrawer(false)}
          />
          <aside className="live-drawer" aria-label="Transkrip dan pengaturan">
            <div className="row between">
              <h2>Transkrip & Mesin Live</h2>
              <button
                type="button"
                className="icon-button"
                aria-label="Tutup panel"
                onClick={() => setShowDrawer(false)}
              >
                <X size={19} />
              </button>
            </div>

            <div className="live-drawer-card">
              <strong>
                Status:{" "}
                {capability.configured
                  ? capability.activeProvider === "gemini"
                    ? "Gemini Live API Aktif"
                    : "OpenAI Realtime API Aktif"
                  : "Mode Pratinjau (Belum ada API Key Realtime)"}
              </strong>
              <p>
                Untuk obrolan real-time penuh (suara natural, ketawa, dan
                langsung menerima mikrofon di semua browser termasuk Brave), isi
                salah satu di <code>.env.local</code> lalu restart{" "}
                <code>npm run dev</code>:
              </p>
              <pre className="live-env-snippet">
{`# Opsi 1 (Gratis tier developer — direkomendasikan)
GEMINI_API_KEY=AIza...

# Opsi 2 (Suara paling mirip Tenmin — WebRTC)
OPENAI_API_KEY=sk-...`}
              </pre>
            </div>

            <div className="live-drawer-log">
              <h3>Riwayat Obrolan Sesi Ini</h3>
              {transcript.length === 0 ? (
                <p className="subtle">
                  Mulai live call untuk melihat transkrip obrolan kamu dan{" "}
                  {progress.pet.name} di sini.
                </p>
              ) : (
                <div className="live-log-list">
                  {transcript.map((item) => (
                    <div
                      key={item.id}
                      className={`live-log-item ${item.role}`}
                    >
                      <span>
                        {item.role === "assistant"
                          ? progress.pet.name
                          : "Kamu"}
                      </span>
                      <p>{item.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
