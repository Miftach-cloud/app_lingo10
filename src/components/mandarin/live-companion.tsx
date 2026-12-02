"use client";

import "./live-companion.css";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Captions,
  CheckCircle2,
  Keyboard,
  Lightbulb,
  Mic,
  PhoneOff,
  Send,
  Settings2,
  ArrowUpRight,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { units } from "@/content/mandarin";
import { LiveGuessPanel } from "./live-guess-panel";
import {
  checkGuess,
  createGuessGame,
  gameInstruction,
  gameResultInstruction,
  type GuessGame,
  type GuessMode,
} from "@/lib/mandarin/live-game";
import { LiveCharacterSettings } from "./live-character-settings";
import { formatVibeSample, getBaoVibe, isSoftenRequest, previewCharacterLine, type BaoEmotion } from "@/lib/mandarin/bao-character";
import { LiveAvatar } from "./live-avatar";
import { gamePerformance, type GameBeat } from "@/lib/mandarin/game-performance";
import { POST_GUESS_PRACTICE } from "@/lib/mandarin/contextual-coaching";
import { pickRandomOpeningPhrase, type LiveOpeningPhrase } from "@/lib/mandarin/live-openings";
import { MONEY_PHRASE, isMoneyTranslationRequest, practicePreviewReply, type PracticePreview } from "@/lib/mandarin/practice-preview";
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
const RECENT_OPENINGS_KEY = "lingo10_recent_live_phrases";

function readRecentOpenings(): string[] {
  try {
    const raw = window.sessionStorage.getItem(RECENT_OPENINGS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

function rememberOpening(hanzi: string) {
  try {
    const prev = readRecentOpenings().filter((h) => h !== hanzi);
    const next = [...prev, hanzi].slice(-16);
    window.sessionStorage.setItem(RECENT_OPENINGS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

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
  const [unitId, setUnitId] = useState<string>("");

  const [inCall, setInCall] = useState(false);
  const [activeEngine, setActiveEngine] = useState<
    "gemini" | "openai" | "preview"
  >("preview");
  const [sessionState, setSessionState] = useState<LiveSessionState>("idle");
  const [audioLevel, setAudioLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const topic = useMemo(() => getLiveTopic(topicId), [topicId]);
  const [phraseCard, setPhraseCard] = useState<LivePhraseCard | null>(null);
  const [hint, setHint] = useState<LiveHint>({
    hanzi: "",
    pinyin: "",
    meaning: "",
  });
  const recentGameHanziRef = useRef<string[]>([]);

  const [showHint, setShowHint] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [muted, setMuted] = useState(false);
  const [hidePinyin, setHidePinyin] = useState(false);

  const [transcript, setTranscript] = useState<TranscriptItem[]>([]);
  const [turnCount, setTurnCount] = useState(0);
  const [typedInput, setTypedInput] = useState("");
  const [emotion, setEmotion] = useState<BaoEmotion>("happy");
  const pendingEmotionRef = useRef<BaoEmotion>("happy");
  const playbackStateRef = useRef<LiveSessionState>("idle");
  const userCaptionBufferRef = useRef("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showNotebook, setShowNotebook] = useState(false);
  const callGenerationRef = useRef(0);
  const connectionAbortRef = useRef<AbortController | null>(null);
  const softenedRef = useRef(false);
  const [sampleVisible, setSampleVisible] = useState(false);
  const [game, setGame] = useState<GuessGame | null>(null);
  const gameRef = useRef<GuessGame | null>(null);
  const previewPracticeRef = useRef<PracticePreview | null>(null);
  const gameAwaitingGuessRef = useRef(false);
  const gameGradedThisTurnRef = useRef(false);
  const userSpokeThisTurnRef = useRef(false);
  const [gameSummary, setGameSummary] = useState<string | null>(null);
  const companionName = progress.pet.name.trim() || "Zhao Lusi";
  const character = progress.pet.character;
  const commitGame = useCallback((next: GuessGame | null) => {
    gameRef.current = next;
    setGame(next);
  }, []);

  const effectiveGameCharacter = useCallback(
    () =>
      softenedRef.current
        ? { ...character, teasing: 0, gameBanter: false }
        : character,
    [character],
  );

  const checkCurrentGuess = useCallback(
    (
      roundId: string,
      answer: string,
      source: "tool" | "typed" | "fallback" = "tool",
    ): Record<string, unknown> => {
      const current = gameRef.current;
      if (!current) {
        return { error: "No active game. Continue normal conversation." };
      }
      const activeQ = current.questions[current.index];
      if (!activeQ) {
        return { error: "No active round." };
      }

      // Guard against the audio model calling check_guess prematurely during the question turn.
      if (source === "tool" && current.status === "guessing" && !gameAwaitingGuessRef.current) {
        return {
          waitingForLearner: true,
          instruction:
            "The learner has NOT answered yet! Ask ONLY the Indonesian clue now and wait silently for them to speak or type.",
        };
      }

      // Ignore stale tool calls targeting an earlier completed round.
      if (
        roundId &&
        roundId !== activeQ.id &&
        current.questions.slice(0, current.index).some((q) => q.id === roundId)
      ) {
        return {
          error:
            "That round is already finished. Do not grade it again; wait for the current round.",
        };
      }

      // If already graded/revealed on this round, return the authoritative state cleanly.
      if (current.status !== "guessing") {
        const delivery = gamePerformance(
          current,
          current.status === "correct" ? "correct" : "reveal",
          effectiveGameCharacter(),
        );
        return {
          alreadyGraded: true,
          suggestedExpression: delivery.emotion,
          deliveryHint: delivery.text,
          status: current.status,
          correct: current.status === "correct",
          score: current.correct,
          answer: activeQ.hanzi,
          pinyin: activeQ.pinyin,
          instruction:
            "Already graded. This input is an UNSCORED practice reply, not another guess. Respond to the actual input in the current repeat/apply conversation; do not restart repetition if already completed. Never change the score. The learner can press Next at any time.",
        };
      }

      const cleanAnswer = answer.trim();
      const next =
        current.lastAnswer === cleanAnswer && gameGradedThisTurnRef.current
          ? current
          : checkGuess(current, cleanAnswer);
      gameGradedThisTurnRef.current = true;
      commitGame(next);

      const isCorrect = next.status === "correct";
      const delivery = gamePerformance(
        next,
        isCorrect ? "correct" : "wrong",
        effectiveGameCharacter(),
      );
      pendingEmotionRef.current = delivery.emotion;
      if (source !== "tool") {
        setEmotion(delivery.emotion);
      }

      return {
        suggestedExpression: delivery.emotion,
        deliveryHint: delivery.text,
        status: next.status,
        correct: isCorrect,
        matchKind: next.lastMatchKind,
        score: next.correct,
        ...(isCorrect ? { answer: activeQ.hanzi, pinyin: activeQ.pinyin } : {}),
        instruction: isCorrect
          ? POST_GUESS_PRACTICE
          : next.lastMatchKind === "close"
            ? "Very close! Do NOT reveal the Mandarin answer yet or call show_phrase_card/update_hint. Cheer them on to try once more."
            : "Not matched yet. Do NOT reveal the Mandarin answer or call show_phrase_card/update_hint. Give one playful short retry prompt.",
      };
    },
    [commitGame, effectiveGameCharacter],
  );
  const vibe = getBaoVibe(character.vibe);
  useEffect(() => {
    if (!inCall) return;
    const started = Date.now();
    const timer = setInterval(() => setElapsedSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [inCall]);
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

  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewPlaybackMeterRef = useRef<{ ctx: AudioContext; raf: number | null } | null>(null);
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
            text: `${last.text}${/[.!?。！？]$/.test(last.text) && /^[A-Za-z]/.test(clean) ? " " : ""}${clean}`,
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

  const stopPreviewPlaybackMeter = useCallback(() => {
    const meter = previewPlaybackMeterRef.current;
    if (meter) {
      if (meter.raf !== null) cancelAnimationFrame(meter.raf);
      void meter.ctx.close().catch(() => {});
      previewPlaybackMeterRef.current = null;
    }
  }, []);

  const stopPreviewSpeech = useCallback(() => {
    stopPreviewPlaybackMeter();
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
  }, [stopPreviewPlaybackMeter]);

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
        // Ignore abort errors
      }
      previewRecognitionRef.current = null;
    }
  }, []);

  const cleanupCall = useCallback(() => {
    callGenerationRef.current += 1;
    connectionAbortRef.current?.abort();
    connectionAbortRef.current = null;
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
      callGenerationRef.current += 1;
      connectionAbortRef.current?.abort();
      if (previewAudioUrlRef.current) URL.revokeObjectURL(previewAudioUrlRef.current);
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
      const tone = previewCharacterLine(
        softenedRef.current ? { ...character, vibe: "friendly", teasing: 0 } : character,
        turnCountRef.current,
        companionName,
      );
      if (coachLang === "id" && !reply.performed) reply = { ...reply, text: `${tone.text} ${reply.text}` };
      pendingEmotionRef.current = reply.emotion ?? tone.emotion;
      setEmotion(pendingEmotionRef.current);
      setPhraseCard(reply.card);
      setHint(reply.hint);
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
            text: reply.text,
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
          setEmotion(pendingEmotionRef.current);
          setSessionState("speaking");
          if (previewPlaybackMeterRef.current) return;
          let ctx: AudioContext | null = null;
          try {
            ctx = new AudioContext();
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            ctx.createMediaElementSource(audio).connect(analyser);
            analyser.connect(ctx.destination);
            const samples = new Float32Array(analyser.fftSize);
            const meter = { ctx, raf: null as number | null };
            previewPlaybackMeterRef.current = meter;
            let smoothedPreview = 0;
            let lastPreviewEmit = 0;
            const tick = (nowMs: number) => {
              if (previewPlaybackMeterRef.current !== meter) return;
              analyser.getFloatTimeDomainData(samples);
              const rms = Math.min(
                1,
                Math.sqrt(
                  samples.reduce((sum, value) => sum + value * value, 0) /
                    samples.length,
                ) * 3.5,
              );
              const coeff = rms > smoothedPreview ? 0.36 : 0.16;
              smoothedPreview += (rms - smoothedPreview) * coeff;
              if (nowMs - lastPreviewEmit >= 32) {
                lastPreviewEmit = nowMs;
                setAudioLevel(smoothedPreview);
              }
              meter.raf = requestAnimationFrame(tick);
            };
            void ctx.resume().catch(() => {});
            meter.raf = requestAnimationFrame(tick);
          } catch { void ctx?.close().catch(() => {}); setAudioLevel(0.2); }
        };
        audio.onended = () => {
          stopPreviewPlaybackMeter();
          setAudioLevel(0);
          if (!holdingRef.current) setSessionState("ready");
        };
        audio.onerror = () => {
          stopPreviewPlaybackMeter();
          setAudioLevel(0);
          if (!holdingRef.current) setSessionState("ready");
          setErrorMsg(
            `Audio ${companionName} gagal diputar. Pastikan tab browser tidak di-mute.`,
          );
        };
        previewAudioRef.current = audio;

        await audio.play();
      } catch (err) {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
        setAudioLevel(0);
        setSessionState("ready");
        if (err instanceof DOMException && err.name === "NotAllowedError") {
          setErrorMsg(
            "Browser memblokir autoplay audio. Klik tombol Putar Pelafalan di kartu kanan untuk mengaktifkan suara.",
          );
        } else {
          setErrorMsg(
            `Gagal memutar suara ${companionName} dari server. Periksa koneksi internetmu.`,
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
      character,
      coachLang,
      companionName,
      progress.pet.customStyle,
      progress.pet.personality,
      progress.pitch,
      progress.rate,
      stopPreviewPlaybackMeter,
      stopPreviewSpeech,
    ],
  );

  const speakGamePreview = useCallback(
    (beat: GameBeat, current: GuessGame) => {
      const q = current.questions[current.index];
      const card =
        current.status === "guessing"
          ? { hanzi: "", pinyin: "", meaning: q.meaning }
          : q;
      const delivery = gamePerformance(current, beat, effectiveGameCharacter());
      if (beat === "correct" || beat === "reveal") {
        previewPracticeRef.current = { target: q, step: "repeat" };
      }
      if (beat === "question") {
        gameAwaitingGuessRef.current = true;
      }
      void speakPreviewReply({ ...delivery, performed: true, card, hint: card });
    },
    [effectiveGameCharacter, speakPreviewReply],
  );

  const previewGameAnswer = useCallback(
    (answer: string) => {
      const current = gameRef.current;
      if (!current) return false;
      if (current.status !== "guessing") {
        return false;
      }
      gameAwaitingGuessRef.current = true;
      gameGradedThisTurnRef.current = false;
      checkCurrentGuess(current.questions[current.index].id, answer, "typed");
      const next = gameRef.current!;
      speakGamePreview(
        next.status === "correct"
          ? "correct"
          : next.status === "revealed"
            ? "reveal"
            : "wrong",
        next,
      );
      return true;
    },
    [checkCurrentGuess, speakGamePreview],
  );

  const previewContextualAnswer = useCallback((text: string) => {
    const activeSettledGame =
      gameRef.current && gameRef.current.status !== "guessing"
        ? gameRef.current
        : null;
    if (coachLang !== "id" && !activeSettledGame) return false;
    if (isSoftenRequest(text)) {
      softenedRef.current = true;
      pendingEmotionRef.current = "gentle";
      setEmotion("gentle");
    }
    if (!activeSettledGame && isMoneyTranslationRequest(text)) {
      previewPracticeRef.current = { target: MONEY_PHRASE, step: "repeat" };
      void speakPreviewReply({ text: "我没有钱, wǒ méiyǒu qián. Artinya aku tidak punya uang. Coba ulang sekali.", performed: true, emotion: "gentle", card: MONEY_PHRASE, hint: MONEY_PHRASE });
      return true;
    }
    const practice = previewPracticeRef.current;
    if (!practice) return false;
    if (practice.step === "done") {
      if (!activeSettledGame) return false;
      const q = activeSettledGame.questions[activeSettledGame.index];
      void speakPreviewReply({
        text: `Latihan untuk “${q.hanzi}” sudah beres! Klik Soal berikutnya kalau mau lanjut ke soal selanjutnya.`,
        performed: true,
        emotion: "happy",
        card: q,
        hint: q,
      });
      return true;
    }
    if (!activeSettledGame && /ganti topik|ngobrol lain|keluar|selesai/i.test(text)) { previewPracticeRef.current = null; return false; }
    const next = practicePreviewReply(practice, text, effectiveGameCharacter());
    previewPracticeRef.current = next.state;
    void speakPreviewReply(next.reply);
    return true;
  }, [coachLang, effectiveGameCharacter, speakPreviewReply]);

  const announceGame = (next: GuessGame) => {
    previewPracticeRef.current = null;
    setShowHint(false);
    setErrorMsg(null);
    userCaptionBufferRef.current = "";
    gameGradedThisTurnRef.current = false;
    userSpokeThisTurnRef.current = false;
    if (activeEngine === "preview") {
      gameAwaitingGuessRef.current = true;
      speakGamePreview("question", next);
    } else {
      gameAwaitingGuessRef.current = false;
      controllerRef.current?.sendText(gameInstruction(next, effectiveGameCharacter()), {
        silent: true,
      });
    }
  };

  const canControlGame =
    inCall &&
    sessionState !== "connecting" &&
    sessionState !== "error" &&
    sessionState !== "idle" &&
    sessionState !== "listening";

  const startGuessing = (mode: GuessMode) => {
    if (!canControlGame) return;
    const next = createGuessGame(
      mode,
      unitId,
      Math.random,
      recentGameHanziRef.current,
    );
    if (!next.questions.length) {
      setErrorMsg(
        "Belum ada soal untuk unit ini. Pilih unit lain saat memulai panggilan.",
      );
      return;
    }
    recentGameHanziRef.current = [
      ...recentGameHanziRef.current.filter(
        (h) => !next.questions.some((q) => q.hanzi === h),
      ),
      ...next.questions.map((q) => q.hanzi),
    ].slice(-30);
    stopPreviewSpeech();
    cardSpeech.stop();
    setGameSummary(null);
    commitGame(next);
    announceGame(next);
  };

  const leaveGame = () => {
    previewPracticeRef.current = null;
    gameAwaitingGuessRef.current = false;
    gameGradedThisTurnRef.current = false;
    userSpokeThisTurnRef.current = false;
    commitGame(null);
    setShowHint(false);
    setPhraseCard(null);
    setHint({ hanzi: "", pinyin: "", meaning: "" });
    if (activeEngine === "preview") {
      stopPreviewSpeech();
      setSessionState("ready");
    } else {
      controllerRef.current?.sendText(
        `[BAO_GAME_END] Game finished. Return to spontaneous casual Mandarin chat; react briefly and either ask what they want to chat about or toss a fresh, different everyday phrase challenge.${softenedRef.current ? " Banter remains OFF for the rest of this call; stay calm and gentle with zero roasting or sarcasm." : ""}`,
        { silent: true },
      );
    }
  };

  const requestGameHint = () => {
    const current = gameRef.current;
    if (!current || current.status !== "guessing") return;
    const nextLevel = Math.min(2, current.hintLevel + 1) as 0 | 1 | 2;
    commitGame({ ...current, hintLevel: nextLevel });
    setShowHint(true);
  };

  const revealGuess = () => {
    const current = gameRef.current;
    if (!current || current.status !== "guessing" || !canControlGame) return;
    const nextResults = [...current.results];
    nextResults[current.index] = "revealed";
    const next: GuessGame = {
      ...current,
      status: "revealed",
      results: nextResults,
    };
    gameAwaitingGuessRef.current = false;
    gameGradedThisTurnRef.current = true;
    commitGame(next);
    const q = next.questions[next.index];
    if (activeEngine === "preview") speakGamePreview("reveal", next);
    else
      controllerRef.current?.sendText(
        `[BAO_GAME_REVEAL] Round ${q.id}. The learner chose to reveal. The answer is ${q.hanzi} (${q.pinyin}) meaning ${JSON.stringify(q.meaning)}. Drop the mock attitude, call set_expression("gentle"), and briefly help the learner say the answer. No point awarded.${softenedRef.current ? " Banter remains OFF for the rest of this call; keep follow-up gentle." : ""} ${POST_GUESS_PRACTICE}`,
        { silent: true },
      );
  };

  const nextGuess = () => {
    const current = gameRef.current;
    if (!current || current.status === "guessing" || !canControlGame) return;
    if (current.index + 1 === current.questions.length) {
      const label = current.mode === "word" ? "Tebak kata" : "Tebak kalimat";
      const bonusXp = current.correct * 10 + 10;
      saveSession(
        `${label} bersama ${progress.pet.name}`,
        current.correct,
        current.questions.length,
      );
      updateProgress((p) => ({
        ...p,
        xp: p.xp + bonusXp,
        activities: {
          ...p.activities,
          [todayKey()]: (p.activities[todayKey()] ?? 0) + 1,
        },
      }));
      setGameSummary(
        `${label} selesai! ${current.correct}/${current.questions.length} benar (+${bonusXp} XP tersimpan di riwayat).`,
      );
      leaveGame();
      return;
    }
    const next: GuessGame = {
      ...current,
      index: current.index + 1,
      status: "guessing",
      attempts: 0,
      hintLevel: 0,
      lastAnswer: "",
      lastMatchKind: null,
      lastSimilarity: 0,
    };
    commitGame(next);
    announceGame(next);
  };

  const submitTypedGuess = (rawText: string, displayCaption?: string) => {
    const clean = rawText.trim();
    const visibleText = (displayCaption ?? clean).trim();
    if (!clean || !canControlGame || sessionState === "thinking" || holdingRef.current) return;
    if (isSoftenRequest(clean)) {
      softenedRef.current = true;
      pendingEmotionRef.current = "gentle";
      setEmotion("gentle");
    }
    setErrorMsg(null);

    const currentGame = gameRef.current;
    if (
      currentGame &&
      currentGame.status !== "guessing" &&
      /^(next|lanjut|berikutnya|soal berikutnya)$/i.test(clean)
    ) {
      nextGuess();
      return;
    }

    turnCountRef.current += 1;
    setTurnCount(turnCountRef.current);

    if (activeEngine === "preview") {
      appendCaption("user", visibleText, false);
      if (previewGameAnswer(clean)) return;
      if (previewContextualAnswer(clean)) return;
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

    if (currentGame && currentGame.status === "guessing") {
      gameAwaitingGuessRef.current = true;
      gameGradedThisTurnRef.current = false;
      appendCaption("user", visibleText, false);
      checkCurrentGuess(currentGame.questions[currentGame.index].id, clean, "typed");
      const updated = gameRef.current!;
      const delivery = gamePerformance(
        updated,
        updated.status === "correct" ? "correct" : "wrong",
        effectiveGameCharacter(),
      );
      controllerRef.current?.sendText(
        gameResultInstruction(updated, clean, delivery, softenedRef.current),
        { silent: true },
      );
      return;
    }

    appendCaption("user", visibleText, false);
    controllerRef.current?.sendText(
      `[BAO_TYPED_MESSAGE] The learner sent written text, not speech. Do not assess their voice, tones, or pronunciation. ${softenedRef.current ? "Banter is OFF for the rest of this call. Keep the response gentle; no sarcasm, roasting, mock anger, or teasing callbacks." : ""} Learner text: ${JSON.stringify(clean)}`,
      { silent: true },
    );
  };

  const startLiveCall = async () => {
    commitGame(null);
    setGameSummary(null);
    if (connectionAbortRef.current) return;
    const generation = ++callGenerationRef.current;
    const abort = new AbortController();
    connectionAbortRef.current = abort;
    const current = () => generation === callGenerationRef.current && !abort.signal.aborted;
    setElapsedSeconds(0);
    softenedRef.current = false;
    previewPracticeRef.current = null;
    pendingEmotionRef.current = vibe.emotion;
    playbackStateRef.current = "connecting";
    setEmotion(vibe.emotion);
    setErrorMsg(null);
    setCallEndedSummary(null);
    setTranscript([]);
    setTurnCount(0);
    turnCountRef.current = 0;
    setPhraseCard(null);
    setHint({
      hanzi: "",
      pinyin: "",
      meaning:
        coachLang === "en"
          ? 'Try answering however you can, or just say "I don\'t know" and I\'ll teach you!'
          : 'Coba jawab semampumu, atau bilang "tidak tahu" biar langsung diajarin!',
    });
    setShowHint(false);
    setActiveEngine(capability.activeProvider);
    setInCall(true);
    setSessionState("connecting");

    try {
      const excludeHanzi = readRecentOpenings();
      const response = await fetch("/api/mandarin/live/token", {
        signal: abort.signal,
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          petName: companionName,
          character,
          personality: progress.pet.personality,
          customLabel: progress.pet.customLabel,
          customStyle: progress.pet.customStyle,
          coachLang,
          topicId,
          unitId,
          preferredProvider,
          excludeHanzi,
        }),
      });

      const data = (await response.json()) as
        | GeminiTokenPayload
        | OpenAiTokenPayload
        | { provider: "preview"; openingPhrase?: LiveOpeningPhrase; message?: string }
        | { error: string };

      if (!current()) return;
      if (!response.ok || "error" in data) {
        throw new Error(
          "error" in data ? data.error : "Gagal memulai sesi Ruang Suara.",
        );
      }

      if (data.openingPhrase?.hanzi) {
        rememberOpening(data.openingPhrase.hanzi);
      }

      if (data.provider === "preview") {
        setActiveEngine("preview");
        const opening =
          data.openingPhrase ??
          pickRandomOpeningPhrase({ topicId, unitId, excludeHanzi });
        rememberOpening(opening.hanzi);
        previewPracticeRef.current = {
          target: {
            id: "opening-practice",
            hanzi: opening.hanzi,
            pinyin: opening.pinyin,
            meaning: coachLang === "en" ? opening.meaningEn : opening.meaning,
          },
          step: "challenge",
          opening,
        };
        const greeting = buildPreviewGreeting(
          companionName,
          progress.pet.personality,
          coachLang,
          topicId,
          opening,
        );
        await speakPreviewReply(greeting);
        return;
      }

      const callbacks = {
        onStateChange: (next: LiveSessionState) => {
          if (!current()) return;
          playbackStateRef.current = next;
          if (next === "speaking") setEmotion(pendingEmotionRef.current);
          setSessionState(next);
        },
        onAudioLevel: (lvl: number) => {
          if (current()) setAudioLevel(lvl);
        },
        onPhraseCard: (card: LivePhraseCard) => {
          if (!current() || gameRef.current?.status === "guessing") return;
          setPhraseCard(card);
          // Keep the hint useful even when the model omits update_hint this turn.
          setHint(card);
        },
        onHint: (nextHint: LiveHint) => {
          if (!current() || gameRef.current?.status === "guessing") return;
          setHint(nextHint);
        },
        onCaption: (ev: {
          role: "assistant" | "user";
          text: string;
          isDelta: boolean;
        }) => {
          if (!current()) return;
          if (ev.role === "user") {
            userCaptionBufferRef.current = ev.isDelta
              ? userCaptionBufferRef.current + ev.text
              : ev.text;
            if (isSoftenRequest(userCaptionBufferRef.current)) {
              softenedRef.current = true;
              pendingEmotionRef.current = "gentle";
              setEmotion("gentle");
            }
          }
          appendCaption(ev.role, ev.text, ev.isDelta);
        },
        onGuess: (roundId: string, answer: string) =>
          current()
            ? checkCurrentGuess(roundId, answer, "tool")
            : { error: "Call ended" },
        onTurnComplete: () => {
          if (!current()) return;
          const activeGame = gameRef.current;
          if (!activeGame) return;
          if (activeGame.status === "guessing") {
            if (!gameAwaitingGuessRef.current) {
              // The [BAO_GAME] clue turn just finished; now accept the learner's guess!
              gameAwaitingGuessRef.current = true;
            } else if (
              userSpokeThisTurnRef.current &&
              !gameGradedThisTurnRef.current
            ) {
              // Fallback: if the model spoke without calling check_guess, grade the transcribed voice answer locally so the UI card never stalls!
              const spoken = userCaptionBufferRef.current.trim();
              if (spoken) {
                const activeQ = activeGame.questions[activeGame.index];
                if (activeQ) {
                  checkCurrentGuess(activeQ.id, spoken, "fallback");
                }
              }
            }
          }
          userSpokeThisTurnRef.current = false;
        },
        onExpression: (next: BaoEmotion) => {
          if (!current()) return;
          const cue = softenedRef.current && (next === "stern" || next === "teasing") ? "gentle" : next;
          pendingEmotionRef.current = cue;
          if (playbackStateRef.current === "speaking" || mutedRef.current)
            setEmotion(cue);
        },
        onError: (msg: string) => {
          if (current()) setErrorMsg(msg);
        },
      };

      const controller =
        data.provider === "gemini"
          ? await connectGeminiLiveSession(data, callbacks, abort.signal)
          : await connectOpenAiRealtimeSession(data, callbacks, abort.signal);

      if (!current()) { controller.disconnect(); return; }
      controller.setMuted(mutedRef.current);
      controllerRef.current = controller;
      setActiveEngine(data.provider);
    } catch (error) {
      if (!current()) return;
      cleanupCall();
      const rawMessage =
        error instanceof Error ? error.message : "Gagal memulai sesi suara.";
      const friendly =
        error instanceof Error && error.name === "NotAllowedError"
          ? `Izin mikrofon ditolak browser. Aktifkan mikrofon untuk berbicara langsung dengan ${companionName}.`
          : rawMessage;
      setErrorMsg(friendly);
      setInCall(false);
    }
  };

  const startPreviewMicAndRecognition = useCallback(async () => {
    previewRecognizedTextRef.current = "";
    previewRecognitionErrorRef.current = null;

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

    if (!holdingRef.current) return;
    const win = window as BrowserRecognitionWindow;
    const RecognitionCtor =
      win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      previewRecognitionErrorRef.current = "unsupported";
      return;
    }

    try {
      const rec = new RecognitionCtor();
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
    if (!inCall || sessionState === "connecting" || sessionState === "error" || sessionState === "idle") return;
    if (holdingRef.current) return;
    holdingRef.current = true;
    holdStartedAtRef.current = Date.now();
    userCaptionBufferRef.current = "";
    gameGradedThisTurnRef.current = false;
    userSpokeThisTurnRef.current = false;
    if (gameRef.current?.status === "guessing") {
      gameAwaitingGuessRef.current = true;
    }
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

      previewReleaseTimerRef.current = setTimeout(() => {
        previewRecognitionRef.current = null;
        const spoken = previewRecognizedTextRef.current.trim();
        if (isSoftenRequest(spoken)) {
          softenedRef.current = true;
          pendingEmotionRef.current = "gentle";
          setEmotion("gentle");
        }
        const recErr = previewRecognitionErrorRef.current;

        if (!spoken) {
          setSessionState("ready");
          setShowKeyboard(true);
          if (recErr === "not-allowed") {
            setErrorMsg(
              "Izin mikrofon ditolak browser. Aktifkan mikrofon, atau balas lewat Mode Ketik di bawah.",
            );
          } else if (
            recErr === "network" ||
            recErr === "service-not-allowed" ||
            recErr === "unsupported"
          ) {
            setErrorMsg(
              "Pengenalan suara belum tersedia di browser ini. Kamu tetap bisa ngobrol lewat tombol keyboard.",
            );
          } else {
            setErrorMsg(
              "Suara belum tertangkap jelas. Tahan tombol lebih lama sambil berbicara, atau pakai Mode Ketik.",
            );
          }
          return;
        }

        turnCountRef.current += 1;
        setTurnCount(turnCountRef.current);
        appendCaption("user", spoken, false);
        if (previewGameAnswer(spoken)) return;
        if (previewContextualAnswer(spoken)) return;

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
      setErrorMsg(
        "Tahan tombol lebih lama sambil berbicara, baru lepaskan saat selesai.",
      );
      return;
    }

    turnCountRef.current += 1;
    setTurnCount(turnCountRef.current);
    if (gameRef.current?.status === "guessing") {
      userSpokeThisTurnRef.current = true;
    }
    controllerRef.current?.stopTalking();
  }, [
    activeEngine,
    appendCaption,
    coachLang,
    progress.pet.name,
    progress.pet.personality,
    previewGameAnswer,
    previewContextualAnswer,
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
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "SELECT" || (event.target as HTMLElement)?.isContentEditable) return;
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
    window.addEventListener("blur", handleHoldEnd);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", handleHoldEnd);
    };
  }, [handleHoldEnd, handleHoldStart, inCall, showKeyboard]);

  const handleSendTyped = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = typedInput.trim();
    if (!clean || !canControlGame || sessionState === "thinking" || holdingRef.current) return;
    setTypedInput("");
    submitTypedGuess(clean);
  };

  const toggleMute = () => {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    controllerRef.current?.setMuted(next);
    if (previewAudioRef.current) {
      previewAudioRef.current.muted = next;
    }
    if (next) cardSpeech.stop();
  };

  const handleEndCall = () => {
    commitGame(null);
    const completedTurns = turnCountRef.current;
    cleanupCall();
    setInCall(false);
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
        `Ruang Suara: ${topic.titleId}`,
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

  const isListening = sessionState === "listening";
  const isThinking = sessionState === "thinking";
  const isSpeaking = sessionState === "speaking";

  const waveHeights = [0.55, 0.9, 1.0, 0.8, 0.5].map((weight) => {
    if (isSpeaking || isListening) {
      const activeAmp = Math.max(0.25, audioLevel);
      return Math.round(7 + activeAmp * weight * 18);
    }
    return 7;
  });

  const activeUnit = unitId ? units.find((u) => u.id === unitId) : undefined;

  const statusText = sessionState === "error" || sessionState === "idle" ? "Koneksi berhenti. Mulai ulang, yuk." : sessionState === "connecting" ? "Lagi menghubungkan…" : isListening ? "Dengerin lo dulu…" : isThinking ? "Hmm, sebentar…" : isSpeaking ? `${companionName} lagi ngomong` : "Giliran lo. Santai aja.";
  const duration = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:${String(elapsedSeconds % 60).padStart(2, "0")}`;
  const playPhrase = (text: string) => {
    if (muted || isSpeaking || isListening || isThinking) return;
    void cardSpeech.speak(text, speechOptionsFromProgress(progress));
  };

  return (
    <div className={`bao-studio ${inCall ? "in-call" : "in-lobby"}`}>
      <header className="bao-header">
        <Link href="/conversation" className="bao-back" aria-label="Kembali ke percakapan" onClick={() => cleanupCall()}><ArrowLeft size={18} /></Link>
        <Link href="/" className="bao-brand" onClick={() => cleanupCall()}>lingo<span>10</span><small>LIVE CALL</small></Link>
        <div className="bao-header-status"><i className={inCall ? "on" : ""} />{inCall ? <><span>{activeEngine === "preview" ? "Demo" : "Live"}</span><time>{duration}</time></> : "Mandarin, tapi seru."}</div>
      </header>
      <main className="bao-main">
        {!inCall ? <>
          {callEndedSummary && <div className="bao-summary" role="status"><CheckCircle2 size={22} /><div><strong>Satu obrolan, selangkah lebih pede.</strong><p>{callEndedSummary.turns} giliran · {callEndedSummary.topicTitle} · +{callEndedSummary.xpEarned} XP tersimpan</p></div><button type="button" aria-label="Tutup ringkasan" onClick={() => setCallEndedSummary(null)}>×</button></div>}
          <div className="bao-lobby">
            <section className={`bao-welcome palette-${progress.pet.color}`}>
              <div className="bao-eyebrow"><span /> YOUR MANDARIN BESTIE</div>
              <h1>Ngobrol dikit.<br /><em>Jago pelan-pelan.</em></h1>
              <p className="bao-intro">Salah nada? Santai. {companionName} bakal bantu.<br />Mungkin sambil ngeledek dikit.</p>
              <div className={`bao-mascot-showcase energy-${character.energy}`}>
                <span className="bao-doodle doodle-one">你好!</span><span className="bao-doodle doodle-two">✦</span>
                <div className="bao-orbit" /><LiveAvatar pet={progress.pet} emotion={sampleVisible ? vibe.emotion : "happy"} className="bao-avatar" />
                <span className="bao-name-tag">{companionName} <span>{vibe.emoji} {vibe.label}</span></span>
              </div>
              <button type="button" className="bao-sample" onClick={() => setSampleVisible(v => !v)} aria-expanded={sampleVisible}><Sparkles size={16} />{sampleVisible ? "Tutup contoh karakter" : "Intip gaya ngomongnya"}<ArrowUpRight size={16} /></button>
              {sampleVisible && <div className="bao-sample-quote" role="status"><small>CONTOH GAYA · BUKAN RESPONS LIVE</small><p>“{formatVibeSample(vibe, companionName)}”</p></div>}
              {errorMsg && <p className="bao-error" role="alert">{errorMsg}</p>}
              <button type="button" className="bao-start" onClick={startLiveCall}><Mic size={21} /><span>{capability.configured ? `Telepon ${companionName}` : `Coba ngobrol dengan ${companionName}`}</span><ArrowUpRight size={20} /></button>
              <p className="bao-start-note">{capability.configured ? "Suara langsung · tahan untuk bicara · boleh menyela" : "Demo respons lokal · belum terhubung ke AI live"}</p>
              <Link href="/pet" className="bao-appearance"><Settings2 size={14} />Ganti tampilan & nama {companionName}</Link>
            </section>
            <section className="bao-setup" aria-label="Siapkan panggilan">
              <div className="bao-setup-heading"><span className="bao-step">01</span><div><h2>Hari ini, {companionName} jadi siapa?</h2><p>Teman yang cocok sama mood lo.</p></div></div>
              <LiveCharacterSettings companionName={companionName} value={character} onChange={next => { updateProgress(p => ({ ...p, pet: { ...p.pet, character: next } })); setSampleVisible(true); }} />
              <div className="bao-setup-heading"><span className="bao-step">02</span><div><h2>Mau ngobrolin apa?</h2><p>Mulai ringan. Nanti biarin obrolannya jalan.</p></div></div>
              <div className="bao-topics">{LIVE_TOPICS.map(item => <button type="button" key={item.id} aria-pressed={topicId === item.id} className={topicId === item.id ? "selected" : ""} onClick={() => setTopicId(item.id)}><span>{item.emoji}</span>{item.titleId}</button>)}</div>
              <div className="bao-select-row"><label htmlFor="bao-unit">Fokus latihan<select id="bao-unit" value={unitId} onChange={e => setUnitId(e.target.value)}><option value="">Obrolan bebas</option>{units.map((u, i) => <option key={u.id} value={u.id}>Unit {i + 1} · {u.title}</option>)}</select></label>
                <label htmlFor="bao-language">Bahasa pengantar<select id="bao-language" value={coachLang} onChange={e => setCoachLang(e.target.value as CoachLanguage)}><option value="id">Indonesia + 中文</option><option value="en">English + 中文</option></select></label></div>
              {capability.availableProviders.length === 2 && <label className="bao-provider" htmlFor="bao-provider">Layanan suara<select id="bao-provider" value={preferredProvider} onChange={e => setPreferredProvider(e.target.value as "auto" | "gemini" | "openai")}><option value="auto">Otomatis</option><option value="gemini">Gemini Live</option><option value="openai">OpenAI Realtime</option></select></label>}
              <div className="bao-tip"><Lightbulb size={18} /><p>Target kecil: <strong>{TARGET_TURNS} giliran ngobrol.</strong> Ada pinyin dan ide jawaban kalau kehabisan kata.</p></div>
              {!capability.configured && <p className="bao-demo-note">Mode demo memakai balasan contoh. Deskripsi karakter bebas dan intonasi dinamis bekerja saat layanan AI live terhubung.</p>}
            </section>
          </div>
        </> : <>
          <div className="bao-call-heading"><div><span className="bao-eyebrow">LAGI NONGKRONG BARENG</span><h1>{companionName}<span>{vibe.emoji} {vibe.label}</span></h1></div><div className="bao-session-topic"><span>{topic.emoji} {activeUnit?.title ?? topic.titleId}</span><small>{turnCount} / {TARGET_TURNS} giliran</small></div></div>
          <div className={`bao-call-layout ${showNotebook ? "notebook-open" : ""}`}>
            <section className={`bao-call-stage palette-${progress.pet.color} state-${sessionState} energy-${character.energy} ${game ? "has-game" : ""}`}>
              <div className="bao-stage-top"><span className="bao-state" role="status"><i />{statusText}</span><button className="bao-notebook-toggle" type="button" aria-pressed={showNotebook} onClick={() => setShowNotebook(v => !v)}><BookOpen size={15} /><span>Catatan</span></button></div>
              <LiveGuessPanel
                companionName={companionName}
                game={game}
                disabled={!canControlGame}
                canSubmit={canControlGame && !isThinking}
                canPlayAudio={!muted && !isSpeaking && !isListening && !isThinking}
                showHint={showHint}
                onStart={startGuessing}
                onSubmitGuess={submitTypedGuess}
                onRequestHint={requestGameHint}
                onReveal={revealGuess}
                onNext={nextGuess}
                onStop={leaveGame}
                onSpeakAnswer={playPhrase}
              />
              {gameSummary && !game && <p className="bao-game-summary" role="status">{gameSummary}</p>}
              {!game && phraseCard && <div className="bao-floating-phrase" key={phraseCard.hanzi}><div><small>COBA UCAPKAN</small><p lang="zh-CN" className="hanzi">{phraseCard.hanzi}</p>{!hidePinyin && <span className="bao-pinyin">{phraseCard.pinyin}</span>}<span className="bao-meaning">{phraseCard.meaning}</span></div><button type="button" className="bao-icon" aria-label="Dengarkan frasa" disabled={muted || isSpeaking || isListening || isThinking} onClick={() => playPhrase(phraseCard.hanzi)}><Volume2 size={18} /></button></div>}
              <div className="bao-live-mascot"><div className="bao-audio-halo" style={{ transform: `scale(${1 + audioLevel * .2})` }} /><LiveAvatar pet={progress.pet} emotion={isListening ? "gentle" : emotion} talking={isSpeaking} audioLevel={audioLevel} listening={isListening} thinking={isThinking} happy={isSpeaking && character.energy === 3} className="bao-avatar" /></div>
              <div className={`bao-wave ${isSpeaking || isListening ? "active" : ""}`} aria-hidden="true">{waveHeights.map((h, i) => <i key={i} style={{ height: h }} />)}</div>
              <div className="bao-captions" aria-live="polite" aria-atomic="true">{showCaptions ? <><p>{latestAssistantCaption || (sessionState === "connecting" ? `Sebentar ya, ${companionName} lagi siap-siap…` : `${companionName} akan menyapa sebentar lagi.`)}</p>{latestUserCaption && <span>Kamu: {latestUserCaption}</span>}</> : <p className="bao-caption-off">Subtitle disembunyikan. Fokus dengerin {companionName}.</p>}</div>
              <div className="bao-call-controls">
                {(errorMsg || cardSpeech.error) && <p className="bao-error" role="alert">{errorMsg ?? cardSpeech.error}</p>}
                {(!game || game.status !== "guessing") && showHint && (hint.hanzi || hint.meaning) && <div className="bao-hint" role="status"><Lightbulb size={18} /><div><small>BISA JAWAB BEGINI</small>{hint.hanzi && <p lang="zh-CN">{hint.hanzi}</p>}{!hidePinyin && hint.pinyin && <span>{hint.pinyin}</span>}<span>{hint.meaning}</span></div><button type="button" aria-label="Tutup ide jawaban" onClick={() => setShowHint(false)}>×</button></div>}
                {showKeyboard && <form className="bao-keyboard" onSubmit={handleSendTyped}><label className="bao-sr-only" htmlFor="bao-message">Balasan untuk {companionName}</label><input id="bao-message" autoFocus value={typedInput} onChange={e => setTypedInput(e.target.value)} placeholder="Ketik Mandarin atau Indonesia…" maxLength={240} disabled={sessionState === "connecting"} /><button type="submit" aria-label="Kirim balasan" disabled={!typedInput.trim() || isThinking || isListening || sessionState === "connecting" || sessionState === "error" || sessionState === "idle"}><Send size={19} /></button></form>}
                <div className="bao-control-dock">
                  <button type="button" className={`bao-control ${showKeyboard ? "selected" : ""}`} aria-label="Mode ketik" aria-pressed={showKeyboard} onClick={() => setShowKeyboard(v => !v)}><Keyboard size={20} /><span>Ketik</span></button>
                  <button type="button" className={`bao-control ${showHint ? "selected" : ""}`} aria-label="Ide jawaban" aria-pressed={showHint} onClick={() => { if (game?.status === "guessing") { requestGameHint(); } else { setShowHint(v => !v); } }}><Lightbulb size={20} /><span>Ide</span></button>
                  <button type="button" className={`bao-mic ${isListening ? "recording" : ""}`} disabled={sessionState === "connecting" || sessionState === "error" || sessionState === "idle"} aria-label="Tahan untuk bicara" aria-pressed={isListening} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); handleHoldStart(); }} onPointerUp={handleHoldEnd} onPointerCancel={handleHoldEnd} onLostPointerCapture={handleHoldEnd} onKeyDown={e => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); handleHoldStart(); } }} onKeyUp={e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); handleHoldEnd(); } }} onBlur={handleHoldEnd} onContextMenu={e => e.preventDefault()}>{isListening ? <Square size={25} fill="currentColor" /> : <Mic size={29} />}</button>
                  <button type="button" className={`bao-control ${muted ? "selected" : ""}`} aria-label={muted ? `Aktifkan suara ${companionName}` : `Bisukan suara ${companionName}`} aria-pressed={muted} onClick={toggleMute}>{muted ? <VolumeX size={20} /> : <Volume2 size={20} />}<span>Suara</span></button>
                  <button type="button" className="bao-control bao-hangup" aria-label="Akhiri panggilan" onClick={handleEndCall}><PhoneOff size={21} /><span>Akhiri</span></button>
                </div>
                <p className="bao-mic-help">{isListening ? "Lepaskan untuk kirim" : sessionState === "connecting" ? "Menyiapkan panggilan…" : "Tahan mikrofon untuk bicara"}<span>{isSpeaking ? "Boleh menyela, kok." : "atau tahan Spasi"}</span></p>
                <div className="bao-caption-options"><button type="button" aria-pressed={showCaptions} onClick={() => setShowCaptions(v => !v)}><Captions size={14} />Subtitle {showCaptions ? "aktif" : "mati"}</button><span>·</span><button type="button" aria-pressed={!hidePinyin} onClick={() => setHidePinyin(v => !v)}>Pinyin {hidePinyin ? "mati" : "aktif"}</button>{activeEngine === "preview" && <span className="bao-demo-label">DEMO LOKAL</span>}</div>
              </div>
            </section>
            {showNotebook && <aside className="bao-notebook"><div className="bao-notebook-heading"><h2>Catatan obrolan</h2><button type="button" aria-label="Tutup catatan" onClick={() => setShowNotebook(false)}>×</button></div><p className="bao-notebook-note">Catatan hanya untuk sesi ini. XP tersimpan setelah panggilan selesai.</p><div className="bao-transcript">{transcript.length === 0 ? <p>Obrolan kalian muncul di sini.</p> : transcript.map(item => <div key={item.id} className={`bao-message ${item.role}`}><small>{item.role === "assistant" ? companionName : "Kamu"}</small><p>{item.text}</p></div>)}</div><button type="button" className="bao-notebook-action" onClick={() => { setShowHint(true); setShowNotebook(false); }}><RotateCcw size={15} />Lihat ide jawaban</button></aside>}
          </div>
        </>}
      </main>
      {!inCall && <footer className="bao-footer"><span>中文 · Sedikit setiap hari, lebih pede setiap kali.</span><span>HSK 1 · Lingo10</span></footer>}
    </div>
  );
}
