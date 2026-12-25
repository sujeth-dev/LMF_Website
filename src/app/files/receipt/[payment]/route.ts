import { getViewer } from "@/lib/auth";
import { longDate, months, rupees } from "@/lib/format";
import { makePdf } from "@/lib/pdf";
import { sessionClient } from "@/lib/supabase";

/** A receipt for one payment, for the client who paid or an admin. Trainers cannot read payments. */
export async function GET(_: Request, { params }: { params: Promise<{ payment: string }> }) {
  const id = (await params).payment;
  const viewer = await getViewer();
  const none = new Response("Not found", { status: 404 });
  if (!viewer || !/^[0-9a-f-]{36}$/.test(id)) return none;
  const db = (await sessionClient())!;
  const { data: p } = await db.from("payments").select("id,client_id,membership_id,amount_inr,status,provider,provider_payment_id,paid_at").eq("id", id).limit(1).maybeSingle();
  if (!p?.paid_at) return none;
  const [{ data: client }, { data: m }] = await Promise.all([
    db.from("users").select("name,email,phone").eq("id", p.client_id).limit(1).maybeSingle(),
    db.from("memberships").select("plan_id,starts_on,ends_on").eq("id", p.membership_id ?? id).limit(1).maybeSingle(),
  ]);
  const { data: plan } = m ? await db.from("plans").select("name,duration_months").eq("id", m.plan_id).limit(1).maybeSingle() : { data: null };
  const number = `LMF-${p.paid_at.slice(0, 10).replaceAll("-", "")}-${p.id.slice(0, 6).toUpperCase()}`;
  const body = await makePdf(
    "Payment receipt",
    [
      ...(p.provider !== "razorpay" ? ["TEST PAYMENT. No money moved. This is not a real receipt."] : []),
      `Receipt ${number}`,
      `Paid on ${longDate(p.paid_at)}${p.status === "refunded" ? ". This payment was refunded." : ""}`,
      `Received from ${[client?.name, client?.email, client?.phone].filter(Boolean).join(", ")}`,
      `Payment reference ${p.provider_payment_id}`,
    ],
    [{
      title: "Online coaching",
      head: ["Plan", "Length", "Dates", "Amount"],
      rows: [[plan?.name.split(",")[0] ?? "Online coaching", plan ? months(plan.duration_months) : "", m ? `${longDate(m.starts_on)} to ${longDate(m.ends_on)}` : "", rupees(p.amount_inr)]],
    }],
  );
  return new Response(body as BodyInit, { headers: { "content-type": "application/pdf", "cache-control": "private, no-store", "content-disposition": `attachment; filename="${number}.pdf"` } });
}
