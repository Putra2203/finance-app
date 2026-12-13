import { z } from "zod";

export const loginSchema = z.strictObject({
  email: z.email("Masukkan alamat email yang valid.").trim().max(254),
  password: z.string().min(1, "Masukkan kata sandi.").max(256),
  next: z.string().max(100).optional(),
});
