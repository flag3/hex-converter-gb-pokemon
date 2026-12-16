export type Language = "en" | "fr" | "de" | "it" | "es" | "ja" | "ko";

const LANGUAGES: ReadonlyArray<Language> = ["en", "fr", "de", "it", "es", "ja", "ko"];

export const isLanguage = (value: string): value is Language => {
  return (LANGUAGES as ReadonlyArray<string>).includes(value);
};
