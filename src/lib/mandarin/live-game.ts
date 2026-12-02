import { DEFAULT_CHARACTER, type BaoCharacter } from "./bao-character";
import { gamePerformanceInstructions } from "./game-performance";
import { POST_GUESS_PRACTICE } from "./contextual-coaching";
import { characters, vocabulary } from "@/content/mandarin";

export type GuessMode = "word" | "sentence";
export type GuessMatchKind = "exact" | "phonetic" | "close" | "wrong";

export type GuessQuestion = {
  id: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  example?: { hanzi: string; pinyin: string; meaning: string };
  alternatives?: Array<{ hanzi: string; pinyin: string }>;
};

export type GuessGame = {
  mode: GuessMode;
  questions: GuessQuestion[];
  index: number;
  correct: number;
  results: Array<"pending" | "correct" | "revealed">;
  status: "guessing" | "correct" | "revealed";
  attempts: number;
  hintLevel: 0 | 1 | 2;
  lastAnswer: string;
  lastMatchKind: GuessMatchKind | null;
  lastSimilarity: number;
};

// Common Traditional -> Simplified mappings that speech-to-text models frequently output.
const TRAD_TO_SIMP: Record<string, string> = {
  謝: "谢", 請: "请", 問: "问", 對: "对", 沒: "没", 關: "关", 係: "系",
  師: "师", 學: "学", 漢: "汉", 語: "语", 認: "认", 識: "识", 歡: "欢",
  電: "电", 腦: "脑", 話: "话", 蘋: "苹", 這: "这", 個: "个", 們: "们",
  嗎: "吗", 點: "点", 時: "时", 會: "会", 來: "来", 說: "说", 讀: "读",
  寫: "写", 買: "买", 開: "开", 見: "见", 愛: "爱", 錢: "钱", 車: "车",
  飛: "飞", 機: "机", 醫: "医", 飯: "饭", 館: "馆", 氣: "气", 熱: "热",
  覺: "觉", 聽: "听", 給: "给", 讓: "让", 從: "从", 進: "进", 還: "还",
  兒: "儿", 麼: "么", 樣: "样", 興: "兴", 裡: "里", 邊: "边", 後: "后",
  長: "长", 餓: "饿", 錯: "错", 貴: "贵", 書: "书", 東: "东", 飲: "饮",
  麵: "面", 條: "条", 塊: "块", 兩: "两", 幾: "几", 誰: "谁", 歲: "岁",
  號: "号", 現: "现", 鐘: "钟", 樂: "乐", 貓: "猫", 魚: "鱼", 鳥: "鸟",
  馬: "马", 場: "场", 鐵: "铁", 國: "国", 華: "华", 萬: "万", 與: "与",
  為: "为", 頭: "头", 賣: "卖", 幫: "帮", 準: "准", 備: "备", 別: "别",
  過: "过", 發: "发", 經: "经", 題: "题", 課: "课", 試: "试", 習: "习",
  藥: "药", 體: "体", 動: "动", 運: "运", 戲: "戏", 畫: "画", 視: "视",
  網: "网", 頁: "页", 風: "风", 陰: "阴", 雲: "云", 涼: "凉", 顏: "颜",
  紅: "红", 藍: "蓝", 綠: "绿", 黃: "黄", 褲: "裤", 錶: "表", 鏡: "镜",
  紙: "纸", 筆: "笔", 門: "门", 燈: "灯", 廳: "厅", 廚: "厨", 衛: "卫",
  樓: "楼", 層: "层", 橋: "桥", 園: "园", 銀: "银", 郵: "邮", 廠: "厂",
  農: "农", 區: "区", 遠: "远", 舊: "旧", 壞: "坏", 難: "难", 輕: "轻",
  閒: "闲", 飽: "饱", 傷: "伤", 緊: "紧", 張: "张", 鬆: "松", 滿: "满",
  聲: "声", 詞: "词", 劇: "剧", 賽: "赛", 獎: "奖", 禮: "礼", 樹: "树",
  島: "岛", 週: "周", 總: "总", 剛: "刚", 隻: "只", 無: "无", 當: "当",
  變: "变", 帶: "带", 擺: "摆", 掛: "挂", 貼: "贴", 唸: "念", 聞: "闻",
  嚐: "尝", 騎: "骑", 脫: "脱", 掃: "扫", 訴: "诉", 練: "练", 複: "复",
  願: "愿", 記: "记", 厭: "厌", 擔: "担", 賀: "贺", 託: "托",
};

const DIGIT_PINYIN: Record<string, string> = {
  "0": "ling",
  "1": "yi",
  "2": "er",
  "3": "san",
  "4": "si",
  "5": "wu",
  "6": "liu",
  "7": "qi",
  "8": "ba",
  "9": "jiu",
};

export function toSimplified(text: string): string {
  let out = "";
  for (const ch of text) {
    out += TRAD_TO_SIMP[ch] ?? ch;
  }
  return out;
}

export function normalizeGuess(text: string): string {
  return toSimplified(text)
    .toLowerCase()
    .replace(/u:|ü/g, "v")
    .normalize("NFD")
    .replace(/u\u0308/g, "v")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/([a-z])[1-5]/g, "$1")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

function stripTonePinyin(pinyin: string): string {
  return pinyin
    .toLowerCase()
    .replace(/u:|ü/g, "v")
    .normalize("NFD")
    .replace(/u\u0308/g, "v")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/([a-z])[1-5]/g, "$1")
    .replace(/[^a-z]/g, "");
}

function numberToMandarinPinyin(numStr: string): string {
  const n = Number(numStr);
  if (!Number.isFinite(n) || n < 0 || n > 9999) {
    return [...numStr].map((d) => DIGIT_PINYIN[d] ?? d).join("");
  }
  if (n < 10) return DIGIT_PINYIN[String(n)] ?? "";
  if (n === 10) return "shi";
  if (n < 20) return `shi${DIGIT_PINYIN[String(n - 10)]}`;
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return `${DIGIT_PINYIN[String(tens)]}shi${ones ? DIGIT_PINYIN[String(ones)] : ""}`;
  }
  if (n === 100) return "yibai";
  return [...numStr].map((d) => DIGIT_PINYIN[d] ?? d).join("");
}

// Lazy-built Hanzi -> toneless pinyin dictionary from all HSK 1 characters + vocabulary + common homophones.
let cachedCharPinyin: Map<string, string> | null = null;

function getCharPinyinMap(): Map<string, string> {
  if (cachedCharPinyin) return cachedCharPinyin;
  const map = new Map<string, string>();

  for (const ch of characters) {
    const primary = ch.pinyin.split(/[\/,;,\s]+/)[0];
    if (ch.char && primary) {
      map.set(ch.char, stripTonePinyin(primary));
    }
  }

  for (const w of vocabulary) {
    const chars = [...w.hanzi].filter((c) => /\p{Script=Han}/u.test(c));
    if (chars.length === 1 && !map.has(chars[0])) {
      map.set(chars[0], stripTonePinyin(w.pinyin));
    }
  }

  // Extra common ASR homophones & filler characters outside HSK 1 list.
  const extras: Record<string, string> = {
    它: "ta", 她: "ta", 他: "ta", 得: "de", 地: "de", 的: "de",
    再: "zai", 在: "zai", 作: "zuo", 做: "zuo", 坐: "zuo",
    两: "liang", 俩: "liang", 零: "ling", 〇: "ling",
    呀: "ya", 啊: "a", 嘛: "ma", 呐: "na", 啦: "la", 哦: "o", 嗯: "en",
    平: "ping", 瓶: "ping", 评: "ping",
    明: "ming", 名: "ming",
    以: "yi", 己: "ji", 几: "ji", 记: "ji",
    象: "xiang", 像: "xiang", 向: "xiang",
    公: "gong", 功: "gong",
    道: "dao", 到: "dao",
    事: "shi", 室: "shi", 式: "shi", 试: "shi",
    进: "jin", 近: "jin",
    新: "xin", 心: "xin", 信: "xin",
    员: "yuan", 元: "yuan", 圆: "yuan", 园: "yuan",
    话: "hua", 画: "hua", 花: "hua",
    长: "chang", 常: "chang", 场: "chang",
    清: "qing", 青: "qing", 轻: "qing",
    情: "qing", 晴: "qing",
    期: "qi", 气: "qi", 汽: "qi",
    体: "ti", 题: "ti",
    力: "li", 利: "li", 立: "li", 礼: "li",
    意: "yi", 易: "yi", 医: "yi",
    带: "dai", 代: "dai", 戴: "dai",
    非: "fei", 飞: "fei", 费: "fei",
    跟: "gen", 根: "gen",
    完: "wan", 玩: "wan", 晚: "wan",
    位: "wei", 为: "wei", 喂: "wei",
    全: "quan", 泉: "quan",
    件: "jian", 建: "jian", 健: "jian", 见: "jian",
    遍: "bian", 变: "bian", 便: "bian", 边: "bian",
    只: "zhi", 知: "zhi", 纸: "zhi", 指: "zhi",
    需: "xu", 许: "xu",
    须: "xu",
    吧: "ba", 把: "ba", 爸: "ba", 八: "ba",
    吗: "ma", 妈: "ma", 马: "ma",
    呢: "ne",
    您: "nin",
  };
  for (const [k, v] of Object.entries(extras)) {
    if (!map.has(k)) map.set(k, v);
  }

  cachedCharPinyin = map;
  return map;
}

export function extractHanzi(text: string): string {
  return [...toSimplified(text)]
    .filter((c) => /\p{Script=Han}/u.test(c))
    .join("");
}

/** Converts mixed Hanzi + digits + Latin/pinyin into a clean toneless pinyin string. */
export function toPhoneticPinyin(text: string): string {
  const simplified = toSimplified(text)
    .toLowerCase()
    .replace(/u:|ü/g, "v")
    .normalize("NFD")
    .replace(/u\u0308/g, "v")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/([a-z])[1-5]/g, "$1");

  const map = getCharPinyinMap();
  const expanded = simplified.replace(/\d+/g, (m) => numberToMandarinPinyin(m));

  let out = "";
  for (const ch of expanded) {
    if (/\p{Script=Han}/u.test(ch)) {
      out += map.get(ch) ?? ch;
    } else if (/[a-z]/.test(ch)) {
      out += ch;
    }
  }
  return out;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function similarityRatio(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const dist = levenshtein(a, b);
  return Math.max(0, 1 - dist / Math.max(a.length, b.length));
}

function stripTrailingSoftParticles(hanzi: string): string {
  return hanzi.replace(/[啊呀啦嘛哦呢吧]+$/u, "");
}

function isAbstractGrammarEntry(meaning: string): boolean {
  return /^(partikel|kata penggolong|penanda|akhiran|struktur)\b/i.test(
    meaning.trim(),
  );
}

export function createGuessGame(
  mode: GuessMode,
  unitId = "",
  random = Math.random,
  excludeHanzi?: Iterable<string>,
): GuessGame {
  const prefix = mode === "word" ? "w" : "s";
  const seen = new Set<string>();

  // Group HSK 1 synonyms that share the same Indonesian meaning for word mode.
  const synonymsByMeaning = new Map<
    string,
    Array<{ hanzi: string; pinyin: string }>
  >();
  if (mode === "word") {
    for (const w of vocabulary) {
      const mKey = w.meaning.trim().toLowerCase();
      const arr = synonymsByMeaning.get(mKey) ?? [];
      arr.push({ hanzi: w.hanzi, pinyin: w.pinyin });
      synonymsByMeaning.set(mKey, arr);
    }
  }

  const pool = vocabulary.filter((word) => {
    if (unitId && word.unitId !== unitId) return false;
    if (mode === "word" && !unitId && isAbstractGrammarEntry(word.meaning)) {
      return false;
    }
    return true;
  });

  const rawQuestions = pool
    .map((word) => {
      if (mode === "word") {
        const alts = (
          synonymsByMeaning.get(word.meaning.trim().toLowerCase()) ?? []
        ).filter((item) => item.hanzi !== word.hanzi);
        return {
          hanzi: word.hanzi,
          pinyin: word.pinyin,
          meaning: word.meaning,
          example: word.example,
          alternatives: alts.length ? alts : undefined,
        };
      }
      return {
        hanzi: word.example.hanzi,
        pinyin: word.example.pinyin,
        meaning: word.example.meaning,
      };
    })
    .filter((q) => {
      const key = normalizeGuess(q.hanzi);
      if (!key || !q.pinyin || !q.meaning || seen.has(key)) return false;
      // Keep sentence mode focused on crisp, natural HSK 1 sentences (3-14 Hanzi).
      if (mode === "sentence") {
        const hanziLen = [...extractHanzi(q.hanzi)].length;
        if (hanziLen < 3 || hanziLen > 14) return false;
      }
      seen.add(key);
      return true;
    });

  const excludedKeys = new Set(
    [...(excludeHanzi ?? [])].map((h) => normalizeGuess(h)),
  );
  const freshQuestions = excludedKeys.size
    ? rawQuestions.filter((q) => !excludedKeys.has(normalizeGuess(q.hanzi)))
    : rawQuestions;
  const staleQuestions = excludedKeys.size
    ? rawQuestions.filter((q) => excludedKeys.has(normalizeGuess(q.hanzi)))
    : [];

  const shuffle = <T,>(arr: T[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const ordered = [...shuffle(freshQuestions), ...shuffle(staleQuestions)];
  const selected: GuessQuestion[] = ordered.slice(0, 5).map((q, idx) => ({
    ...q,
    id: `${prefix}${idx + 1}`,
  }));

  return {
    mode,
    questions: selected,
    index: 0,
    correct: 0,
    results: selected.map(() => "pending"),
    status: "guessing",
    attempts: 0,
    hintLevel: 0,
    lastAnswer: "",
    lastMatchKind: null,
    lastSimilarity: 0,
  };
}

export function evaluateGuess(
  question: GuessQuestion,
  answer: string,
  mode: GuessMode,
): { correct: boolean; matchKind: GuessMatchKind; similarity: number } {
  const cleanAnswer = answer.trim();
  if (!cleanAnswer) return { correct: false, matchKind: "wrong", similarity: 0 };

  const candidates = [
    { hanzi: question.hanzi, pinyin: question.pinyin },
    ...(question.alternatives ?? []),
  ];

  const userNorm = normalizeGuess(cleanAnswer);
  const userHanzi = extractHanzi(cleanAnswer);
  const userHanziTrimmed = stripTrailingSoftParticles(userHanzi);
  const userPhonetic = toPhoneticPinyin(cleanAnswer);
  const userHanziPhonetic = userHanzi ? toPhoneticPinyin(userHanzi) : "";
  const userHanziTrimmedPhonetic = userHanziTrimmed
    ? toPhoneticPinyin(userHanziTrimmed)
    : "";
  const userLatinOnly = stripTonePinyin(cleanAnswer);

  let bestSim = 0;

  for (const target of candidates) {
    const targetHanzi = extractHanzi(target.hanzi);
    const targetPinyin = stripTonePinyin(target.pinyin);
    const targetHanziPhonetic = toPhoneticPinyin(targetHanzi);

    // 1. Exact match on Hanzi or Pinyin (normalized).
    if (
      userNorm === normalizeGuess(target.hanzi) ||
      userNorm === targetPinyin ||
      (userHanzi && userHanzi === targetHanzi) ||
      (userHanziTrimmed && userHanziTrimmed === targetHanzi) ||
      (userLatinOnly && userLatinOnly === targetPinyin)
    ) {
      return { correct: true, matchKind: "exact", similarity: 1 };
    }

    // 2. Phonetic Pinyin match (handles spoken homophones like 他/她/它, Traditional chars, Arabic digits 3->san).
    if (
      (userHanziPhonetic &&
        (userHanziPhonetic === targetPinyin ||
          userHanziPhonetic === targetHanziPhonetic)) ||
      (userHanziTrimmedPhonetic &&
        (userHanziTrimmedPhonetic === targetPinyin ||
          userHanziTrimmedPhonetic === targetHanziPhonetic)) ||
      (userPhonetic &&
        (userPhonetic === targetPinyin ||
          userPhonetic === targetHanziPhonetic))
    ) {
      return { correct: true, matchKind: "phonetic", similarity: 1 };
    }

    // 3. Embedded clean answer inside conversational wrapper (e.g., "jawabannya 你好 kan?", "uhh wo chi pingguo").
    if (targetHanzi.length >= 2 && userHanzi.includes(targetHanzi)) {
      return { correct: true, matchKind: "exact", similarity: 1 };
    }
    if (
      targetHanzi.length === 1 &&
      userHanzi === targetHanzi
    ) {
      return { correct: true, matchKind: "exact", similarity: 1 };
    }
    if (
      targetPinyin.length >= 4 &&
      (userHanziPhonetic.includes(targetPinyin) ||
        userLatinOnly.includes(targetPinyin))
    ) {
      return { correct: true, matchKind: "phonetic", similarity: 0.96 };
    }

    // Also handle standalone pinyin words in conversational wrapper for short words (e.g. "jawabannya ma", "ni hao ya").
    const spacedTarget = target.pinyin
      .toLowerCase()
      .replace(/u:|ü/g, "v")
      .normalize("NFD")
      .replace(/u\u0308/g, "v")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/([a-z])[1-5]/g, "$1")
      .replace(/[^a-z\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const spacedUser = cleanAnswer
      .toLowerCase()
      .replace(/u:|ü/g, "v")
      .normalize("NFD")
      .replace(/u\u0308/g, "v")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/([a-z])[1-5]/g, "$1")
      .replace(/[^a-z\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (spacedTarget && spacedUser) {
      const escaped = spacedTarget.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`(^|\\s)${escaped}(\\s|$)`).test(spacedUser)) {
        return { correct: true, matchKind: "phonetic", similarity: 0.98 };
      }
    }

    // 4. Compute phonetic similarity for near-miss tolerance on sentences & closeness feedback.
    const compareStrings = [
      userHanziPhonetic,
      userHanziTrimmedPhonetic,
      userLatinOnly,
      userPhonetic,
    ].filter(Boolean);

    for (const candidatePhonetic of compareStrings) {
      const sim = Math.max(
        similarityRatio(candidatePhonetic, targetPinyin),
        similarityRatio(candidatePhonetic, targetHanziPhonetic),
      );
      if (sim > bestSim) bestSim = sim;
    }

    // Allow tiny 1-char ASR/typing slip in longer sentences (4+ Hanzi, >= 88% phonetic match).
    if (mode === "sentence" && targetHanzi.length >= 4 && bestSim >= 0.88) {
      return { correct: true, matchKind: "phonetic", similarity: bestSim };
    }
  }

  return {
    correct: false,
    matchKind: bestSim >= 0.58 ? "close" : "wrong",
    similarity: Number(bestSim.toFixed(2)),
  };
}

export function checkGuess(game: GuessGame, answer: string): GuessGame {
  if (game.status !== "guessing" || !answer.trim()) return game;
  const question = game.questions[game.index];
  const evaluation = evaluateGuess(question, answer, game.mode);
  const nextResults = [...game.results];
  if (evaluation.correct) {
    nextResults[game.index] = "correct";
  }

  return {
    ...game,
    correct: game.correct + Number(evaluation.correct),
    results: nextResults,
    status: evaluation.correct ? "correct" : "guessing",
    attempts: game.attempts + 1,
    lastAnswer: answer.trim(),
    lastMatchKind: evaluation.matchKind,
    lastSimilarity: evaluation.similarity,
  };
}

export function gameHint(game: GuessGame, level: 1 | 2 = 1): string {
  const q = game.questions[game.index];
  const hanziCount = [...extractHanzi(q.hanzi)].length;
  const syllables = q.pinyin
    .replace(/[.,!?;:。，！？；：]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (level === 1) {
    const initials = syllables
      .slice(0, 6)
      .map((s) => {
        const clean = stripTonePinyin(s);
        const lead = clean.match(/^(zh|ch|sh|[a-z])/)?.[0] ?? s[0] ?? "…";
        return `${lead}…`;
      })
      .join(" ");
    return `${hanziCount} karakter Hanzi · Bunyi awal: ${initials}`;
  }

  // Level 2: masked pinyin scaffold (shows partial syllables without spoiling the whole phrase).
  const masked = syllables
    .map((s, idx) => {
      if (syllables.length === 1) {
        return s.length <= 2 ? `${s[0]}_` : `${s.slice(0, 2)}${"_".repeat(Math.max(1, s.length - 2))}`;
      }
      if (idx === 0 || (syllables.length >= 4 && idx === syllables.length - 1)) {
        return s;
      }
      const clean = stripTonePinyin(s);
      const lead = clean.match(/^(zh|ch|sh|[a-z])/)?.[0] ?? s[0] ?? "";
      return `${lead}${"_".repeat(Math.max(1, Math.min(3, clean.length - lead.length)))}`;
    })
    .join(" ");
  return `Pola bunyi (${hanziCount} Hanzi): ${masked}`;
}

/**
 * ZERO-SPOILER round prompt: intentionally omits the secret Hanzi & Pinyin so the
 * realtime audio model cannot prematurely reveal or auto-solve the question.
 */
export function gameInstruction(
  game: GuessGame,
  character: BaoCharacter = DEFAULT_CHARACTER,
): string {
  const q = game.questions[game.index];
  const hanziCount = [...extractHanzi(q.hanzi)].length;
  return [
    `[BAO_GAME] Round ${game.index + 1}/${game.questions.length}; roundId="${q.id}".`,
    `Mode: ${game.mode === "word" ? "guess a Mandarin word" : "translate a short Indonesian sentence into Mandarin"}.`,
    `Indonesian clue: ${JSON.stringify(q.meaning)} (${hanziCount} Hanzi).`,
    "CRITICAL RULES: The learner has NOT answered this round yet. DO NOT call check_guess right now. DO NOT guess, hint, or say any Mandarin answer on this turn. Ask the learner ONLY the Indonesian clue in a short playful voice line, then STOP and wait for them to speak or type.",
    gamePerformanceInstructions(character),
  ].join(" ");
}

/**
 * Authoritative sync prompt sent when the learner types an answer or local fallback grades a guess,
 * ensuring Bao's spoken reaction matches the exact UI card result with zero double-grading.
 */
export function gameResultInstruction(
  game: GuessGame,
  userAnswer: string,
  delivery: { text: string; emotion: string },
  banterOff = false,
): string {
  const q = game.questions[game.index];
  const calmNote = banterOff
    ? " Banter is OFF for the rest of this call: stay calm, warm, and gentle with zero teasing or sarcasm."
    : "";
  if (game.status === "correct") {
    return `[BAO_GAME_RESULT] Round ${q.id} ALREADY GRADED by the app as CORRECT (do NOT call check_guess). Learner answered ${JSON.stringify(userAnswer)}. Correct answer: ${q.hanzi} (${q.pinyin}) meaning ${JSON.stringify(q.meaning)}. Call set_expression("${delivery.emotion}") and react briefly in character (inspired by: ${JSON.stringify(delivery.text)}).${calmNote} ${POST_GUESS_PRACTICE}`;
  }
  const closeness =
    game.lastMatchKind === "close"
      ? "VERY CLOSE (almost right, small pronunciation or word slip)"
      : "INCORRECT";
  return `[BAO_GAME_RESULT] Round ${q.id} ALREADY GRADED by the app as ${closeness} (do NOT call check_guess). Learner answered ${JSON.stringify(userAnswer)} for clue ${JSON.stringify(q.meaning)}. DO NOT reveal the Mandarin answer yet! Call set_expression("${delivery.emotion}") and give a short natural reaction (inspired by: ${JSON.stringify(delivery.text)}) encouraging them to try again.${calmNote}`;
}
