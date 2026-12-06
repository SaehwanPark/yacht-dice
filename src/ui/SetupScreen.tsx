import { useState } from "react";
import { BOT_PERSONALITY_LIST } from "../bot/index.ts";
import type { RulePreset } from "../domain/index.ts";
import { type BotSetupSlot, DEFAULT_SETUP, useGameStore } from "../store/gameStore.ts";
import { CustomRuleImport } from "./CustomRuleImport.tsx";

const DEFAULT_BOT_SLOTS: readonly BotSetupSlot[] = [
  { id: "bot-1", name: "안정 봇", personalityId: "conservative" },
  { id: "bot-2", name: "낭만 봇", personalityId: "gambler" },
  { id: "bot-3", name: "집착 봇", personalityId: "bonusHunter" },
];

function BotSlotRow(params: {
  readonly index: number;
  readonly bot: BotSetupSlot;
  readonly onChange: (index: number, next: BotSetupSlot) => void;
}) {
  const profile = BOT_PERSONALITY_LIST.find((p) => p.id === params.bot.personalityId);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 p-3 sm:flex-row sm:items-center">
      <div className="flex-1">
        <label className="mb-1 block text-xs text-slate-400" htmlFor={`bot-name-${params.index}`}>
          봇 {params.index + 1} 이름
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
          성향 프로필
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
              {p.nameKo} ({p.name})
            </option>
          ))}
        </select>
        {profile && <p className="mt-1 text-xs text-slate-400">{profile.summaryKo}</p>}
      </div>
    </div>
  );
}

function RulePresetSelector(params: {
  readonly presets: readonly RulePreset[];
  readonly selectedId: string;
  readonly onSelect: (rule: RulePreset) => void;
  readonly onImportCustom: (rule: RulePreset) => void;
}) {
  const selected = params.presets.find((r) => r.id === params.selectedId) ?? params.presets[0];
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-700/80 bg-slate-900/70 p-4">
      <label className="block text-sm font-semibold text-slate-200" htmlFor="rule-preset">
        게임 룰 프리셋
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
            {preset.nameKo} ({preset.categories.length}라운드)
          </option>
        ))}
      </select>
      {selected && <p className="text-xs text-slate-400">{selected.descriptionKo}</p>}
      <CustomRuleImport onImport={params.onImportCustom} />
    </div>
  );
}

function BotRosterSection(params: {
  readonly botCount: number;
  readonly bots: readonly BotSetupSlot[];
  readonly onBotCount: (count: number) => void;
  readonly onBotUpdate: (index: number, next: BotSetupSlot) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-200">상대 AI 봇 인원</span>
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
              {count}명 ({count + 1}인전)
            </button>
          ))}
        </div>
      </div>
      {params.bots.slice(0, params.botCount).map((bot, idx) => (
        <BotSlotRow key={bot.id} index={idx} bot={bot} onChange={params.onBotUpdate} />
      ))}
    </div>
  );
}

function SetupHeader() {
  return (
    <header className="text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
        3D Tabletop Yacht Dice
      </p>
      <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white">
        요트 다이스 (Yacht Dice)
      </h1>
      <p className="mt-2 text-sm text-slate-400">
        성향별 AI 봇 1~3명과 함께 즐기는 메타데이터 룰 기반 3D 요트 게임
      </p>
    </header>
  );
}

function HumanNameField(params: {
  readonly value: string;
  readonly onChange: (next: string) => void;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-slate-200" htmlFor="human-name">
        플레이어 이름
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

/** Match configuration screen allowing 1 human + 1..3 bots and rule preset selection. */
export function SetupScreen() {
  const startMatch = useGameStore((s) => s.startMatch);
  const availablePresets = useGameStore((s) => s.availablePresets);
  const addCustomPreset = useGameStore((s) => s.addCustomPreset);
  const lastSetup = useGameStore((s) => s.lastSetup) ?? DEFAULT_SETUP;
  const [humanName, setHumanName] = useState(lastSetup.humanName);
  const [selectedRule, setSelectedRule] = useState<RulePreset>(lastSetup.rule);
  const [botCount, setBotCount] = useState<number>(Math.max(1, Math.min(3, lastSetup.bots.length)));
  const [bots, setBots] = useState<BotSetupSlot[]>(() => [
    lastSetup.bots[0] ??
      DEFAULT_BOT_SLOTS[0] ?? { id: "bot-1", name: "안정 봇", personalityId: "conservative" },
    lastSetup.bots[1] ??
      DEFAULT_BOT_SLOTS[1] ?? { id: "bot-2", name: "낭만 봇", personalityId: "gambler" },
    lastSetup.bots[2] ??
      DEFAULT_BOT_SLOTS[2] ?? { id: "bot-3", name: "집착 봇", personalityId: "bonusHunter" },
  ]);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-4 py-8">
      <SetupHeader />
      <section className="flex flex-col gap-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-2xl">
        <HumanNameField value={humanName} onChange={setHumanName} />
        <RulePresetSelector
          presets={availablePresets}
          selectedId={selectedRule.id}
          onSelect={setSelectedRule}
          onImportCustom={(preset) => {
            addCustomPreset(preset);
            setSelectedRule(preset);
          }}
        />
        <BotRosterSection
          botCount={botCount}
          bots={bots}
          onBotCount={setBotCount}
          onBotUpdate={(index, next) =>
            setBots((prev) => prev.map((b, i) => (i === index ? next : b)))
          }
        />
        <button
          type="button"
          onClick={() =>
            startMatch({ humanName, rule: selectedRule, bots: bots.slice(0, botCount) })
          }
          className="mt-2 w-full rounded-xl bg-amber-500 py-3 text-base font-bold text-slate-950 shadow-lg transition hover:bg-amber-400 active:scale-[0.99]"
        >
          매치 시작하기
        </button>
      </section>
    </main>
  );
}
