"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { OpenNow } from "./open-now";

const links = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/#programs", label: "Programs", match: ["/programs", "/gym-training", "/online-coaching"] },
  { href: "/plans", label: "Pricing" },
  { href: "/contact", label: "Contact" },
];

export function Header({ hours, login }: { hours: { opens: string; closes: string } | null; login: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <nav aria-label="Main">
      <div className="wrap">
        <Link className="brand" href="/" aria-label="LMF, Leon Maestro de Fitness, home">
          <img src="/brand/logos/lmf-symbol-red.svg" alt="" width="34" height="34" />
          <span>LMF</span>
        </Link>
        <ul id="navlinks" className={open ? "show" : undefined}>
          {links.map((l) => {
            const current = l.match ? l.match.some((m) => path.startsWith(m)) : path === l.href;
            return (
              <li key={l.href}>
                <Link href={l.href} aria-current={current ? (l.match ? "true" : "page") : undefined} onClick={() => setOpen(false)}>
                  {l.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="nr">{hours && <OpenNow {...hours} />}{login && <Link className="pill sm" href="/login">Log in</Link>}</div>
        <button
          className="menu"
          type="button"
          aria-expanded={open}
          aria-controls="navlinks"
          aria-label="Menu"
          onClick={() => setOpen(!open)}
        >
          <span /><span /><span />
        </button>
      </div>
    </nav>
  );
}
