"use client";

import type { BaoEmotion } from "@/lib/mandarin/bao-character";
import { LiveAvatar, type CompanionAppearance } from "./live-avatar";

export type PetAppearance = CompanionAppearance & {
  species: "panda" | "cat" | "dragon";
};

export const defaultPet: PetAppearance = {
  species: "panda",
  color: "mint",
  accessory: "none",
  name: "Zhao Lusi",
  personality: "cheerful",
  customLabel: "",
  customStyle: "",
  customGreeting: "",
};

/** Compatibility wrapper: animal pets have been fully replaced by the female companion portrait. */
export function PetAvatar(props: {
  pet: CompanionAppearance;
  talking?: boolean;
  happy?: boolean;
  emotion?: BaoEmotion;
  className?: string;
}) {
  return <LiveAvatar {...props} />;
}
