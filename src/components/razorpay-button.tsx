"use client";
import Script from "next/script";
import { useState, useTransition } from "react";

type Success = { razorpay_payment_id: string; razorpay_signature: string };
type Options = {
  key: string; order_id: string; name: string; description: string; prefill: { email: string; contact: string }; theme: { color: string };
  handler: (r: Success) => void; modal: { ondismiss: () => void };
};
declare global {
  interface Window { Razorpay?: new (options: Options) => { open(): void } }
}
type Props = { keyId: string; providerOrderId: string; label: string; email: string; phone: string; confirm: (paymentId: string, signature: string) => Promise<void> };

/** Opens Razorpay's own payment window. Card and bank details never touch this site. */
export function RazorpayButton({ keyId, providerOrderId, label, email, phone, confirm }: Props) {
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const open = () => {
    setMessage("");
    new window.Razorpay!({
      key: keyId, order_id: providerOrderId, name: "LMF", description: "Online coaching", prefill: { email, contact: phone }, theme: { color: "#E2241F" },
      handler: (r) => start(() => confirm(r.razorpay_payment_id, r.razorpay_signature)),
      modal: { ondismiss: () => setMessage("You closed the payment window. If money has left your account, do not pay again: your plan starts once we have confirmation.") },
    }).open();
  };
  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" onReady={() => setReady(true)} onError={() => setMessage("The payment window could not load. Check your connection and reload the page. You have not been charged.")} />
      <button type="button" className="pill red block" disabled={!ready || pending} onClick={open}>{pending ? "Confirming your payment…" : label}</button>
      <p className="formnote" role="status">{message}</p>
    </>
  );
}
