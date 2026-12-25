import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getOrder } from "@/lib/checkout";
import { sendTestPayment } from "@/lib/checkout-actions";
import { rupees } from "@/lib/format";
import { testPayments } from "@/lib/payments";

export const metadata: Metadata = { title: "Test payment" };

/** Stands where Razorpay's window will be. It does not exist in production. */
export default async function TestPayment({ params }: { params: Promise<{ order: string }> }) {
  const order = testPayments() && (await getOrder((await params).order));
  if (!order?.provider_order_id || order.provider !== "dummy") notFound();
  if (order.status === "paid") redirect(`/checkout/result/${order.id}?again=1`);
  return (
    <section className="band">
      <div className="wrap" style={{ maxWidth: 640 }}>
        <div className="formcard card testpay">
          <span className="chip red" style={{ justifySelf: "start" }}>Test payment</span>
          <h1 style={{ fontSize: "clamp(32px,5vw,52px)" }}>{rupees(order.amount_inr)}</h1>
          <p className="formnote">No money moves. Choose what the payment company should report.</p>
          <form action={sendTestPayment.bind(null, order.id, "paid")}><button className="pill red block">Payment succeeds</button></form>
          <form action={sendTestPayment.bind(null, order.id, "pending")}><button className="pill block">Payment stays pending</button></form>
          <form action={sendTestPayment.bind(null, order.id, "failed")}><button className="pill block">Payment fails</button></form>
        </div>
      </div>
    </section>
  );
}
