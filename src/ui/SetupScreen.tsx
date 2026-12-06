import { useEffect, useState } from "react";
import { BOT_PERSONALITY_LIST } from "../bot/index.ts";
import type { RulePreset } from "../domain/index.ts";
import {
  type BotSetupSlot,
  getDefaultSetup,
  type Locale,
  useGameStore,
} from "../store/gameStore.ts";
import { CustomRuleImport } from "./CustomRuleImport.tsx";
import { getUiCopy, type UiCopy } from "./i18n.ts";
import { UtilityBar } from "./UtilityBar.tsx";

const DEFAULT_BOT_SLOTS_KO: readonly BotSetupSlot[] = [
  { id: "bot-1", name: "안정 봇", personalityId: "conservative" },
  { id: "bot-2", name: "낭만 봇", personalityId: "gambler" },
  { id: "bot-3", name: "집착 봇", personalityId: "bonusHunter" },
];

const DEFAULT_BOT_SLOTS_EN: readonly BotSetupSlot[] = [
  { id: "bot-1", name: "Steady Bot", personalityId: "conservative" },
  { id: "bot-2", name: "Gambler Bot", personalityId: "gambler" },
  { id: "bot-3", name: "Bonus Bot", personalityId: "bonusHunter" },
];

function getBotSlotDefaults(locale: Locale): readonly BotSetupSlot[] {
  return locale === "en" ? DEFAULT_BOT_SLOTS_EN : DEFAULT_BOT_SLOTS_KO;
}

function translateDefaultBotName(name: string, index: number, targetLocale: Locale): string {
  const koName = DEFAULT_BOT_SLOTS_KO[index]?.name;
  const enName = DEFAULT_BOT_SLOTS_EN[index]?.name;
  if (name === koName || name === enName) {
    return getBotSlotDefaults(targetLocale)[index]?.name ?? name;
  }
  return name;
}

function BotSlotRow(params: {
  readonly index: number;
  readonly bot: BotSetupSlot;
  readonly locale: Locale;
  readonly copy: UiCopy["setup"];
  readonly onChange: (index: number, next: BotSetupSlot) => void;
}) {
  const profile = BOT_PERSONALITY_LIST.find((p) => p.id === params.bot.personalityId);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 p-3 sm:flex-row sm:items-center">
      <div className="flex-1">
        <label className="mb-1 block text-xs text-slate-400" htmlFor={`bot-name-${params.index}`}>
          {params.copy.botNameLabel(params.index)}
        </label>
        <input
          id={`bot-name-${params.index}`}
          type="text"
          value={params.bot.name}
          onChange={(e) => params.onChange(params.index, { ...params.bot, name: e.target.value })}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
        />
      </div>
      <div className="flex-1">
        <label className="mb-1 block text-xs text-slate-400" htmlFor={`bot-style-${params.index}`}>
          {params.copy.botStyleLabel}
        </label>
        <select
          id={`bot-style-${params.index}`}
          value={params.bot.personalityId}
          onChange={(e) =>
            params.onChange(params.index, { ...params.bot, personalityId: e.target.value })
          }
          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
        >
          {BOT_PERSONALITY_LIST.map((p) => (
            <option key={p.id} value={p.id}>
              {params.locale === "en" ? p.name : `${p.nameKo} (${p.name})`}
            </option>
          ))}
        </select>
        {profile && (
          <p className="mt-1 text-xs text-slate-400">
            {params.locale === "en" ? profile.summary : profile.summaryKo}
          </p>
        )}
      </div>
    </div>
  );
}

function RulePresetSelector(params: {
  readonly presets: readonly RulePreset[];
  readonly selectedId: string;
  readonly locale: Locale;
  readonly copy: UiCopy["setup"];
  readonly onSelect: (rule: RulePreset) => void;
  readonly onImportCustom: (rule: RulePreset) => void;
}) {
  const selected = params.presets.find((r) => r.id === params.selectedId) ?? params.presets[0];
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 p-4">
      <label className="block text-sm font-semibold text-slate-200" htmlFor="rule-preset">
        {params.copy.rulePresetLabel}
      </label>
      <select
        id="rule-preset"
        value={selected?.id ?? ""}
        onChange={(e) => {
          const found = params.presets.find((r) => r.id === e.target.value);
          if (found) params.onSelect(found);
        }}
        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
      >
        {params.presets.map((preset) => (
          <option key={preset.id} value={preset.id}>
            {params.locale === "en" ? preset.name : preset.nameKo} (
            {params.copy.roundsUnit(preset.categories.length)})
          </option>
        ))}
      </select>
      {selected && (
        <p className="text-xs text-slate-400">
          {params.locale === "en" ? selected.description : selected.descriptionKo}
        </p>
      )}
      <CustomRuleImport onImport={params.onImportCustom} />
    </div>
  );
}

function BotRosterSection(params: {
  readonly botCount: number;
  readonly bots: readonly BotSetupSlot[];
  readonly locale: Locale;
  readonly copy: UiCopy["setup"];
  readonly onBotCount: (count: number) => void;
  readonly onBotUpdate: (index: number, next: BotSetupSlot) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-200">{params.copy.botCountLabel}</span>
        <div className="flex gap-2">
          {[1, 2, 3].map((count) => (
            <button
              key={count}
              type="button"
              onClick={() => params.onBotCount(count)}
              className={`rounded-lg px-3 py-1 text-sm font-semibold transition ${
                params.botCount === count
                  ? "bg-amber-500 text-slate-950"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {params.copy.botCountOption(count)}
            </button>
          ))}
        </div>
      </div>
      {params.bots.slice(0, params.botCount).map((bot, idx) => (
        <BotSlotRow
          key={bot.id}
          index={idx}
          bot={bot}
          locale={params.locale}
          copy={params.copy}
          onChange={params.onBotUpdate}
        />
      ))}
    </div>
  );
}

function SetupHeader(params: { readonly copy: UiCopy["setup"] }) {
  return (
    <header className="flex flex-col gap-3">
      <div className="flex justify-end">
        <UtilityBar />
      </div>
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
          {params.copy.badge}
        </p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">
          {params.copy.title}
        </h1>
        <p className="mt-2 text-sm text-slate-400">{params.copy.subtitle}</p>
      </div>
    </header>
  );
}

function HumanNameField(params: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (next: string) => void;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-slate-200" htmlFor="human-name">
        {params.label}
      </label>
      <input
        id="human-name"
        type="text"
        value={params.value}
        onChange={(e) => params.onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-amber-400 focus:outline-none"
      />
    </div>
  );
}

function buildInitialBotSlots(saved: readonly BotSetupSlot[], locale: Locale): BotSetupSlot[] {
  const defaults = getBotSlotDefaults(locale);
  return [0, 1, 2].map(
    (idx) =>
      saved[idx] ??
      defaults[idx] ?? { id: `bot-${idx + 1}`, name: `Bot ${idx + 1}`, personalityId: "optimizer" },
  );
}

function useSetupFormState(locale: Locale) {
  const lastSetup = useGameStore((s) => s.lastSetup) ?? getDefaultSetup(locale);
  const [humanName, setHumanName] = useState(lastSetup.humanName);
  const [selectedRule, setSelectedRule] = useState<RulePreset>(lastSetup.rule);
  const [botCount, setBotCount] = useState<number>(Math.max(1, Math.min(3, lastSetup.bots.length)));
  const [bots, setBots] = useState<BotSetupSlot[]>(() =>
    buildInitialBotSlots(lastSetup.bots, locale),
  );

  useEffect(() => {
    setHumanName((prev) =>
      prev === "나 (Player)" || prev === "Player" ? getDefaultSetup(locale).humanName : prev,
    );
    setBots((prev) =>
      prev.map((bot, idx) => ({ ...bot, name: translateDefaultBotName(bot.name, idx, locale) })),
    );
  }, [locale]);

  return {
    humanName,
    setHumanName,
    selectedRule,
    setSelectedRule,
    botCount,
    setBotCount,
    bots,
    setBots,
  };
}

/** Match configuration screen allowing 1 human + 1..3 bots and rule preset selection. */
export function SetupScreen() {
  const locale = useGameStore((s) => s.locale);
  const startMatch = useGameStore((s) => s.startMatch);
  const availablePresets = useGameStore((s) => s.availablePresets);
  const addCustomPreset = useGameStore((s) => s.addCustomPreset);
  const copy = getUiCopy(locale).setup;
  const form = useSetupFormState(locale);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-4 py-8">
      <SetupHeader copy={copy} />
      <section className="flex flex-col gap-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-2xl">
        <HumanNameField
          label={copy.humanNameLabel}
          value={form.humanName}
          onChange={form.setHumanName}
        />
        <RulePresetSelector
          presets={availablePresets}
          selectedId={form.selectedRule.id}
          locale={locale}
          copy={copy}
          onSelect={form.setSelectedRule}
          onImportCustom={(preset) => {
            addCustomPreset(preset);
            form.setSelectedRule(preset);
          }}
        />
        <BotRosterSection
          botCount={form.botCount}
          bots={form.bots}
          locale={locale}
          copy={copy}
          onBotCount={form.setBotCount}
          onBotUpdate={(index, next) =>
            form.setBots((prev) => prev.map((b, i) => (i === index ? next : b)))
          }
        />
        <button
          type="button"
          onClick={() =>
            startMatch({
              humanName: form.humanName,
              rule: form.selectedRule,
              bots: form.bots.slice(0, form.botCount),
            })
          }
          className="mt-2 w-full rounded-xl bg-amber-500 py-3 text-base font-bold text-slate-950 shadow-lg transition hover:bg-amber-400 active:scale-[0.99]"
        >
          {copy.startMatch}
        </button>
      </section>
    </main>
  );
}
