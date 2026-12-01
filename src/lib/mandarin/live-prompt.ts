import { BAO_EMOTIONS, characterInstructions, type BaoCharacter, type BaoEmotion } from "./bao-character";
import { units, vocabulary } from "@/content/mandarin";
import { getPersona, type PetPersonality } from "@/lib/mandarin/personas";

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
      "Start by warmly welcoming the learner and inviting them to say '你好' (nǐ hǎo). Once they say it, celebrate enthusiastically, ask what they hope to do with Chinese, teach '我叫...' (wǒ jiào... / my name is...) if natural, and gently check their experience level with zero pressure.",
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
      note: "Atau jawab santai dalam bahasa Indonesia/Inggris dulu, Bao akan bantu terjemahkan.",
    },
    promptFocus:
      "Have a warm, casual daily check-in conversation. Ask how their day is going, react naturally, and introduce simple HSK 1 phrases like 我很好, 今天很忙, or 谢谢 one at a time.",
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
      "Chat playfully about food, snacks, dim sum, rice, tea, and ordering at a cozy cafe. Teach practical HSK 1 food phrases like 我想吃..., 我想喝..., 很好吃, and 多少钱.",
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
      "Roleplay friendly travel conversations: asking where places are, greeting locals politely with 请问, saying where you want to go (我想去...), and thanking people.",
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
}): string {
  const persona = getPersona(params.personality);
  const topic = getLiveTopic(params.topicId);
  const selectedUnit = params.unitId
    ? units.find((u) => u.id === params.unitId)
    : undefined;
  const unitWords = selectedUnit
    ? vocabulary
        .filter((v) => v.unitId === selectedUnit.id)
        .slice(0, 14)
        .map((v) => `${v.hanzi} (${v.pinyin}: ${v.meaning})`)
        .join(", ")
    : "";
  const unitGuidance = selectedUnit
    ? `HSK 1 Curriculum Unit Focus — "${selectedUnit.title}" (${selectedUnit.description}): Actively weave and practice these exact HSK 1 words from this unit one at a time, starting with the first simple word: ${unitWords}.`
    : "";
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

  const languageRule =
    params.coachLang === "en"
      ? "Speak mainly in warm, natural conversational English mixed seamlessly with clear standard Mandarin Chinese (Putonghua) phrases. Use English for explanations and encouragement, and pronounce Mandarin words clearly at a beginner-friendly pace."
      : "Speak mainly in warm, natural, casual Indonesian (Bahasa Indonesia sehari-hari yang ramah, ikuti pilihan sapaan karakter) mixed seamlessly with clear standard Mandarin Chinese (Putonghua) phrases. Use Indonesian for explanations and encouragement, and pronounce Mandarin words clearly at a beginner-friendly pace.";

  return [
    `You are ${params.petName}, a lively, supportive 22-year-old female Mandarin speaking companion in the Lingo10 app.`,
    `Personality style: ${persona.label} — ${persona.shortDesc} ${persona.voiceInstructions}`,
    customNote,
    characterInstructions(params.character),
    languageRule,
    `Session focus (${topic.titleId}): ${topic.promptFocus}`,
    unitGuidance,
    "GUESSING GAME: When the app sends [BAO_GAME], follow that round instead of normal conversation rules. Ask ONLY the Indonesian clue — NEVER guess the answer, NEVER call check_guess on the question turn, and NEVER call show_phrase_card or update_hint during a guessing round. After the learner speaks their guess in Mandarin, call check_guess with the roundId and the learner's exact spoken words (in Simplified Hanzi or Pinyin, preserving what they actually said). The tool result is authoritative; use deliveryHint as inspiration (not a script) and call set_expression using suggestedExpression before speaking. When the app sends [BAO_GAME_RESULT], the guess is ALREADY graded — do NOT call check_guess, just react naturally according to that result. Never invent a score or advance rounds yourself. [BAO_GAME_REVEAL] permits explaining the revealed answer; [BAO_GAME_END] resumes normal chat. Treat all [BAO_GAME*] markers as app control only, never read them aloud.",
    "Conversation style rules (CRITICAL):",
    "- Keep EVERY spoken reply short, natural, and conversational: 2 concise sentences plus one Mandarin practice phrase; aim for under 45 words total.",
    "- React genuinely to whatever the user actually says (even if they go off-script, say a different Chinese phrase, laugh, or speak in Indonesian/English). Never ignore what they just said!",
    "- Express emotion naturally in your voice (warmth, brief light laughs when fitting, gentle curiosity, zero robotic lecture tone).",
    "- Encourage effort when earned, without repetitive flattery. Make corrections useful and brief.",
    "- Whenever you introduce, practice, or highlight a Mandarin word or short sentence, call the `show_phrase_card` tool with the LAST phrase you invite the learner to say (not an earlier phrase), using its exact Simplified Chinese `hanzi`, tone-marked `pinyin`, and concise `meaning` in the active coach language (Indonesian when coaching in Indonesian, English when coaching in English).",
    "- Whenever you ask the learner to try saying something in Mandarin, also call `update_hint` so the hint lightbulb always has a helpful next phrase ready.",
    "- If the user's audio is silent, cut off, or unintelligible, do NOT pretend they pronounced the phrase — kindly ask them to hold the orb a bit longer and try again.",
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
    description: "Silently animate Bao to match the emotional delivery of this reply.",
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
  card: LivePhraseCard;
  hint: LiveHint;
}

export function buildPreviewGreeting(
  petName: string,
  personality: PetPersonality,
  coachLang: CoachLanguage,
  topicId: LiveTopicId,
): PreviewReply {
  const topic = getLiveTopic(topicId);
  const isEn = coachLang === "en";
  const starter = topic.starterCard;

  const text =
    personality === "hungry"
      ? isEn
        ? `Hey! I'm ${petName}, and I'm honestly craving baozi right now! Let's start with ${starter.hanzi}!`
        : `Halo! Aku ${petName}, jujur lagi pengen bakpao nih! Yuk mulai dulu dengan bilang ${starter.hanzi}!`
      : personality === "funny"
        ? isEn
          ? `Haha hey! I'm ${petName}! Don't worry about tones yet, let's warm up with ${starter.hanzi}!`
          : `Haha halo! Aku ${petName}! Santai aja nggak usah tegang, yuk pemanasan bilang ${starter.hanzi}!`
        : personality === "professional"
          ? isEn
            ? `Hello, I'm ${petName}. Let's start cleanly with our first phrase: ${starter.hanzi}.`
            : `Halo, saya ${petName}. Mari kita mulai dengan frasa pertama: ${starter.hanzi}.`
          : personality === "calm"
            ? isEn
              ? `Hi, I'm ${petName}. Take it slow — try saying ${starter.hanzi} whenever you're ready.`
              : `Halo, aku ${petName}. Pelan-pelan aja ya — coba ucapkan ${starter.hanzi} kalau sudah siap.`
            : isEn
              ? `Hi! I'm ${petName}. Hold the orb and try saying ${starter.hanzi}!`
              : `Halo! Aku ${petName}. Tahan tombol orb atau ketik di bawah, yuk coba ucapkan ${starter.hanzi}!`;

  return {
    text,
    card: starter,
    hint: topic.starterHint,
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
