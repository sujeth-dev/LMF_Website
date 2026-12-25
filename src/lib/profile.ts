import { z } from "zod";
import { onlinePrograms } from "../content/programs";

// Shown word for word beside the consent box. Change the version whenever the words change.
export const healthConsent = {
  version: "2026-12-25",
  text: "I agree that LMF can store the health details I enter here and share them with my trainer, to plan my coaching.",
};

export const choices = {
  gender: { female: "Female", male: "Male", other: "Other", undisclosed: "Prefer not to say" },
  goal: Object.fromEntries(onlinePrograms.map((p) => [p.goal, p.goal])),
  experience: { new: "New to training", under_1_year: "Under a year", "1_to_3_years": "1 to 3 years", over_3_years: "Over 3 years" },
  training_place: { home: "At home", gym: "At a gym", both: "Both" },
  preferred_time: { morning: "Morning", afternoon: "Afternoon", evening: "Evening" },
} satisfies Record<string, Record<string, string>>;

const pick = (key: keyof typeof choices) => z.enum(Object.keys(choices[key]) as [string, ...string[]], { error: "Choose one." });
const number = (min: number, max: number, message: string) =>
  z.string().trim().regex(/^\d+(\.\d)?$/, message).transform(Number).refine((n) => n >= min && n <= max, message);

export const profileSchema = z.object({
  age: number(18, 100, "Enter your age in years. You must be 18 or over.").refine(Number.isInteger, "Use whole years."),
  gender: pick("gender"),
  height_cm: number(100, 250, "Enter your height in cm, for example 170."),
  weight_kg: number(30, 300, "Enter your weight in kg, for example 72.5."),
  goal: pick("goal"),
  experience: pick("experience"),
  injuries: z.string().trim().min(1, "Write None if you have none.").max(1000, "Please shorten this."),
  training_place: pick("training_place"),
  equipment: z.string().trim().min(1, "Write None if you have none.").max(500, "Please shorten this."),
  preferred_time: pick("preferred_time"),
  health_consent: z.literal("yes", { error: "Tick the box so your trainer can use these details." }),
});
export type ProfileField = keyof z.input<typeof profileSchema>;
export type ProfileState = { errors?: Partial<Record<ProfileField, string>>; values?: Record<string, string>; message?: string };
