"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import "@/styles/chat.css";
import { displayPhone, whatsappUrl } from "@/lib/format";
import { LeadForm } from "./lead-form";

type ButtonName = "plans" | "enquire" | "renew" | "whatsapp" | "call" | "login";
type Entry = { from: "you" | "lmf"; text: string; buttons?: ButtonName[]; whatsapp?: string };
type Props = { role: "visitor" | "client" | "trainer" | "admin"; phone?: string; whatsapp?: string };

const start = {
  visitor: { hello: "Hi, I'm SIMBA! Ask me about LMF's plans, prices, timings or how to join.", ask: ["Which plan is good for fat loss?", "What are your timings?", "How do I join?"] },
  client: { hello: "Hi, I'm SIMBA! Ask me about your plan, your progress or renewing.", ask: ["How many days left?", "How much have I lost?", "How do I renew?"] },
  trainer: { hello: "Hi, I'm SIMBA! Ask me about your clients.", ask: ["Today's summary", "Who's due for an update?", "Whose plan ends this week?"] },
  admin: { hello: "Hi, I'm SIMBA! Ask me about clients, payments or trainers.", ask: ["Today's summary", "Pending payments?", "Who needs a trainer?"] },
};
const failed = "SIMBA is not available right now. The LMF team can still help you.";

export function Chat({ role, phone, whatsapp }: Props) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(false);
  const session = useRef<string>(undefined);
  const input = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const contact: ButtonName[] = role === "visitor" ? ["enquire", "whatsapp", "call"] : role === "client" ? ["whatsapp", "call"] : [];

  useEffect(() => { if (open && !form) input.current?.focus(); }, [open, form]);
  useEffect(() => { log.current?.scrollTo(0, log.current.scrollHeight); }, [entries, form]);
  // On phones the button steps aside while the visitor reads down the page, and is back on the way up.
  const [away, setAway] = useState(false);
  useEffect(() => {
    let last = scrollY;
    const onScroll = () => {
      const y = scrollY;
      if (Math.abs(y - last) < 12) return;
      setAway(y > last && y > 120);
      last = y;
    };
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);
  const close = () => { setOpen(false); opener.current?.focus(); };

  async function send(message: string) {
    if (busy || !message.trim()) return;
    setBusy(true);
    setEntries((all) => [...all, { from: "you", text: message.trim() }, { from: "lmf", text: "" }]);
    let reply: Entry = { from: "lmf", text: "" };
    const show = (change: Partial<Entry>) => {
      reply = { ...reply, ...change };
      setEntries((all) => [...all.slice(0, -1), reply]);
    };
    let finished = false;
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message, session: session.current }) });
      if (!res.ok || !res.body) throw new Error();
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = (rest + value).split("\n");
        rest = lines.pop()!;
        for (const line of lines) {
          const part = JSON.parse(line);
          if (part.text) show({ text: reply.text + part.text });
          if (part.done) { finished = true; session.current = part.session; show({ buttons: part.buttons, whatsapp: part.whatsapp }); }
        }
      }
      if (!finished) throw new Error();
    } catch {
      show({ text: reply.text ? `${reply.text}\n${failed}` : failed, buttons: contact });
    }
    setBusy(false);
  }

  const button = (name: ButtonName, entry: Entry) => {
    const wa = whatsappUrl(entry.whatsapp ?? whatsapp, "Hi LMF, I have a question.");
    switch (name) {
      case "plans": return <Link key={name} className="pill sm" href="/programs">View plans</Link>;
      case "login": return <Link key={name} className="pill sm" href="/login">Log in</Link>;
      case "renew": return <Link key={name} className="pill sm" href="/member/membership">Renew</Link>;
      case "enquire": return <button key={name} type="button" className="pill sm" onClick={() => setForm(true)}>Enquire</button>;
      case "whatsapp": return wa && <a key={name} className="pill sm" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>;
      case "call": return phone && <a key={name} className="pill sm" href={`tel:${phone}`}>Call {displayPhone(phone)}</a>;
    }
  };

  // Nothing may sit on top of the waiver or the pay button.
  if (path.startsWith("/checkout")) return null;
  return (
    <div className="chat" onKeyDown={(e) => { if (e.key === "Escape" && open) close(); }}>
      <button ref={opener} type="button" className={`chatbtn${away && !open ? " away" : ""}`} aria-expanded={open} aria-controls="lmf-chat" onClick={() => (open ? close() : setOpen(true))}>
        <img src={`/brand/icons/white/${open ? "close" : "message"}.svg`} alt="" width="22" height="22" /><span>{open ? "Close" : "Ask SIMBA"}</span>
      </button>
      <section id="lmf-chat" className="chatbox" aria-label="SIMBA, LMF's AI assistant" hidden={!open}>
        <header>
          <img src="/brand/logos/lmf-symbol-red.svg" alt="" width="34" height="34" />
          <div><b>SIMBA</b><span>LMF&apos;s AI assistant. Please don&apos;t share health details.</span></div>
          <button type="button" aria-label="Close chat" onClick={close}><img src="/brand/icons/white/close.svg" alt="" width="20" height="20" /></button>
        </header>
        {form ? (
          <div className="chatform">
            <button type="button" className="linkbtn" onClick={() => setForm(false)}>← Back to chat</button>
            <LeadForm variant="chat" branches={[]} phone={phone ? { href: `tel:${phone}`, label: displayPhone(phone) } : undefined} />
          </div>
        ) : (
          <>
            <div className="chatlog" ref={log} role="log" aria-label="Conversation" aria-busy={busy} tabIndex={0}>
              <p className="msg">{start[role].hello}</p>
              {!entries.length && <div className="chatacts">{start[role].ask.map((q) => <button key={q} type="button" className="pill sm" onClick={() => send(q)}>{q}</button>)}</div>}
              {entries.map((e, i) => (
                <div key={i} className={e.from === "you" ? "mine" : undefined}>
                  <p className="msg"><span className="sr">{e.from === "you" ? "You: " : "SIMBA: "}</span>{e.text || "…"}</p>
                  {e.buttons && e.buttons.length > 0 && <div className="chatacts">{e.buttons.map((b) => button(b, e))}</div>}
                </div>
              ))}
            </div>
            <form className="chatask" onSubmit={(e) => {
              e.preventDefault();
              if (busy || !input.current) return;
              void send(input.current.value);
              input.current.value = "";
            }}>
              <input ref={input} className="inp" aria-label="Ask SIMBA a question" placeholder="Ask a question" maxLength={500} autoComplete="off" required />
              <button className="pill red sm" type="submit" disabled={busy}>Send</button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
