// Top menu links, and which one matches the page you're on.

export const NAV_LINKS = [
  { href: "/game", label: "Game" },
  { href: "/quiz", label: "Quiz" },
  { href: "/lab", label: "Lab" },
  { href: "/explore", label: "Explore" },
  { href: "/findings", label: "Findings" },
  { href: "/methods", label: "Methods" },
] as const;

// True when the current path is the link's page or a page inside it ("/lab" matches "/lab" and "/lab/x",
// but not "/labels"). Query strings like "?seed=7" are not part of the path, so they never matter.
export function isActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}
