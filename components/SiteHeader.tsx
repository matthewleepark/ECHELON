import Link from "next/link";

const LINKS = [
  { href: "/game", label: "Game" },
  { href: "/quiz", label: "Quiz" },
  { href: "/lab", label: "Lab" },
  { href: "/explore", label: "Explore" },
  { href: "/findings", label: "Findings" },
  { href: "/methods", label: "Methods" },
];

export function SiteHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line py-4">
      <Link href="/" className="font-display text-2xl font-semibold tracking-[0.18em] text-gold">
        ECHELON
      </Link>
      <nav className="flex gap-1" aria-label="Main">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="rounded-full px-3 py-1.5 text-sm text-mute hover:text-cream">
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 pb-8 text-center text-xs text-mute">
      <p className="mb-2 text-sm text-cream">Made by Tifanie Ngo and Matthew Park</p>
      Echelon is a TCSS 490 project at UW Tacoma. No accounts, no tracking: nothing you do here is recorded. Credits are
      not real money, and every rival is a simple rule, not a person or an AI.{" "}
      <Link href="/present" className="underline hover:text-cream">
        Presentation mode
      </Link>
    </footer>
  );
}
