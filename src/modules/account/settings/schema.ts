import { z } from "zod";

const maxIdr = 9_223_372_036_854_775_807n;

export const idr = z.string().refine(
  (value) => /^(0|[1-9][0-9]{0,18})$/.test(value) && BigInt(value) <= maxIdr,
  "Masukkan nominal rupiah bulat yang valid.",
);
const positiveIdr = idr.refine((value) => value !== "0", "Nominal harus lebih dari Rp0.");

export const themes = ["system", "light", "dark"] as const;

export const settingsSchema = z.strictObject({
  displayName: z.string().trim().min(2, "Masukkan nama Anda.").max(60, "Maksimal 60 karakter."),
  locale: z.enum(["id-ID", "en-US"]),
  timezone: z.string().min(1).max(80).refine((value) => {
    try {
      new Intl.DateTimeFormat("id-ID", { timeZone: value });
      return /^[A-Za-z][A-Za-z0-9_+/\-]*$/.test(value);
    } catch {
      return false;
    }
  }, "Masukkan zona waktu IANA yang valid."),
  theme: z.enum(themes),
  payday: z.number().int().min(1).max(31).nullable(),
  bonusFrequency: z.number().int().min(0).max(12),
  salaryIdr: positiveIdr,
  maximumBonusIdr: idr,
  livingBudgetIdr: positiveIdr,
  transportBudgetIdr: idr,
  openingMoneyIdr: idr,
  proposedSavingsIdr: idr,
  emergencyTargetIdr: positiveIdr,
  wealthTargetIdr: positiveIdr,
});

export const settingsPatchSchema = settingsSchema.partial().superRefine((settings, context) => {
  const { salaryIdr, maximumBonusIdr, livingBudgetIdr, transportBudgetIdr } = settings;
  if (salaryIdr && maximumBonusIdr && idr.safeParse(salaryIdr).success
      && idr.safeParse(maximumBonusIdr).success && BigInt(salaryIdr) + BigInt(maximumBonusIdr) > maxIdr) {
    context.addIssue({ code: "custom", path: ["maximumBonusIdr"], message: "Total pendapatan melebihi batas." });
  }
  if (livingBudgetIdr && transportBudgetIdr && idr.safeParse(livingBudgetIdr).success
      && idr.safeParse(transportBudgetIdr).success && BigInt(transportBudgetIdr) > BigInt(livingBudgetIdr)) {
    context.addIssue({ code: "custom", path: ["transportBudgetIdr"], message: "Transportasi tidak boleh melebihi anggaran hidup." });
  }
});

export const lastOnboardingStep = 5;

export const onboardingSchema = z.strictObject({
  changes: settingsPatchSchema,
  nextStep: z.number().int().min(0).max(lastOnboardingStep),
  complete: z.boolean().optional(),
});

export const accountSchema = z.object({
  profile: z.object({ id: z.uuid(), displayName: z.string(), createdAt: z.string() }),
  settings: settingsSchema.omit({ displayName: true }).extend({
    currency: z.literal("IDR"),
    maximumMonthlyIncomeIdr: idr,
  }),
  onboarding: z.object({
    step: z.number().int().min(0).max(lastOnboardingStep),
    completedAt: z.string().nullable(),
  }),
});

export type SettingsInput = z.infer<typeof settingsSchema>;
export type Account = z.infer<typeof accountSchema>;
