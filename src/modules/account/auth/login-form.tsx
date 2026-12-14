"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { Field } from "@/components/ui/primitives";
import { ActionButton } from "@/components/ui/wallet-primitives";
import { send } from "@/lib/client-api";
import { loginSchema } from "./schema";

export function LoginForm({ next }: { next?: string }) {
  const form = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });
  const { errors, isSubmitting } = form.formState;

  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={form.handleSubmit(async (values) => {
        const result = await send<{ redirectTo: string }>("/api/auth/login", "POST", { ...values, next });
        if (result.error) {
          form.setError("root", { message: result.error });
          return;
        }
        window.location.replace(result.data!.redirectTo);
      })}
    >
      <Field id="email" label="Account email" error={errors.email?.message}>
        <input
          className="b-input"
          id="email"
          type="email"
          autoComplete="username"
          autoCapitalize="none"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...form.register("email")}
        />
      </Field>
      <Field id="password" label="Password" error={errors.password?.message}>
        <input
          className="b-input"
          id="password"
          type="password"
          autoComplete="current-password"
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...form.register("password")}
        />
      </Field>
      {errors.root?.message && (
        <p className="form-note form-error" role="alert">
          {errors.root.message}
        </p>
      )}
      <ActionButton type="submit" variant="primary" pending={isSubmitting}>
        {isSubmitting ? "Signing in…" : "Sign in"}
      </ActionButton>
    </form>
  );
}
