"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  MANDARIN_FEMALE_VOICES,
  resolveNeuralVoice,
  type PetPersonality,
} from "@/lib/mandarin/personas";

export interface SpeakOptions {
  rate?: number;
  pitch?: number;
  voiceURI?: string;
  personality?: PetPersonality;
  customStyle?: string;
}

// Shared client-side blob URL cache so repeated clicks on any word play instantly.
const MAX_CLIENT_AUDIO_CACHE = 120;
const clientAudioCache = new Map<string, string>();

function getClientCachedUrl(key: string): string | undefined {
  const existing = clientAudioCache.get(key);
  if (!existing) return undefined;
  clientAudioCache.delete(key);
  clientAudioCache.set(key, existing);
  return existing;
}

function setClientCachedUrl(key: string, url: string) {
  if (clientAudioCache.has(key)) {
    const previous = clientAudioCache.get(key);
    if (previous && previous !== url) URL.revokeObjectURL(previous);
    clientAudioCache.delete(key);
  } else if (clientAudioCache.size >= MAX_CLIENT_AUDIO_CACHE) {
    const oldestKey = clientAudioCache.keys().next().value;
    if (oldestKey) {
      const oldestUrl = clientAudioCache.get(oldestKey);
      if (oldestUrl) URL.revokeObjectURL(oldestUrl);
      clientAudioCache.delete(oldestKey);
    }
  }
  clientAudioCache.set(key, url);
}

function mandarinBrowserVoices(synth: SpeechSynthesis): SpeechSynthesisVoice[] {
  return synth
    .getVoices()
    .filter((voice) =>
      /^(zh[-_]CN|zh[-_]TW|zh[-_]Hans(?:[-_]CN)?|cmn(?:[-_]CN)?)$/i.test(
        voice.lang,
      ),
    );
}

export function useMandarinSpeech() {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeProvider, setActiveProvider] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const mountedRef = useRef(false);
  const requestIdRef = useRef(0);

  const stop = useCallback(() => {
    requestIdRef.current += 1;

    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }

    if (audioRef.current) {
      const audio = audioRef.current;
      audio.onplaying = null;
      audio.onended = null;
      audio.onpause = null;
      audio.onerror = null;
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // Ignore media reset errors
      }
      audioRef.current = null;
    }

    if (utteranceRef.current) {
      utteranceRef.current = null;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    }

    if (mountedRef.current) {
      setLoading(false);
      setSpeaking(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const hasBrowserSynth =
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      "SpeechSynthesisUtterance" in window;

    const refresh = () => {
      if (!mountedRef.current || !hasBrowserSynth) return;
      setVoices(mandarinBrowserVoices(window.speechSynthesis));
    };

    const timer = setTimeout(refresh, 0);
    if (hasBrowserSynth) {
      window.speechSynthesis.addEventListener("voiceschanged", refresh);
    }

    return () => {
      mountedRef.current = false;
      clearTimeout(timer);
      if (hasBrowserSynth) {
        window.speechSynthesis.removeEventListener("voiceschanged", refresh);
      }
      stop();
    };
  }, [stop]);

  const speakWithBrowserFallback = useCallback(
    (text: string, options: SpeakOptions, currentReqId: number): boolean => {
      if (
        typeof window === "undefined" ||
        !("speechSynthesis" in window) ||
        !("SpeechSynthesisUtterance" in window)
      ) {
        return false;
      }

      const synth = window.speechSynthesis;
      const available = mandarinBrowserVoices(synth);
      if (mountedRef.current) setVoices(available);

      const voice =
        available.find((v) => v.voiceURI === options.voiceURI) ??
        available.find((v) => v.localService) ??
        available[0];

      if (!voice) return false;

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "zh-CN";
      utterance.voice = voice;
      utterance.rate = Math.min(1.2, Math.max(0.5, options.rate ?? 0.85));
      utterance.pitch = Math.min(
        1.4,
        Math.max(0.7, 1 + (options.pitch ?? 0) / 30),
      );
      utteranceRef.current = utterance;

      utterance.onstart = () => {
        if (!mountedRef.current || requestIdRef.current !== currentReqId) return;
        setLoading(false);
        setSpeaking(true);
        setActiveProvider("browser");
      };

      utterance.onend = () => {
        if (!mountedRef.current || requestIdRef.current !== currentReqId) return;
        utteranceRef.current = null;
        setSpeaking(false);
      };

      utterance.onerror = () => {
        if (!mountedRef.current || requestIdRef.current !== currentReqId) return;
        utteranceRef.current = null;
        setLoading(false);
        setSpeaking(false);
      };

      try {
        synth.cancel();
        synth.resume();
        synth.speak(utterance);
        return true;
      } catch {
        utteranceRef.current = null;
        return false;
      }
    },
    [],
  );

  const playBlobUrl = useCallback(
    async (url: string, currentReqId: number) => {
      const audio = new Audio(url);
      audio.preload = "auto";
      audioRef.current = audio;

      audio.onplaying = () => {
        if (!mountedRef.current || requestIdRef.current !== currentReqId) return;
        setLoading(false);
        setSpeaking(true);
      };

      audio.onended = () => {
        if (!mountedRef.current || requestIdRef.current !== currentReqId) return;
        audioRef.current = null;
        setSpeaking(false);
      };

      audio.onerror = () => {
        if (!mountedRef.current || requestIdRef.current !== currentReqId) return;
        audioRef.current = null;
        setLoading(false);
        setSpeaking(false);
        setError("Audio gagal diputar di browser. Coba tekan tombol dengarkan sekali lagi.");
      };

      await audio.play();
    },
    [],
  );

  const speak = useCallback(
    async (text: string, options: SpeakOptions = {}) => {
      const cleanText = text.trim();
      if (!cleanText) return;

      stop();
      const currentReqId = requestIdRef.current;

      if (mountedRef.current) {
        setError(null);
        setLoading(true);
      }

      const personality = options.personality ?? "cheerful";
      const rate = Math.min(1.2, Math.max(0.5, options.rate ?? 0.85));
      const pitch = Math.min(16, Math.max(-12, options.pitch ?? 0));
      const voice = resolveNeuralVoice(options.voiceURI, personality);
      const customStyle = (options.customStyle ?? "").trim();

      const cacheKey = `${voice}|${rate.toFixed(2)}|${pitch}|${personality}|${customStyle}|${cleanText}`;
      const cachedUrl = getClientCachedUrl(cacheKey);

      if (cachedUrl) {
        try {
          await playBlobUrl(cachedUrl, currentReqId);
          return;
        } catch {
          // If cached blob somehow fails, fall through to fresh fetch
        }
      }

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch("/api/mandarin/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: cleanText,
            voice,
            rate,
            pitch,
            personality,
            customStyle,
          }),
          signal: controller.signal,
        });

        if (!mountedRef.current || requestIdRef.current !== currentReqId) return;

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const providerHeader = response.headers.get("X-TTS-Provider") ?? "neural";
        const blob = await response.blob();
        if (!mountedRef.current || requestIdRef.current !== currentReqId) return;

        if (blob.size === 0) {
          throw new Error("Audio kosong");
        }

        const blobUrl = URL.createObjectURL(blob);
        setClientCachedUrl(cacheKey, blobUrl);
        setActiveProvider(providerHeader);
        await playBlobUrl(blobUrl, currentReqId);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!mountedRef.current || requestIdRef.current !== currentReqId) return;

        // Offline / server fallback: try browser zh-CN voice if installed locally
        const usedFallback = speakWithBrowserFallback(
          cleanText,
          options,
          currentReqId,
        );

        if (!usedFallback) {
          setLoading(false);
          setSpeaking(false);
          setError(
            "Suara neural Mandarin sedang tidak bisa dihubungi. Pastikan koneksi internet aktif lalu coba tekan dengarkan lagi.",
          );
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [playBlobUrl, speakWithBrowserFallback, stop],
  );

  return {
    speak,
    stop,
    speaking,
    loading,
    error,
    voices,
    neuralVoices: MANDARIN_FEMALE_VOICES,
    activeProvider,
    supported: true,
  };
}
