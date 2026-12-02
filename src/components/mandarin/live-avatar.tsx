"use client";

import "./live-avatar.css";
import Image from "next/image";
import { useEffect, useRef, type CSSProperties } from "react";
import type { BaoEmotion } from "@/lib/mandarin/bao-character";
import type { PetPersonality } from "@/lib/mandarin/personas";

export type CompanionAppearance = {
  species?: "panda" | "cat" | "dragon";
  color: "mint" | "lavender" | "peach" | "sky";
  accessory: "scarf" | "headphones" | "flower" | "none";
  name: string;
  personality?: PetPersonality;
  customLabel?: string;
  customStyle?: string;
  customGreeting?: string;
};

type Props = {
  pet: CompanionAppearance;
  variant?: "woman" | "pet";
  emotion?: BaoEmotion;
  talking?: boolean;
  happy?: boolean;
  listening?: boolean;
  thinking?: boolean;
  audioLevel?: number;
  className?: string;
};

type PortraitFrame =
  | "happy"
  | "happy-talk-soft"
  | "talking"
  | "happy-talk-wide"
  | "amused"
  | "amused-closed"
  | "teasing"
  | "teasing-talk-soft"
  | "teasing-talk"
  | "stern"
  | "stern-talk-soft"
  | "stern-talk"
  | "surprised"
  | "surprised-closed"
  | "gentle";

const PORTRAIT_FRAMES: ReadonlyArray<{ id: PortraitFrame; src: string }> = [
  { id: "happy", src: "/images/bao-girl/happy.jpg?v=4" },
  { id: "happy-talk-soft", src: "/images/bao-girl/happy-talk-soft.jpg?v=4" },
  { id: "talking", src: "/images/bao-girl/talking.jpg?v=4" },
  { id: "happy-talk-wide", src: "/images/bao-girl/happy-talk-wide.jpg?v=4" },
  { id: "amused-closed", src: "/images/bao-girl/amused-closed.jpg?v=4" },
  { id: "amused", src: "/images/bao-girl/amused.jpg?v=4" },
  { id: "teasing", src: "/images/bao-girl/teasing.jpg?v=4" },
  { id: "teasing-talk-soft", src: "/images/bao-girl/teasing-talk-soft.jpg?v=4" },
  { id: "teasing-talk", src: "/images/bao-girl/teasing-talk.jpg?v=4" },
  { id: "stern", src: "/images/bao-girl/stern.jpg?v=4" },
  { id: "stern-talk-soft", src: "/images/bao-girl/stern-talk-soft.jpg?v=4" },
  { id: "stern-talk", src: "/images/bao-girl/stern-talk.jpg?v=4" },
  { id: "surprised-closed", src: "/images/bao-girl/surprised-closed.jpg?v=4" },
  { id: "surprised", src: "/images/bao-girl/surprised.jpg?v=4" },
  { id: "gentle", src: "/images/bao-girl/gentle.jpg?v=4" },
];

// Full-face pixel-aligned speaking sequences per emotion (closed -> softly parted -> natural open).
const SPEAK_SEQUENCES: Record<BaoEmotion, readonly PortraitFrame[]> = {
  happy: ["happy", "happy-talk-soft", "talking", "happy-talk-wide"],
  gentle: ["gentle", "happy-talk-soft", "talking"],
  amused: ["amused-closed", "amused"],
  teasing: ["teasing", "teasing-talk-soft", "teasing-talk"],
  stern: ["stern", "stern-talk-soft", "stern-talk"],
  surprised: ["surprised-closed", "surprised"],
};

const PALETTE_RIMS: Record<
  CompanionAppearance["color"],
  { ring: string; glow: string; badgeBg: string; badgeInk: string }
> = {
  mint: {
    ring: "#b9d4b4",
    glow: "rgba(116, 165, 118, 0.28)",
    badgeBg: "#edf4e8",
    badgeInk: "#3f6544",
  },
  lavender: {
    ring: "#cbbce8",
    glow: "rgba(145, 120, 194, 0.28)",
    badgeBg: "#f2edfa",
    badgeInk: "#66528c",
  },
  peach: {
    ring: "#efc0a8",
    glow: "rgba(214, 134, 98, 0.28)",
    badgeBg: "#fbf0ea",
    badgeInk: "#94573e",
  },
  sky: {
    ring: "#b3d5e6",
    glow: "rgba(96, 154, 189, 0.28)",
    badgeBg: "#eaf4fa",
    badgeInk: "#3d6b85",
  },
};

function smoothstep(x: number): number {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

function defaultEmotionForPersonality(personality?: PetPersonality): BaoEmotion {
  if (personality === "funny") return "amused";
  if (personality === "strict") return "stern";
  if (personality === "calm") return "gentle";
  return "happy";
}

/**
 * Illustrated female Mandarin companion used across the entire app (Home, Studio, Conversation, Live Call).
 * Uses full-face aligned frame pairs + 60fps envelope-smoothed multi-stage crossfade for silky lip-sync.
 */
export function LiveAvatar({
  pet,
  emotion,
  talking = false,
  listening = false,
  thinking = false,
  audioLevel,
  className = "",
}: Props) {
  const theme = PALETTE_RIMS[pet.color];
  const hasExplicitAudioLevel = typeof audioLevel === "number";
  const level = Math.min(1, Math.max(0, audioLevel ?? 0));
  const resolvedEmotion = emotion ?? defaultEmotionForPersonality(pet.personality);

  const mood: BaoEmotion = listening
    ? "gentle"
    : thinking
      ? resolvedEmotion === "stern"
        ? "stern"
        : "gentle"
      : resolvedEmotion;

  const isActivelySpeaking = talking && !listening && !thinking;

  const frameRefs = useRef<Partial<Record<PortraitFrame, HTMLImageElement | null>>>({});
  const motionRef = useRef<HTMLDivElement | null>(null);
  const targetLevelRef = useRef(level);
  const hasExplicitLevelRef = useRef(hasExplicitAudioLevel);
  const envRef = useRef(0);
  const moodRef = useRef<BaoEmotion>(mood);

  useEffect(() => {
    targetLevelRef.current = level;
    hasExplicitLevelRef.current = hasExplicitAudioLevel;
  }, [hasExplicitAudioLevel, level]);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  // Sync idle emotion cleanly whenever not speaking (no rAF restart when mood changes mid-speech).
  useEffect(() => {
    if (isActivelySpeaking) return;
    envRef.current = 0;
    for (const { id } of PORTRAIT_FRAMES) {
      const el = frameRefs.current[id];
      if (!el) continue;
      el.style.opacity = id === mood ? "1" : "0";
      el.style.zIndex = id === mood ? "2" : "1";
    }
    if (motionRef.current) {
      motionRef.current.style.transform = "";
    }
  }, [isActivelySpeaking, mood]);

  // 60fps DOM-driven lip-sync & gentle head motion: zero React re-render stutter, zero CSS animation conflict.
  useEffect(() => {
    if (!isActivelySpeaking) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      // On screens without an AnalyserNode (Home, Studio, Conversation), drive a natural speech cadence while TTS plays.
      const target = hasExplicitLevelRef.current
        ? targetLevelRef.current
        : 0.24 + 0.16 * Math.abs(Math.sin(elapsed * 0.0082)) + 0.07 * Math.sin(elapsed * 0.019);

      const coeff = target > envRef.current ? 0.28 : 0.13;
      envRef.current += (target - envRef.current) * coeff;

      const activeMood = moodRef.current;
      const seq = SPEAK_SEQUENCES[activeMood];

      const cadence =
        envRef.current > 0.035
          ? 0.72 + 0.28 * Math.sin(elapsed * 0.0155)
          : 1;
      const normalized = Math.min(
        1,
        Math.max(0, (envRef.current - 0.025) / 0.52) * cadence,
      );
      const shaped = smoothstep(normalized);

      const maxIdx = seq.length - 1;
      const pos = shaped * maxIdx;
      const lowIdx = Math.floor(pos);
      const highIdx = Math.min(maxIdx, lowIdx + 1);
      const blend = pos - lowIdx;
      const lowFrame = seq[lowIdx];
      const highFrame = seq[highIdx];

      for (const { id } of PORTRAIT_FRAMES) {
        const el = frameRefs.current[id];
        if (!el) continue;
        if (id === lowFrame && id === highFrame) {
          el.style.opacity = "1";
          el.style.zIndex = "3";
        } else if (id === lowFrame) {
          el.style.opacity = "1";
          el.style.zIndex = "2";
        } else if (id === highFrame) {
          el.style.opacity = blend.toFixed(3);
          el.style.zIndex = "3";
        } else {
          el.style.opacity = "0";
          el.style.zIndex = "1";
        }
      }

      if (motionRef.current && !reducedMotion) {
        const swayAmp = activeMood === "amused" ? 1.5 : activeMood === "stern" ? 1.3 : 0.9;
        const bobAmp = activeMood === "amused" ? 2.6 : 1.6;
        const rot = Math.sin(elapsed * 0.0032) * swayAmp * (0.45 + shaped * 0.55);
        const ty = -Math.abs(Math.sin(elapsed * 0.0046)) * bobAmp * (0.35 + shaped * 0.65);
        const scale = 1 + envRef.current * 0.022;
        motionRef.current.style.transform = `translate3d(0, ${ty.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      }

      rafId = requestAnimationFrame(step);
    };

    step(startTime);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [isActivelySpeaking]);

  const label = `${pet.name}, karakter perempuan${
    listening ? " sedang mendengarkan" : talking ? " sedang berbicara" : ""
  }, ekspresi ${mood}`;

  return (
    <div
      role="img"
      aria-label={label}
      className={`bao-girl-portrait ${className}`}
      data-emotion={mood}
      data-speaking={isActivelySpeaking || undefined}
      data-thinking={thinking || undefined}
      data-listening={listening || undefined}
      style={
        {
          "--bao-rim": theme.ring,
          "--bao-glow": theme.glow,
          "--bao-level": level,
        } as CSSProperties
      }
    >
      <div className="bao-girl-motion" ref={motionRef}>
        <div className="bao-girl-ring">
          <div className="bao-girl-canvas">
            {PORTRAIT_FRAMES.map((frame) => {
              const isDefaultVisible = frame.id === mood;
              return (
                <Image
                  key={frame.id}
                  ref={(node) => {
                    frameRefs.current[frame.id] = node;
                  }}
                  data-frame={frame.id}
                  src={frame.src}
                  alt=""
                  aria-hidden="true"
                  fill
                  sizes="(max-width: 700px) 220px, 280px"
                  priority={
                    frame.id === "happy" ||
                    frame.id === "happy-talk-soft" ||
                    frame.id === "talking"
                  }
                  unoptimized
                  className={`bao-girl-frame ${isDefaultVisible ? "active" : ""}`}
                  draggable={false}
                />
              );
            })}
            <div className="bao-girl-vignette" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Subtle emotion & accessory visual cues positioned cleanly outside the face */}
      {mood === "amused" && (
        <svg
          className="bao-girl-fx fx-sparkle"
          viewBox="0 0 64 64"
          aria-hidden="true"
        >
          <path
            d="M32 6l4 14 14 4-14 4-4 14-4-14-14-4 14-4Z"
            fill="#dfb458"
          />
          <path
            d="M52 38l2.5 7.5 7.5 2.5-7.5 2.5-2.5 7.5-2.5-7.5-7.5-2.5 7.5-2.5Z"
            fill="#e8c87a"
          />
        </svg>
      )}

      {mood === "stern" && (
        <svg
          className="bao-girl-fx fx-stern"
          viewBox="0 0 44 44"
          aria-hidden="true"
        >
          <g
            fill="none"
            stroke="#d96b5c"
            strokeWidth="3.8"
            strokeLinecap="round"
          >
            <path d="M10 10Q19 10 19 19" />
            <path d="M34 10Q25 10 25 19" />
            <path d="M34 34Q25 34 25 25" />
            <path d="M10 34Q19 34 19 25" />
          </g>
        </svg>
      )}

      {thinking && (
        <span
          className="bao-girl-thinking"
          aria-hidden="true"
          style={{
            background: theme.badgeBg,
            color: theme.badgeInk,
          }}
        >
          <i />
          <i />
          <i />
        </span>
      )}

      {pet.accessory === "flower" && (
        <svg
          className="bao-girl-accessory acc-flower"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <g transform="translate(24 24)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse
                key={a}
                cx="0"
                cy="-10"
                rx="6.2"
                ry="10.2"
                fill="#fffaf0"
                stroke="#e9dec7"
                strokeWidth="1"
                transform={`rotate(${a})`}
              />
            ))}
            <circle r="6" fill="#eab956" />
          </g>
        </svg>
      )}

      {pet.accessory === "headphones" && (
        <span
          className="bao-girl-accessory acc-badge"
          aria-hidden="true"
          style={{
            background: theme.badgeBg,
            color: theme.badgeInk,
          }}
          title="Headset aktif"
        >
          🎧
        </span>
      )}
    </div>
  );
}
