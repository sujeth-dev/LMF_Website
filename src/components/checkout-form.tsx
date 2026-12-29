"use client";
import { useActionState, useEffect, useId, useRef } from "react";
import { checkout, type CheckoutState, type Details } from "@/lib/checkout-actions";
import { displayPhone, rupees } from "@/lib/format";

type Props = {
  planSlug: string;
  linkId: string | null;
  isMember: boolean;
  initial: CheckoutState;
  waiver: { version: string; title: string; body: string; label: string };
  termsVersion: string;
};

export function CheckoutForm({ planSlug, linkId, isMember, initial, waiver, termsVersion }: Props) {
  const [state, action, pending] = useActionState(checkout.bind(null, planSlug, linkId), initial);
  const uid = useId();
  const top = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    (form.current?.querySelector<HTMLElement>("[aria-invalid=true]") ?? top.current)?.focus();
  }, [state]);

  const err = (key: keyof NonNullable<CheckoutState["errors"]>) => {
    const message = state.errors?.[key];
    return {
      props: { "aria-invalid": message ? true : undefined, "aria-describedby": message ? `${uid}-${key}-error` : undefined },
      node: message && <span className="err" id={`${uid}-${key}-error`}>{message}</span>,
    };
  };
  const field = (key: keyof Details, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div className="fld">
      <label htmlFor={`${uid}-${key}`}>{label}</label>
      <input className="inp" id={`${uid}-${key}`} name={key} defaultValue={state.details[key] ?? ""} required {...props} {...err(key).props} />
      {err(key).node}
    </div>
  );
  const message = state.message && <p className="err" role="alert">{state.message}</p>;

  if (state.step === "details" || !state.quote) {
    return (
      <form className="formcard card" action={action} ref={form} noValidate key={JSON.stringify(state.details)}>
        <h2 ref={top} tabIndex={-1} style={{ fontSize: 26 }}>Your details</h2>
        {message}
        {isMember ? (
          <p className="formnote">Buying as {state.details.name}.</p>
        ) : (
          <>
            {field("name", "Full name", { autoComplete: "name", placeholder: "Your name" })}
            {field("email", "Email", { type: "email", autoComplete: "email", placeholder: "you@example.com" })}
            {field("phone", "Mobile number", { type: "tel", autoComplete: "tel", placeholder: "98765 43210" })}
            <p className="formnote">After you pay, you log in with this email, using Google or a code we send to it. Check it before you continue.</p>
          </>
        )}
        <button className="pill red block" name="intent" value="review" disabled={pending}>Continue</button>
      </form>
    );
  }

  const { quote, details } = state;
  return (
    <form className="formcard card" action={action} ref={form} noValidate>
      <h2 ref={top} tabIndex={-1} style={{ fontSize: 26 }}>Order summary</h2>
      {message}
      {(["name", "email", "phone"] as const).map((k) => <input key={k} type="hidden" name={k} value={details[k] ?? ""} />)}
      <input type="hidden" name="request_id" value={state.requestId ?? ""} />
      <input type="hidden" name="shown_amount" value={quote.amount} />
      <input type="hidden" name="waiver_version" value={waiver.version} />
      <input type="hidden" name="terms_version" value={termsVersion} />
      <p className="formnote">
        {details.name}<br />{details.email}<br />{displayPhone(details.phone ?? "")}
        {!isMember && <><br /><button className="linkbtn" name="intent" value="edit" formNoValidate>Change details</button></>}
      </p>
      <div className="fld">
        <label htmlFor={`${uid}-code`}>Discount code (optional)</label>
        <div className="withbtn">
          <input className="inp" id={`${uid}-code`} name="code" key={state.requestId} defaultValue={state.code ?? ""} autoComplete="off" autoCapitalize="characters" maxLength={30} {...err("code").props} />
          <button className="pill" name="intent" value="review" disabled={pending}>Apply</button>
        </div>
        {err("code").node}
      </div>
      <dl className="sum">
        <div><dt>Plan price</dt><dd>{rupees(quote.list)}</dd></div>
        {quote.discount > 0 && <div><dt>Discount ({state.code})</dt><dd>−{rupees(quote.discount)}</dd></div>}
        <div className="total"><dt>Total</dt><dd>{rupees(quote.amount)}</dd></div>
      </dl>
      <div className="waiver">
        <h4>{waiver.title}</h4>
        {waiver.body.split("\n\n").map((p) => <p key={p}>{p}</p>)}
      </div>
      <div className="fld">
        <div className="check">
          {/* The form is redrawn after each reply, which would wipe a tick made while waiting. */}
          <input type="checkbox" id={`${uid}-accept`} name="accept" value="yes" disabled={pending} {...err("accept").props} />
          <span><label htmlFor={`${uid}-accept`}>{waiver.label}</label>{" "}<a href="/terms" target="_blank" rel="noopener">Read the Terms &amp; Conditions</a></span>
        </div>
        {err("accept").node}
      </div>
      <button className="pill red block" name="intent" value="pay" disabled={pending}>{pending ? "Please wait" : `Pay ${rupees(quote.amount)}`}</button>
    </form>
  );
}
