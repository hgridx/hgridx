export const languages = ["en", "ko", "zh-Hans", "ja"] as const;
export type Language = typeof languages[number];
export type Copy = readonly [string, string, string, string];

export const languageNames: Copy = ["English", "한국어", "简体中文", "日本語"];
export const gridCodes: Copy = ["en", "ko", "zh", "ja"];
const storageKey = "hgridx-site-language";

export function initialLanguage(): Language {
  try {
    const saved = localStorage.getItem(storageKey);
    const preferred = languages.find(language => language === saved);
    if (preferred) return preferred;
  } catch { /* Language still works when browser storage is disabled. */ }
  for (const preference of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    const primary = preference.toLowerCase().split("-")[0];
    const language = languages.find(candidate => candidate.toLowerCase().split("-")[0] === primary);
    if (language) return language;
  }
  return "en";
}

export function saveLanguage(language: Language): void {
  try {localStorage.setItem(storageKey, language);} catch { /* Storage is optional. */ }
}

export function translate(language: Language): (copy: Copy) => string {
  const index = languages.indexOf(language);
  return copy => copy[index];
}

