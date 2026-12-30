import Link from "next/link";
import { getTrainers } from "@/lib/data";

/** A short way to the coach slider on Home. */
export async function CoachStrip() {
  const trainers = await getTrainers();
  if (!trainers.length) return null;
  return (
    <section className="band">
      <div className="wrap">
        <div className="team steel card">
          <div className="faces" aria-hidden="true">
            {trainers.slice(0, 4).map((t) => (
              <div className="ph" key={t.id} style={t.photo_path ? { background: `url(${t.photo_path}) center/cover` } : undefined} />
            ))}
          </div>
          <div>
            <div className="eyebrow">Meet your coaches</div>
            <h2>Know who trains you.</h2>
            <p>See each coach’s experience and what they specialise in.</p>
          </div>
          <Link className="pill red" href="/#coaches">Meet the team</Link>
        </div>
      </div>
    </section>
  );
}
