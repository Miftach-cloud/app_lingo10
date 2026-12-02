import { isSoftenRequest, type BaoCharacter } from "./bao-character";
import { evaluateGuess, extractHanzi, normalizeGuess, type GuessQuestion } from "./live-game";
import type { LiveOpeningPhrase } from "./live-openings";
import type { PreviewReply } from "./live-prompt";

export type PracticePreview = {
  target: GuessQuestion;
  step: "challenge" | "repeat" | "apply" | "callback" | "escalate" | "done";
  lastReply?: "noMoney" | "wants" | "declines" | "funded";
  opening?: LiveOpeningPhrase;
};

export const MONEY_PHRASE: GuessQuestion = {
  id: "money-practice",
  hanzi: "我没有钱",
  pinyin: "wǒ méiyǒu qián",
  meaning: "aku tidak punya uang",
};

export function isMoneyTranslationRequest(text: string): boolean {
  return (
    /(?:gimana|bagaimana|bilang|mandarin|chinese|bahasa|artinya)/i.test(text) &&
    /(?:tidak|nggak|gak|ga|tak|enggak|belum)\s+(?:punya|ada)\s+uang/i.test(text)
  );
}

/** Authored local demo, deliberately limited; native AI follows the full conversation context. */
export function practicePreviewReply(
  state: PracticePreview,
  input: string,
  character: BaoCharacter,
): { state: PracticePreview; reply: PreviewReply } {
  const playful = character.gameBanter && character.teasing > 0;
  const spicy = playful && character.vibe === "roast" && character.teasing >= 2;
  const money = /钱/.test(state.target.hanzi);
  const normalized = normalizeGuess(input);
  const targetHanziLen = [...extractHanzi(state.target.hanzi)].length;
  const matches =
    [state.target.hanzi, state.target.pinyin].some(
      (value) => normalizeGuess(value) === normalized,
    ) ||
    evaluateGuess(
      state.target,
      input,
      targetHanziLen >= 4 ? "sentence" : "word",
    ).correct;
  const stopped = isSoftenRequest(input);
  const beats = state.opening?.previewBeats;
  const punchline = state.opening?.previewPunchline;

  let next = state;
  let text: string;
  let emotion: NonNullable<PreviewReply["emotion"]> = "gentle";
  let card = state.target;

  if (stopped) {
    text = `Oke, kita latihan santai. ${state.target.hanzi}. Artinya “${state.target.meaning}”.`;
  } else if (state.step === "challenge") {
    if (matches) {
      next = { ...state, step: "apply" };
      emotion = playful ? "surprised" : "happy";
      text = beats && playful
        ? `Wih langsung tahu! ${state.target.hanzi} — mantap! ${beats[0]}`
        : money
          ? playful
            ? `Wih langsung bener! ${state.target.hanzi}! Nah, sekarang ceritanya lagi belanja. Mau beli tas baru?`
            : `Benar! ${state.target.hanzi}. Sekarang bayangkan di toko. Mau membeli teh?`
          : `Wih langsung bisa! ${state.target.hanzi} (${state.target.meaning}). Coba pakai sekali lagi dalam obrolan, yuk!`;
    } else {
      const confused =
        ["我不知道", "wo bu zhidao"].some(
          (value) => normalizeGuess(value) === normalized,
        ) || /(?:tidak|nggak|gak|ga|belum|kurang)\s*tahu|gatau|idk|don'?t know/i.test(input);
      next = { ...state, step: "repeat" };
      emotion = "gentle";
      text = confused
        ? playful
          ? `Haha santai! Mandarinnya “${state.target.meaning}” itu ${state.target.hanzi} (${state.target.pinyin}). Yuk coba ulang sekali!`
          : `Nggak apa-apa! Bahasa Mandarinnya “${state.target.meaning}” itu ${state.target.hanzi} (${state.target.pinyin}). Coba ucapkan pelan-pelan.`
        : `Belum pas nih! Yang benar itu ${state.target.hanzi} (${state.target.pinyin}), artinya “${state.target.meaning}”. Coba ulang sekali!`;
    }
  } else if (state.step === "repeat" && !matches) {
    const confused = ["我不知道", "wo bu zhidao"].some(
      (value) => normalizeGuess(value) === normalized,
    );
    text = confused
      ? `我不知道 itu “aku tidak tahu”. ${playful && money ? "Tadi bahas uang, sekarang malah bingung." : "Artinya berbeda, ya."} Coba ulang: ${state.target.hanzi}.`
      : `Coba ulang yang ini dulu: ${state.target.hanzi}. Artinya “${state.target.meaning}”.`;
  } else if (state.step === "repeat") {
    next = { ...state, step: "apply" };
    emotion = playful ? "teasing" : "happy";
    text = money
      ? playful
        ? "Nah, sekarang ceritanya lagi belanja. Mau beli tas baru?"
        : "Sekarang bayangkan di toko. Mau membeli teh?"
      : beats && playful
        ? `Mantap! ${beats[0]}`
        : `Nah, sekarang pakai dalam situasi sendiri. ${state.target.example ? `Coba kalimat ini: ${state.target.example.hanzi}.` : `Kalau lagi ngobrol dengan teman, coba pakai “${state.target.hanzi}” sekali lagi.`}`;
    if (money) card = MONEY_PHRASE;
    else if (state.target.example) card = { id: state.target.id, ...state.target.example };
  } else if (
    money &&
    (state.step === "apply" ||
      state.step === "callback" ||
      state.step === "escalate")
  ) {
    const noMoney =
      /^(?:我没有钱|没有钱|没有|我没有|womeiyouqian|meiyouqian|meiyou|womeiyou|(?:aku|gue|gw)?(?:nggak|gak|ga|tidak|enggak|belum)punya(?:uang)?)(?:dong|nih|lah)?$/.test(
        normalized,
      );
    const funded =
      /^(?:我有钱|我有|有|woyouqian|woyou|you|(?:aku|gue|gw)?(?:punya|ada)(?:uang)?)(?:dong|nih|lah)?$/.test(
        normalized,
      );
    const wants =
      /^(?:我想|想|woxiang|xiang|mau|iya|ya|yes)(?:dong|nih|lah)?$/.test(
        normalized,
      );
    const declines =
      /^(?:不想|我不想|wobuxiang|buxiang|(?:nggak|gak|ga|tidak|enggak)(?:mau)?|no)$/.test(
        normalized,
      );
    const response = noMoney
      ? "noMoney"
      : funded
        ? "funded"
        : wants
          ? "wants"
          : declines
            ? "declines"
            : null;
    emotion = playful ? (funded ? "surprised" : "teasing") : "gentle";
    card = MONEY_PHRASE;
    if (!response) {
      text =
        "Di demo ini coba jawab 我没有钱 kalau tidak punya uang, 我有钱 kalau punya uang, atau bilang mau maupun tidak mau.";
    } else if (state.step === "apply") {
      next = { ...state, step: "callback", lastReply: response };
      text = playful
        ? funded
          ? "Wah, dananya ada! Oke, bos. Mau sekalian beli baju baru?"
          : wants
            ? "Masuk wishlist dulu, ya. Kalau baju baru, mau juga?"
            : declines
              ? "Tas bukan seleramu, oke. Kalau baju baru, mau?"
              : spicy
                ? "Tasnya masuk wishlist, uangnya masuk fiksi. Kalau baju baru, mau?"
                : "Oke, tasnya nanti dulu. Kalau baju baru, mau?"
        : "Oke. Kalau baju baru, mau beli?";
    } else if (state.step === "callback") {
      next = { ...state, step: "escalate", lastReply: response };
      text = playful
        ? funded
          ? "Wih, anggarannya naik! Dalam cerita ini, mau beli supercar Xiaomi juga?"
          : declines
            ? "Selera kamu susah ditebak. Kalau iPhone 18 Pro, mau?"
            : noMoney && state.lastReply === "noMoney"
              ? `${spicy ? "Dua barang, satu jawaban. Dompetnya konsisten banget." : "Masih 我没有钱, ya."} Sekarang mau beli iPhone 18 Pro?`
              : "Wishlist lanjut naik kelas. Mau beli iPhone 18 Pro?"
        : "Kalau membeli ponsel baru, mau?";
    } else {
      next = { ...state, step: "done", lastReply: response };
      emotion = playful ? "amused" : "happy";
      text = playful
        ? funded
          ? "Plotnya berubah, ternyata ada uang! Kalau uangnya habis belanja, baru pakai 我没有钱."
          : declines
            ? "Oke, nggak mau beli. Itu beda dari nggak punya uang, ya. 我没有钱 khusus soal uang."
            : wants
              ? "Wishlist-nya panjang juga! Kalau uangnya belum ada, jawab 我没有钱. Kalimatnya sekarang kepakai, kan?"
              : spicy
                ? "Tas, baju, HP. Wishlist jadi trilogi, dananya masih trailer. Tapi 我没有钱 sekarang kepakai terus, kan?"
                : "Tiga situasi, kalimatnya tetap kepakai: 我没有钱. Nah, latihan selesai!"
        : "Jadi 我没有钱 bisa dipakai saat tidak punya uang untuk membeli sesuatu. Latihan ini selesai.";
    }
  } else if (
    beats &&
    (state.step === "apply" ||
      state.step === "callback" ||
      state.step === "escalate")
  ) {
    if (state.step === "apply") {
      next = { ...state, step: "callback" };
      emotion = playful ? "teasing" : "happy";
      text = beats[1];
    } else if (state.step === "callback") {
      next = { ...state, step: "escalate" };
      emotion = playful ? "surprised" : "happy";
      text = beats[2];
    } else {
      next = { ...state, step: "done" };
      emotion = playful ? "amused" : "happy";
      text =
        punchline ??
        `Haha mantap! Kalimat ${state.target.hanzi} sekarang pasti udah nempel banget di kepala!`;
    }
  } else {
    next = { ...state, step: "done" };
    text = `Latihan contoh selesai. ${state.target.hanzi} artinya “${state.target.meaning}”. Untuk obrolan bebas yang mengikuti jawabanmu, gunakan panggilan AI live.`;
  }

  if (character.address === "gue-lo") {
    text = text
      .replace(/\baku\b/gi, "gue")
      .replace(/\bkamu\b/gi, "lo")
      .replace(/\bgarasimu\b/gi, "garasi lo");
  }
  return { state: next, reply: { text, emotion, performed: true, card, hint: card } };
}
