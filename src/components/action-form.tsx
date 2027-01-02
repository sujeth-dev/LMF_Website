"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ActionState, PortalAction } from "@/lib/action-state";

export const toast = (detail: string) => window.dispatchEvent(new CustomEvent("lmf-toast", { detail }));

type Props = { action: PortalAction; children: React.ReactNode; className?: string; confirm?: string; label?: string };

/** A form that keeps what was typed if saving fails, and says what happened. */
export function ActionForm({ action, children, className, confirm, label }: Props) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [state, run, pending] = useActionState<ActionState, FormData>(async (previous, data) => {
    const result = await action(previous, data);
    // Said here and not in an effect: saving often redraws the page without this form.
    if (result?.ok) toast(result.message);
    if (result?.go) router.push(result.go);
    if (result?.ok && !result.link && !result.go) form.current?.reset();
    return result;
  }, null);
  return (
    <form
      ref={form} action={run} className={className} aria-label={label} aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        if (pending || (confirm && !window.confirm(confirm))) return;
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => run(data));
      }}
    >
      {children}
      {state && !state.ok && <p className="err" role="alert">{state.message}</p>}
      {state?.link && (
        <div className="linkout">
          <input className="inp" readOnly value={state.link} aria-label="Payment link" onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className="pill sm" onClick={() => navigator.clipboard.writeText(state.link!).then(() => toast("Link copied."))}>Copy</button>
          {state.share && <a className="pill sm" href={state.share} target="_blank" rel="noreferrer">WhatsApp</a>}
        </div>
      )}
    </form>
  );
}

/** Saves as soon as the switch changes. */
export function AutoSubmit({ children }: { children: React.ReactNode }) {
  return <span className="auto" onChange={(e) => (e.target as HTMLInputElement).form?.requestSubmit()}>{children}</span>;
}

/** Short confirmations. They stay in the frame, so they survive the row that caused them. */
export function Toasts() {
  const [text, setText] = useState("");
  useEffect(() => {
    let timer = 0;
    const show = (e: Event) => {
      setText((e as CustomEvent<string>).detail);
      clearTimeout(timer);
      timer = window.setTimeout(() => setText(""), 5000);
    };
    window.addEventListener("lmf-toast", show);
    return () => { clearTimeout(timer); window.removeEventListener("lmf-toast", show); };
  }, []);
  return <div className={`toast ${text ? "show" : ""}`} role="status">{text}</div>;
}
