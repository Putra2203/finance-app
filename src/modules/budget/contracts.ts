import { z } from "zod";
import { signedIdr } from "@/modules/ledger/domain/contracts";

const cap = signedIdr.refine((value) => value !== "0" && !value.startsWith("-"));
const threshold = z.number().int().min(1).max(100);
export const policyInput = z.strictObject({
  cycle: z.enum(["calendar", "payday"]), limitIdr: cap, rollover: z.boolean(),
  monthlyThreshold: threshold, categoryThreshold: threshold, dailyThreshold: threshold,
  minimumCashIdr: signedIdr.refine((value) => !value.startsWith("-")),
  categories: z.array(z.strictObject({ categoryId: z.uuid(), limitIdr: cap })).max(40),
}).refine(({ categories }) => new Set(categories.map((row) => row.categoryId)).size === categories.length);
export const reservationInput = z.strictObject({
  name: z.string().trim().min(1).max(80), amountIdr: cap, dueOn: z.iso.date(), budgetIncluded: z.boolean(),
});
export const reservationUpdate = z.union([z.strictObject({ cancel: z.literal(true) }), z.strictObject({ paymentId: z.uuid() })]);
export type PolicyInput = z.infer<typeof policyInput>;
