import type { Metadata } from "next";
import Link from "next/link";
import { ShareCards, type ShareData } from "@/components/share-cards";
import { Top } from "@/components/portal-parts";
import { requireMember } from "@/lib/auth";
import { addDays, shortDate, today, weekOf, weightChange } from "@/lib/format";
import { bestLifts } from "@/lib/lifts";
import { getClient, getWorkoutLogs, getWorkoutPlans } from "@/lib/portal";
import { dayNames, readWeek } from "@/lib/week-plan";

export const metadata: Metadata = { title: "Share cards" };

export default async function Share({ searchParams }: { searchParams: Promise<{ card?: string; lift?: string }> }) {
  const viewer = await requireMember();
  const [me, logs, { workout }, { card, lift }] = await Promise.all([getClient(viewer.id), getWorkoutLogs(viewer.id), getWorkoutPlans(viewer.id), searchParams]);
  const plan = readWeek(workout?.content ?? "");
  const week = weekOf(today());
  const now = logs.filter((l) => l.week_start === week);
  const days = dayNames.map((name, i) => {
    const log = now.find((l) => l.day === i);
    return { name, title: plan.days[i], plates: plan.exercises[i].length, done: !!log, rest: !plan.days[i] && !log };
  });
  const training = days.filter((d) => d.title);
  const data: ShareData = {
    name: viewer.name.split(" ")[0],
    program: me?.plan_name?.split(",")[0] ?? "LMF online coaching",
    week: now.length ? { range: `${shortDate(week)} to ${shortDate(addDays(week, 6))}`, done: now.length, planned: days.filter((d) => !d.rest).length, days } : undefined,
    lifts: bestLifts(logs).map(({ name, first, best }) => ({ name, first, best })),
    plan: training.length ? { days: training.map(({ name, title }) => ({ name, title })) } : undefined,
    journey: logs.length ? { workouts: logs.length, weeks: new Set(logs.map((l) => l.week_start)).size, weight: me?.weight_lost ? weightChange(me.weight_lost) : undefined } : undefined,
  };
  return (
    <>
      <Top small={<><Link href="/member/progress">Progress</Link> / Share cards</>} title="Share cards." />
      {data.plan || data.journey ? <ShareCards data={data} first={card} firstLift={lift} /> : <div className="panel card"><p className="soft">Your cards will be ready once your trainer adds your plan.</p></div>}
    </>
  );
}
