import vocabularyData from "./vocabulary.json";
import unitData from "./units.json";
import grammarData from "./grammar.json";
import dialogueData from "./dialogues.json";
import pronunciationData from "./pronunciation.json";
import metadata from "./metadata.json";

export interface Example {
  hanzi: string;
  pinyin: string;
  meaning: string;
}

export interface Vocabulary {
  id: string;
  sourceId: number;
  sourceWord: string;
  hanzi: string;
  pinyin: string;
  meaning: string;
  unitId: string;
  example: Example;
}

export interface Unit {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export interface Grammar {
  id: string;
  title: string;
  pattern: string;
  explanation: string;
  examples: Example[];
}

export interface Dialogue {
  id: string;
  title: string;
  unitId: string;
  lines: (Example & { speaker: string })[];
}

export interface PronunciationLesson {
  id: string;
  title: string;
  description: string;
  examples: Example[];
}

export const vocabulary: Vocabulary[] = vocabularyData;
export const units: Unit[] = unitData;
export const grammar: Grammar[] = grammarData;
export const dialogues: Dialogue[] = dialogueData;
export const pronunciation: PronunciationLesson[] = pronunciationData;
export const curriculumMetadata = metadata;
