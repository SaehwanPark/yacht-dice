import { parseRulePreset, type RulePreset } from "../schema.ts";
import classicYahtzeeRaw from "./classicYahtzee.json" with { type: "json" };
import yacht51Raw from "./yacht51.json" with { type: "json" };

function unwrapBuiltInPreset(raw: unknown): RulePreset {
  const result = parseRulePreset(raw);
  if (result.isErr()) {
    const detail =
      result.error.type === "InvalidRulePreset"
        ? result.error.issues.join(", ")
        : result.error.type;
    throw new Error(`Invalid built-in preset: ${detail}`);
  }
  return result.value;
}

/** Built-in 『세계 게임전집 51』 Yacht 12-round rule preset. */
export const YACHT_51_PRESET: RulePreset = unwrapBuiltInPreset(yacht51Raw);

/** Built-in Classic 13-round Yahtzee rule preset with +100 bonus and Joker rule. */
export const CLASSIC_YAHTZEE_PRESET: RulePreset = unwrapBuiltInPreset(classicYahtzeeRaw);

/** All built-in rule presets shipped with the domain core. */
export const BUILT_IN_RULE_PRESETS: readonly RulePreset[] = [
  YACHT_51_PRESET,
  CLASSIC_YAHTZEE_PRESET,
];
