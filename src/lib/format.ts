import type { Branch } from "./data/types";

/** "05:00:00" → "5 AM" */
export const clock = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
};

export const hoursText = (opens: string | null, closes: string | null) =>
  opens && closes ? `${clock(opens)} to ${clock(closes)}` : null;

/** Opening hours shared by every branch, or null if they differ or are unknown. */
export const sharedHours = (branches: Branch[]) => {
  const first = branches[0];
  if (!first?.opens_at || !first.closes_at) return null;
  return branches.every((b) => b.opens_at === first.opens_at && b.closes_at === first.closes_at)
    ? { opens: first.opens_at, closes: first.closes_at }
    : null;
};

/** Whether a branch is open now, in Indian time. */
export const isOpen = (opens: string, closes: string, now: Date) => {
  const local = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).format(now);
  return local >= opens && local < closes;
};

const words = ["No", "One", "Two", "Three", "Four", "Five", "Six"];
export const branchCount = (n: number) => `${words[n] ?? n} branch${n === 1 ? "" : "es"}`;

export const rupees = (amount: number) => `₹${amount.toLocaleString("en-IN")}`;

export const months = (n: number) => `${n} month${n === 1 ? "" : "s"}`;

/** "+919886781967" → "98867 81967" */
export const displayPhone = (e164: string) => {
  const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
  return m ? `${m[1]} ${m[2]}` : e164;
};

export const directionsUrl = (query: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

export const whatsappUrl = (number: string | undefined, text: string) => {
  const digits = number?.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : null;
};

/** Today in India, as "2026-12-25". */
export const today = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);

/** Whole days from one date to another, both as "2026-12-25". */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** "2026-12-25" → "25 Dec 2026". Full timestamps are shown as the date in India. */
export const longDate = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: value.length > 10 ? "Asia/Kolkata" : "UTC" }).format(new Date(value));

/** "arjun@example.com" → "a•••@example.com" */
export const maskEmail = (email: string) => email.replace(/^(.).*(?=@)/, "$1•••");

export const initials = (name: string) => name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

/** "2026-12-25" plus or minus whole days. */
export const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

/** Monday of the week a date is in. Check-in weeks run Monday to Sunday. */
export const weekOf = (date: string) => addDays(date, -((new Date(date).getUTCDay() + 6) % 7));

/** "2026-12-25" → "25 Dec" */
export const shortDate = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: value.length > 10 ? "Asia/Kolkata" : "UTC" }).format(new Date(value));

/** "3 of 4" as "75%", or a dash when there is nothing to count yet. */
export const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "–");
export const share = (part: number, whole: number) => (whole ? Math.min(100, (part / whole) * 100) : 0);

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const kg = (n: number) => `${Number(n.toFixed(1))} kg`;
/** Positive means weight lost. */
export const weightChange = (lost: number | null) => (lost === null ? "–" : lost === 0 ? "No change" : `${kg(Math.abs(lost))} ${lost > 0 ? "down" : "up"}`);

/** What the trainer decided. Clients cannot read these. */
export const reviewResults = { on_track: "On track", change_plan: "Change plan", call: "Call client" };
