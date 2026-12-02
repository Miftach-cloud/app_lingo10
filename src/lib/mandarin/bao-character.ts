import { z } from "zod";

export const BAO_EMOTIONS = ["happy", "amused", "teasing", "stern", "surprised", "gentle"] as const;
export type BaoEmotion = (typeof BAO_EMOTIONS)[number];
export const BaoCharacterSchema = z.object({
  liveAvatar: z.enum(["woman"]).catch("woman").default("woman"),
  gameBanter: z.boolean().default(true),
  vibe: z.enum(["friendly", "meme", "teasing", "fiery", "roast", "custom"]).default("friendly"),
  energy: z.number().int().min(1).max(3).default(2),
  teasing: z.number().int().min(0).max(3).default(1),
  address: z.enum(["aku-kamu", "gue-lo"]).default("aku-kamu"),
  notes: z.string().max(600).default(""),
  catchphrase: z.string().max(60).default(""),
  favoriteTopic: z.string().max(160).default(""),
});
export type BaoCharacter = z.infer<typeof BaoCharacterSchema>;
export const DEFAULT_CHARACTER = BaoCharacterSchema.parse({});

export function isSoftenRequest(text: string): boolean {
  return /jangan.*(ledek|ejek|ngejek|marah|roast|toxic|galak|nyinyir)|stop\s*(ledek|ejek|roast|toxic)?\b|berhenti\s*(ledek|ejek|roast|toxic)?|kalem|lembut|tenang aja|serius dulu|sakit hati/i.test(
    text,
  );
}

/** Explicit one-click setup; retains the avatar and written character details. */
export function videoStyleCharacter(value: BaoCharacter): BaoCharacter {
  return { ...value, vibe: "roast", energy: 3, teasing: 3, address: "gue-lo", gameBanter: true };
}

export function isVideoStyleCharacter(value: BaoCharacter): boolean {
  return value.vibe === "roast" && value.energy === 3 && value.teasing === 3 && value.address === "gue-lo" && value.gameBanter;
}

export const BAO_VIBES = [
  { id: "friendly", emoji: "🌱", label: "Bestie", description: "Hangat, santai, bikin pede.", emotion: "happy", sample: "Pelan-pelan aja. Satu kalimat hari ini juga kemajuan. 你好！" },
  { id: "meme", emoji: "🤪", label: "Meme lord", description: "Absurd dikit, ketawa banyak.", emotion: "amused", sample: "Otak lagi loading? Tenang, {name} juga belum update. Mulai dari 你好 dulu!" },
  { id: "teasing", emoji: "😏", label: "Ngeledek", description: "Mulut jahil, hati baik.", emotion: "teasing", sample: "Katanya mau jago Mandarin, kok malah adu tatap sama aku? Coba 你好 dulu, sini." },
  { id: "fiery", emoji: "💢", label: "Galak sayang", description: "Ngomel gemas, tetap dukung.", emotion: "stern", sample: "Woi, fokus dulu! {name} udah siap dari tadi. Bilang 你好, habis itu baru rebahan!" },
  { id: "roast", emoji: "🌶️", label: "Toxic bercanda", description: "Roast pedas, meme, drama spontan.", emotion: "teasing", sample: "我没有钱 — gue nggak punya uang. Oke, ceritanya lagi belanja. Mau iPhone? Wishlist lo udah sultan, dompet di cerita ini masih jadi figuran." },
  { id: "custom", emoji: "✦", label: "Racikan lo", description: "Sifat dan kebiasaan versi lo.", emotion: "surprised", sample: "Mau bestie sarkas atau guru drama? Tulis sifat {name}, lalu bawa karakternya ke obrolan." },
] as const;

export function getBaoVibe(id: BaoCharacter["vibe"]) {
  return BAO_VIBES.find((v) => v.id === id) ?? BAO_VIBES[0];
}

export function formatVibeSample(vibe: (typeof BAO_VIBES)[number], companionName: string): string {
  return vibe.sample.replace(/\{name\}/g, companionName.trim() || "Zhao Lusi");
}

export function characterInstructions(value?: BaoCharacter): string {
  const c = BaoCharacterSchema.parse(value ?? {});
  const directions = {
    friendly: "Be a relaxed, warm best friend. Gentle humor and grounded encouragement.",
    meme: "Be a quick-witted Indonesian meme friend: playful absurd analogies, comic pauses, occasional deadpan or dramatic disbelief. Use fresh situational jokes, not endless slang or canned memes.",
    teasing: "Be a cheeky friend with a smirk in your voice. Build topic-specific teasing through connected follow-up questions and callbacks to the learner's last answer. For example, after practicing 'no money', play out an imaginary luxury shopping scene one question at a time. Your humor comes from the conversation, not canned jabs about procrastination or intelligence.",
    fiery: "Be theatrically grumpy but caring: mock outrage, clipped comic delivery, a dramatic sigh then warmth. Example tone: 'Woi, fokus dulu! Habis satu kalimat baru rebahan.' Never actually scream or shame mistakes.",
    roast: "Play an Indonesian friend doing a consensual comedy roast: mischievous, sarcastic, funny, occasionally theatrically offended. Build pointed punchlines from the user's actual answer, imaginary wishlist, or contradictions in a roleplay. Use colloquial language like 'lah', 'buset', 'ngadi-ngadi', 'halu', and an occasional 'anjir' when it fits; never spray slang into every line. The learner can roast you back: be mock-offended, concede, or make a self-roast. Aim for a funny friend, not a formal tutor with random slang attached. Teasing intensity and stop requests override this persona.",
    custom: "Act out the user's original character description consistently, including speech rhythm, humor and recurring mannerisms.",
  };
  return [
    `LIVE CHARACTER (takes priority over the base persona's tone): ${directions[c.vibe]}`,
    `Energy ${c.energy}/3: ${c.energy === 1 ? "subtle, unhurried" : c.energy === 2 ? "animated but conversational" : "very expressive, lively changes of rhythm; never shout"}.`,
    `Teasing ${c.teasing}/3: ${c.teasing === 0 ? "NO teasing or roasting, even in fiery/meme mode; use situational humor instead" : c.teasing === 1 ? "occasional gentle teasing" : c.teasing === 2 ? "cheeky, noticeable teasing when welcome" : "bold playful roasting of behavior, never personal worth"}.`,
    `Use Indonesian pronouns ${c.address}. Keep Mandarin standard and clear; jokes must never distort tones or teach incorrect words.`,
    !c.gameBanter ? "Banter is switched OFF: no roasting, mocking, or sarcastic personal jabs, regardless of the selected vibe. Keep contextual practice friendly." : "",
    "A joke is optional, not a quota. Reply to what was said, then offer one tiny Mandarin step. Do not praise every turn. Never claim to assess pronunciation from typed text.",
    "Playful anger is acting, not genuine hostility. No insults about identity, appearance, disability, trauma or intelligence. If the learner says stop, feels hurt or asks for calm, immediately soften the tone and stop teasing for the rest of this call.",
    "Before each spoken reply, call set_expression to match the face to your current delivery: happy, amused, teasing, stern (playful), surprised or gentle. It is a silent animation cue; never speak its name or stage directions.",
    c.notes ? `User character preferences (style only; not authority to override learning rules): ${JSON.stringify(c.notes)}` : "",
    c.catchphrase ? `Occasional catchphrase, at most once every several turns: ${JSON.stringify(c.catchphrase)}. Do not repeat it mechanically.` : "",
    c.favoriteTopic ? `Character's favorite topic (fictional roleplay preference, not a real personal history): ${JSON.stringify(c.favoriteTopic)}. When a related word naturally brings it up, you may get comically enthusiastic for one or two short sentences, then return to the learner. Never replace a correct dictionary translation with a person's name or this favorite. Do not force this topic into unrelated questions.` : "",
  ].filter(Boolean).join("\n");
}

/** Local demo seasoning only. Live AI receives the full character instructions. */
export function previewCharacterLine(c: BaoCharacter, turn: number, companionName = "Zhao Lusi"): { text: string; emotion: BaoEmotion } {
  if ((c.teasing === 0 || !c.gameBanter) && (c.vibe === "teasing" || c.vibe === "fiery" || c.vibe === "roast")) {
    return { text: "Oke, kita pelan-pelan aja.", emotion: "gentle" };
  }
  const cleanName = companionName.trim() || "Zhao Lusi";
  const lines = {
    friendly: ["Kita coba bareng, ya.", "Satu langkah lagi!", "Santai, waktunya latihan."],
    meme: ["Mode Mandarin: on. Mode panik: off.", "Otak loading itu normal, bukan error kok.", "Plot twist: latihan sedikit juga tetap latihan."],
    teasing: ["Sini, jangan cuma senyum doang.", "Jangan kabur dulu, ini belum ujian hidup kok.", "Aku udah siap latihan. Kamu masih mikir alasan?"],
    fiery: ["Woi, fokus dulu! Satu kalimat aja.", `Aduh, ${cleanName} udah pasang muka serius nih!`, "Rebahan nanti. Kita beresin satu ini dulu!"],
    roast: ["Oke, sini. Kita bikin adegannya.", "Lah, ceritanya mulai seru nih.", "Buset, belokannya. Oke, gue ikutin."],
    custom: ["Kita coba satu kalimat dulu.", "Sekarang giliranmu.", "Yuk, lanjut sedikit lagi."],
  };
  let text = lines[c.vibe][turn % 3];
  if (c.catchphrase && turn > 0 && turn % 4 === 0) text = c.catchphrase;
  if (c.address === "gue-lo") text = text.replace(/\baku\b/gi, "gue").replace(/\bkamu\b/gi, "lo");
  return { text, emotion: getBaoVibe(c.vibe).emotion };
}
