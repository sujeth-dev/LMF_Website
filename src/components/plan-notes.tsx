import { getCheckout } from "@/lib/checkout";
import type { Plan } from "@/lib/data/types";
import { showPlaceholders } from "@/lib/env";

/** Small print under online plans. On previews it also says why buying is switched off. */
export async function PlanNotes({ plans }: { plans: Plan[] }) {
  const missing = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY"].filter((k) => !process.env[k]);
  const closed = showPlaceholders() && !(await getCheckout());
  return (
    <>
      {plans.some((p) => p.is_placeholder) && <p className="fineprint">Test prices. LMF has not confirmed online prices, and no real payment is taken.</p>}
      {closed && (
        <p className="fineprint">
          <b>Preview note: buying is off.</b>{" "}
          {missing.length ? `Missing in Vercel for Preview: ${missing.join(", ")}. Add it, then redeploy.` : "The waiver or terms text is missing in the database."}
        </p>
      )}
    </>
  );
}
