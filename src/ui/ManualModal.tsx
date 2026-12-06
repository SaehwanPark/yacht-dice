import { BOT_PERSONALITY_LIST } from "../bot/index.ts";
import { type Locale, useGameStore } from "../store/gameStore.ts";
import { getManualCopy, type ManualCopy } from "./manualData.ts";

function ManualHeader(params: {
  readonly manual: ManualCopy;
  readonly locale: Locale;
  readonly onLocale: (locale: Locale) => void;
  readonly onClose: () => void;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
          {params.manual.badge}
        </p>
        <h2 className="mt-1 text-2xl font-extrabold text-white">{params.manual.title}</h2>
        <p className="mt-1 text-xs text-slate-400">{params.manual.subtitle}</p>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-xs">
          {(["ko", "en"] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              aria-pressed={params.locale === lang}
              onClick={() => params.onLocale(lang)}
              className={`rounded-md px-2 py-1 font-bold uppercase transition ${
                params.locale === lang
                  ? "bg-amber-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={params.onClose}
          className="rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
        >
          {params.manual.playNowButton}
        </button>
      </div>
    </div>
  );
}

function RuleComparisonTable(params: { readonly manual: ManualCopy }) {
  const [hCat, hCond, h51, hClassic] = params.manual.ruleTableHeaders;
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-800">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="bg-slate-950 text-slate-300">
          <tr>
            <th className="px-3 py-2 font-semibold">{hCat}</th>
            <th className="px-3 py-2 font-semibold">{hCond}</th>
            <th className="px-3 py-2 font-semibold text-amber-300">{h51}</th>
            <th className="px-3 py-2 font-semibold text-emerald-300">{hClassic}</th>
          </tr>
        </thead>
        <tbody>
          {params.manual.ruleRows.map((row) => (
            <tr key={row.category} className="border-t border-slate-800/80 text-slate-200">
              <td className="px-3 py-2 font-semibold">{row.category}</td>
              <td className="px-3 py-2 text-slate-400">{row.condition}</td>
              <td className="px-3 py-2">{row.yacht51}</td>
              <td className="px-3 py-2">{row.classicYahtzee}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ManualHowToSection(params: { readonly manual: ManualCopy }) {
  const { manual } = params;
  return (
    <>
      <section className="flex flex-col gap-2">
        <h3 className="text-base font-bold text-amber-300">{manual.howToPlayHeading}</h3>
        <ol className="list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-slate-300">
          {manual.howToPlaySteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-base font-bold text-amber-300">{manual.controlsHeading}</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {manual.controlsItems.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs"
            >
              <p className="font-bold text-white">{item.label}</p>
              <p className="mt-1 text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function ManualRulesSection(params: { readonly manual: ManualCopy }) {
  const { manual } = params;
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-base font-bold text-amber-300">{manual.rulesHeading}</h3>
      <p className="text-xs text-slate-400">{manual.rulesIntro}</p>
      <RuleComparisonTable manual={manual} />
      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
        <p className="font-bold text-white">{manual.specialRulesHeading}</p>
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
          {manual.specialRules.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ManualBotsSection(params: { readonly manual: ManualCopy; readonly locale: Locale }) {
  const { manual, locale } = params;
  return (
    <>
      <section className="flex flex-col gap-2">
        <h3 className="text-base font-bold text-amber-300">{manual.botsHeading}</h3>
        <p className="text-xs text-slate-400">{manual.botsIntro}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {BOT_PERSONALITY_LIST.map((bot) => (
            <div
              key={bot.id}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs"
            >
              <p className="font-bold text-white">
                {locale === "en" ? bot.name : `${bot.nameKo} (${bot.name})`}
              </p>
              <p className="mt-1 text-slate-400">{locale === "en" ? bot.summary : bot.summaryKo}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
        <h3 className="font-bold text-amber-300">{manual.customRulesHeading}</h3>
        <p className="mt-1 text-slate-300">{manual.customRulesDesc}</p>
      </section>
    </>
  );
}

/** Bilingual (KO / EN) interactive player manual and rules reference modal. */
export function ManualModal() {
  const isOpen = useGameStore((s) => s.isManualOpen);
  const locale = useGameStore((s) => s.locale);
  const setLocale = useGameStore((s) => s.setLocale);
  const closeManual = useGameStore((s) => s.closeManual);

  if (!isOpen) return null;
  const manual = getManualCopy(locale);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={manual.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <ManualHeader manual={manual} locale={locale} onLocale={setLocale} onClose={closeManual} />
        <div className="mt-5 flex flex-col gap-6 text-sm text-slate-200">
          <ManualHowToSection manual={manual} />
          <ManualRulesSection manual={manual} />
          <ManualBotsSection manual={manual} locale={locale} />
        </div>
      </div>
    </div>
  );
}
