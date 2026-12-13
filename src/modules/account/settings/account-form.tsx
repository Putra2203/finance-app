"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button, Card, Field } from "@/components/ui/primitives";
import { send } from "@/lib/client-api";
import { settingsSchema, themes, type Account, type SettingsInput } from "./schema";

const themeLabel = { system: "Sistem", light: "Terang", dark: "Gelap" };
const moneyLabels = {
  salaryIdr: "Gaji pokok per bulan",
  maximumBonusIdr: "Bonus maksimal per bulan",
  livingBudgetIdr: "Anggaran hidup per bulan",
  transportBudgetIdr: "Termasuk transportasi",
  openingMoneyIdr: "Dana awal yang tersedia",
  proposedSavingsIdr: "Rencana alokasi tabungan",
  emergencyTargetIdr: "Target dana darurat",
  wealthTargetIdr: "Target kekayaan utama",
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
    <form className="form-stack" noValidate onSubmit={form.handleSubmit(async (values) => {
      form.clearErrors("root");
      const changes = Object.fromEntries(fields.map((key) => [key, values[key]]));
      const result = nextStep === undefined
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
    })}>
      {fields.map((name) => {
        const id = idFor(name);
        const error = errors[name]?.message;
        const a11y = { id, "aria-invalid": !!error, "aria-describedby": error ? `${id}-error` : undefined };

        if (Object.hasOwn(moneyLabels, name)) {
          const money = name as keyof typeof moneyLabels;
          return (
            <Field key={name} id={id} label={moneyLabels[money]} error={error}>
              <div className="money-box"><span className="label" aria-hidden>Rp</span>
                <input inputMode="numeric" maxLength={19} {...a11y} {...form.register(money)} />
              </div>
            </Field>
          );
        }

        if (name === "theme") {
          return (
            <fieldset className="field" key={name}>
              <legend className="field-label">Tampilan</legend>
              <div className="segment">{themes.map((value) => (
                <label key={value}><input className="sr-only" type="radio" value={value} {...form.register("theme")} /><span>{themeLabel[value]}</span></label>
              ))}</div>
            </fieldset>
          );
        }

        if (name === "locale") {
          return (
            <Field key={name} id={id} label="Format regional" error={error} hint="Mengatur tampilan angka dan tanggal.">
              <select className="field-control" {...a11y} {...form.register("locale")}><option value="id-ID">Indonesia</option><option value="en-US">Amerika Serikat</option></select>
            </Field>
          );
        }

        if (name === "payday") {
          return (
            <Field key={name} id={id} label="Tanggal gajian" error={error}>
              <select className="field-control" {...a11y} {...form.register("payday", { setValueAs: (value) => value === "" ? null : Number(value) })}>
                <option value="">Belum ditentukan</option>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => <option key={day} value={day}>{day}</option>)}
              </select>
            </Field>
          );
        }

        if (name === "bonusFrequency") {
          return (
            <Field key={name} id={id} label="Perkiraan bonus penuh per tahun" error={error}>
              <input className="field-control" type="number" min={0} max={12} {...a11y} {...form.register(name, { valueAsNumber: true })} />
            </Field>
          );
        }

        if (name === "displayName" || name === "timezone") {
          return (
            <Field key={name} id={id} label={name === "displayName" ? "Nama lengkap" : "Zona waktu"}
              error={error} hint={name === "timezone" ? "Contoh Asia/Jakarta, Asia/Makassar, atau Asia/Jayapura." : undefined}>
              <input className="field-control" autoComplete={name === "displayName" ? "name" : "off"} {...a11y} {...form.register(name)} />
            </Field>
          );
        }

        return null;
      })}
      {errors.root?.message && <p className="form-note form-error" role="alert">{errors.root.message}</p>}
      <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Menyimpan…" : nextStep === undefined ? "Simpan" : "Lanjutkan"}</Button>
    </form>
  );
}

export function SettingsCard({ account, group, title, description }:
  { account: Account; group: Group; title: string; description?: string }) {
  return (
    <Card className="form-stack">
      <div><h2>{title}</h2>{description && <p className="subtle">{description}</p>}</div>
      <AccountForm account={account} group={group} />
    </Card>
  );
}
