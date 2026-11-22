import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import type { ProfileRow } from "@/lib/data/profile";
import { TierBadge } from "./TierBadge";

const LINKS = [
  { href: "/home", label: "Lounge" },
  { href: "/members", label: "Members" },
  { href: "/connections", label: "Connections" },
  { href: "/settings", label: "Settings" },
];

// Page frame for signed-in members: top bar with nav, credits, and tier.
export function Shell({ me, children }: { me: ProfileRow; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-16">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4">
        <Link href="/home" className="font-display text-2xl font-semibold tracking-[0.18em] text-gold">
          ECHELON
        </Link>
        <nav className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto" aria-label="Main">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-full px-3 py-1.5 text-sm text-mute hover:text-cream">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <span className="rounded-full border border-line px-3 py-1 text-sm tabular-nums">
            <span className="text-gold">✦</span> {me.credits}
          </span>
          <TierBadge tier={me.tier} />
          <form action={signOut}>
            <button className="text-xs text-mute hover:text-cream" type="submit">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <main className="pt-8">{children}</main>
      <footer className="mt-16 text-center text-xs text-mute">
        Echelon is a TCSS 490 research study. Credits are not real money.
      </footer>
    </div>
  );
}
