import { useGameStore } from "../store/gameStore.ts";
import { getUiCopy } from "./i18n.ts";

/** Compact language switcher (KO / EN) and Manual button shared across screens. */
export function UtilityBar() {
  const locale = useGameStore((s) => s.locale);
  const setLocale = useGameStore((s) => s.setLocale);
  const openManual = useGameStore((s) => s.openManual);
  const copy = getUiCopy(locale);

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={openManual}
        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-amber-300 transition hover:border-amber-400 hover:text-amber-200"
      >
        📖 {copy.common.manualButton}
      </button>
      <fieldset
        aria-label="Language"
        className="flex rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-xs"
      >
        {(["ko", "en"] as const).map((lang) => (
          <button
            key={lang}
            type="button"
            aria-pressed={locale === lang}
            onClick={() => setLocale(lang)}
            className={`rounded-md px-2 py-1 font-bold uppercase transition ${
              locale === lang ? "bg-amber-500 text-slate-950" : "text-slate-300 hover:text-white"
            }`}
          >
            {lang}
          </button>
        ))}
      </fieldset>
    </div>
  );
}
