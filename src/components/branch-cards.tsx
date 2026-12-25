import type { Branch } from "@/lib/data/types";
import { directionsUrl, hoursText } from "@/lib/format";

export function BranchCards({ branches, phone, detailed }: { branches: Branch[]; phone?: string; detailed?: boolean }) {
  const mapsKey = detailed ? process.env.GOOGLE_MAPS_EMBED_KEY : undefined;
  return (
    <div className="bg2">
      {branches.map((b, i) => {
        const call = b.phone ?? phone;
        const hours = hoursText(b.opens_at, b.closes_at);
        return (
          <article key={b.id} id={b.slug} className={`bc card${b.is_flagship ? " flag" : ""}`}>
            <div className="top"><b>{String(i + 1).padStart(2, "0")}</b>{b.is_flagship && <span className="tag">Flagship</span>}</div>
            <h3>{b.name}</h3>
            <p>{b.area} · {b.city}{detailed && b.postal_code && ` ${b.postal_code}`}</p>
            {detailed && b.address && <p>{b.address}</p>}
            {detailed && hours && <p>Open every day, {hours}</p>}
            <div className="acts">
              <a className="pill red sm" target="_blank" rel="noopener noreferrer" href={directionsUrl(b.maps_query)} aria-label={`Get directions to ${b.name}`}>Get directions →</a>
              {call && <a className="pill sm" href={`tel:${call}`} aria-label={`Call about ${b.name}`}>Call</a>}
            </div>
            {mapsKey && (
              <iframe
                className="mapframe"
                title={`Map of LMF ${b.name}`}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
                src={`https://www.google.com/maps/embed/v1/place?key=${mapsKey}&q=${encodeURIComponent(b.maps_query)}`}
              />
            )}
          </article>
        );
      })}
    </div>
  );
}
