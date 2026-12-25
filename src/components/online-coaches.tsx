import { programBySlug } from "@/content/programs";
import { getTrainers } from "@/lib/data";

/** Trainers who take online clients: those linked to at least one program. */
export async function OnlineCoaches() {
  const coaches = (await getTrainers()).filter((t) => t.program_slugs.length > 0).slice(0, 3);
  if (!coaches.length) return null;
  return (
    <section id="coaches">
      <div className="sband steel"><div className="wrap"><div className="eyebrow">Trainers</div><h2>Your online coaches.</h2></div></div>
      <div className="wrap lift">
        <div className="coaches3">
          {coaches.map((c) => (
            <article className="oc card" key={c.id}>
              <div className="ph" role="img" aria-label={c.photo_path ? c.display_name : "Coach photo placeholder"} style={c.photo_path ? { background: `url(${c.photo_path}) center/cover` } : undefined} />
              <div className="in">
                <h3>{c.display_name}</h3>
                <span>{c.years_experience ? `${c.years_experience} years` : "Years"} · {c.specialisms[0] ?? "certification"}</span>
                <div className="tags">{c.program_slugs.map((s) => <span className="chip" key={s}>{programBySlug(s)?.name ?? s}</span>)}</div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
