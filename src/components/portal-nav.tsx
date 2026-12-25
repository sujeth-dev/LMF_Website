"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; icon: string };

export function PortalNav({ label, items }: { label: string; items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav aria-label={label}>
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={path === i.href ? "page" : undefined}>
          <img src={`/brand/icons/white/${i.icon}.svg`} alt="" />{i.label}
        </Link>
      ))}
    </nav>
  );
}
