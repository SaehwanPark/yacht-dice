import { useState } from "react";
import { parseRulePreset, type RulePreset } from "../domain/index.ts";
import { useGameStore } from "../store/gameStore.ts";
import { getUiCopy, type UiCopy } from "./i18n.ts";

interface CustomRuleImportProps {
  readonly onImport: (preset: RulePreset) => void;
}

function tryParseRuleJson(
  rawText: string,
  copy: UiCopy["setup"],
):
  | { readonly ok: true; readonly preset: RulePreset }
  | { readonly ok: false; readonly error: string } {
  try {
    const parsedJson: unknown = JSON.parse(rawText);
    const result = parseRulePreset(parsedJson);
    if (result.isErr()) {
      const msg =
        result.error.type === "InvalidRulePreset"
          ? result.error.issues.slice(0, 3).join(" / ")
          : result.error.type;
      return { ok: false, error: copy.customSchemaError(msg) };
    }
    return { ok: true, preset: result.value };
  } catch {
    return { ok: false, error: copy.customInvalidJson };
  }
}

function CustomRuleEditorPanel(params: {
  readonly copy: UiCopy["setup"];
  readonly jsonText: string;
  readonly errorText: string | null;
  readonly onChangeText: (text: string) => void;
  readonly onApplyText: (text: string) => void;
  readonly onClose: () => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-700 bg-slate-950/90 p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-slate-200">{params.copy.customTitle}</span>
        <button
          type="button"
          onClick={params.onClose}
          className="text-xs text-slate-400 hover:text-white"
        >
          {params.copy.close}
        </button>
      </div>
      <input
        type="file"
        accept=".json,application/json"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const text = await file.text();
          params.onChangeText(text);
          params.onApplyText(text);
        }}
        className="text-xs text-slate-300 file:mr-3 file:rounded-md file:border-0 file:bg-slate-800 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-amber-300"
      />
      <textarea
        rows={4}
        value={params.jsonText}
        onChange={(e) => params.onChangeText(e.target.value)}
        placeholder='{"id":"house","name":"House Rule",...}'
        className="w-full rounded-lg border border-slate-700 bg-slate-900 p-2 font-mono text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
      />
      {params.errorText && <p className="text-xs font-medium text-rose-400">{params.errorText}</p>}
      <button
        type="button"
        onClick={() => params.onApplyText(params.jsonText)}
        className="self-end rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
      >
        {params.copy.customApply}
      </button>
    </div>
  );
}

/** Collapsible custom rule JSON importer validated through `parseRulePreset`. */
export function CustomRuleImport({ onImport }: CustomRuleImportProps) {
  const locale = useGameStore((s) => s.locale);
  const copy = getUiCopy(locale).setup;
  const [open, setOpen] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const [errorText, setErrorText] = useState<string | null>(null);

  const applyRawText = (rawText: string) => {
    const parsed = tryParseRuleJson(rawText, copy);
    if (!parsed.ok) {
      setErrorText(parsed.error);
      return;
    }
    setErrorText(null);
    onImport(parsed.preset);
    setOpen(false);
    setJsonText("");
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="self-start text-xs font-semibold text-amber-400 underline-offset-4 hover:underline"
      >
        {copy.customOpenButton}
      </button>
    );
  }

  return (
    <CustomRuleEditorPanel
      copy={copy}
      jsonText={jsonText}
      errorText={errorText}
      onChangeText={setJsonText}
      onApplyText={applyRawText}
      onClose={() => setOpen(false)}
    />
  );
}
