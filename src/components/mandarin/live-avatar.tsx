"use client";

import { useId, type CSSProperties } from "react";
import { PetAvatar, type PetAppearance } from "./pet-avatar";
import type { BaoEmotion } from "@/lib/mandarin/bao-character";

type Props = {
  pet: PetAppearance; variant: "woman" | "pet"; emotion?: BaoEmotion;
  talking?: boolean; happy?: boolean; listening?: boolean; thinking?: boolean;
  audioLevel?: number; className?: string;
};

export function LiveAvatar(props: Props) {
  return props.variant === "pet" ? <PetAvatar {...props} /> : <FemaleHead {...props} />;
}

/** Original vector character: expressions are semantic cues, mouth follows audio energy. */
function FemaleHead({ pet, emotion = "happy", talking = false, listening = false, thinking = false, audioLevel = 0, className = "" }: Props) {
  const id = useId().replace(/:/g, "");
  const colors = { mint: ["#b9d6ae", "#577458"], lavender: ["#c8b7e4", "#79658d"], peach: ["#efb399", "#ab6c58"], sky: ["#acd2df", "#537d92"] };
  const [accent, dark] = colors[pet.color];
  const mood = listening ? "gentle" : thinking ? "surprised" : emotion;
  const laughing = mood === "amused";
  const stern = mood === "stern";
  const teasing = mood === "teasing";
  const gentle = mood === "gentle";
  const surprised = mood === "surprised" && !thinking;
  const mouth = Math.min(1, Math.max(0, audioLevel));
  const browLeft = stern ? "M101 118Q118 117 134 126" : teasing ? "M101 115Q119 103 135 115" : surprised ? "M102 109Q119 99 135 109" : gentle ? "M102 119Q119 115 135 119" : "M101 116Q118 109 135 116";
  const browRight = stern ? "M186 126Q202 117 219 118" : surprised ? "M185 109Q202 99 218 109" : gentle ? "M185 119Q201 115 218 119" : "M185 116Q202 109 219 116";
  return <svg viewBox="0 0 320 320" role="img" aria-label={`${pet.name}, karakter perempuan${listening ? " sedang mendengarkan" : talking ? " sedang berbicara" : ""}, ekspresi ${mood}`} className={`bao-woman ${className}`} data-emotion={mood} data-speaking={talking || undefined} data-thinking={thinking || undefined} data-listening={listening || undefined} style={{ width: "100%", height: "auto", overflow: "visible", "--bao-accent": accent } as CSSProperties}>
    <defs>
      <linearGradient id={`${id}-hair`} x1="0" y1="0" x2=".9" y2="1"><stop stopColor="#463a42"/><stop offset=".6" stopColor="#2b2935"/><stop offset="1" stopColor="#171d29"/></linearGradient>
      <linearGradient id={`${id}-skin`} x1="0" y1="0" x2=".6" y2="1"><stop stopColor="#ffe5d0"/><stop offset=".72" stopColor="#f8cbb5"/><stop offset="1" stopColor="#e8ab97"/></linearGradient>
      <radialGradient id={`${id}-blush`}><stop stopColor="#e79a92" stopOpacity=".6"/><stop offset="1" stopColor="#e79a92" stopOpacity="0"/></radialGradient>
      <linearGradient id={`${id}-iris`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#303c39"/><stop offset="1" stopColor={dark}/></linearGradient>
    </defs>
    <ellipse cx="160" cy="290" rx="77" ry="9" fill="#394134" opacity=".09"/>
    <g className="bao-woman-head">
      {/* Rounded bob, cropped shoulders and neck keep the face at centre stage. */}
      <path d="M67 160C52 100 65 48 112 34C139 17 174 22 197 31C255 35 274 92 257 163L268 264Q222 290 160 277Q98 292 52 262Z" fill={`url(#${id}-hair)`}/>
      <path d="M132 216L132 250Q160 272 188 250L188 215" fill="#edb59f"/>
      <path d="M132 222Q160 241 188 222L186 236Q160 252 133 237Z" fill="#cc8f80" opacity=".35"/>
      <path d="M130 247Q103 248 94 280Q159 305 226 280Q218 249 189 247Q163 268 130 247Z" fill={accent}/>
      <path d="M130 246Q160 276 190 246L195 254Q160 286 125 254Z" fill="#faf3e6"/>
      <ellipse cx="78" cy="161" rx="15" ry="23" fill="#f1b9a2"/><ellipse cx="242" cy="161" rx="15" ry="23" fill="#f1b9a2"/>
      <path d="M80 109Q82 62 157 58Q235 61 240 110L235 173Q228 209 192 227Q160 247 130 228Q93 208 85 175Z" fill={`url(#${id}-skin)`}/>
      <path d="M91 103Q102 67 155 65Q181 65 207 77Q169 78 150 99Q137 111 128 103L138 82Q119 107 90 117Z" fill="#332e38"/>
      <path d="M153 65Q178 65 199 80Q220 96 235 117L241 145Q248 105 227 76Q205 42 164 50Z" fill="#302c37"/>
      <path d="M84 101Q61 150 82 205L94 222Q86 168 99 111Z" fill="#302c37"/>
      <path d="M228 100Q253 133 238 186L221 217Q236 158 220 116Z" fill="#252735"/>
      <path d="M86 77Q105 42 150 44M174 43Q216 50 235 84" fill="none" stroke="#70606a" strokeWidth="5" strokeLinecap="round" opacity=".35"/>
      <ellipse cx="107" cy="174" rx="23" ry="14" fill={`url(#${id}-blush)`}/><ellipse cx="213" cy="174" rx="23" ry="14" fill={`url(#${id}-blush)`}/>
      <g className="bao-woman-brows" fill="none" stroke="#53404a" strokeWidth="4.5" strokeLinecap="round"><path d={browLeft}/><path d={browRight}/></g>
      <g className="bao-woman-eyes">
        {laughing ? <g fill="none" stroke="#3c343d" strokeWidth="4" strokeLinecap="round"><path d="M100 148Q118 130 135 146M185 146Q202 130 220 148"/></g> : <>
          <path d={teasing ? "M99 144Q116 137 136 145Q119 155 102 150Z" : gentle ? "M99 143Q116 132 136 143Q119 159 102 150Z" : "M98 143Q117 123 137 142Q121 162 103 153Z"} fill="#fff8ed"/>
          <path d={gentle ? "M184 143Q203 132 222 143L217 151Q200 159 184 143Z" : "M183 142Q203 123 222 143L217 153Q200 162 183 142Z"} fill="#fff8ed"/>
          <g className="bao-woman-pupils"><ellipse cx="119" cy={teasing ? 146 : 144} rx="9" ry={teasing ? 5 : gentle ? 8 : 12} fill={`url(#${id}-iris)`}/><ellipse cx="201" cy="144" rx="9" ry={gentle ? 8 : 12} fill={`url(#${id}-iris)`}/><ellipse cx="119" cy="144" rx="4" ry={teasing ? 4 : 9} fill="#232a2a"/><ellipse cx="201" cy="144" rx="4" ry="9" fill="#232a2a"/><circle cx="122" cy={teasing ? 144 : 139} r={teasing ? 2 : 3.3} fill="#fff"/><circle cx="204" cy="139" r="3.3" fill="#fff"/><circle cx="117" cy="151" r="1.5" fill="#c0d5a5"/><circle cx="199" cy="151" r="1.5" fill="#c0d5a5"/></g>
          <g fill="none" stroke="#3f343e" strokeWidth="3.7" strokeLinecap="round"><path d={teasing ? "M97 139L102 144Q118 137 136 145" : gentle ? "M97 138L102 142Q118 133 136 143" : "M96 137L101 142Q118 124 137 142"}/><path d={gentle ? "M184 143Q201 133 218 142L224 138" : "M183 142Q201 124 219 142L225 137"}/></g>
        </>}
      </g>
      <path d="M159 156L154 171Q160 176 167 171" fill="none" stroke="#ce8d7f" strokeWidth="2" strokeLinecap="round"/>
      <path d="M154 180Q160 183 166 180" fill="none" stroke="#fff0de" strokeWidth="2" opacity=".8"/>
      {talking ? <g className="bao-woman-mouth"><ellipse cx={teasing ? 164 : 160} cy="194" rx={laughing ? 17 : surprised ? 10 : 13} ry={2 + mouth * (laughing ? 15 : 12)} fill="#633c47" stroke="#b96f73" strokeWidth="2"/><ellipse cx="160" cy={195 + mouth * 6} rx={8 * mouth} ry={3 * mouth} fill="#e99b9b"/>{mouth > .35 && <path d="M151 189Q160 186 169 189" fill="none" stroke="#fff3e7" strokeWidth="3" strokeLinecap="round"/>}</g> : laughing ? <path d="M143 187Q160 196 177 187Q173 211 160 210Q147 209 143 187" fill="#72414c" stroke="#b9787c" strokeWidth="2"/> : surprised ? <ellipse cx="160" cy="195" rx="7" ry="10" fill="#8e5059"/> : <g fill="none" strokeLinecap="round"><path d={stern ? "M147 198Q160 190 173 198" : teasing ? "M146 195Q166 206 178 187" : gentle ? "M149 194Q160 201 171 194" : "M145 191Q160 207 175 191"} stroke="#a75f68" strokeWidth="3"/><path d="M155 205Q161 207 167 204" stroke="#efafaa" strokeWidth="3"/></g>}
      <circle cx="81" cy="184" r="5" fill="#e8c16c"/><circle cx="239" cy="184" r="5" fill="#e8c16c"/>
      {pet.accessory === "headphones" ? <><path d="M64 143C42 3 276 3 256 143" fill="none" stroke={dark} strokeWidth="12"/><path d="M68 111C77 32 243 32 252 111" fill="none" stroke={accent} strokeWidth="5"/><rect x="56" y="133" width="23" height="49" rx="10" fill={dark}/><rect x="241" y="133" width="23" height="49" rx="10" fill={dark}/><path d="M251 181Q242 208 211 202" stroke={dark} strokeWidth="4" fill="none"/><rect x="200" y="197" width="19" height="9" rx="4" fill={dark}/></> : <g transform="translate(223 96) rotate(25)"><rect x="-14" y="-5" width="28" height="10" rx="5" fill={accent}/><path d="M-8-1h16" stroke="#fff8e8" strokeWidth="2" opacity=".6"/></g>}
      {pet.accessory === "flower" && <g transform="translate(232 89)">{[0,72,144,216,288].map(a => <ellipse key={a} cx="0" cy="-9" rx="6" ry="10" fill="#fff9e8" transform={`rotate(${a})`}/>)}<circle r="6" fill="#e9bc60"/></g>}
      {pet.accessory === "scarf" && <path d="M127 251Q160 271 193 251L190 265Q160 279 131 265L137 287L153 285L148 269" fill={dark}/>}
      {stern && <g transform="translate(259 94)" fill="none" stroke="#d27b70" strokeWidth="3.5" strokeLinecap="round"><path d="M-9-9Q0-9 0 0M9-9Q9 0 0 0M9 9Q0 9 0 0M-9 9Q-9 0 0 0"/></g>}
      {laughing && <g fill="#d6b56e"><path d="m59 123 3-9 3 9 9 3-9 3-3 9-3-9-9-3Z"/><path d="m262 161 3-8 3 8 8 3-8 3-3 8-3-8-8-3Z"/></g>}
    </g>
  </svg>;
}
