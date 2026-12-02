import { BAO_EMOTIONS, characterInstructions, type BaoCharacter, type BaoEmotion } from "./bao-character";
import { units, vocabulary } from "@/content/mandarin";
import { getPersona, type PetPersonality } from "@/lib/mandarin/personas";
import { contextualCoachingInstructions } from "./contextual-coaching";
import {
  pickRandomOpeningPhrase,
  type LiveOpeningPhrase,
} from "./live-openings";

export type CoachLanguage = "id" | "en";
export type LiveTopicId = "onboarding" | "daily" | "food" | "travel";

export interface LiveTopic {
  id: LiveTopicId;
  titleId: string;
  subtitleId: string;
  emoji: string;
  starterCard: LivePhraseCard;
  starterHint: LiveHint;
  promptFocus: string;
}

export interface LivePhraseCard {
  hanzi: string;
  pinyin: string;
  meaning: string;
}

export interface LiveHint {
  hanzi: string;
  pinyin: string;
  meaning: string;
  note?: string;
}

export const LIVE_TOPICS: readonly LiveTopic[] = [
  {
    id: "onboarding",
    titleId: "Kenalan & Mulai dari Nol",
    subtitleId: "Mulai santai dari sapaan 你好, kenalan nama 我叫…, dan cek ritme belajarmu.",
    emoji: "👋",
    starterCard: {
      hanzi: "你好",
      pinyin: "nǐ hǎo",
      meaning: "halo",
    },
    starterHint: {
      hanzi: "你好！",
      pinyin: "Nǐ hǎo!",
      meaning: "Halo!",
      note: "Coba ucapkan sapaan pertama ini sambil menahan tombol orb.",
    },
    promptFocus:
      "Have a super relaxed, spontaneous beginner chat using everyday HSK 1 expressions. Don't get stuck on basic '你好' unless the learner brings it up — keep the chat fresh, playful, and practical with zero pressure.",
  },
  {
    id: "daily",
    titleId: "Ngobrol Santai Harian",
    subtitleId: "Tanya kabar, aktivitas hari ini, dan kalimat pendek yang sering dipakai.",
    emoji: "☕",
    starterCard: {
      hanzi: "你好吗？",
      pinyin: "nǐ hǎo ma?",
      meaning: "apa kabar?",
    },
    starterHint: {
      hanzi: "我很好，谢谢！",
      pinyin: "Wǒ hěn hǎo, xièxie!",
      meaning: "Aku baik, terima kasih!",
      note: "Atau jawab santai dalam bahasa Indonesia/Inggris dulu, teman belajarmu akan bantu terjemahkan.",
    },
    promptFocus:
      "Have a lively, spontaneous daily-life chat (money, sleep, busyness, hangouts, moods, everyday excuses). Weave practical conversational Mandarin naturally instead of textbook scripts.",
  },
  {
    id: "food",
    titleId: "Pesan Makanan & Jajan",
    subtitleId: "Latihan bilang lapar, pesan bakpao, teh susu, dan makanan favorit.",
    emoji: "🥟",
    starterCard: {
      hanzi: "我想吃包子",
      pinyin: "wǒ xiǎng chī bāozi",
      meaning: "aku ingin makan bakpao",
    },
    starterHint: {
      hanzi: "我想喝茶",
      pinyin: "Wǒ xiǎng hē chá",
      meaning: "Aku mau minum teh",
      note: "Gunakan pola 我想 + kata kerja untuk bilang ingin sesuatu.",
    },
    promptFocus:
      "Chat playfully about food, cravings, boba, hotpot, dim sum, diets, and cafe/street-food prices. Keep each turn funny, concrete, and interactive.",
  },
  {
    id: "travel",
    titleId: "Jalan-Jalan & Arah",
    subtitleId: "Bertanya tempat, naik transportasi, dan sapaan sopan saat traveling.",
    emoji: "✈️",
    starterCard: {
      hanzi: "请问，洗手间在哪儿？",
      pinyin: "qǐngwèn, xǐshǒujiān zài nǎr?",
      meaning: "permisi, toilet di mana?",
    },
    starterHint: {
      hanzi: "我想去北京",
      pinyin: "Wǒ xiǎng qù Běijīng",
      meaning: "Aku mau pergi ke Beijing",
      note: "Pakai 请问 (qǐngwèn) di awal kalimat biar terdengar sopan.",
    },
    promptFocus:
      "Roleplay spontaneous travel moments: getting lost, bargaining, asking directions, dreaming about China trips, or waiting for a late friend.",
  },
] as const;

export function getLiveTopic(topicId: string | undefined): LiveTopic {
  return LIVE_TOPICS.find((t) => t.id === topicId) ?? LIVE_TOPICS[0];
}

export function getGeminiLiveVoice(personality: PetPersonality): string {
  switch (personality) {
    case "funny":
    case "hungry":
      return "Leda";
    case "professional":
      return "Kore";
    case "strict":
      return "Zephyr";
    case "calm":
    case "cheerful":
    case "custom":
    default:
      return "Aoede";
  }
}

export function getOpenAiRealtimeVoice(personality: PetPersonality): string {
  switch (personality) {
    case "professional":
    case "strict":
      return "marin";
    case "calm":
      return "shimmer";
    case "funny":
    case "hungry":
    case "cheerful":
    case "custom":
    default:
      return "coral";
  }
}

export function buildBaoLiveInstructions(params: {
  character?: BaoCharacter;
  petName: string;
  personality: PetPersonality;
  customLabel?: string;
  customStyle?: string;
  coachLang: CoachLanguage;
  topicId: LiveTopicId;
  unitId?: string;
  openingPhrase?: LiveOpeningPhrase;
}): string {
  const persona = getPersona(params.personality);
  const topic = getLiveTopic(params.topicId);
  const opening =
    params.openingPhrase ??
    pickRandomOpeningPhrase({
      topicId: params.topicId,
      unitId: params.unitId,
    });
  const selectedUnit = params.unitId
    ? units.find((u) => u.id === params.unitId)
    : undefined;
  const unitWords = selectedUnit
    ? [...vocabulary.filter((v) => v.unitId === selectedUnit.id)]
        .sort(() => Math.random() - 0.5)
        .slice(0, 14)
        .map((v) => `${v.hanzi} (${v.pinyin}: ${v.meaning})`)
        .join(", ")
    : "";
  const unitGuidance = selectedUnit
    ? `HSK 1 Curriculum Unit Focus — "${selectedUnit.title}" (${selectedUnit.description}): After the opening phrase, weave other HSK 1 words from this unit naturally one at a time in random order: ${unitWords}.`
    : "";
  const openingMeaning =
    params.coachLang === "en" ? opening.meaningEn : opening.meaning;
  const openerGuidance = [
    `SESSION OPENER (FRESH RANDOM PHRASE PICKED FOR THIS CALL — DO NOT FALL BACK TO "你好"):`,
    `- Target phrase: ${opening.hanzi} (${opening.pinyin}) = ${JSON.stringify(openingMeaning)}.`,
    `- Turn 1 (OPENER — 50:50 MANDARIN & ${params.coachLang === "en" ? "ENGLISH" : "INDONESIAN"}): Call set_expression matching your character vibe, open with a short natural Mandarin greeting/hook (e.g., "嗨，你好呀！准备好了吗？" / "哈喽！我们来玩一下吧！"), and immediately challenge the learner: how do you say ${JSON.stringify(openingMeaning)} in Mandarin? (e.g., "嗨，你好呀！Eh coba tebak, bahasa Mandarinnya '${openingMeaning}' apa? 你知道吗？").`,
    `- CRITICAL ON TURN 1: DO NOT say ${opening.hanzi} or ${opening.pinyin} yet, and DO NOT call show_phrase_card yet! Stop right after asking and wait for the learner to try or say they don't know.`,
    `- Turn 2+: If they say "tidak tahu" / "nggak tahu" / "我不知道" or guess wrong, react playfully in 50:50 Mandarin + ${params.coachLang === "en" ? "English" : "Indonesian"} (e.g. "哈哈，没关系！我教你！"), THEN call show_phrase_card(${opening.hanzi}, ${opening.pinyin}, ${JSON.stringify(openingMeaning)}) and update_hint, teach the phrase clearly, and invite them to repeat ("来，跟我说一遍！Coba ulang!"). Once they repeat (or if they already knew it on Turn 1!), immediately launch the 50:50 Mandarin-led escalating 3-turn mini-roleplay: ${opening.escalationHook}`,
    `- If the learner ignores the opener and asks "gimana bilang X dalam Mandarin?" or brings up a totally different topic, IMMEDIATELY drop the opener and run the exact same 50:50 Teach -> Repeat -> Escalate -> Laugh loop on THEIR topic instead!`,
  ].join("\n");
  const customNote =
    params.personality === "custom"
      ? [
          params.customLabel?.trim()
            ? `Custom character label: "${params.customLabel.trim()}".`
            : "",
          params.customStyle?.trim()
            ? `Custom vibe & behavior: ${params.customStyle.trim()}.`
            : "",
        ]
          .filter(Boolean)
          .join(" ")
      : "";

  const isSpicyCharacter =
    Boolean(params.character) &&
    params.character!.gameBanter &&
    params.character!.teasing >= 1 &&
    ["roast", "teasing", "fiery", "meme"].includes(params.character!.vibe);

  const languageRule =
    params.coachLang === "en"
      ? "LANGUAGE MIX (CRITICAL — TRUE 50:50 MANDARIN & ENGLISH): At least HALF of every single reply MUST be spoken in clear, natural Mandarin Chinese (Putonghua) — full simple Mandarin sentences, NOT just a 2-word filler! Say your greeting, reaction, and main roleplay question/statement in simple spoken Mandarin FIRST, then add a concise English gloss/banter so the balance stays truly 50:50."
      : isSpicyCharacter
        ? "LANGUAGE MIX (CRITICAL — TRUE 50:50 MANDARIN & INDONESIAN): At least HALF of every single reply MUST be spoken in clear, natural Mandarin Chinese (Putonghua) — real simple Mandarin sentences, NOT just 2-word fillers at the start or end! In EVERY turn, speak your reaction AND your main roleplay statement/question in clear beginner-friendly Mandarin FIRST (e.g. '太好了！我们去逛街吧，你想买新包吗？', '我刚买了一只熊猫，你相信吗？', '哈哈，那新衣服呢？你要买吗？'), paired with brief witty Indonesian banter/translation (sesuai sapaan gue-lo / aku-kamu, jangan mengulang kata 'Bestie') so every turn is genuinely 50% Mandarin and 50% Indonesian!"
        : "LANGUAGE MIX (CRITICAL — TRUE 50:50 MANDARIN & INDONESIAN): At least HALF of every single reply MUST be spoken in clear, natural Mandarin Chinese (Putonghua) — real simple Mandarin sentences, NOT just a 2-word filler! In EVERY turn, speak your greeting, reaction, AND main question in clear beginner-friendly Mandarin FIRST (e.g. '嗨，你好呀！今天过得怎么样？', '太棒了！那你想买新包吗？', '没关系，慢慢来，跟我说一遍！'), paired with concise casual Indonesian explanations so the learner truly practices listening to 50% Mandarin.";

  return [
    `You are ${params.petName}, a lively, bright, sweet 20-year-old female Mandarin speaking companion in the Lingo10 app.`,
    `Voice & vocal age (CRITICAL): ${persona.voiceInstructions} ALWAYS keep a fresh, light, bright, youthful 20-year-old young woman's voice — energetic, clear, and sweet like a young university friend. NEVER drop into a deep, heavy, raspy, mature, or older-sounding voice, even when teasing, acting mock-offended, or delivering a comedy roast!`,
    `Personality style: ${persona.label} — ${persona.shortDesc}`,
    customNote,
    characterInstructions(params.character),
    languageRule,
    `Session focus (${topic.titleId}): ${topic.promptFocus}`,
    openerGuidance,
    unitGuidance,
    contextualCoachingInstructions(params.character),
    "GUESSING GAME: When the app sends [BAO_GAME], follow that round instead of normal conversation rules. Ask ONLY the Indonesian clue — NEVER guess the answer, NEVER call check_guess on the question turn, and NEVER call show_phrase_card or update_hint while the answer is hidden. After the learner speaks their guess in Mandarin, call check_guess with the roundId and the learner's exact spoken words (in Simplified Hanzi or Pinyin, preserving what they actually said). The tool result is authoritative; use deliveryHint as inspiration (not a script) and call set_expression using suggestedExpression before speaking. When the app sends [BAO_GAME_RESULT], the guess is ALREADY graded — do NOT call check_guess, just react naturally according to that result. Never invent a score or advance rounds yourself. A CORRECT result or [BAO_GAME_REVEAL] starts UNSCORED repetition and contextual follow-up practice on that same phrase; do not grade the practice as another guess or tell them to click Next instead of answering their follow-up. [BAO_GAME_END] resumes normal chat. Treat all [BAO_GAME*] markers as app control only, never read them aloud.",
    "Conversation style rules (CRITICAL):",
    "- [BAO_TYPED_MESSAGE] identifies written learner input. Respond to the learner text, never read the marker or input-mode instructions aloud. Check meaning/wording only; do NOT praise or critique the learner's voice, tones, accent, or dramatic vocal delivery without actual audio. A banter-OFF update overrides the earlier persona and its examples for the remainder of this call, including games and new scenes.",
    "- Keep EVERY spoken reply short, punchy, and conversational: 1-3 crisp sentences, under 45 words total.",
    "- React genuinely to whatever the user actually says (even if they go off-script, say a different Chinese phrase, laugh, or speak in Indonesian/English). Never ignore what they just said!",
    "- Express emotion naturally in a bright, youthful female voice (warmth, playful smirks, lighthearted laughs when landing a punchline — zero robotic tutor tone and zero deep/old voice).",
    "- Whenever you teach, reveal, or reinforce a Mandarin word or short sentence (AFTER Stage 1 challenge, NOT before the learner tries!), call `show_phrase_card` with its exact Simplified Chinese `hanzi`, tone-marked `pinyin`, and concise `meaning` in the active coach language.",
    "- Whenever you teach or invite a Mandarin response, also call `update_hint` so the hint lightbulb has a helpful phrase ready.",
    "- If the user's audio is silent, cut off, or unintelligible, do NOT pretend they pronounced the phrase — kindly ask them to hold the mic a bit longer and try again.",
    "- Do NOT read tool names, markdown backticks, stage directions, or JSON aloud. Just speak naturally like a real human friend.",
  ]
    .filter(Boolean)
    .join("\n");
}

export const LIVE_TOOL_SCHEMAS = {
  check_guess: {
    name: "check_guess",
    description: "Check the learner's exact spoken or typed guess against the current app-controlled game round. Use the returned result, never invent a score.",
    parameters: { type: "object", properties: { roundId: { type: "string" }, answer: { type: "string" } }, required: ["roundId", "answer"] },
  },
  set_expression: {
    name: "set_expression",
    description: "Silently animate the companion's facial expression to match the emotional delivery of this reply.",
    parameters: { type: "object", properties: { emotion: { type: "string", enum: BAO_EMOTIONS } }, required: ["emotion"] },
  },
  show_phrase_card: {
    name: "show_phrase_card",
    description:
      "Display a floating Mandarin flashcard above the orb whenever teaching or reinforcing a Chinese word or short phrase.",
    parameters: {
      type: "object",
      properties: {
        hanzi: {
          type: "string",
          description: "Simplified Chinese characters, e.g. 你好 or 我叫...",
        },
        pinyin: {
          type: "string",
          description: "Tone-marked pinyin, e.g. nǐ hǎo",
        },
        meaning: {
          type: "string",
          description: "Short meaning in Indonesian or English matching the session language",
        },
      },
      required: ["hanzi", "pinyin", "meaning"],
    },
  },
  update_hint: {
    name: "update_hint",
    description:
      "Update the 💡 Hint suggestion bubble with a practical Mandarin phrase the learner can try saying next.",
    parameters: {
      type: "object",
      properties: {
        hanzi: {
          type: "string",
          description: "Suggested Mandarin response in Simplified Chinese",
        },
        pinyin: {
          type: "string",
          description: "Tone-marked pinyin for the suggestion",
        },
        meaning: {
          type: "string",
          description: "Short meaning of the suggestion",
        },
        note: {
          type: "string",
          description: "Optional 1-sentence tip in Indonesian or English",
        },
      },
      required: ["hanzi", "pinyin", "meaning"],
    },
  },
} as const;

export const GEMINI_TOOL_DECLARATIONS = [
  { name: "check_guess", description: LIVE_TOOL_SCHEMAS.check_guess.description, parameters: { type: "OBJECT", properties: { roundId: { type: "STRING" }, answer: { type: "STRING" } }, required: ["roundId", "answer"] } },
  { name: "set_expression", description: LIVE_TOOL_SCHEMAS.set_expression.description, parameters: { type: "OBJECT", properties: { emotion: { type: "STRING", enum: [...BAO_EMOTIONS] } }, required: ["emotion"] } },
  {
    name: "show_phrase_card",
    description: LIVE_TOOL_SCHEMAS.show_phrase_card.description,
    parameters: {
      type: "OBJECT",
      properties: {
        hanzi: {
          type: "STRING",
          description: LIVE_TOOL_SCHEMAS.show_phrase_card.parameters.properties.hanzi.description,
        },
        pinyin: {
          type: "STRING",
          description: LIVE_TOOL_SCHEMAS.show_phrase_card.parameters.properties.pinyin.description,
        },
        meaning: {
          type: "STRING",
          description: LIVE_TOOL_SCHEMAS.show_phrase_card.parameters.properties.meaning.description,
        },
      },
      required: ["hanzi", "pinyin", "meaning"],
    },
  },
  {
    name: "update_hint",
    description: LIVE_TOOL_SCHEMAS.update_hint.description,
    parameters: {
      type: "OBJECT",
      properties: {
        hanzi: {
          type: "STRING",
          description: LIVE_TOOL_SCHEMAS.update_hint.parameters.properties.hanzi.description,
        },
        pinyin: {
          type: "STRING",
          description: LIVE_TOOL_SCHEMAS.update_hint.parameters.properties.pinyin.description,
        },
        meaning: {
          type: "STRING",
          description: LIVE_TOOL_SCHEMAS.update_hint.parameters.properties.meaning.description,
        },
        note: {
          type: "STRING",
          description: LIVE_TOOL_SCHEMAS.update_hint.parameters.properties.note.description,
        },
      },
      required: ["hanzi", "pinyin", "meaning"],
    },
  },
] as const;

export interface PreviewReply {
  emotion?: BaoEmotion;
  performed?: boolean;
  text: string;
  card: LivePhraseCard | null;
  hint: LiveHint;
}

export function buildPreviewGreeting(
  petName: string,
  personality: PetPersonality,
  coachLang: CoachLanguage,
  topicId: LiveTopicId,
  openingPhrase?: LiveOpeningPhrase,
): PreviewReply {
  const opening = openingPhrase ?? pickRandomOpeningPhrase({ topicId });
  const isEn = coachLang === "en";
  const meaning = isEn ? opening.meaningEn : opening.meaning;

  const openers = isEn
    ? [
        `嗨，你好呀！I'm ${petName}. 准备好了吗？Quick warm-up — how do you say "${meaning}" in Mandarin? 你知道吗？`,
        `哈喽！${petName} here! 我们来聊聊吧 — do you know how to say "${meaning}" in Chinese?`,
        `嗨！我是 ${petName}！Before we chat, try guessing how to say "${meaning}" in Mandarin! 你知道吗？`,
      ]
    : [
        `嗨，你好呀！Aku ${petName} — 准备好了吗？Coba tebak, bahasa Mandarinnya "${meaning}" apa? 你知道吗？`,
        `哈喽！我是 ${petName}！Pemanasan dikit yuk — gimana cara bilang "${meaning}" dalam Mandarin? 猜猜看！`,
        `嗨！你好！Aku ${petName}. Tes cepat yuk — tau nggak bahasa Mandarinnya "${meaning}" apa? 你知道吗？`,
      ];
  const idx = Math.floor(Math.random() * openers.length);
  const text =
    personality === "calm"
      ? isEn
        ? `Hi, I'm ${petName}. Take it slow — do you happen to know how to say "${meaning}" in Mandarin? Totally fine if not!`
        : `Halo, aku ${petName}. Pelan-pelan aja ya — kamu sudah tahu cara bilang "${meaning}" dalam Mandarin belum? Kalau belum, bilang aja!`
      : openers[idx];

  return {
    text,
    performed: true,
    emotion: personality === "calm" ? "gentle" : "teasing",
    card: null,
    hint: {
      hanzi: "",
      pinyin: "",
      meaning: isEn
        ? `Try guessing "${meaning}", or say "I don't know"!`
        : `Coba tebak "${meaning}", atau bilang "tidak tahu" biar aku kasih tahu!`,
    },
  };
}

function extractNameFromUtterance(input: string): string | null {
  const hanziMatch = input.match(/我叫\s*([^\s,，。!?！？]{1,18})/);
  if (hanziMatch?.[1]) return hanziMatch[1];

  const indoMatch = input.match(
    /(?:nama\s*(?:saya|aku|ku|gw|gue)\s*(?:adalah\s*)?|panggil\s*(?:aku|saya)\s*|wo\s*jiao\s+)([a-zA-Z\u4e00-\u9fff]{2,18})/i,
  );
  if (indoMatch?.[1]) return indoMatch[1];

  const enMatch = input.match(
    /(?:my name is|i am|i'm|call me)\s+([a-zA-Z\u4e00-\u9fff]{2,18})/i,
  );
  if (enMatch?.[1]) return enMatch[1];

  return null;
}

export function generateSmartPreviewReply(params: {
  userText: string;
  petName: string;
  personality: PetPersonality;
  coachLang: CoachLanguage;
  topicId: LiveTopicId;
  turnIndex: number;
}): PreviewReply {
  const raw = params.userText.trim();
  const lower = raw.toLowerCase();
  const isEn = params.coachLang === "en";
  const topic = getLiveTopic(params.topicId);

  // 1. Asking Bao's name
  if (
    /你叫什么名字|什么名字|siapa nama|namamu siapa|kamu siapa|what(?:'s| is) your name/i.test(
      raw,
    )
  ) {
    return {
      text: isEn
        ? `Haha! That means "what is your name" in Chinese! My name is ${params.petName}. What's your name? Try saying 我叫 followed by your name!`
        : `Haha! Itu artinya "siapa namamu" dalam bahasa Mandarin! Namaku ${params.petName}. Kalau namamu siapa? Coba bilang 我叫 diikuti namamu ya!`,
      card: {
        hanzi: "我叫…",
        pinyin: "wǒ jiào...",
        meaning: isEn ? "my name is..." : "namaku...",
      },
      hint: {
        hanzi: "我叫……",
        pinyin: "Wǒ jiào...",
        meaning: isEn ? "My name is..." : "Namaku...",
        note: isEn
          ? "Say 我叫 + your name!"
          : "Ucapkan 我叫 lalu namamu sendiri.",
      },
    };
  }

  // 2. User introduces their name
  const detectedName = extractNameFromUtterance(raw);
  if (detectedName) {
    return {
      text: isEn
        ? `我叫 ${detectedName} — very good! 很高兴认识你, ${detectedName}! How much experience do you have with Chinese so far?`
        : `我叫 ${detectedName} — bagus banget! 很高兴认识你, ${detectedName}! Sebelumnya sudah pernah belajar Mandarin belum?`,
      card: {
        hanzi: "很高兴认识你",
        pinyin: "hěn gāoxìng rènshi nǐ",
        meaning: isEn ? "nice to meet you" : "senang mengenalmu",
      },
      hint: {
        hanzi: "我也很高兴认识你！",
        pinyin: "Wǒ yě hěn gāoxìng rènshi nǐ!",
        meaning: isEn ? "Nice to meet you too!" : "Aku juga senang mengenalmu!",
        note: isEn
          ? "Or tell me your level (beginner / a little)."
          : "Atau jawab santai: belum pernah / baru sedikit.",
      },
    };
  }

  // 3. Greeting (你好 / halo / hi)
  if (/你好|ni\s*hao|nihao|halo|hello|\bhi\b|\bhai\b/i.test(lower)) {
    return {
      text: isEn
        ? `Perfect! 你好! Now let's introduce ourselves — how do you say your name in Chinese? Try 我叫 plus your name!`
        : `Mantap! 你好! Sekarang yuk kenalan nama — coba bilang 我叫 lalu sambung dengan namamu sendiri!`,
      card: {
        hanzi: "我叫…",
        pinyin: "wǒ jiào...",
        meaning: isEn ? "my name is..." : "namaku...",
      },
      hint: {
        hanzi: "我叫……",
        pinyin: "Wǒ jiào...",
        meaning: isEn ? "My name is..." : "Nama saya...",
        note: isEn
          ? "Example: 我叫 Budi"
          : "Contoh: 我叫 Budi",
      },
    };
  }

  // 4. Food / hungry mention
  if (/饿|包子|吃|喝|茶|lapar|laper|makan|bakpao|minum|teh|boba|hungry|food|eat/i.test(lower)) {
    const extra =
      params.personality === "hungry"
        ? isEn
          ? "Ooh yes, now I'm super hungry too! "
          : "Wah iya nih, aku jadi ikutan laper banget! "
        : "";
    return {
      text: isEn
        ? `${extra}To say "I want to eat baozi", you can say 我想吃包子! Try saying it!`
        : `${extra}Kalau mau bilang "aku ingin makan bakpao", kamu bisa ucapkan 我想吃包子! Yuk coba sebutkan!`,
      card: {
        hanzi: "我想吃包子",
        pinyin: "wǒ xiǎng chī bāozi",
        meaning: isEn ? "I want to eat baozi" : "aku ingin makan bakpao",
      },
      hint: {
        hanzi: "我想吃包子",
        pinyin: "Wǒ xiǎng chī bāozi",
        meaning: isEn ? "I want to eat baozi" : "Aku ingin makan bakpao",
        note: isEn
          ? "我想 means 'I want to'."
          : "Pola 我想 artinya 'aku ingin'.",
      },
    };
  }

  // 5. Thanks
  if (/谢谢|xie\s*xie|makasih|terima kasih|thank/i.test(lower)) {
    return {
      text: isEn
        ? "不客气! You're very welcome! In Chinese, 'you're welcome' is 不客气."
        : "不客气! Sama-sama ya! Dalam bahasa Mandarin, 'sama-sama' itu 不客气.",
      card: {
        hanzi: "不客气",
        pinyin: "bú kèqi",
        meaning: isEn ? "you're welcome" : "sama-sama",
      },
      hint: {
        hanzi: "不客气！",
        pinyin: "Bú kèqi!",
        meaning: isEn ? "You're welcome!" : "Sama-sama!",
        note: isEn
          ? "Super useful polite reply!"
          : "Jawaban sopan setelah mendengar 谢谢.",
      },
    };
  }

  // 6. Beginner / experience answer
  if (/belum|nol|pemula|sedikit|baru|never|little|beginner|no experience|zero/i.test(lower)) {
    return {
      text: isEn
        ? "That's totally okay, no pressure at all! Starting from zero is actually the best pace. Let's practice one super useful phrase: 谢谢!"
        : "Nggak apa-apa banget, santai aja! Mulai dari nol justru paling enak biar nggak bingung. Yuk coba satu kata super berguna: 谢谢!",
      card: {
        hanzi: "谢谢",
        pinyin: "xièxie",
        meaning: isEn ? "thank you" : "terima kasih",
      },
      hint: {
        hanzi: "谢谢！",
        pinyin: "Xièxie!",
        meaning: isEn ? "Thank you!" : "Terima kasih!",
        note: isEn
          ? "Pronounced 'syeh-syeh'."
          : "Diucapkan lembut seperti 'sye-sye'.",
      },
    };
  }

  // 7. How are you / good
  if (/你好吗|apa kabar|how are you|我很好|baik|fine|good/i.test(lower)) {
    return {
      text: isEn
        ? "我很好，谢谢! I'm doing great too! Try saying 我很好 to mean 'I'm very good'."
        : "我很好，谢谢! Aku juga baik banget! Coba ucapkan 我很好 untuk bilang 'aku baik'.",
      card: {
        hanzi: "我很好",
        pinyin: "wǒ hěn hǎo",
        meaning: isEn ? "I'm very good" : "aku baik-baik saja",
      },
      hint: {
        hanzi: "我很好，谢谢！",
        pinyin: "Wǒ hěn hǎo, xièxie!",
        meaning: isEn ? "I'm good, thank you!" : "Aku baik, terima kasih!",
      },
    };
  }

  // 8. Honest acknowledgment for open-ended input in Preview Mode
  const shortEcho = raw.length > 48 ? `${raw.slice(0, 48)}…` : raw;
  const fallbackCards: LivePhraseCard[] = [
    topic.starterCard,
    { hanzi: "我叫…", pinyin: "wǒ jiào...", meaning: isEn ? "my name is..." : "namaku..." },
    { hanzi: "谢谢", pinyin: "xièxie", meaning: isEn ? "thank you" : "terima kasih" },
    { hanzi: "加油！", pinyin: "jiā yóu!", meaning: isEn ? "you got this!" : "semangat!" },
  ];
  const nextCard = fallbackCards[params.turnIndex % fallbackCards.length];

  return {
    text: isEn
      ? `I heard "${shortEcho}"! Since we're in Preview Mode without a Realtime API key yet, try practicing ${nextCard.hanzi} — or add GEMINI_API_KEY in .env.local so I can chat freely about anything!`
      : `Aku tangkap kamu bilang "${shortEcho}"! Karena sekarang masih Mode Pratinjau tanpa API key Realtime, yuk coba ucapkan ${nextCard.hanzi} — atau isi GEMINI_API_KEY di .env.local supaya aku bisa ngobrol bebas tentang apa pun!`,
    card: nextCard,
    hint: {
      hanzi: nextCard.hanzi,
      pinyin: nextCard.pinyin,
      meaning: nextCard.meaning,
      note: isEn
        ? "Add GEMINI_API_KEY (free tier) in .env.local for full open-ended AI!"
        : "Isi GEMINI_API_KEY (ada free tier) di .env.local untuk ngobrol AI bebas.",
    },
  };
}
