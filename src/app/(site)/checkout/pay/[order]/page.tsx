import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { RazorpayButton } from "@/components/razorpay-button";
import { getOrder } from "@/lib/checkout";
import { confirmRazorpay, sendTestPayment } from "@/lib/checkout-actions";
import { rupees } from "@/lib/format";
import { razorpayPayments, testPayments } from "@/lib/payments";

export const metadata: Metadata = { title: "Payment" };

export default async function Pay({ params }: { params: Promise<{ order: string }> }) {
  const order = await getOrder((await params).order);
  const razorpay = order?.provider === "dummy" ? null : razorpayPayments();
  if (!order?.provider_order_id || (order.provider === "dummy" ? !testPayments() : order.provider !== razorpay?.id)) notFound();
  if (order.status === "paid") redirect(`/checkout/result/${order.id}?again=1`);
  return (
    <section className="band">
      <div className="wrap" style={{ maxWidth: 640 }}>
        <div className="formcard card testpay">
          {order.provider !== "razorpay" && <span className="chip red" style={{ justifySelf: "start" }}>Test payment</span>}
          <h1 style={{ fontSize: "clamp(32px,5vw,52px)" }}>{rupees(order.amount_inr)}</h1>
          {razorpay ? (
            <>
              <p className="formnote">{order.provider === "razorpay" ? "You pay in Razorpay's secure window. LMF never sees your card or bank details." : "Razorpay test mode. No money moves. Use Razorpay's test cards or test UPI only."}</p>
              <RazorpayButton
                keyId={razorpay.keyId} providerOrderId={order.provider_order_id} label={`Pay ${rupees(order.amount_inr)}`}
                email={order.email} phone={order.phone} confirm={confirmRazorpay.bind(null, order.id)}
              />
            </>
          ) : (
            <>
              <p className="formnote">No money moves. Choose what the payment company should report.</p>
              <form action={sendTestPayment.bind(null, order.id, "paid")}><button className="pill red block">Payment succeeds</button></form>
              <form action={sendTestPayment.bind(null, order.id, "pending")}><button className="pill block">Payment stays pending</button></form>
              <form action={sendTestPayment.bind(null, order.id, "failed")}><button className="pill block">Payment fails</button></form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
