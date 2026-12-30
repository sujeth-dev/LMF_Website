"use client";
import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useId, useRef } from "react";
import { onlinePrograms, programBySlug } from "@/content/programs";
import { submitLead } from "@/lib/lead-action";
import type { LeadField, LeadState } from "@/lib/leads";

type Props = {
  variant: "visit" | "enquiry" | "coach" | "chat";
  branches: { slug: string; name: string }[];
  phone?: { href: string; label: string };
};

const copy = {
  visit: { title: "Book a visit", button: "Request a visit", consent: "LMF can call or WhatsApp me about this visit.", done: "Visit requested." },
  enquiry: { title: "Send an enquiry", button: "Send enquiry", consent: "LMF can call or WhatsApp me about this enquiry.", done: "Enquiry sent." },
  chat: { title: "Send an enquiry", button: "Send enquiry", consent: "LMF can call or WhatsApp me about this enquiry.", done: "Enquiry sent." },
  coach: { title: "Request a call", button: "Request a call", consent: "LMF can call or WhatsApp me about online coaching.", done: "Request sent." },
};
const visitGoals = ["Build strength", "Lose fat", "Build muscle", "Get fit for a sport"];
const idle: LeadState = { status: "idle" };

export function LeadForm({ variant, branches, phone }: Props) {
  const [state, action, pending] = useActionState(submitLead, idle);
  const asked = programBySlug(useSearchParams().get("program"))?.slug ?? "";
  const uid = useId();
  const done = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const requestId = useRef<HTMLInputElement>(null);
  const t = copy[variant];
  const general = variant === "enquiry" || variant === "chat";

  // One id per form opened, so a double click or a retry saves a single lead.
  useEffect(() => {
    if (requestId.current && !requestId.current.value) requestId.current.value = crypto.randomUUID();
  });
  useEffect(() => {
    if (state.status === "saved") done.current?.focus();
    if (state.status === "invalid") form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  if (state.status === "saved") {
    return (
      <div className="formcard card saved" ref={done} tabIndex={-1} role="status">
        <h3>{t.done}</h3>
        <p className="formnote">Thank you. Someone from LMF will contact you on the number you gave.</p>
      </div>
    );
  }

  const v = state.values ?? {};
  const bind = (name: LeadField) => ({
    id: `${uid}-${name}`,
    name,
    defaultValue: v[name] ?? "",
    "aria-invalid": state.errors?.[name] ? true : undefined,
    "aria-describedby": state.errors?.[name] ? `${uid}-${name}-error` : undefined,
  });
  const error = (name: LeadField) =>
    state.errors?.[name] && <span className="err" id={`${uid}-${name}-error`}>{state.errors[name]}</span>;
  const choice = (name: LeadField, legend: string, options: { value: string; label: string }[]) => (
    <fieldset className="fld" role="radiogroup" tabIndex={-1} aria-labelledby={`${uid}-${name}-legend`}
      aria-invalid={state.errors?.[name] ? true : undefined} aria-describedby={state.errors?.[name] ? `${uid}-${name}-error` : undefined}>
      <legend className="lb" id={`${uid}-${name}-legend`}>{legend}</legend>
      <div className="seg">
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} value={o.value} defaultChecked={v[name] === o.value} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {error(name)}
    </fieldset>
  );
  // Nothing is picked in advance, so LMF never gets an answer the visitor did not give.
  const mustPick = variant === "visit" && branches.length > 1 ? "branch_slug" : variant === "enquiry" ? "interest" : "";
  const plain = (list: string[]) => list.map((x) => ({ value: x, label: x }));

  return (
    // The key refills fields with what was typed after a failed attempt.
    <form className="formcard card" action={action} ref={form} noValidate key={`${asked}-${JSON.stringify(v)}`}>
      <h3>{t.title}</h3>
      <input type="hidden" name="request_id" ref={requestId} defaultValue={v.request_id ?? ""} />
      <input type="hidden" name="source" value={variant === "coach" ? "coach_first" : variant === "chat" ? "chat" : "form"} />
      {!general && <input type="hidden" name="interest" value={variant === "visit" ? "gym" : "online"} />}
      {mustPick && <input type="hidden" name="must_pick" value={mustPick} />}
      <div className="hp" aria-hidden="true">
        <label>Company<input name="company" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="row2">
        <div className="fld">
          <label htmlFor={`${uid}-name`}>Full name</label>
          <input className="inp" {...bind("name")} autoComplete="name" placeholder="Your name" required />
          {error("name")}
        </div>
        <div className="fld">
          <label htmlFor={`${uid}-phone`}>Mobile number</label>
          <input className="inp" {...bind("phone")} type="tel" autoComplete="tel" placeholder="98765 43210" required />
          {error("phone")}
        </div>
      </div>
      {variant !== "visit" && (
        <div className="fld">
          <label htmlFor={`${uid}-email`}>Email (optional)</label>
          <input className="inp" {...bind("email")} type="email" autoComplete="email" placeholder="you@example.com" />
          {error("email")}
        </div>
      )}
      {general && choice("interest", "I am interested in", [{ value: "gym", label: "Gym training" }, { value: "online", label: "Online coaching" }])}
      {variant === "visit" && branches.length > 1 && choice("branch_slug", "Branch", branches.map((b) => ({ value: b.slug, label: b.name })))}
      {variant === "visit" && (
        <div className="fld">
          <label htmlFor={`${uid}-goal`}>Your goal</label>
          <select className="inp" {...bind("goal")} defaultValue={v.goal ?? ""}>
            <option value="">Not sure yet</option>
            {visitGoals.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
      )}
      {variant === "coach" && (
        <div className="fld">
          <label htmlFor={`${uid}-program_slug`}>Program</label>
          <select className="inp" {...bind("program_slug")} defaultValue={v.program_slug ?? asked}>
            <option value="">Not sure yet</option>
            {onlinePrograms.map((p) => <option key={p.slug} value={p.slug}>{p.name}: {p.goal.toLowerCase()}</option>)}
          </select>
        </div>
      )}
      {!general && choice("preferred_time", variant === "visit" ? "Best time to visit (optional)" : "Best time to call (optional)", plain(["Morning", "Afternoon", "Evening"]))}
      {general && (
        <div className="fld">
          <label htmlFor={`${uid}-message`}>Your question (optional)</label>
          <textarea className="inp" {...bind("message")} maxLength={1000} />
          {error("message")}
        </div>
      )}
      <div className="fld">
        <label className="check">
          <input type="checkbox" name="consent" value="yes" defaultChecked={v.consent === "yes"} aria-invalid={state.errors?.consent ? true : undefined} aria-describedby={state.errors?.consent ? `${uid}-consent-error` : undefined} />
          {t.consent}
        </label>
        {error("consent")}
      </div>
      {(state.status === "error" || state.status === "limited") && (
        <p className="err" role="alert">
          <span>
            {state.status === "limited" ? "We already have a few requests from you. " : "We could not send this. "}
            {phone && <>Please call <a href={phone.href}>{phone.label}</a>.</>}
          </span>
        </p>
      )}
      <button className="pill red block" type="submit" disabled={pending}>{pending ? "Sending" : t.button}</button>
    </form>
  );
}
