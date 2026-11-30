"use client";

import { useEffect, useRef, useState } from "react";
import { Gauge, Square, Volume2 } from "lucide-react";

interface PromptAudioPlayerProps {
  text: string;
  audioFile: string;
  hasStaticAudio: boolean;
}

export function PromptAudioPlayer({
  text,
  audioFile,
  hasStaticAudio,
}: PromptAudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [rate, setRate] = useState<0.85 | 1>(1);
  const [speechUnsupported, setSpeechUnsupported] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const togglePlayback = () => {
    if (hasStaticAudio && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        setIsPlaying(false);
      } else {
        audioRef.current.playbackRate = rate;
        void audioRef.current.play();
        setIsPlaying(true);
      }
      return;
    }

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSpeechUnsupported(true);
      return;
    }

    if (isPlaying) {
      window.speechSynthesis.cancel();
      setIsPlaying(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = rate;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith("en-us")) ??
      voices.find((v) => v.lang.toLowerCase().startsWith("en"));
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onend = () => setIsPlaying(false);
    utterance.onerror = () => setIsPlaying(false);

    setIsPlaying(true);
    window.speechSynthesis.speak(utterance);
  };

  const toggleRate = () => {
    const nextRate: 0.85 | 1 = rate === 1 ? 0.85 : 1;
    setRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {hasStaticAudio && (
        <audio
          ref={audioRef}
          src={audioFile}
          preload="none"
          onEnded={() => setIsPlaying(false)}
          onPause={() => setIsPlaying(false)}
          className="hidden"
        />
      )}

      <button
        type="button"
        onClick={togglePlayback}
        className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
          isPlaying
            ? "bg-rose-600 text-white hover:bg-rose-700"
            : "bg-slate-900 text-white hover:bg-slate-800"
        }`}
      >
        {isPlaying ? (
          <>
            <Square className="h-3.5 w-3.5 fill-current" />
            Hentikan Audio
          </>
        ) : (
          <>
            <Volume2 className="h-4 w-4" />
            Dengarkan Pertanyaan
          </>
        )}
      </button>

      <button
        type="button"
        onClick={toggleRate}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        title="Ubah kecepatan bicara"
      >
        <Gauge className="h-3.5 w-3.5" />
        {rate === 1 ? "1.0x Normal" : "0.85x Pelan"}
      </button>

      {speechUnsupported && (
        <span className="text-xs text-slate-500">
          Pemutar suara otomatis tidak didukung di browser ini — baca pertanyaan di atas langsung.
        </span>
      )}
    </div>
  );
}
