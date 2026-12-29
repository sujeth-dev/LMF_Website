"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { codeLogin, type LoginState } from "@/lib/auth-actions";
import { displayPhone } from "@/lib/format";
import { GoogleIcon } from "./artwork";

function CodeInput({ invalid }: { invalid: boolean }) {
  const [code, setCode] = useState("");
  return (
    <div className="otpbox">
      <input
        id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus
        value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        aria-invalid={invalid || undefined} aria-describedby={invalid ? "login-error" : undefined}
      />
      <div className="otp" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map((i) => <span key={i}>{code[i] ?? ""}</span>)}</div>
    </div>
  );
}

export function LoginForm({ notice, phone }: { notice?: string; phone: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(codeLogin, { step: "start" });
  const error = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (state.error) error.current?.focus();
  }, [state]);
  const message = state.error && <p className="err" id="login-error" ref={error} tabIndex={-1} role="alert">{state.error}</p>;

  if (state.step === "code") {
    const sent = state.to!;
    return (
      <form action={action} className="lbox" style={{ minHeight: 0, padding: 0 }} noValidate>
        <div className="lsteps" aria-hidden="true"><i className="on" /><i className="on" /></div>
        <div>
          <p className="stepn">Step 2 of 2</p>
          <h1 style={{ marginTop: 8 }}>Enter the code.</h1>
          <p style={{ marginTop: 8 }}>If <b style={{ color: "var(--white)" }}>{sent.includes("@") ? sent : displayPhone(sent)}</b> has an account with us, {sent.includes("@") ? "an email is on its way. Type the code from it here, or press the link in it, on this device." : "a code is on its way."}</p>
        </div>
        <input type="hidden" name="to" value={sent} />
        <div className="fld"><label htmlFor="code">6-digit code</label><CodeInput invalid={!!state.error} /></div>
        {message}
        <div className="lact"><button className="pill red block" name="intent" value="verify" disabled={pending}>Verify and log in</button></div>
        <p className="small">
          Nothing after a minute? {sent.includes("@") && "Look in your spam folder. "}You can ask once a minute. <button className="linkbtn" name="intent" value="send" disabled={pending}>Send again</button>{" · "}
          <button className="linkbtn" name="intent" value="back">Change it</button>
        </p>
      </form>
    );
  }
  return (
    <form action={action} className="lbox" style={{ minHeight: 0, padding: 0 }} noValidate>
      <div className="lsteps" aria-hidden="true"><i className="on" /><i /></div>
      <div><h1>Log in.</h1><p style={{ marginTop: 8 }}>One login for members, trainers and LMF staff. It opens your own portal.</p></div>
      {notice && <p className="err" role="alert">{notice}</p>}
      {/* A plain link: the visit goes to Google and must not be prefetched. */}
      <a className="pill block google" href="/auth/google"><GoogleIcon />Continue with Google</a>
      <div className="or">or</div>
      <div className="fld">
        <label htmlFor="to">{phone ? "Email or mobile number" : "Email"}</label>
        <input className="inp" id="to" name="to" type={phone ? "text" : "email"} autoComplete={phone ? "username" : "email"} autoCapitalize="none" spellCheck={false} placeholder="you@example.com" key={state.to} defaultValue={state.to} aria-invalid={state.error ? true : undefined} aria-describedby={state.error ? "login-error" : undefined} />
      </div>
      <p className="small" style={{ textAlign: "left" }}><b>Members:</b> use the email{phone && " or number"} you gave when you paid.<br /><b>Trainers and staff:</b> use the one LMF added for you.</p>
      {message}
      <div className="lact"><button className="pill red block" name="intent" value="send" disabled={pending}>{pending ? "Sending" : phone ? "Send code" : "Email me a login code"}</button></div>
    </form>
  );
}
