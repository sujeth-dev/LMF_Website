// Online or at the gym: one tag and one icon each, the same on every page.
export type Way = "online" | "gym";

export const WayIcon = ({ way, size = 22 }: { way: Way; size?: number }) => (
  <svg className="way-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {way === "online"
      ? <><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M10.5 18h3" /></>
      : <path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11" />}
  </svg>
);

export const WayTag = ({ way }: { way: Way }) => (
  <span className={`way-tag ${way}`}><WayIcon way={way} />{way === "online" ? "Online" : "At the gym"}</span>
);

/** The block with a large icon at the side of a card. */
export const WayPanel = ({ way }: { way: Way }) => (
  <div className={`way-panel ${way}`}><WayIcon way={way} size={56} /></div>
);

/** The two ways side by side in a page heading, each a jump to its prices. */
export const WayLinks = ({ online, gym }: { online: string; gym?: string }) => (
  <div className="way-links">
    <a className="online" href="#online"><WayIcon way="online" size={30} /><span><b>Online</b> {online}</span></a>
    <a className="gym" href="#gym"><WayIcon way="gym" size={30} /><span><b>At the gym</b> {gym ?? "Strength training"}</span></a>
  </div>
);

/** A weekly check-in, drawn on a phone. */
export const CheckInPhone = () => (
  <div className="phone" role="img" aria-label="Drawing of a weekly check-in on a phone, reviewed by the coach">
    <b>Week 3 check-in</b>
    <span>Weight <i>71.2 kg</i></span>
    <span>Workouts <i>4 of 4</i></span>
    <span>Coach <i>Reviewed</i></span>
  </div>
);

/** The picture on top of a card: a check-in on a phone, or the training floor. */
export const WayPicture = ({ way }: { way: Way }) => (
  <div className={`way-pic ${way}`}>
    {way === "online" ? <CheckInPhone /> : <div className="floor" role="img" aria-label="Dumbbells on the training floor" />}
    <WayTag way={way} />
  </div>
);
