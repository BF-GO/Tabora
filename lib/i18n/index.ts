import { ru } from "./ru.ts";
import { en } from "./en.ts";
import { fi } from "./fi.ts";

const messages = { ru, en, fi };
export type Language = keyof typeof messages;
export const languages: Record<Language, string> = {
  ru: "Русский",
  en: "English",
  fi: "Suomi",
};

export let language: Language = "ru";
export let t = ru;

export function setLanguage(value: unknown) {
  language = value === "en" || value === "fi" ? value : "ru";
  t = messages[language];
}

// Фоновый процесс записывает ошибки синхронизации на русском, даже если язык вкладки уже сменился.
export function syncErrorText(error: string) {
  for (const key of [
    "invalidVersion",
    "invalidSettings",
    "largeLibrary",
    "incomplete",
    "largeSync",
    "readFailed",
  ] as const) {
    if (error === ru[key]) return t[key];
  }
  return error;
}
