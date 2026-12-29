import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TalkLine } from "@/components/lead-section";
import { getViewer } from "@/lib/auth";
import { getOrder, orderLogin } from "@/lib/checkout";
import { phoneLoginOpen } from "@/lib/env";
import { maskEmail } from "@/lib/format";
import { testPayments } from "@/lib/payments";

export const metadata: Metadata = { title: "Your order" };

export default async function OrderResult({ params, searchParams }: { params: Promise<{ order: string }>; searchParams: Promise<{ again?: string }> }) {
  const [order, viewer] = await Promise.all([getOrder((await params).order), getViewer()]);
  if (!order) notFound();
  const again = (await searchParams).again && testPayments();
  const login = await orderLogin(order);
  const own = viewer !== null && viewer.id === order.user_id;
  return (
    <header className="phero">
      <div className="wrap">
        {order.status === "paid" ? (
          <>
            <h1>You&apos;re<br />in<i>.</i></h1>
            <p className="lead">Payment received. Your plan is ready.</p>
            {again && <p className="formnote" role="note">This order was already paid, so the test buttons no longer change it. To see a failed or pending payment, <Link href="/online-coaching#plans">start a new order</Link>.</p>}
            {own ? (
              <div className="ctas"><Link className="pill red" href="/member/membership">See your membership</Link></div>
            ) : (
              <>
                <p className="sub">Log in as {maskEmail(login.email)}, with Google or a code we email you{phoneLoginOpen() && `, or with a code sent to the number ending ${login.phone.slice(-4)}`}. Other logins will not find this plan.</p>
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
