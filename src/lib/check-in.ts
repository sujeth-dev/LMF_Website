import { z } from "zod";

export const checkInSchema = z.object({
  weight: z.string().trim().regex(/^\d+(\.\d)?$/, "Enter the weight in kg, for example 72.5.").transform(Number).refine((n) => n >= 30 && n <= 300, "Enter the weight in kg, for example 72.5."),
  note: z.string().trim().max(500, "Please keep the note under 500 letters."),
});
export const readForm = (form: FormData, ...names: string[]) => Object.fromEntries(names.map((n) => [n, String(form.get(n) ?? "")]));
