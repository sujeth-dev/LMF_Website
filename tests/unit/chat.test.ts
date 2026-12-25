import { describe, expect, it } from "vitest";
import { isHealth, numbersAreKnown, systemPrompt, toolArgs, tools, toolsFor } from "../../supabase/functions/chat/rules";

describe("chat rules", () => {
  it("keeps health questions away from the AI", () => {
    for (const q of ["My knee hurts when I squat", "I have a slipped disc", "Is it ok with high BP?", "I'm pregnant, can I join?", "back pain", "kamar mein dard hai", "मुझे दर्द है", "Any medicine for PCOS?", "I had surgery"]) expect(isHealth(q), q).toBe(true);
    for (const q of ["Which plan is good for fat loss?", "Timings at HRBR?", "What are your hours of operation?", "Is 40 too late to start?", "How much is 3 months?", "Who hasn't sent a photo in 2 weeks?", "Can I train every day?"]) expect(isHealth(q), q).toBe(false);
  });

  it("stops figures that are not in the facts", () => {
    const facts = "Lean Fit: 1 month ₹1,111, 3 months ₹3,333. Phone 98867 81967. weight_kg 72.5 ends 2027-01-25";
    const ok = (a: string, q = "") => numbersAreKnown(a, facts, q);
    expect(ok("3 months is ₹3,333.")).toBe(true);
    expect(ok("That is Rs. 3333 or 1,111 rupees.")).toBe(true);
    expect(ok("Your weight was 72.5 kg, until 25 Jan 2027.")).toBe(true);
    expect(ok("It is only ₹999.")).toBe(false);
    expect(ok("It costs 25 rupees.")).toBe(true); // 25 is in the facts, as a date: only the figure is checked.
    expect(ok("It costs ₹20.")).toBe(false);
    expect(ok("Yes, ₹2,000 is right.", "Is it 2000?")).toBe(false);
    expect(ok("40 is a great age to start.", "Is 40 too late?")).toBe(true);
    expect(ok("You lost 4.5 kg.")).toBe(false);
  });

  it("gives each role only its own read-only lookups", () => {
    const names = (r: Parameters<typeof toolsFor>[0]) => toolsFor(r).map((t) => t.function.name);
    expect(names("visitor")).toEqual([]);
    expect(names("client")).toEqual(["chat_my_plan", "chat_my_progress"]);
    expect(names("trainer")).toEqual(["chat_summary", "chat_clients", "chat_client"]);
    expect(names("admin")).toEqual(["chat_summary", "chat_clients", "chat_client", "chat_trainers", "chat_unpaid"]);
    expect(tools.every((t) => t.name.startsWith("chat_"))).toBe(true);
  });

  it("refuses lookups the role does not have, and odd arguments", () => {
    expect(toolArgs("client", "chat_client", '{"p_name":"Rahul"}')).toBeNull();
    expect(toolArgs("trainer", "chat_unpaid", "{}")).toBeNull();
    expect(toolArgs("admin", "admin_end_plan", "{}")).toBeNull();
    expect(toolArgs("trainer", "chat_clients", '{"p_filter":"everyone"}')).toBeNull();
    expect(toolArgs("trainer", "chat_client", "not json")).toBeNull();
    expect(toolArgs("trainer", "chat_client", '{"p_name":"Rahul","extra":"x"}')).toEqual({ p_name: "Rahul" });
  });

  it("puts the facts and the role in the instructions", () => {
    const p = systemPrompt("visitor", "THE FACTS", "Friday");
    expect(p).toContain("THE FACTS");
    expect(p).toContain("not signed in");
    expect(systemPrompt("admin", "", "")).toContain("no branch");
  });
});
