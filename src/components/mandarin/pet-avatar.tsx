"use client";

import type { BaoEmotion } from "@/lib/mandarin/bao-character";
import { useId } from "react";
import type { PetPersonality } from "@/lib/mandarin/personas";

export type PetAppearance = {
  species: "panda" | "cat" | "dragon";
  color: "mint" | "lavender" | "peach" | "sky";
  accessory: "scarf" | "headphones" | "flower" | "none";
  name: string;
  personality?: PetPersonality;
  customLabel?: string;
  customStyle?: string;
  customGreeting?: string;
};

export const defaultPet: PetAppearance = {
  species: "panda",
  color: "mint",
  accessory: "scarf",
  name: "Bao",
  personality: "cheerful",
  customLabel: "",
  customStyle: "",
  customGreeting: "",
};

const palettes = {
  mint: { light: "#dcf9e9", base: "#a2dfbe", dark: "#378968", accent: "#246c51", glow: "#d0f2dd" },
  lavender: { light: "#f0e8ff", base: "#c7b1ee", dark: "#8470ad", accent: "#66538e", glow: "#e7ddfa" },
  peach: { light: "#fff0e5", base: "#f4b799", dark: "#be785b", accent: "#92523b", glow: "#ffe0cf" },
  sky: { light: "#e6f6ff", base: "#a8d8f1", dark: "#5189ae", accent: "#356784", glow: "#d8edfa" },
};

export function PetAvatar({ pet, talking = false, happy = false, emotion, className }: {
  pet: PetAppearance;
  talking?: boolean;
  happy?: boolean;
  emotion?: BaoEmotion;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const c = palettes[pet.color];
  const panda = pet.species === "panda";
  const cat = pet.species === "cat";
  const dragon = pet.species === "dragon";
  const personality = pet.personality ?? "cheerful";

  return (
    <svg viewBox="0 0 320 320" role="img" aria-label={`${pet.name}, ${panda ? "panda" : cat ? "kucing" : "naga"}${talking ? " sedang berbicara" : " teman belajarmu"}`} className={`lingo-pet ${className ?? ""}`} data-emotion={emotion} data-talking={talking || undefined} data-happy={happy || undefined} style={{ width: "100%", height: "auto", overflow: "visible" }}>
      <defs>
        <radialGradient id={`${id}-body`} cx="34%" cy="20%" r="80%"><stop offset="0" stopColor={c.light} /><stop offset=".66" stopColor={c.base} /><stop offset="1" stopColor={c.dark} /></radialGradient>
        <radialGradient id={`${id}-face`} cx="35%" cy="23%" r="80%"><stop offset="0" stopColor="#ffffff" /><stop offset=".65" stopColor="#fffefa" /><stop offset="1" stopColor="#eaece0" /></radialGradient>
        <linearGradient id={`${id}-dark`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c.dark} /><stop offset="1" stopColor={c.accent} /></linearGradient>
        <linearGradient id={`${id}-scarf`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffcb63" /><stop offset="1" stopColor="#eaa63b" /></linearGradient>
        <filter id={`${id}-shadow`} x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="7" /></filter>
      </defs>
      <style>{`
        .lingo-pet .pet-float { animation: lingo-pet-float 4s ease-in-out infinite; transform-origin: 160px 250px; }
        .lingo-pet .pet-eyes { animation: lingo-pet-blink 6s infinite; transform-origin: 160px 142px; }
        .lingo-pet .pet-mouth-open { display:none; transform-origin:160px 169px; }
        .lingo-pet[data-talking] .pet-mouth-open { display:block; animation:lingo-pet-talk .26s ease-in-out infinite alternate; }
        .lingo-pet[data-talking] .pet-mouth-smile { display:none; }
        .lingo-pet[data-happy] .pet-float { animation: lingo-pet-bounce .6s ease-in-out infinite alternate; }
        .lingo-pet .pet-wave { transform-origin:214px 204px; animation:lingo-pet-wave 5s ease-in-out infinite; }
        @keyframes lingo-pet-float { 0%,100% {transform:translateY(0)} 50% {transform:translateY(-6px)} }
        @keyframes lingo-pet-blink { 0%,43%,47%,100% {transform:scaleY(1)} 45% {transform:scaleY(.1)} }
        @keyframes lingo-pet-talk { from {transform:scaleY(.45)} to {transform:scaleY(1)} }
        @keyframes lingo-pet-bounce { from {transform:translateY(0) rotate(-2deg)} to {transform:translateY(-8px) rotate(2deg)} }
        @keyframes lingo-pet-wave { 0%,72%,100% {transform:rotate(0)} 78%,90% {transform:rotate(-14deg)} 84%,96% {transform:rotate(7deg)} }
        @media (prefers-reduced-motion:reduce) { .lingo-pet .pet-float,.lingo-pet .pet-eyes,.lingo-pet .pet-wave,.lingo-pet[data-talking] .pet-mouth-open,.lingo-pet[data-happy] .pet-float {animation:none} }
      `}</style>
      <ellipse cx="160" cy="286" rx="81" ry="11" fill={c.dark} opacity=".13" filter={`url(#${id}-shadow)`} />
      <g className="pet-float">
        {dragon && <><path d="M210 243Q278 263 267 195Q292 237 265 263Q244 283 213 263" fill={`url(#${id}-body)`} /><path d="m268 210 7-16 9 15-11 8" fill="#f5bf60" /><path d="M100 198Q66 168 59 201L72 203 65 222 89 217" fill={c.dark} /><path d="M221 198Q254 168 262 201L249 203 256 222 231 217" fill={c.dark} /></>}
        {cat && <path d="M215 256Q273 276 272 231Q270 218 262 225Q255 231 260 240Q259 256 224 244" fill="none" stroke={c.dark} strokeWidth="16" strokeLinecap="round" />}
        <ellipse cx="160" cy="227" rx="70" ry="59" fill={`url(#${id}-body)`} />
        <ellipse cx="160" cy="233" rx="43" ry="40" fill={panda ? `url(#${id}-face)` : c.light} opacity={panda ? 1 : .65} />
        <ellipse cx="116" cy="272" rx="29" ry="17" fill={`url(#${id}-dark)`} transform="rotate(-9 116 272)" />
        <ellipse cx="204" cy="272" rx="29" ry="17" fill={`url(#${id}-dark)`} transform="rotate(9 204 272)" />
        <path d="M107 196Q74 192 78 221Q81 239 99 224L113 211" fill={`url(#${id}-dark)`} />
        <g className="pet-wave"><path d="M212 200Q235 183 249 199Q259 213 244 224Q231 232 213 215" fill={`url(#${id}-dark)`} /><ellipse cx="244" cy="203" rx="6" ry="7" fill={c.light} opacity=".7" /></g>
        {panda && <><circle cx="98" cy="80" r="31" fill={`url(#${id}-dark)`} /><circle cx="222" cy="80" r="31" fill={`url(#${id}-dark)`} /><circle cx="98" cy="80" r="18" fill={c.base} /><circle cx="222" cy="80" r="18" fill={c.base} /></>}
        {cat && <><path d="M80 103Q65 42 91 48L131 81Z" fill={`url(#${id}-body)`} /><path d="M240 103Q255 42 229 48L189 81Z" fill={`url(#${id}-body)`} /><path d="m89 88-8-27 28 20" fill="#e5a8a7" /><path d="m231 88 8-27-28 20" fill="#e5a8a7" /></>}
        {dragon && <><path d="M109 85Q84 57 97 38Q105 59 123 66" fill="#f3c96e" /><path d="M211 85Q236 57 223 38Q215 59 197 66" fill="#f3c96e" /><path d="M87 107 62 91 75 123 59 132 85 142" fill={c.dark} /><path d="m233 107 25-16-13 32 16 9-26 10" fill={c.dark} /></>}
        <path d="M78 126C78 83 111 65 160 65S242 83 242 126C250 173 223 204 160 204S70 173 78 126Z" fill={panda ? `url(#${id}-face)` : `url(#${id}-body)`} />
        <ellipse cx="133" cy="84" rx="27" ry="8" fill="white" opacity=".3" transform="rotate(-12 133 84)" />
        {panda && <><ellipse cx="119" cy="138" rx="26" ry="30" fill={`url(#${id}-dark)`} transform="rotate(26 119 138)" /><ellipse cx="201" cy="138" rx="26" ry="30" fill={`url(#${id}-dark)`} transform="rotate(-26 201 138)" /></>}
        {cat && <><path d="m146 77 5 17m9-19v18m14-16-5 17" stroke={c.dark} strokeWidth="6" strokeLinecap="round" opacity=".55" /><path d="m85 151 22 4m-25 5 23 1m130-10-22 4m25 5-23 1" stroke={c.dark} strokeWidth="3" strokeLinecap="round" /></>}
        {dragon && <><ellipse cx="160" cy="91" rx="8" ry="12" fill={c.light} opacity=".8" /><path d="m139 75-2-10m45 10 2-10" stroke={c.dark} strokeWidth="5" strokeLinecap="round" /></>}

        {/* Eyes vary gently by personality */}
        {(emotion === "teasing" || emotion === "amused" || (!emotion && personality === "funny")) ? (
          <g className="pet-eyes">
            <path d="M114 142Q123 131 132 142" fill="none" stroke="#193a32" strokeWidth="4.5" strokeLinecap="round" />
            <ellipse cx="197" cy="141" rx="7" ry="10" fill="#193a32" />
            <circle cx="199" cy="137" r="2.6" fill="white" />
          </g>
        ) : (emotion === "gentle" || (!emotion && personality === "calm")) ? (
          <g className="pet-eyes">
            <path d="M115 142Q123 148 131 142" fill="none" stroke="#193a32" strokeWidth="4" strokeLinecap="round" />
            <path d="M189 142Q197 148 205 142" fill="none" stroke="#193a32" strokeWidth="4" strokeLinecap="round" />
          </g>
        ) : (
          <g className="pet-eyes">
            <ellipse cx="123" cy="141" rx="7" ry="10" fill="#193a32" />
            <ellipse cx="197" cy="141" rx="7" ry="10" fill="#193a32" />
            <circle cx="125" cy="137" r="2.6" fill="white" />
            <circle cx="199" cy="137" r="2.6" fill="white" />
            {personality === "hungry" && (
              <>
                <circle cx="120" cy="144" r="1.8" fill="white" />
                <circle cx="194" cy="144" r="1.8" fill="white" />
              </>
            )}
          </g>
        )}

        {emotion === "surprised" && <g fill="none" stroke="#294b40" strokeWidth="4" strokeLinecap="round"><path d="M114 119Q123 110 132 119" /><path d="M188 119Q197 110 206 119" /></g>}
        {emotion === "stern" && <g transform="translate(248 80)" stroke="#df685d" strokeWidth="4" strokeLinecap="round" fill="none"><path d="M-12-12q12 0 12 12M12-12Q0-12 0 0M-12 12Q0 12 0 0M12 12Q12 0 0 0" /></g>}
        {emotion === "amused" && <g fill="#dfa531"><path d="m56 110 4-10 4 10 10 4-10 4-4 10-4-10-10-4Z" /><path d="m258 142 3-8 3 8 8 3-8 3-3 8-3-8-8-3Z" /></g>}
        {/* Personality eyebrow / glasses / food accents */}
        {personality === "professional" && (
          <g fill="none" stroke="#244639" strokeWidth="3.2">
            <circle cx="123" cy="141" r="17" fill="#ffffff30" />
            <circle cx="197" cy="141" r="17" fill="#ffffff30" />
            <path d="M140 141h40" />
          </g>
        )}
        {(emotion === "stern" || (!emotion && personality === "strict")) && (
          <g stroke="#1f4136" strokeWidth="4" strokeLinecap="round">
            <path d="M112 124 134 129" />
            <path d="M208 124 186 129" />
          </g>
        )}
        {personality === "hungry" && (
          <g transform="translate(245 72)">
            <circle cx="0" cy="0" r="22" fill="#fffdf7" stroke="#ecd9be" strokeWidth="2.5" />
            <path d="M-11 5Q-11-9 0-11Q11-9 11 5Q0 10-11 5Z" fill="#f7ebd2" stroke="#cca978" strokeWidth="2" />
            <path d="M-3-10Q0-15 3-10" fill="none" stroke="#cca978" strokeWidth="2" strokeLinecap="round" />
            <circle cx="-18" cy="21" r="4" fill="#fffdf7" stroke="#ecd9be" strokeWidth="2" />
          </g>
        )}
        {personality === "custom" && (
          <g transform="translate(248 74)" fill="#f3c452">
            <path d="M0-12 3-3 12 0 3 3 0 12-3 3-12 0-3-3Z" />
          </g>
        )}

        <ellipse cx="101" cy="162" rx="13" ry="7" fill="#f6b2a9" opacity={personality === "hungry" || personality === "funny" ? ".88" : ".7"} />
        <ellipse cx="219" cy="162" rx="13" ry="7" fill="#f6b2a9" opacity={personality === "hungry" || personality === "funny" ? ".88" : ".7"} />
        <path d="M153 154Q160 151 167 154Q169 158 160 162Q151 158 153 154" fill="#294b40" />
        <path className="pet-mouth-smile" d={emotion === "stern" ? "M149 174Q160 166 171 174" : emotion === "teasing" ? "M149 172Q166 179 175 162" : personality === "hungry" ? "M148 166Q160 183 172 166" : "M149 167Q160 179 171 167"} fill="none" stroke="#294b40" strokeWidth="3.5" strokeLinecap="round" />
        {personality === "hungry" && (
          <path className="pet-mouth-smile" d="M167 173Q171 182 165 184Q162 180 165 174Z" fill="#9fd9f4" opacity=".85" />
        )}
        <g className="pet-mouth-open"><ellipse cx="160" cy="171" rx="11" ry="10" fill="#294b40" /><ellipse cx="160" cy="176" rx="7" ry="4" fill="#ef9f9f" /></g>
        {pet.accessory === "scarf" && <><path d="m148 200-3 35q14 7 22-1l-5-34" fill={`url(#${id}-scarf)`} /><path d="M111 189Q160 210 209 189L206 204Q160 224 114 204Z" fill={`url(#${id}-scarf)`} /><path d="m150 229 12 1" stroke="#fff0b6" strokeWidth="3" strokeLinecap="round" /></>}
        {pet.accessory === "headphones" && <><path d="M78 131V116C78 45 242 45 242 116V131" fill="none" stroke={c.accent} strokeWidth="11" /><path d="M82 104C94 51 226 51 238 104" fill="none" stroke={c.light} strokeWidth="4" /><rect x="65" y="116" width="22" height="43" rx="10" fill={c.dark} /><rect x="233" y="116" width="22" height="43" rx="10" fill={c.dark} /><path d="M244 154Q243 183 218 182" fill="none" stroke={c.accent} strokeWidth="5" strokeLinecap="round" /><rect x="204" y="177" width="19" height="10" rx="5" fill={c.accent} /></>}
        {pet.accessory === "flower" && <g transform="translate(216 83)"><path d="M0 5Q-26 12-20-8Q-6-11 0 5" fill="#5f9774" />{[0,60,120,180,240,300].map(angle => <ellipse key={angle} cx="0" cy="-11" rx="7" ry="12" transform={`rotate(${angle})`} fill="#fff9ee" stroke="#f5e9d9" />)}<circle r="8" fill="#f3c452" /><circle cx="-2" cy="-2" r="3" fill="#ffe6a1" /></g>}
      </g>
    </svg>
  );
}
