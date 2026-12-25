"use client";
import { useActionState, useEffect, useRef } from "react";
import { choices, healthConsent, type ProfileField, type ProfileState } from "@/lib/profile";
import { saveProfile } from "@/lib/profile-action";

export function ProfileForm({ saved }: { saved?: Record<string, string> }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.errors) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  const bind = (name: ProfileField) => ({
    id: name,
    name,
    "aria-invalid": state.errors?.[name] ? true : undefined,
    "aria-describedby": state.errors?.[name] ? `${name}-error` : undefined,
  });
  const error = (name: ProfileField) => state.errors?.[name] && <span className="err" id={`${name}-error`}>{state.errors[name]}</span>;
  const value = (name: ProfileField) => state.values?.[name] ?? saved?.[name] ?? "";
  const input = (name: ProfileField, label: string, placeholder: string) => (
    <div className="fld">
      <label htmlFor={name}>{label}</label>
      <input className="inp" {...bind(name)} inputMode="decimal" defaultValue={value(name)} placeholder={placeholder} />
      {error(name)}
    </div>
  );
  const select = (name: keyof typeof choices, label: string) => (
    <div className="fld">
      <label htmlFor={name}>{label}</label>
      <select className="inp" {...bind(name)} defaultValue={value(name)}>
        <option value="" disabled>Choose</option>
        {Object.entries(choices[name]).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      {error(name)}
    </div>
  );
  const area = (name: ProfileField, label: string, placeholder: string) => (
    <div className="fld">
      <label htmlFor={name}>{label}</label>
      <textarea className="inp" {...bind(name)} defaultValue={value(name)} placeholder={placeholder} />
      {error(name)}
    </div>
  );
  return (
    <form className="formcard card" action={action} ref={form} noValidate key={JSON.stringify(state.values)}>
      {saved && <input type="hidden" name="from" value="profile" />}
      {state.message && <p className="err" role="alert">{state.message}</p>}
      <div className="row2">{input("age", "Age", "Years")}{select("gender", "Gender")}</div>
      <div className="row2">{input("height_cm", "Height (cm)", "170")}{input("weight_kg", saved ? "Starting weight (kg)" : "Weight (kg)", "72.5")}</div>
      <div className="row2">{select("goal", "Main goal")}{select("experience", "Training experience")}</div>
      <div className="row2">{select("training_place", "Where will you train?")}{select("preferred_time", "Preferred workout time")}</div>
      {area("equipment", "Equipment you can use", "For example: dumbbells to 20 kg and a bench. Write None if you have none.")}
      {area("injuries", "Injuries or health conditions", "Anything your trainer should know. Write None if you have none.")}
      <div className="fld">
        <label className="check"><input type="checkbox" {...bind("health_consent")} value="yes" defaultChecked={value("health_consent") === "yes"} />{healthConsent.text}</label>
        {error("health_consent")}
      </div>
      <button className="pill red block" disabled={pending}>{pending ? "Saving" : saved ? "Save details" : "Save and continue"}</button>
    </form>
  );
}
