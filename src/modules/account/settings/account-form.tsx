"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Field } from "@/components/ui/primitives";
import { ActionButton, Surface } from "@/components/ui/wallet-primitives";
import { send } from "@/lib/client-api";
import { settingsSchema, themes, type Account, type SettingsInput } from "./schema";

const themeLabel = { system: "System", light: "Light", dark: "Dark" };
const moneyLabels = {
  salaryIdr: "Monthly base salary",
  maximumBonusIdr: "Maximum monthly bonus",
  livingBudgetIdr: "Monthly living budget",
  transportBudgetIdr: "Included transport budget",
  openingMoneyIdr: "Available opening funds",
  proposedSavingsIdr: "Planned savings allocation",
  emergencyTargetIdr: "Emergency fund target",
  wealthTargetIdr: "Primary wealth target",
} satisfies Partial<Record<keyof SettingsInput, string>>;

const groups = {
  profile: ["displayName"],
  preferences: ["locale", "timezone", "theme"],
  income: ["salaryIdr", "maximumBonusIdr", "bonusFrequency", "payday"],
  budget: ["livingBudgetIdr", "transportBudgetIdr"],
  opening: ["openingMoneyIdr", "proposedSavingsIdr"],
  goals: ["emergencyTargetIdr", "wealthTargetIdr"],
} as const satisfies Record<string, readonly (keyof SettingsInput)[]>;

type Group = keyof typeof groups;

export function AccountForm({ account, group, nextStep }: { account: Account; group: Group; nextStep?: number }) {
  const fields: readonly (keyof SettingsInput)[] = groups[group];
  const form = useForm<SettingsInput>({
    resolver: zodResolver(settingsSchema.strip()),
    defaultValues: { displayName: account.profile.displayName, ...account.settings },
  });
  const { errors, isSubmitting } = form.formState;
  const idFor = (name: string) => `${group}-${name}`;

  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={form.handleSubmit(async (values) => {
        form.clearErrors("root");
        const changes = Object.fromEntries(fields.map((key) => [key, values[key]]));
        const result =
          nextStep === undefined
            ? await send<Account>("/api/me/settings", "PATCH", changes)
            : await send<Account>("/api/me/onboarding", "POST", { changes, nextStep });

        if (result.error) {
          for (const key of fields) {
            const message = result.fields?.[key]?.[0];
            if (message) form.setError(key, { message });
          }
          form.setError("root", { message: result.error });
          return;
        }

        const path = nextStep === undefined ? window.location.pathname : `/onboarding?step=${nextStep}`;
        if (nextStep !== undefined) window.location.assign(path);
        else window.location.replace(path + "?saved=" + group);
      })}
    >
      {fields.map((name) => {
        const id = idFor(name);
        const error = errors[name]?.message;
        const a11y = { id, "aria-invalid": !!error, "aria-describedby": error ? `${id}-error` : undefined };

        if (Object.hasOwn(moneyLabels, name)) {
          const moneyKey = name as keyof typeof moneyLabels;
          return (
            <Field key={name} id={id} label={moneyLabels[moneyKey]} error={error}>
              <div className="money-box">
                <span className="label" aria-hidden="true">
                  Rp
                </span>
                <input inputMode="numeric" maxLength={19} {...a11y} {...form.register(moneyKey)} />
              </div>
            </Field>
          );
        }

        if (name === "theme") {
          return (
            <fieldset className="field" key={name}>
              <legend className="field-label">Appearance preference</legend>
              <div className="segment">
                {themes.map((value) => (
                  <label key={value}>
                    <input className="sr-only" type="radio" value={value} {...form.register("theme")} />
                    <span>{themeLabel[value]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          );
        }

        if (name === "locale") {
          return (
            <Field key={name} id={id} label="Regional format" error={error} hint="Stored account format preference (UI is English, IDR · Rp).">
              <select className="b-input" {...a11y} {...form.register("locale")}>
                <option value="id-ID">Indonesia (IDR · Rp)</option>
                <option value="en-US">English (US)</option>
              </select>
            </Field>
          );
        }

        if (name === "payday") {
          return (
            <Field key={name} id={id} label="Payday day of month" error={error}>
              <select
                className="b-input"
                {...a11y}
                {...form.register("payday", { setValueAs: (value) => (value === "" ? null : Number(value)) })}
              >
                <option value="">Not set</option>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </Field>
          );
        }

        if (name === "bonusFrequency") {
          return (
            <Field key={name} id={id} label="Expected full bonuses per year" error={error}>
              <input
                className="b-input"
                type="number"
                min={0}
                max={12}
                {...a11y}
                {...form.register(name, { valueAsNumber: true })}
              />
            </Field>
          );
        }

        if (name === "displayName" || name === "timezone") {
          return (
            <Field
              key={name}
              id={id}
              label={name === "displayName" ? "Full name" : "Time zone"}
              error={error}
              hint={name === "timezone" ? "Example: Asia/Jakarta, Asia/Makassar, or Asia/Jayapura." : undefined}
            >
              <input
                className="b-input"
                autoComplete={name === "displayName" ? "name" : "off"}
                {...a11y}
                {...form.register(name)}
              />
            </Field>
          );
        }

        return null;
      })}
      {errors.root?.message && (
        <p className="form-note form-error" role="alert">
          {errors.root.message}
        </p>
      )}
      <ActionButton type="submit" variant="primary" pending={isSubmitting}>
        {isSubmitting ? "Saving…" : nextStep === undefined ? "Save" : "Continue"}
      </ActionButton>
    </form>
  );
}

export function SettingsCard({
  account,
  group,
  title,
  description,
}: {
  account: Account;
  group: Group;
  title: string;
  description?: string;
}) {
  return (
    <Surface className="grid gap-3">
      <div>
        <h2 className="serif text-2xl text-[var(--ink)]">{title}</h2>
        {description && <p className="sub mt-0.5">{description}</p>}
      </div>
      <AccountForm account={account} group={group} />
    </Surface>
  );
}
