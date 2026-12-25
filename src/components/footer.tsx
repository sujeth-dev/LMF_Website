import Link from "next/link";
import { getBranches, getFacts, getLegalText } from "@/lib/data";
import { showPlaceholders } from "@/lib/env";
import { branchCount, displayPhone, hoursText, sharedHours, whatsappUrl } from "@/lib/format";
import { GoogleIcon, InstagramIcon, WhatsAppIcon, YouTubeIcon } from "./artwork";
import { PlateEdge } from "./parts";

export async function Footer() {
  const [facts, branches, terms] = await Promise.all([getFacts(), getBranches(), getLegalText("terms")]);
  const hours = sharedHours(branches);
  const preview = showPlaceholders();
  const loginOpen = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
  const socials = [
    { label: "Instagram", href: facts.instagram_url, icon: <InstagramIcon /> },
    { label: "YouTube", href: facts.youtube_url, icon: <YouTubeIcon /> },
    { label: "WhatsApp", href: whatsappUrl(facts.whatsapp, "Hi LMF, I have a question."), icon: <WhatsAppIcon /> },
    { label: "Google reviews", href: facts.google_reviews_url, icon: <GoogleIcon /> },
  ].filter((s) => s.href || preview);

  return (
    <>
      {socials.length > 0 && (
        <>
          <PlateEdge variant="to-social" />
          <section className="social" id="socials">
            <div className="wrap">
              <div>
                <div className="eyebrow">Socials</div>
                <h2>Follow the floor.</h2>
                <p>Form checks, member results and branch updates.</p>
              </div>
              <div className="icons">
                {socials.map((s) =>
                  s.href ? (
                    <a key={s.label} href={s.href} aria-label={s.label} target="_blank" rel="noopener noreferrer">{s.icon}</a>
                  ) : (
                    <span key={s.label} className="await" title={`${s.label}: link awaited`}>{s.icon}</span>
                  ),
                )}
              </div>
            </div>
          </section>
          <PlateEdge variant="flip" />
        </>
      )}
      <footer>
        <div className="wrap">
          <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
            <img src="/brand/logos/lmf-primary-logo-for-dark.svg" alt="LMF, Leon Maestro de Fitness" width="110" height="105" />
            <p>
              A strength gym in Bengaluru.
              {branches.length > 1 && ` ${branchCount(branches.length)}, one standard.`}
              {hours && ` Open every day, ${hoursText(hours.opens, hours.closes)}.`}
            </p>
          </div>
          <div>
            <div className="label">Quick links</div>
            <ul>
              <li><Link href="/about">About</Link></li>
              <li><Link href="/gym-training">Gym training</Link></li>
              <li><Link href="/online-coaching">Online coaching</Link></li>
              <li><Link href="/programs/strength-training">Strength training</Link></li>
              <li><Link href="/plans">Membership plans</Link></li>
              <li><Link href="/locations">Locations</Link></li>
              {loginOpen && <li><Link href="/login">Member login</Link></li>}
              <li><Link href="/health-disclaimer">Health disclaimer</Link></li>
              {(terms || preview) && <li><Link href="/terms">Terms &amp; Conditions</Link></li>}
            </ul>
          </div>
          <div>
            {branches.length > 0 && (
              <>
                <div className="label">Branches</div>
                <ul>
                  {branches.map((b) => (
                    <li key={b.id}>{b.name}<br />{b.area}{b.postal_code && `, ${b.postal_code}`}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
          <div>
            <div className="label">Contact</div>
            <ul>
              {facts.phone && <li className="big"><a href={`tel:${facts.phone}`}>{displayPhone(facts.phone)}</a></li>}
              {facts.email && <li><a href={`mailto:${facts.email}`}>{facts.email}</a></li>}
              <li><Link href="/contact">Send an enquiry</Link></li>
            </ul>
          </div>
        </div>
        <div className="wrap legal">
          <span>© {new Date().getFullYear()} Leon Maestro de Fitness, Bengaluru</span>
          {preview && <span>Preview · names, photos, branches, timings and prices are placeholders</span>}
        </div>
      </footer>
    </>
  );
}
