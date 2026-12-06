import { err, ok, type Result } from "neverthrow";
import { z } from "zod";
import type { DomainError } from "../errors.ts";

export const DieFaceSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
]);

export const RuleConditionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("exact_face"),
    face: DieFaceSchema,
  }),
  z.object({
    kind: z.literal("n_of_a_kind"),
    n: z.number().int().min(2).max(10),
  }),
  z.object({
    kind: z.literal("full_house"),
  }),
  z.object({
    kind: z.literal("straight"),
    length: z.number().int().min(3).max(6),
  }),
  z.object({
    kind: z.literal("any"),
  }),
]);

export const RuleScoringSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("sum_matching"),
  }),
  z.object({
    kind: z.literal("sum_all"),
  }),
  z.object({
    kind: z.literal("fixed_points"),
    points: z.number().int().min(0),
  }),
]);

export const CategoryDefinitionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  labelKo: z.string().min(1),
  section: z.enum(["upper", "lower"]),
  condition: RuleConditionSchema,
  scoring: RuleScoringSchema,
  isYachtBonusTrigger: z.boolean().optional(),
});

export const RuleConfigSchema = z.object({
  diceCount: z.number().int().min(1).max(10).default(5),
  maxRollsPerTurn: z.number().int().min(1).max(10).default(3),
  upperBonusThreshold: z.number().int().min(0).default(63),
  upperBonusPoints: z.number().int().min(0).default(35),
  allowFiveOfAKindAsFullHouse: z.boolean().default(true),
  allowFiveOfAKindAsFourOfAKind: z.boolean().default(true),
  yachtBonusPoints: z.number().int().min(0).default(0),
  enableJokerRule: z.boolean().default(false),
});

export const RulePresetSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    nameKo: z.string().min(1),
    description: z.string().min(1),
    descriptionKo: z.string().min(1),
    config: RuleConfigSchema,
    categories: z.array(CategoryDefinitionSchema).min(1),
  })
  .superRefine((preset, ctx) => {
    const seen = new Set<string>();
    for (const [index, category] of preset.categories.entries()) {
      if (seen.has(category.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["categories", index, "id"],
          message: `Duplicate category id: ${category.id}`,
        });
      }
      seen.add(category.id);
    }
  });

export type RuleCondition = z.infer<typeof RuleConditionSchema>;
export type RuleScoring = z.infer<typeof RuleScoringSchema>;
export type CategoryDefinition = z.infer<typeof CategoryDefinitionSchema>;
export type RuleConfig = z.infer<typeof RuleConfigSchema>;
export type RulePreset = z.infer<typeof RulePresetSchema>;

/** Validates raw JSON data into a strongly typed `RulePreset` without throwing. */
export function parseRulePreset(raw: unknown): Result<RulePreset, DomainError> {
  const parsed = RulePresetSchema.safeParse(raw);
  if (parsed.success) {
    return ok(parsed.data);
  }
  const issues = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
  return err({
    type: "InvalidRulePreset",
    message: "Rule preset validation failed",
    issues,
  });
}
