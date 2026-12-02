import { useEffect, useState, useSyncExternalStore } from "react";
import { z } from "zod";
import { BaoCharacterSchema, DEFAULT_CHARACTER } from "./bao-character";
import type { PetPersonality } from "@/lib/mandarin/personas";

const ReviewSchema = z.object({
  box: z.number().int().min(0).max(5),
  due: z.number().nonnegative(),
  seen: z.number().int().nonnegative(),
  correct: z.number().int().nonnegative(),
});

const PersonalityEnum = z.enum([
  "cheerful",
  "funny",
  "professional",
  "hungry",
  "calm",
  "strict",
  "custom",
]);

export const ProgressSchema = z.object({
  version: z.literal(1),
  pet: z.object({
    name: z.string().min(1).max(24),
    species: z.enum(["panda", "cat", "dragon"]),
    color: z.enum(["mint", "lavender", "peach", "sky"]),
    accessory: z.enum(["scarf", "headphones", "flower", "none"]),
    personality: PersonalityEnum.default("cheerful"),
    customLabel: z.string().max(32).default(""),
    customStyle: z.string().max(160).default(""),
    customGreeting: z.string().max(120).default(""),
    character: BaoCharacterSchema.default(DEFAULT_CHARACTER),
  }),
  reviews: z.record(z.string(), ReviewSchema),
  bookmarks: z.array(z.string()),
  activities: z.record(z.string(), z.number().nonnegative()),
  sessions: z
    .array(
      z
        .object({
          id: z.string().max(100),
          date: z.iso.datetime(),
          label: z.string().max(200),
          score: z.number().int().nonnegative(),
          total: z.number().int().positive(),
        })
        .refine((s) => s.score <= s.total),
    )
    .max(100),
  xp: z.number().nonnegative(),
  dailyGoal: z.number().int().min(5).max(50),
  voiceURI: z.string().default(""),
  rate: z.number().min(0.5).max(1.2).default(0.85),
  pitch: z.number().min(-12).max(16).default(0),
});

export type Progress = z.infer<typeof ProgressSchema>;

export function useClock() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const interval = setInterval(tick, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
    };
  }, []);
  return now;
}

export const STORAGE_KEY = "lingo10.mandarin.v1";

const initial: Progress = {
  version: 1,
  pet: {
    name: "Zhao Lusi",
    species: "panda",
    color: "mint",
    accessory: "none",
    personality: "cheerful",
    customLabel: "",
    customStyle: "",
    customGreeting: "",
    character: DEFAULT_CHARACTER,
  },
  reviews: {},
  bookmarks: [],
  activities: {},
  sessions: [],
  xp: 0,
  dailyGoal: 10,
  voiceURI: "",
  rate: 0.85,
  pitch: 0,
};

let snapshot = initial;
let loaded = false;
let storageError = "";
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function hydrate() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const result = ProgressSchema.safeParse(JSON.parse(raw));
      if (result.success) snapshot = result.data;
      else
        storageError =
          "Data progres tidak cocok. Ekspor cadangan sebelum mereset data.";
    }
  } catch {
    storageError =
      "Penyimpanan browser tidak tersedia. Progres hanya tersimpan selama halaman ini terbuka.";
  }
}

function subscribe(callback: () => void) {
  hydrate();
  listeners.add(callback);
  const sync = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    try {
      snapshot = event.newValue
        ? ProgressSchema.parse(JSON.parse(event.newValue))
        : initial;
      emit();
    } catch {
      /* Preserve valid in-memory progress. */
    }
  };
  window.addEventListener("storage", sync);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", sync);
  };
}

export function useProgress() {
  const progress = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => initial,
  );
  return { progress, storageError };
}

export function updateProgress(updater: (previous: Progress) => Progress) {
  hydrate();
  snapshot = ProgressSchema.parse(updater(snapshot));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    storageError = "";
  } catch {
    storageError =
      "Progres belum tersimpan ke perangkat. Gunakan ekspor cadangan di halaman Progres.";
  }
  emit();
}

export function speechOptionsFromProgress(progress: Progress): {
  rate: number;
  pitch: number;
  voiceURI: string;
  personality: PetPersonality;
  customStyle: string;
} {
  return {
    rate: progress.rate,
    pitch: progress.pitch,
    voiceURI: progress.voiceURI,
    personality: progress.pet.personality,
    customStyle: progress.pet.customStyle,
  };
}

export function todayKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function reviewWord(id: string, correct: boolean, now = Date.now()) {
  updateProgress((p) => {
    const old = p.reviews[id] ?? { box: 0, due: 0, seen: 0, correct: 0 };
    const box = correct ? Math.min(5, old.box + 1) : 0;
    const intervals = [10 / 1440, 1, 3, 7, 14, 30];
    const day = todayKey(new Date(now));
    return {
      ...p,
      xp: p.xp + (correct ? 10 : 2),
      reviews: {
        ...p.reviews,
        [id]: {
          box,
          due: now + intervals[box] * 86400000,
          seen: old.seen + 1,
          correct: old.correct + Number(correct),
        },
      },
      activities: {
        ...p.activities,
        [day]: (p.activities[day] ?? 0) + 1,
      },
    };
  });
}

export function saveSession(label: string, score: number, total: number) {
  updateProgress((p) => ({
    ...p,
    sessions: [
      {
        id: crypto.randomUUID(),
        date: new Date().toISOString(),
        label,
        score,
        total,
      },
      ...p.sessions,
    ].slice(0, 100),
  }));
}

export function streak(activities: Record<string, number>, now = new Date()) {
  let count = 0;
  let date = new Date(now);
  if (!activities[todayKey(date)]) date = new Date(date.getTime() - 86400000);
  while (activities[todayKey(date)]) {
    count++;
    date = new Date(date.getTime() - 86400000);
  }
  return count;
}

export function importProgress(raw: string) {
  const parsed = ProgressSchema.parse(JSON.parse(raw));
  updateProgress(() => parsed);
}

export function resetProgress() {
  updateProgress(() => ({ ...initial }));
}
