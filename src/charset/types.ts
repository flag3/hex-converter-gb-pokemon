import type { Language } from "./language";

export type Generation = "1" | "2" | "3";

export interface CharacterMap {
  [key: string]: string;
}

export interface GenerationMaps {
  hex: CharacterMap;
  char: CharacterMap;
}

export type LanguageMap = Record<
  Language,
  {
    gen1: GenerationMaps;
    gen2: GenerationMaps;
  }
>;

export type MapType = "hex" | "char";
