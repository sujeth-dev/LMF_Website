import { z } from "zod";
import { onlinePrograms } from "../content/programs";

/** Indian 10-digit numbers get +91; anything else needs its country code. */
export const normalisePhone = (raw: string) => {
  const s = raw.replace(/[\s().-]/g, "");
  if (/^[6-9]\d{9}$/.test(s)) return `+91${s}`;
  if (/^0[6-9]\d{9}$/.test(s)) return `+91${s.slice(1)}`;
  if (/^91[6-9]\d{9}$/.test(s)) return `+${s}`;
  if (/^\+91/.test(s)) return /^\+91[6-9]\d{9}$/.test(s) ? s : null;
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null;
};

const optional = (max: number) =>
  z.string().trim().max(max, "Please shorten this.").optional().transform((v) => v || undefined);

export const leadSchema = z.object({
  request_id: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  source: z.enum(["form", "coach_first", "chat"]),
  name: z.string({ error: "Enter your name." }).trim().min(2, "Enter your name.").max(80, "Please shorten your name."),
  phone: z.string({ error: "Enter a mobile number." }).transform((v, ctx) => {
    const phone = normalisePhone(v);
    if (phone) return phone;
    ctx.addIssue({ code: "custom", message: "Enter a 10-digit mobile number, or include the country code." });
    return z.NEVER;
  }),
  email: z.union([z.literal("").transform(() => undefined), z.email("Check the email address.").max(254)]).optional(),
  interest: z.enum(["gym", "online"]).optional(),
  program_slug: z.union([z.literal("").transform(() => undefined), z.enum(onlinePrograms.map((p) => p.slug))]).optional(),
  branch_slug: optional(80),
  goal: optional(80),
  preferred_time: optional(80),
  message: optional(1000),
  consent: z.literal("yes", { error: "Tick the box so we can contact you." }),
});

export type LeadField = keyof z.input<typeof leadSchema>;
export type LeadState = {
  status: "idle" | "saved" | "invalid" | "limited" | "error";
  errors?: Partial<Record<LeadField, string>>;
  values?: Record<string, string>;
};
