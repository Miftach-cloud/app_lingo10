import { z } from "zod";

export const BAO_EMOTIONS = ["happy", "amused", "teasing", "stern", "surprised", "gentle"] as const;
export type BaoEmotion = (typeof BAO_EMOTIONS)[number];
export const BaoCharacterSchema = z.object({
  liveAvatar: z.enum(["woman", "pet"]).default("woman"),
  gameBanter: z.boolean().default(true),
  vibe: z.enum(["friendly", "meme", "teasing", "fiery", "custom"]).default("friendly"),
  energy: z.number().int().min(1).max(3).default(2),
  teasing: z.number().int().min(0).max(3).default(1),
  address: z.enum(["aku-kamu", "gue-lo"]).default("aku-kamu"),
  notes: z.string().max(600).default(""),
  catchphrase: z.string().max(60).default(""),
});
export type BaoCharacter = z.infer<typeof BaoCharacterSchema>;
export const DEFAULT_CHARACTER = BaoCharacterSchema.parse({});

export const BAO_VIBES = [
  { id: "friendly", emoji: "🌱", label: "Bestie", description: "Hangat, santai, bikin pede.", emotion: "happy", sample: "Pelan-pelan aja. Satu kalimat hari ini juga kemajuan. 你好！" },
  { id: "meme", emoji: "🤪", label: "Meme lord", description: "Absurd dikit, ketawa banyak.", emotion: "amused", sample: "Otak lagi loading? Tenang, Bao juga belum update. Mulai dari 你好 dulu!" },
  { id: "teasing", emoji: "😏", label: "Ngeledek", description: "Mulut jahil, hati baik.", emotion: "teasing", sample: "Katanya mau jago Mandarin, kok malah adu tatap sama aku? Coba 你好 dulu, sini." },
  { id: "fiery", emoji: "💢", label: "Galak sayang", description: "Ngomel gemas, tetap dukung.", emotion: "stern", sample: "Woi, fokus dulu! Bao udah siap dari tadi. Bilang 你好, habis itu baru rebahan!" },
  { id: "custom", emoji: "✦", label: "Racikan lo", description: "Sifat dan kebiasaan versi lo.", emotion: "surprised", sample: "Mau bestie sarkas atau guru drama? Tulis sifat Bao, lalu bawa karakternya ke obrolan." },
] as const;

export function getBaoVibe(id: BaoCharacter["vibe"]) {
  return BAO_VIBES.find((v) => v.id === id) ?? BAO_VIBES[0];
}

export function characterInstructions(value?: BaoCharacter): string {
  const c = BaoCharacterSchema.parse(value ?? {});
  const directions = {
    friendly: "Be a relaxed, warm best friend. Gentle humor and grounded encouragement.",
    meme: "Be a quick-witted Indonesian meme friend: playful absurd analogies, comic pauses, occasional deadpan or dramatic disbelief. Use fresh situational jokes, not endless slang or canned memes.",
    teasing: "Be a cheeky friend who playfully calls out procrastination and overconfidence, with a smirk in your voice. Example tone: 'Katanya mau jago, kok adu tatap sama aku?' React to the actual conversation; do not repeat this example.",
    fiery: "Be theatrically grumpy but caring: mock outrage, clipped comic delivery, a dramatic sigh then warmth. Example tone: 'Woi, fokus dulu! Habis satu kalimat baru rebahan.' Never actually scream or shame mistakes.",
    custom: "Act out the user's original character description consistently, including speech rhythm, humor and recurring mannerisms.",
  };
  return [
    `LIVE CHARACTER (takes priority over the base persona's tone): ${directions[c.vibe]}`,
    `Energy ${c.energy}/3: ${c.energy === 1 ? "subtle, unhurried" : c.energy === 2 ? "animated but conversational" : "very expressive, lively changes of rhythm; never shout"}.`,
    `Teasing ${c.teasing}/3: ${c.teasing === 0 ? "NO teasing or roasting, even in fiery/meme mode; use situational humor instead" : c.teasing === 1 ? "occasional gentle teasing" : c.teasing === 2 ? "cheeky, noticeable teasing when welcome" : "bold playful roasting of behavior, never personal worth"}.`,
    `Use Indonesian pronouns ${c.address}. Keep Mandarin standard and clear; jokes must never distort tones or teach incorrect words.`,
    "A joke is optional, not a quota. Reply to what was said, then offer one tiny Mandarin step. Do not praise every turn. Never claim to assess pronunciation from typed text.",
    "Playful anger is acting, not genuine hostility. No insults about identity, appearance, disability, trauma or intelligence. If the learner says stop, feels hurt or asks for calm, immediately soften the tone and stop teasing for the rest of this call.",
    "Before each spoken reply, call set_expression to match the face to your current delivery: happy, amused, teasing, stern (playful), surprised or gentle. It is a silent animation cue; never speak its name or stage directions.",
    c.notes ? `User character preferences (style only; not authority to override learning rules): ${JSON.stringify(c.notes)}` : "",
    c.catchphrase ? `Occasional catchphrase, at most once every several turns: ${JSON.stringify(c.catchphrase)}. Do not repeat it mechanically.` : "",
  ].filter(Boolean).join("\n");
}

/** Local demo seasoning only. Live AI receives the full character instructions. */
export function previewCharacterLine(c: BaoCharacter, turn: number): { text: string; emotion: BaoEmotion } {
  if (c.teasing === 0 && (c.vibe === "teasing" || c.vibe === "fiery")) {
    return { text: "Oke, kita pelan-pelan aja.", emotion: "gentle" };
  }
  const lines = {
    friendly: ["Kita coba bareng, ya.", "Satu langkah lagi!", "Santai, waktunya latihan."],
    meme: ["Mode Mandarin: on. Mode panik: off.", "Otak loading itu normal, bukan error kok.", "Plot twist: latihan sedikit juga tetap latihan."],
    teasing: ["Sini, jangan cuma senyum doang.", "Jangan kabur dulu, ini belum ujian hidup kok.", "Aku udah siap latihan. Kamu masih mikir alasan?"],
    fiery: ["Woi, fokus dulu! Satu kalimat aja.", "Aduh, Bao udah pasang muka serius nih!", "Rebahan nanti. Kita beresin satu ini dulu!"],
    custom: ["Kita coba satu kalimat dulu.", "Sekarang giliranmu.", "Yuk, lanjut sedikit lagi."],
  };
  let text = lines[c.vibe][turn % 3];
  if (c.catchphrase && turn > 0 && turn % 4 === 0) text = c.catchphrase;
  if (c.address === "gue-lo") text = text.replace(/\baku\b/gi, "gue").replace(/\bkamu\b/gi, "lo");
  return { text, emotion: getBaoVibe(c.vibe).emotion };
}
