import { z } from "zod";

// Normalize email before it reaches the database so uniqueness and login use one form.
const email = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
const role = z.enum(["PROVIDER", "CUSTOMER"]);

// Bcrypt processes at most 72 bytes, so validate bytes rather than JavaScript characters.
const password = z
  .string()
  .min(8)
  .refine(
    (v) => Buffer.byteLength(v, "utf8") <= 72,
    "Password must be at most 72 UTF-8 bytes",
  );
export const registerSchema = z
  .object({ name: z.string().trim().min(2).max(100), email, password, role })
  .strict();
export const loginSchema = z.object({ email, password, role }).strict();
