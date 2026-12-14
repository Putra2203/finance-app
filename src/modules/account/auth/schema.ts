import { z } from "zod";

export const loginSchema = z.strictObject({
  email: z.email("Enter a valid email address.").trim().max(254),
  password: z.string().min(1, "Enter your password.").max(256),
  next: z.string().max(100).optional(),
});
