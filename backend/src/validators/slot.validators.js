import { z } from "zod";

// Require an explicit timezone offset, then convert the validated timestamp to a Date once.
const timestamp = z
  .string()
  .datetime({ offset: true })
  .transform((v) => new Date(v));

// Keep duration validation at the API boundary so services always receive a valid interval.
export const slotSchema = z
  .object({ startsAt: timestamp, endsAt: timestamp })
  .strict()
  .superRefine((v, ctx) => {
    const minutes = (v.endsAt - v.startsAt) / 60000;
    if (minutes < 5 || minutes > 480)
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Slot duration must be between 5 minutes and 8 hours",
      });
  });
export const idSchema = z.object({ id: z.string().uuid() });
export const bookSchema = z.object({ slotId: z.string().uuid() }).strict();
export const browseSchema = z
  .object({
    providerId: z.string().uuid().optional(),
    page: z.coerce.number().int().min(1).max(10000).default(1),
  })
  .strict();
export const pageSchema = z
  .object({ page: z.coerce.number().int().min(1).max(10000).default(1) })
  .strict();
