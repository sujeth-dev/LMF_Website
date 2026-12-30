"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "./action-form";

export type Lift = { name: string; first: number; best: number };
export type ShareData = {
  name: string; program: string;
  week?: { range: string; done: number; planned: number; days: { name: string; plates: number; done: boolean; rest: boolean }[] };
  lifts: Lift[];
  plan?: { days: { name: string; title: string }[] };
  journey?: { workouts: number; weeks: number; weight?: string };
};
export type CardKind = "week" | "best" | "plan" | "journey";
type Look = { kind: CardKind; lift: string; tall: boolean; name: boolean; weight: boolean; photo: ImageBitmap | null };

const titles: Record<CardKind, string> = { week: "This week", best: "Best lift", plan: "My plan", journey: "My progress" };
const [white, black, red, steel, graphite] = ["#F4F5F6", "#0B0B0C", "#D9201B", "#B4BAC0", "#353839"];
const W = 1080;

/** Pictures the member can post. Drawn on their own phone: nothing, not even their photo, is sent to LMF. */
export function ShareCards({ data, first, firstLift }: { data: ShareData; first?: string; firstLift?: string }) {
  const kinds = (Object.keys(titles) as CardKind[]).filter((k) => (k === "best" ? data.lifts.length : data[k]));
  const [look, setLook] = useState<Look>({
    kind: kinds.find((k) => k === first) ?? kinds[0], lift: data.lifts.find((l) => l.name === firstLift)?.name ?? data.lifts[0]?.name ?? "",
    tall: true, name: true, weight: false, photo: null,
  });
  const set = (change: Partial<Look>) => setLook((l) => ({ ...l, ...change }));
  const canvas = useRef<HTMLCanvasElement>(null);
  const [art, setArt] = useState<Art | null>(null);
  useEffect(() => { loadArt().then(setArt, () => toast("The card could not load. Reload the page.")); }, []);
  useEffect(() => { if (art && canvas.current) draw(canvas.current, art, data, look); }, [art, data, look]);

  const file = async () => {
    const blob = await new Promise<Blob | null>((done) => canvas.current!.toBlob(done, "image/png"));
    return blob && new File([blob], `lmf-${look.kind}.png`, { type: "image/png" });
  };
  const download = async () => {
    const f = await file();
    if (!f) return toast("The picture could not be made. Please try again.");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    toast("Picture saved.");
  };
  const send = async () => {
    const f = await file();
    if (!f || !navigator.canShare?.({ files: [f] })) return download(); // Most laptops cannot share a file.
    await navigator.share({ files: [f] }).catch((e: Error) => { if (e.name !== "AbortError") return download(); });
  };
  const addPhoto = async (input: HTMLInputElement) => {
    const f = input.files?.[0];
    if (!f) return;
    try { set({ photo: await createImageBitmap(f) }); } catch { input.value = ""; toast("This photo could not be opened. Try a JPG or PNG."); }
  };
  const choice = (label: string, items: { text: string; on: boolean; pick: () => void }[]) => (
    <fieldset><legend>{label}</legend><div className="pick">{items.map((i) => <button key={i.text} type="button" aria-pressed={i.on} onClick={i.pick}>{i.text}</button>)}</div></fieldset>
  );
  return (
    <div className="shr">
      <canvas ref={canvas} width={W} height={look.tall ? 1920 : 1350} role="img" aria-label={describe(data, look)} data-ready={!!art} />
      <div className="opts">
        {choice("Card", kinds.map((k) => ({ text: titles[k], on: look.kind === k, pick: () => set({ kind: k }) })))}
        {look.kind === "best" && data.lifts.length > 1 && (
          <div className="fld"><label htmlFor="lift">Exercise</label><select className="inp" id="lift" value={look.lift} onChange={(e) => set({ lift: e.target.value })}>{data.lifts.map((l) => <option key={l.name}>{l.name}</option>)}</select></div>
        )}
        {choice("Size", [{ text: "Story", on: look.tall, pick: () => set({ tall: true }) }, { text: "Post", on: !look.tall, pick: () => set({ tall: false }) }])}
        <div className="fld">
          <label htmlFor="bg">Your photo behind it (optional)</label>
          <input className="inp file" id="bg" type="file" accept="image/*" onChange={(e) => addPhoto(e.currentTarget)} />
          <p className="note2">The photo stays on your device. LMF never receives it.{look.photo && <> <button type="button" className="linkbtn" onClick={() => set({ photo: null })}>Remove photo</button></>}</p>
        </div>
        <div>
          <label className="check"><input type="checkbox" checked={look.name} onChange={(e) => set({ name: e.target.checked })} />Show my first name</label>
          {look.kind === "journey" && data.journey?.weight && <label className="check"><input type="checkbox" checked={look.weight} onChange={(e) => set({ weight: e.target.checked })} />Show my weight change</label>}
        </div>
        <div className="wkacts"><button type="button" className="pill red" disabled={!art} onClick={send}>Share</button><button type="button" className="pill" disabled={!art} onClick={download}>Save picture</button></div>
      </div>
    </div>
  );
}

const describe = (d: ShareData, { kind, lift }: Look) => {
  const l = d.lifts.find((x) => x.name === lift);
  return `Card preview. ${{ week: `${d.week?.done} workouts done, ${d.week?.range}`, best: `${l?.name}, ${l?.best} kg`, plan: `My plan: ${d.plan?.days.map((x) => `${x.name} ${x.title}`).join(", ")}`, journey: `${d.journey?.workouts} workouts in ${d.journey?.weeks} weeks` }[kind]}`;
};

type Art = { steel: HTMLImageElement; logo: HTMLImageElement; disp: string; body: string };
async function loadArt(): Promise<Art> {
  const image = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; };
  await Promise.all(["800 80px Unbounded", "600 40px Barlow", "700 40px Barlow"].map((f) => document.fonts.load(f)));
  const [steelImage, logo] = await Promise.all([image("/brand/textures/brushed-steel.webp"), image("/brand/logos/lmf-primary-logo-for-dark.png")]);
  return { steel: steelImage, logo, disp: "Unbounded, sans-serif", body: "Barlow, sans-serif" };
}

function draw(canvas: HTMLCanvasElement, art: Art, data: ShareData, look: Look) {
  const c = canvas.getContext("2d")!;
  const H = look.tall ? 1920 : 1350;
  const pad = 84;
  // Stories cover the top and bottom of a picture with their own buttons.
  const [top, end] = look.tall ? [200, H - 230] : [84, H - 84];
  const cover = (img: HTMLImageElement | ImageBitmap) => {
    const s = Math.max(W / img.width, H / img.height);
    c.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
  };
  const text = (t: string, x: number, y: number, size: number, o: { color?: string; disp?: boolean; weight?: number; align?: CanvasTextAlign; max?: number } = {}) => {
    const font = (n: number) => `${o.weight ?? (o.disp ? 800 : 600)} ${n}px ${o.disp ? art.disp : art.body}`;
    c.font = font(size);
    const wide = c.measureText(t).width;
    if (o.max && wide > o.max) c.font = font(size * (o.max / wide));
    c.fillStyle = o.color ?? white;
    c.textAlign = o.align ?? "left";
    c.fillText(t, x, y);
  };
  /** Capitals over as many lines as they need, up to three. Returns where the next line starts. */
  const title = (t: string, x: number, y: number, size: number, max: number) => {
    const words = t.toUpperCase().split(/\s+/);
    for (let s = size; ; s -= 4) {
      c.font = `800 ${s}px ${art.disp}`;
      const lines: string[] = [];
      for (const w of words) { const joined = lines.length ? `${lines.at(-1)} ${w}` : w; if (lines.length && c.measureText(joined).width <= max) lines[lines.length - 1] = joined; else lines.push(w); }
      if ((lines.length <= 3 && lines.every((l) => c.measureText(l).width <= max)) || s <= 32) {
        lines.forEach((l, i) => text(l, x, y + i * s * 1.08, s, { disp: true, max }));
        return y + lines.length * s * 1.08;
      }
    }
  };
  const slab = (x: number, y: number, w: number, h: number, fill: string | null) => {
    c.beginPath(); c.roundRect(x, y, w, h, Math.min(8, h / 3));
    if (fill) { c.fillStyle = fill; c.fill(); } else { c.strokeStyle = "#8A9199"; c.lineWidth = 3; c.stroke(); }
  };
  /** A weight plate seen from the front, cut by the edge of the card. */
  const plate = (x: number, y: number, r: number) => {
    const ring = (radius: number, fill: string | CanvasGradient) => { c.beginPath(); c.arc(x, y, radius, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); };
    const metal = (a: string, b: string) => { const g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
    ring(r, metal("#8B9299", "#2A2D30")); ring(r * 0.955, metal("#2A2D30", "#474C51")); ring(r * 0.8, metal("#0E0F10", "#5A6066")); ring(r * 0.775, metal("#33373B", "#17191B"));
  };

  c.fillStyle = black; c.fillRect(0, 0, W, H);
  if (look.photo) {
    cover(look.photo);
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "rgba(11,11,12,.74)"); g.addColorStop(0.35, "rgba(11,11,12,.5)"); g.addColorStop(1, "rgba(11,11,12,.92)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  } else { c.globalAlpha = 0.26; cover(art.steel); c.globalAlpha = 1; }

  const logoH = 118;
  c.drawImage(art.logo, pad, top, (art.logo.width / art.logo.height) * logoH, logoH);
  if (look.name) text(data.name, W - pad, top + 76, 42, { align: "right", max: 560 });
  const from = top + logoH; // Room for the message: from here to `end`.
  const foot = (t: string) => { c.save(); c.transform(1, 0, -0.21, 1, 0, 0); c.fillStyle = red; c.fillRect(pad + (end - 60) * 0.21, end - 74, 76, 14); c.restore(); text(t, pad, end, 40, { max: W - pad * 2 }); };

  if (look.kind === "best") {
    const l = data.lifts.find((x) => x.name === look.lift)!;
    const r = look.tall ? 560 : 430;
    const cy = from + (look.tall ? 610 : 440);
    if (!look.photo) plate(W / 2, cy, r);
    text(String(l.best), W / 2, cy + (look.tall ? 88 : 66), look.tall ? 290 : 230, { disp: true, align: "center", max: r * 1.4 });
    text("KG", W / 2, cy + (look.tall ? 200 : 158), look.tall ? 84 : 66, { disp: true, align: "center" });
    const y = end - (look.tall ? 250 : 170);
    title(l.name, pad, y - (l.name.length > 16 ? 40 : 0), look.tall ? 82 : 66, W - pad * 2);
    foot(l.best > l.first ? `Up from ${l.first} kg` : data.program);
  } else if (look.kind === "week") {
    const w = data.week!;
    const all = w.done >= w.planned;
    let y = from + (look.tall ? 330 : 210);
    text(String(w.done), pad - 12, y + (look.tall ? 130 : 100), look.tall ? 420 : 310, { disp: true });
    y += look.tall ? 260 : 200;
    title(w.done === 1 ? "workout this week" : "workouts this week", pad, y, look.tall ? 82 : 66, W - pad * 2);
    const floor = end - (look.tall ? 230 : 170);
    const gap = 18, cw = (W - pad * 2 - gap * 6) / 7, h = look.tall ? 50 : 30;
    w.days.forEach((d, i) => {
      const x = pad + i * (cw + gap);
      if (!d.rest) for (let n = 0; n < Math.min(8, Math.max(1, d.plates)); n++) slab(x, floor - (n + 1) * (h + 9), cw, h, d.done ? white : null);
      c.fillStyle = graphite; c.fillRect(x, floor, cw, 4);
      text(d.name, x + cw / 2, floor + 50, 34, { align: "center", color: d.done ? white : steel });
    });
    foot(all ? `Every workout done, ${w.range}` : w.range);
  } else if (look.kind === "plan") {
    let y = title("What I train", pad, from + (look.tall ? 230 : 150), look.tall ? 100 : 80, W - pad * 2) + (look.tall ? 40 : 6);
    const days = data.plan!.days;
    const step = Math.min(look.tall ? 170 : 130, (end - 120 - y) / days.length);
    for (const d of days) {
      c.fillStyle = "rgba(180,186,192,.35)"; c.fillRect(pad, y, W - pad * 2, 2);
      text(d.name, pad, y + step * 0.63, 40, { color: steel });
      text(d.title, pad + 130, y + step * 0.63, look.tall ? 56 : 50, { weight: 700, max: W - pad * 2 - 130 });
      y += step;
    }
    foot(data.program);
  } else {
    const j = data.journey!;
    const rows: [string, string][] = [[String(j.workouts), j.workouts === 1 ? "workout" : "workouts"], [String(j.weeks), j.weeks === 1 ? "week" : "weeks"]];
    if (look.weight && j.weight) rows.push(j.weight.split(" kg ").length === 2 ? [j.weight.split(" ")[0], `kg ${j.weight.split(" ")[2]}`] : ["0", "kg change"]);
    const size = look.tall ? (rows.length > 2 ? 270 : 330) : rows.length > 2 ? 180 : 240;
    let y = from + size + (look.tall ? 70 : 20);
    // One plate for every workout, up the right side.
    const floor = end, n = Math.min(j.workouts, 60), room = floor - from - 60;
    const pitch = Math.min(look.tall ? 44 : 34, room / n);
    for (let k = 0; k < n; k++) slab(W - pad - 250, floor - (k + 1) * pitch, 250, pitch * 0.76, k === n - 1 ? red : white);
    const wide = W - pad * 2 - 300;
    for (const [value, label] of rows) {
      text(value, pad - 8, y, size, { disp: true, max: wide });
      text(label.toUpperCase(), pad, y + size * 0.32, size * 0.23, { disp: true, color: steel, max: wide });
      y += size * 1.5;
    }
    foot(data.program);
  }
}
