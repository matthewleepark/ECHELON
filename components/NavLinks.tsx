"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_LINKS, isActive } from "@/lib/nav";

// The top menu. The link for the page you're on is gold and marked as the current page for screen readers.
export function NavLinks() {
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap gap-1" aria-label="Main">
      {NAV_LINKS.map((l) => {
        const active = isActive(pathname, l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "rounded-full bg-gold/10 px-3 py-1.5 text-sm font-semibold text-gold"
                : "rounded-full px-3 py-1.5 text-sm text-mute hover:text-cream"
            }
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
