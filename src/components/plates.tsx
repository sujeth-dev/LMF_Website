/** One plate for each exercise, stacked from the floor. Filled plates are finished. */
export const Plates = ({ total, filled }: { total: number; filled: number }) => (
  <span className="plates" aria-hidden="true">{Array.from({ length: Math.min(8, Math.max(1, total)) }, (_, i) => <i key={i} className={i < filled ? "on" : ""} />)}</span>
);
