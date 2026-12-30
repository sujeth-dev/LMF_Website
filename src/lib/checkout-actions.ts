"use server";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getViewer } from "./auth";
import { getCheckout, getLink, getOrder, getSellablePlan } from "./checkout";
import { clientHash } from "./client-hash";
import { leadSchema } from "./leads";
import { applyPaymentEvent, razorpayPayments, testPayments } from "./payments";

const detailsSchema = z.object({
  name: leadSchema.shape.name,
  email: z.email("Enter your email address.").max(254).transform((v) => v.toLowerCase()),
  phone: leadSchema.shape.phone,
});
export type Details = { name: string; email: string; phone: string };
export type CheckoutState = {
  step: "details" | "review";
  details: Partial<Details>;
  errors?: Partial<Record<keyof Details | "code" | "accept", string>>;
  message?: string;
  quote?: { list: number; discount: number; amount: number };
  code?: string;
  requestId?: string;
};

const messages: Record<string, string> = {
  plan: "This plan is not on sale right now.",
  waiver: "The terms changed while you were here. Please read and accept them again.",
  limited: "Too many tries. Please wait an hour, or call us.",
  details: "Please check your details.",
};
const failed = "Something went wrong on our side. You have not been charged. Please try again.";

/** Both steps of checkout. Prices, codes and acceptance are all decided here and in the database. */
export async function checkout(planSlug: string, linkId: string | null, previous: CheckoutState, form: FormData): Promise<CheckoutState> {
  const text = (name: string) => String(form.get(name) ?? "").trim();
  const viewer = await getViewer();
  const member = viewer?.role === "client" && viewer.email && viewer.phone ? viewer : null;
  const typed = member
    ? { name: member.name, email: member.email!, phone: member.phone! }
    : { name: text("name"), email: text("email"), phone: text("phone") };
  if (text("intent") === "edit") return { step: "details", details: typed };

  const parsed = detailsSchema.safeParse(typed);
  if (!parsed.success) {
    const errors: CheckoutState["errors"] = {};
    for (const issue of parsed.error.issues) errors[issue.path[0] as keyof Details] ??= issue.message;
    return { step: "details", details: typed, errors };
  }
  const details = parsed.data;
  const setup = await getCheckout();
  if (!setup) return { step: "details", details, message: "Online payment is not open yet. Please call us." };
  const { db, provider, waiver, terms } = setup;

  const hash = await clientHash();
  const code = text("code").toUpperCase();
  const quote = async (c: string) =>
    (await db.rpc("quote_checkout", { p_plan_slug: planSlug, p_code: c || null, p_phone: details.phone, p_provider: provider.id, p_client_hash: hash })).data;
  let price = await quote(code);
  const review: CheckoutState = { step: "review", details, code, requestId: randomUUID() };
  if (price?.error === "code") {
    price = await quote("");
    return { ...review, code: "", quote: price?.error ? undefined : price, errors: { code: `${code.slice(0, 30)} is not a valid code for this order.` } };
  }
  if (!price || price.error) return { step: "details", details, message: messages[price?.error] ?? failed };
  review.quote = price;
  if (text("intent") !== "pay") return review;

  if (text("accept") !== "yes") return { ...review, errors: { accept: "Tick the box to continue. You cannot pay without it." } };
  // Never charge an amount the buyer has not seen.
  if (text("shown_amount") !== String(price.amount)) return { ...review, message: "The price was updated. Please check it before you pay." };
  if (text("waiver_version") !== waiver.version || text("terms_version") !== terms.version) return { ...review, message: messages.waiver };

  const plan = linkId ? await getSellablePlan(planSlug) : null;
  const link = linkId && plan ? await getLink(linkId, plan.id) : null;
  if (linkId && !link) return { ...review, message: "This payment link has expired. Please ask LMF for a new one." };
  const requestId = z.uuid().safeParse(text("request_id"));
  const { data: order, error } = await db.rpc("create_checkout_order", {
    p_request_id: requestId.success ? requestId.data : review.requestId,
    p_plan_slug: planSlug,
    p_name: details.name,
    p_email: details.email,
    p_phone: details.phone,
    p_code: code || null,
    p_accepted: true,
    p_waiver_version: text("waiver_version"),
    p_terms_version: text("terms_version"),
    p_provider: provider.id,
    p_client_hash: hash,
    p_user_id: member?.id ?? link?.client_id ?? null,
  });
  if (error || order?.error) {
    if (error) console.error("create_checkout_order failed", error.code);
    return { ...review, message: messages[order?.error] ?? failed };
  }
  try {
    const { providerOrderId } = await provider.createOrder({ id: order.order_id, amountInr: order.amount });
    const saved = await db.rpc("set_provider_order", { p_order_id: order.order_id, p_provider_order_id: providerOrderId });
    if (saved.error) throw saved.error;
  } catch (e) {
    console.error("could not start the payment", e);
    return { ...review, message: failed };
  }
  redirect(`/checkout/pay/${order.order_id}`);
}

/** The three buttons on the test payment page. */
export async function sendTestPayment(orderId: string, type: "paid" | "failed" | "pending") {
  const payments = testPayments();
  const order = payments && (await getOrder(orderId));
  if (!order?.provider_order_id || order.provider !== "dummy" || !["paid", "failed", "pending"].includes(type)) redirect("/programs");
  // A paid order stays paid, so the page says why the button changed nothing.
  if (order.status === "paid") redirect(`/checkout/result/${order.id}?again=1`);
  const setup = await getCheckout();
  // A pending payment settles under its own number; anything else is a new attempt.
  const { data: due } = await setup!.db.from("payments").select("provider_payment_id").eq("order_id", order.id).eq("status", "due").limit(1).maybeSingle();
  await payments!.sendEvent({
    type,
    providerOrderId: order.provider_order_id,
    providerPaymentId: due?.provider_payment_id ?? `dummy_pay_${randomUUID()}`,
    amountInr: order.amount_inr,
  });
  redirect(`/checkout/result/${order.id}`);
}

/**
 * After Razorpay's window reports success. The browser's word is not enough: the
 * signature is checked, then Razorpay itself is asked. If that fails the order
 * stays pending and the webhook settles it.
 */
export async function confirmRazorpay(orderId: string, paymentId: string, signature: string) {
  const order = await getOrder(String(orderId));
  if (!order) redirect("/programs");
  const razorpay = razorpayPayments();
  if (razorpay && order.provider === razorpay.id && order.provider_order_id && razorpay.verifyReturn(order.provider_order_id, String(paymentId), String(signature))) {
    try {
      const event = await razorpay.fetchPayment(paymentId);
      if (event?.providerOrderId === order.provider_order_id) await applyPaymentEvent(razorpay.id, event);
    } catch (e) {
      console.error("could not confirm the payment yet", e instanceof Error ? e.message : "unknown");
    }
  }
  redirect(`/checkout/result/${order.id}`);
}
