export type PetPersonality =
  | "cheerful"
  | "funny"
  | "professional"
  | "hungry"
  | "calm"
  | "strict"
  | "custom";

export interface MandarinVoiceProfile {
  id: string;
  label: string;
  vibe: string;
  locale: string;
  ageStyle: string;
}

export const MANDARIN_FEMALE_VOICES: readonly MandarinVoiceProfile[] = [
  {
    id: "zh-CN-XiaoxiaoNeural",
    label: "Xiaoxiao · Hangat & Natural",
    vibe: "Putonghua standar, ramah, jernih",
    locale: "zh-CN",
    ageStyle: "Cewek 20-an",
  },
  {
    id: "zh-CN-XiaoyiNeural",
    label: "Xiaoyi · Ceria & Ekspresif",
    vibe: "Putonghua lincah, cocok untuk funny & hungry",
    locale: "zh-CN",
    ageStyle: "Cewek 20-an",
  },
  {
    id: "zh-TW-HsiaoChenNeural",
    label: "HsiaoChen · Lembut & Manis",
    vibe: "Mandarin lembut, santai, menenangkan",
    locale: "zh-TW",
    ageStyle: "Cewek 20-an",
  },
  {
    id: "zh-CN-liaoning-XiaobeiNeural",
    label: "Xiaobei · Kocak (Aksen Dongbei)",
    vibe: "Logat Tiongkok Timur Laut yang humoris",
    locale: "zh-CN",
    ageStyle: "Cewek 20-an",
  },
  {
    id: "zh-CN-shaanxi-XiaoniNeural",
    label: "Xiaoni · Cerah & Bersemangat",
    vibe: "Cerah, energik, tegas",
    locale: "zh-CN",
    ageStyle: "Cewek 20-an",
  },
  {
    id: "zh-TW-HsiaoYuNeural",
    label: "HsiaoYu · Tenang & Elegan",
    vibe: "Dewasa muda, rapi, kalem",
    locale: "zh-TW",
    ageStyle: "Cewek 20-an",
  },
] as const;

export const BILINGUAL_LIVE_VOICES = {
  warm: "en-US-AvaMultilingualNeural",
  lively: "en-US-EmmaMultilingualNeural",
} as const;

export const ALLOWED_NEURAL_VOICE_IDS = new Set<string>([
  ...MANDARIN_FEMALE_VOICES.map((voice) => voice.id),
  BILINGUAL_LIVE_VOICES.warm,
  BILINGUAL_LIVE_VOICES.lively,
]);

export function resolveBilingualLiveVoice(
  personality: PetPersonality | undefined,
): string {
  if (personality === "funny" || personality === "hungry") {
    return BILINGUAL_LIVE_VOICES.lively;
  }
  return BILINGUAL_LIVE_VOICES.warm;
}

export const DEFAULT_MANDARIN_VOICE = "zh-CN-XiaoxiaoNeural";

export interface PersonaPreset {
  id: PetPersonality;
  label: string;
  emoji: string;
  shortDesc: string;
  defaultVoice: string;
  pitchOffsetHz: number;
  rateOffset: number;
  greetingHanzi: string;
  greetingSub: string;
  heroBubbleHanzi: (name: string) => string;
  heroBubbleSub: string;
  companionTitle: string;
  companionBody: string;
  studioTestText: string;
  voiceInstructions: string;
}

export const PET_PERSONAS: Record<PetPersonality, PersonaPreset> = {
  cheerful: {
    id: "cheerful",
    label: "Ceria",
    emoji: "😊",
    shortDesc: "Ramah, suportif, santai seperti teman dekat usia 20-an.",
    defaultVoice: "zh-CN-XiaoxiaoNeural",
    pitchOffsetHz: 2,
    rateOffset: 0,
    greetingHanzi: "你好！我们一起学习汉语吧！",
    greetingSub: "Halo! Kita belajar Mandarin bareng, yuk.",
    heroBubbleHanzi: (name) => `你好，我是${name}！`,
    heroBubbleSub: "Halo! Kita belajar bareng, yuk.",
    companionTitle: "加油！Kamu pasti bisa.",
    companionBody: "Nggak perlu langsung sempurna. Kita belajar satu kata dulu.",
    studioTestText: "你好！很高兴认识你，我们一起学习汉语吧！",
    voiceInstructions:
      "Speak as a warm, cheerful 22-year-old Chinese woman encouraging a close friend learning Mandarin.",
  },
  funny: {
    id: "funny",
    label: "Funny",
    emoji: "😆",
    shortDesc: "Lucu, receh, ekspresif, bikin belajar nggak kaku.",
    defaultVoice: "zh-CN-XiaoyiNeural",
    pitchOffsetHz: 7,
    rateOffset: 0.08,
    greetingHanzi: "哈哈，你好！今天别偷懒哦，我们一起学汉语吧！",
    greetingSub: "Haha halo! Jangan mager ya, yuk belajar Mandarin bareng!",
    heroBubbleHanzi: (name) => `哈哈！${name}来了！`,
    heroBubbleSub: "Santai aja, salah nada nggak kena tilang kok!",
    companionTitle: "哈哈，别紧张！",
    companionBody:
      "Kalau lidah kepeleset, ketawain bareng aja — yang penting berani ngomong!",
    studioTestText: "哈哈，你好！别害羞，今天我们开开心心学汉语吧！",
    voiceInstructions:
      "Speak as a playful, witty, energetic 22-year-old Chinese woman with an amused, lively, comedic tone.",
  },
  professional: {
    id: "professional",
    label: "Professional",
    emoji: "💼",
    shortDesc: "Rapi, elegan, artikulasi standar & fokus target.",
    defaultVoice: "zh-CN-XiaoxiaoNeural",
    pitchOffsetHz: -3,
    rateOffset: -0.05,
    greetingHanzi: "您好，很高兴见到您。今天我们继续练习标准汉语。",
    greetingSub: "Halo, senang bertemu Anda. Mari lanjutkan latihan hari ini.",
    heroBubbleHanzi: (name) => `您好，我是${name}。`,
    heroBubbleSub: "Fokus 10 menit hari ini untuk hasil konsisten.",
    companionTitle: "Konsisten, rapi, terukur.",
    companionBody:
      "Latih pelafalan standar dan pola kalimat secara rutin satu sesi per hari.",
    studioTestText: "您好，我是您的汉语学习伙伴。今天我们练习标准发音。",
    voiceInstructions:
      "Speak as a poised, articulate, professional 24-year-old Mandarin tutor with clear, calm standard Beijing pronunciation.",
  },
  hungry: {
    id: "hungry",
    label: "Hungry",
    emoji: "🥟",
    shortDesc: "Laperan & doyan makan — selalu kepikiran bakpao & mie!",
    defaultVoice: "zh-CN-XiaoyiNeural",
    pitchOffsetHz: 5,
    rateOffset: 0.03,
    greetingHanzi: "你好！我好饿啊，我们先学几个词，再去吃包子吧！",
    greetingSub: "Halo! Aku laper banget... belajar dulu habis itu makan bakpao yuk!",
    heroBubbleHanzi: (name) => `我好饿！我是${name}～`,
    heroBubbleSub: "Selesai 1 unit, traktir dimsum & boba ya!",
    companionTitle: "肚子饿了！Laper nih...",
    companionBody:
      "Selesaikan satu latihan dulu, baru kita bayangin makan bakpao dan mie hangat!",
    studioTestText: "我好饿啊！学完这几个词，我们一起去吃米饭和包子吧！",
    voiceInstructions:
      "Speak as an expressive, playful, food-loving 21-year-old Chinese woman who sounds adorably hungry and excited about snacks.",
  },
  calm: {
    id: "calm",
    label: "Kalem",
    emoji: "🍵",
    shortDesc: "Lembut, pelan, cozy, cocok untuk belajar santai.",
    defaultVoice: "zh-TW-HsiaoChenNeural",
    pitchOffsetHz: -2,
    rateOffset: -0.1,
    greetingHanzi: "你好，慢慢来，不用着急。我一直陪着你。",
    greetingSub: "Halo, pelan-pelan saja, nggak usah buru-buru. Aku temani.",
    heroBubbleHanzi: (name) => `慢慢来，我是${name}。`,
    heroBubbleSub: "Tarik napas, kita belajar santai hari ini.",
    companionTitle: "慢慢来。Pelan-pelan saja.",
    companionBody:
      "Belajar dengan tenang bikin ingatan lebih awet. Kita jalani perlahan ya.",
    studioTestText: "慢慢来，不用着急，你今天已经做得很棒了。",
    voiceInstructions:
      "Speak as a soft, soothing, gentle 23-year-old Chinese woman with a calm, comforting pace.",
  },
  strict: {
    id: "strict",
    label: "Coach",
    emoji: "🔥",
    shortDesc: "Tegas, disiplin, penuh semangat ala pelatih.",
    defaultVoice: "zh-CN-shaanxi-XiaoniNeural",
    pitchOffsetHz: 1,
    rateOffset: 0.06,
    greetingHanzi: "准备好了吗？现在开始！今天的目标一定要完成！",
    greetingSub: "Sudah siap? Mulai sekarang! Target hari ini wajib tuntas!",
    heroBubbleHanzi: (name) => `开始吧！我是${name}！`,
    heroBubbleSub: "Nggak ada alasan — 10 menit fokus penuh!",
    companionTitle: "加油！Target wajib tuntas.",
    companionBody:
      "Ucapkan dengan suara lantang dan fokus. Kamu lebih mampu dari yang kamu kira!",
    studioTestText: "注意听！跟我大声读一遍，今天一定要完成目标！",
    voiceInstructions:
      "Speak as an energetic, confident, motivating 24-year-old Chinese female coach with crisp, brisk delivery.",
  },
  custom: {
    id: "custom",
    label: "Custom",
    emoji: "✨",
    shortDesc: "Racik sendiri sifat, nada suara, dan sapaan Bao sesukamu.",
    defaultVoice: "zh-CN-XiaoxiaoNeural",
    pitchOffsetHz: 0,
    rateOffset: 0,
    greetingHanzi: "你好！今天想怎么学习汉语呢？",
    greetingSub: "Halo! Mau belajar Mandarin dengan gaya apa hari ini?",
    heroBubbleHanzi: (name) => `你好，我是${name}！`,
    heroBubbleSub: "Karakter custom siap menemanimu!",
    companionTitle: "Karakter buatanmu sendiri.",
    companionBody: "Atur sifat, nada suara, dan sapaan Bao sesukamu di halaman Pet-ku.",
    studioTestText: "你好！这是我的自定义声音，一起学习汉语吧！",
    voiceInstructions:
      "Speak as a natural 22-year-old Chinese woman matching the user's custom personality note.",
  },
};

export const PET_PERSONALITY_LIST: readonly PersonaPreset[] = [
  PET_PERSONAS.cheerful,
  PET_PERSONAS.funny,
  PET_PERSONAS.professional,
  PET_PERSONAS.hungry,
  PET_PERSONAS.calm,
  PET_PERSONAS.strict,
  PET_PERSONAS.custom,
];

export function getPersona(personality: PetPersonality | undefined): PersonaPreset {
  if (personality && personality in PET_PERSONAS) {
    return PET_PERSONAS[personality];
  }
  return PET_PERSONAS.cheerful;
}

export function resolveNeuralVoice(
  voiceURI: string | undefined,
  personality: PetPersonality | undefined,
): string {
  if (voiceURI && ALLOWED_NEURAL_VOICE_IDS.has(voiceURI)) {
    return voiceURI;
  }
  return getPersona(personality).defaultVoice;
}

export function resolveGreetingText(pet: {
  personality?: PetPersonality;
  customGreeting?: string;
}): string {
  const custom = pet.customGreeting?.trim();
  if (pet.personality === "custom" && custom) {
    return custom;
  }
  return getPersona(pet.personality).greetingHanzi;
}
