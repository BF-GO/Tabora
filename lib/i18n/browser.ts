import { browser } from "wxt/browser";
import { language, setLanguage } from "./index.ts";

// Все окна профиля используют один язык. Ссылки и настройки Sync от него не зависят.
export async function watchLanguage(render: () => void) {
  function apply(value: unknown) {
    setLanguage(value);
    document.documentElement.lang = language;
    render();
  }
  const settings = await browser.storage.local
    .get("language")
    .catch(() => ({ language: "ru" }));
  apply(settings.language);
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.language) apply(changes.language.newValue);
  });
}

export async function saveLanguage(value: FormDataEntryValue | null) {
  if (
    (value === "ru" || value === "en" || value === "fi") &&
    value !== language
  ) {
    await browser.storage.local.set({ language: value });
  }
}
