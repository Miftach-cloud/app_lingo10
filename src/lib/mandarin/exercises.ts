import type { Vocabulary } from "@/content/mandarin";

export type ExerciseMode = "meaning" | "hanzi" | "listening" | "exam";
export interface Question { word: Vocabulary; mode: Exclude<ExerciseMode, "exam">; choices: string[]; answer: string; }
export function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
  return result;
}
export function createQuestions(pool: Vocabulary[], all: Vocabulary[], mode: ExerciseMode, count = 10): Question[] {
  return shuffle(pool).slice(0, count).map((word, i) => {
    const questionMode = mode === "exam" ? i < Math.ceil(count / 2) ? "listening" : "meaning" : mode;
    const answer = questionMode === "hanzi" ? word.hanzi : word.meaning;
    const distractors = [...new Set(shuffle(all.filter(v => v.id !== word.id)).map(v => questionMode === "hanzi" ? v.hanzi : v.meaning))].filter(v => v !== answer).slice(0, 3);
    return { word, mode: questionMode, answer, choices: shuffle([answer, ...distractors]) };
  });
}
export function normalizeMandarin(text: string) { return text.normalize("NFKC").replace(/[\p{P}\p{Z}\s]/gu, "").toLowerCase(); }
