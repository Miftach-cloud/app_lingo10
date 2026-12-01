"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { PetAvatar, type PetAppearance } from "./pet-avatar";
import type { BaoEmotion } from "@/lib/mandarin/bao-character";

type Props = {
  pet: PetAppearance;
  variant: "woman" | "pet";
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
  | "talking"
  | "amused"
  | "teasing"
  | "stern"
  | "surprised"
  | "gentle";

const PORTRAIT_FRAMES: ReadonlyArray<{ id: PortraitFrame; src: string }> = [
  { id: "happy", src: "/images/bao-girl/happy.jpg" },
  { id: "talking", src: "/images/bao-girl/talking.jpg" },
  { id: "amused", src: "/images/bao-girl/amused.jpg" },
  { id: "teasing", src: "/images/bao-girl/teasing.jpg" },
  { id: "stern", src: "/images/bao-girl/stern.jpg" },
  { id: "surprised", src: "/images/bao-girl/surprised.jpg" },
  { id: "gentle", src: "/images/bao-girl/gentle.jpg" },
];

const PALETTE_RIMS: Record<
  PetAppearance["color"],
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

export function LiveAvatar(props: Props) {
  return props.variant === "pet" ? (
    <PetAvatar {...props} />
  ) : (
    <FemalePortrait {...props} />
  );
}

/**
 * Illustrated female Mandarin companion inspired by soft C-drama / manhua portraiture.
 * Keeps the semantic expression visible and blends only the mouth with playback energy.
 */
function FemalePortrait({
  pet,
  emotion = "happy",
  talking = false,
  listening = false,
  thinking = false,
  audioLevel = 0,
  className = "",
}: Props) {
  const theme = PALETTE_RIMS[pet.color];
  const level = Math.min(1, Math.max(0, audioLevel));

  const mood: BaoEmotion = listening
    ? "gentle"
    : thinking
      ? emotion === "stern"
        ? "stern"
        : "gentle"
      : emotion;

  // A speaking frame must never replace stern/teasing eyes and eyebrows.
  const activeFrame: PortraitFrame = mood;
  const mouthOpacity = talking && !listening && !thinking
    ? Math.min(1, Math.max(0, (level - 0.025) * 10))
    : 0;

  const label = `${pet.name}, karakter perempuan${
    listening ? " sedang mendengarkan" : talking ? " sedang berbicara" : ""
  }, ekspresi ${mood}`;

  return (
    <div
      role="img"
      aria-label={label}
      className={`bao-girl-portrait ${className}`}
      data-emotion={mood}
      data-speaking={talking || undefined}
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
      <div
        className="bao-girl-ring"
        style={{
          transform:
            talking || listening
              ? `scale(${1 + level * 0.045})`
              : undefined,
        }}
      >
        <div className="bao-girl-canvas">
          {PORTRAIT_FRAMES.map((frame) => {
            const visible = frame.id === activeFrame;
            return (
              <Image
                key={frame.id}
                data-frame={frame.id}
                src={frame.src}
                alt=""
                aria-hidden="true"
                fill
                sizes="(max-width: 700px) 220px, 280px"
                priority={frame.id === "happy" || frame.id === "talking"}
                unoptimized
                className={`bao-girl-frame ${visible ? "active" : ""}`}
                draggable={false}
              />
            );
          })}
          <Image
            src="/images/bao-girl/talking.jpg"
            alt=""
            aria-hidden="true"
            fill
            sizes="(max-width: 700px) 220px, 280px"
            unoptimized
            className="bao-girl-mouth"
            style={{ opacity: mouthOpacity }}
            draggable={false}
          />
          <div className="bao-girl-vignette" aria-hidden="true" />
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
