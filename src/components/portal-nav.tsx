"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

export type NavItem = { href: string; label: string; icon: string; count?: number; urgent?: boolean };

export function PortalNav({ label, items }: { label: string; items: NavItem[] }) {
  const path = usePathname();
  const nav = useRef<HTMLElement>(null);
  // On phones the menu scrolls sideways, so bring the open page into view.
  useEffect(() => {
    const show = () => {
      const on = nav.current?.querySelector<HTMLElement>("[aria-current]");
      if (on) nav.current!.scrollLeft = on.offsetLeft - nav.current!.offsetLeft - 16;
    };
    show();
    document.fonts.ready.then(show); // Labels change width when the font arrives.
    addEventListener("resize", show);
    return () => removeEventListener("resize", show);
  }, [path]);
  return (
    <nav ref={nav} aria-label={label}>
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={path === i.href ? "page" : path.startsWith(`${i.href}/`) && i.href.split("/").length > 2 ? "true" : undefined}>
          <img src={`/brand/icons/white/${i.icon}.svg`} alt="" /><span>{i.label}</span>
          {i.count ? <span className={`n ${i.urgent ? "" : "g"}`}>{i.count}<span className="sr"> waiting</span></span> : null}
        </Link>
      ))}
    </nav>
  );
}
