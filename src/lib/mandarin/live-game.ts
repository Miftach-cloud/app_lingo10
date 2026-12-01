import { DEFAULT_CHARACTER, type BaoCharacter } from "./bao-character";
import { gamePerformanceInstructions } from "./game-performance";
import { vocabulary } from "@/content/mandarin";

export type GuessMode = "word" | "sentence";
export type GuessQuestion = { id: string; hanzi: string; pinyin: string; meaning: string };
export type GuessGame = {
  mode: GuessMode; questions: GuessQuestion[]; index: number; correct: number;
  status: "guessing" | "correct" | "revealed"; attempts: number; lastAnswer: string;
};

export function normalizeGuess(text: string) {
  return text.toLowerCase().replace(/u:|ü/g, "v").normalize("NFD")
    .replace(/u\u0308/g, "v").replace(/[\u0300-\u036f]/g, "")
    .replace(/([a-z])[1-5]/g, "$1").replace(/[^\p{L}\p{N}]/gu, "");
}

export function createGuessGame(mode: GuessMode, unitId = "", random = Math.random): GuessGame {
  const roundKey = crypto.randomUUID();
  const seen = new Set<string>();
  const questions = vocabulary.filter(word => !unitId || word.unitId === unitId)
    .map(word => ({ id: `${roundKey}:${mode}:${word.id}`, ...(mode === "word" ? { hanzi: word.hanzi, pinyin: word.pinyin, meaning: word.meaning } : word.example) }))
    .filter(q => {
      const key = normalizeGuess(q.hanzi);
      if (!key || !q.pinyin || !q.meaning || seen.has(key)) return false;
      seen.add(key); return true;
    });
  for (let i = questions.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [questions[i], questions[j]] = [questions[j], questions[i]];
  }
  return { mode, questions: questions.slice(0, 5), index: 0, correct: 0, status: "guessing", attempts: 0, lastAnswer: "" };
}

export function checkGuess(game: GuessGame, answer: string): GuessGame {
  if (game.status !== "guessing" || !answer.trim()) return game;
  const question = game.questions[game.index];
  const value = normalizeGuess(answer);
  const correct = value === normalizeGuess(question.hanzi) || value === normalizeGuess(question.pinyin);
  return { ...game, correct: game.correct + Number(correct), status: correct ? "correct" : "guessing", attempts: game.attempts + 1, lastAnswer: answer };
}

export function gameHint(game: GuessGame) {
  const q = game.questions[game.index];
  const count = [...q.hanzi].filter(c => /\p{Script=Han}/u.test(c)).length;
  const initial = normalizeGuess(q.pinyin).match(/^(zh|ch|sh|[a-zv])/)?.[0] ?? "…";
  return `${count} karakter Hanzi. Bunyi awal: ${initial}…`;
}

export function gameInstruction(game: GuessGame, character: BaoCharacter = DEFAULT_CHARACTER) {
  const q = game.questions[game.index];
  return `[BAO_GAME] Round ${game.index + 1}/${game.questions.length}; roundId=${q.id}. Mode: ${game.mode === "word" ? "guess a Mandarin word" : "translate a sentence into Mandarin"}. Clue in Indonesian: ${JSON.stringify(q.meaning)}. SECRET expected answer: ${JSON.stringify(q.hanzi)}; pinyin: ${JSON.stringify(q.pinyin)}. Ask the learner to translate ONLY the clue into Mandarin. Do not say or show the secret answer or pinyin yet. After their next guess, call check_guess with this roundId and their exact answer, then follow its result. Do not generate another question: wait for the app's next round. Keep your configured character. Only one short question, no normal greeting or unrelated lesson. ${gamePerformanceInstructions(character)}`;
}
