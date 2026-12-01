import vocabularyData from "./vocabulary.json";
import unitData from "./units.json";
import grammarData from "./grammar.json";
import dialogueData from "./dialogues.json";
import pronunciationData from "./pronunciation.json";
import characterData from "./characters.json";
import drillsData from "./drills.json";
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
  pos: string;
  unitId: string;
  example: Example;
}

export interface HanziCharacter {
  char: string;
  codepoint: string;
  pinyin: string;
  meaning: string;
  radical: string;
  radicalName: string;
  strokeCount: number;
  decomposition: string;
  unitId: string;
  wordIds: string[];
}

export interface Unit {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export interface Grammar {
  id: string;
  category: string;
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

export interface FillBlankDrill {
  id: string;
  sentence: string;
  pinyin: string;
  meaning: string;
  answer: string;
  choices: string[];
  grammarId: string;
  explanation: string;
}

export interface SentenceOrderDrill {
  id: string;
  tokens: string[];
  answer: string;
  pinyin: string;
  meaning: string;
  hint: string;
}

export interface TrueFalseDrill {
  id: string;
  passage: string;
  pinyin: string;
  statement: string;
  answer: boolean;
  explanation: string;
}

export interface DialogueChoiceDrill {
  id: string;
  prompt: string;
  promptPinyin: string;
  promptMeaning: string;
  answer: string;
  choices: string[];
  explanation: string;
}

export interface Hsk1Drills {
  fillBlank: FillBlankDrill[];
  sentenceOrder: SentenceOrderDrill[];
  trueFalse: TrueFalseDrill[];
  dialogueChoice: DialogueChoiceDrill[];
}

export const vocabulary: Vocabulary[] = vocabularyData;
export const characters: HanziCharacter[] = characterData;
export const units: Unit[] = unitData;
export const grammar: Grammar[] = grammarData;
export const dialogues: Dialogue[] = dialogueData;
export const pronunciation: PronunciationLesson[] = pronunciationData;
export const drills: Hsk1Drills = drillsData;
export const curriculumMetadata = metadata;
