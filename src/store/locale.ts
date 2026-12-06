export type Locale = "ko" | "en";

export interface LocalizedText {
  readonly ko: string;
  readonly en: string;
}

const LOCALE_STORAGE_KEY = "yacht-dice:locale";

function parseLocaleParam(raw: string | null): Locale | null {
  if (raw === "ko" || raw === "en") return raw;
  return null;
}

/** Resolves initial UI locale from URL query, localStorage, or browser language. */
export function detectInitialLocale(): Locale {
  if (typeof window === "undefined") return "ko";
  try {
    const queryLocale = parseLocaleParam(new URLSearchParams(window.location.search).get("lang"));
    if (queryLocale) return queryLocale;
    const stored = parseLocaleParam(window.localStorage.getItem(LOCALE_STORAGE_KEY));
    if (stored) return stored;
    return window.navigator.language.toLowerCase().startsWith("ko") ? "ko" : "en";
  } catch {
    return "ko";
  }
}

/** Opens the manual automatically when linked via `?view=manual` or `#manual`. */
export function detectInitialManualOpen(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("view") === "manual" || params.get("manual") === "1") return true;
    return window.location.hash === "#manual" || window.location.hash === "#/manual";
  } catch {
    return false;
  }
}

/** Persists the selected locale and updates `<html lang>`. */
export function syncDocumentLocale(locale: Locale): void {
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}
