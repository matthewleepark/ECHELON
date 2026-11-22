import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUserId } from "@/lib/data/session";
import { TIERS } from "@/lib/economy/tiers";
import { TierBadge } from "@/components/TierBadge";

export default async function Landing({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const { deleted } = await searchParams;
  if (!deleted && process.env.NEXT_PUBLIC_SUPABASE_URL && (await currentUserId())) redirect("/home");

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col px-4">
      <header className="flex items-center justify-between py-6">
        <span className="font-display text-2xl font-semibold tracking-[0.18em] text-gold">ECHELON</span>
        <Link href="/login" className="text-sm text-mute hover:text-cream">
          Members, sign in
        </Link>
      </header>

      {deleted && (
        <p role="status" className="panel mb-6 text-sm text-ok">
          Your account and all of your data have been deleted.
        </p>
      )}

      <section className="flex flex-1 flex-col justify-center py-16 text-center">
        <p className="eyebrow">By invitation of your own ambition</p>
        <h1 className="mt-4 font-display text-6xl font-semibold leading-[0.95] sm:text-8xl">
          Status is earned.
          <br />
          <span className="text-gold">Then it is kept.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-lg text-mute">
          Pay your dues every three days. Build a streak. Climb from Commoner to Sovereign, and pay to look up at
          those above you. Miss a deadline, and it all starts over.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/signup" className="btn-gold px-8 py-3 text-base">
            Request membership
          </Link>
          <Link href="/login" className="btn-ghost px-8 py-3 text-base">
            Sign in
          </Link>
        </div>
        <div className="mt-14 flex flex-wrap justify-center gap-2" aria-label="The five tiers">
          {TIERS.map((t) => (
            <TierBadge key={t} tier={t} />
          ))}
        </div>
      </section>

      <footer className="py-8 text-center text-xs text-mute">
        A TCSS 490 research study at UW Tacoma. Credits are play currency, not real money. 18+ only.
      </footer>
    </main>
  );
}
