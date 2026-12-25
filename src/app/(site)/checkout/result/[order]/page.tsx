import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TalkLine } from "@/components/lead-section";
import { getViewer } from "@/lib/auth";
import { getOrder } from "@/lib/checkout";
import { maskEmail } from "@/lib/format";

export const metadata: Metadata = { title: "Your order" };

export default async function OrderResult({ params }: { params: Promise<{ order: string }> }) {
  const [order, viewer] = await Promise.all([getOrder((await params).order), getViewer()]);
  if (!order) notFound();
  const own = viewer !== null && viewer.id === order.user_id;
  return (
    <header className="phero">
      <div className="wrap">
        {order.status === "paid" ? (
          <>
            <h1>You&apos;re<br />in<i>.</i></h1>
            <p className="lead">Payment received. Your plan is ready.</p>
            {own ? (
              <div className="ctas"><Link className="pill red" href="/member/membership">See your membership</Link></div>
            ) : (
              <>
                <p className="sub">Log in with Google as {maskEmail(order.email)}, or with a code sent to the number ending {order.phone.slice(-4)}. Other logins will not find this plan.</p>
                <div className="ctas"><Link className="pill red" href="/login">Log in</Link></div>
              </>
            )}
          </>
        ) : order.status === "failed" ? (
          <>
            <h1>Payment<br />failed<i>.</i></h1>
            <p className="lead">Your plan has not started.</p>
            <p className="sub">You can try again with the same order. You do not need to fill anything in again.</p>
            <div className="ctas"><Link className="pill red" href={`/checkout/pay/${order.id}`}>Try again</Link></div>
          </>
        ) : (
          <>
            <h1>Payment<br />pending<i>.</i></h1>
            <p className="lead">We have not had confirmation yet.</p>
            <p className="sub">Some payments take a few minutes. Your plan starts as soon as it is confirmed. Please do not pay twice.</p>
            <div className="ctas">
              <a className="pill red" href={`/checkout/result/${order.id}`}>Check again</a>
              <Link className="pill" href={`/checkout/pay/${order.id}`}>Back to payment</Link>
            </div>
          </>
        )}
        <TalkLine />
      </div>
    </header>
  );
}
