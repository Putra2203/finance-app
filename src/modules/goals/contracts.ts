import { z } from "zod";
import { signedIdr, uuid } from "@/modules/ledger/domain/contracts";
import type { Snapshot } from "@/modules/budget/summary";

const nonnegative = signedIdr.refine(value => !value.startsWith("-"));
const positive = nonnegative.refine(value => value !== "0");
export const kinds = ["emergency", "wealth", "savings", "purchase", "custom"] as const;
export const measurements = ["funded", "net_worth", "savings", "liquid"] as const;
export const goalDraft = z.strictObject({
  name: z.string().trim().min(1).max(80), description: z.string().trim().max(300),
  kind: z.enum(kinds), measurement: z.enum(measurements), targetIdr: positive,
  contributionIdr: nonnegative, priority: z.number().int().min(1).max(5),
  targetDate: z.iso.date().optional(), essentialIdr: nonnegative.optional(), coverageMonths: z.number().int().min(1).max(60).optional(),
  formula: z.boolean(), primary: z.boolean(), includeEmergency: z.boolean(), walletIds: z.array(uuid).max(30),
  dedicatedWalletId: uuid.optional(), milestones: z.array(positive).max(20),
}).refine(g => !g.formula || (g.kind === "emergency" && g.essentialIdr && g.essentialIdr !== "0" && g.coverageMonths), "Isi biaya pokok dan bulan perlindungan.");
export const funding = z.strictObject({ action: z.enum(["allocate","release","contribute"]), walletId: uuid, amountIdr: positive });
export const goalUpdate = z.union([z.strictObject({ goal: goalDraft }), z.strictObject({ action: z.enum(["pause","resume","archive","complete"]) })]);
export const projectionInput = z.strictObject({
  mode: z.enum(["conservative","expected","custom"]), salaryIdr: nonnegative, livingIdr: nonnegative,
  extraExpensesIdr: nonnegative, extraIncomeIdr: nonnegative, bonusIdr: nonnegative, plannedIdr: nonnegative.optional(),
  bonusFrequency: z.number().int().min(0).max(12),
  bonusMonths: z.array(z.number().int().min(1).max(12)).max(12).transform(months => [...new Set(months)]),
});

export type GoalDraft = z.infer<typeof goalDraft>;
export type ProjectionInput = z.infer<typeof projectionInput>;
export type Goal = Omit<GoalDraft, "targetDate" | "essentialIdr" | "coverageMonths" | "dedicatedWalletId"> & {
  id: string; progressIdr: string; status: "active" | "paused" | "completed" | "archived";
  targetDate: string | null; essentialIdr: string | null; coverageMonths: number | null; dedicatedWalletId: string | null;
  createdAt: string; completedAt: string | null; reached: Record<string,string>;
  claims: { walletId: string; claimedIdr: string; fundedIdr: string }[];
};
export type GoalHistory = {
  id: string; day: string; walletId: string; walletName: string; amountIdr: string; effectiveIdr: string; transactionId: string | null;
};
export type Wealth = {
  budget: Snapshot;
  cash: { liquidIdr: string; allocatedIdr: string; unallocatedIdr: string; generalProtectedIdr: string };
  goals: Goal[]; history: GoalHistory[];
  periods: { day: string; on: string; netWorthIdr: string; assetsIdr: string; liabilitiesIdr: string }[];
  projection: (Omit<ProjectionInput,"plannedIdr"> & {plannedIdr?: string | null}) | null;
};
