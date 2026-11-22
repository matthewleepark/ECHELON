import Link from "next/link";
import { startSignup } from "@/app/actions/auth";
import { ActionForm } from "@/components/ActionForm";
import { CONSENT_PARAGRAPHS, CONSENT_TITLE } from "@/lib/consent";

const ERRORS: Record<string, string> = {
  consent: "We couldn't find your consent on record, so no account was created. Please join again below.",
  profile: "Your account isn't set up yet. Please join again below.",
};

export default async function Signup({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string; error?: string }>;
}) {
  const { invite, error } = await searchParams;
  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <Link href="/" className="font-display text-2xl font-semibold tracking-[0.18em] text-gold">
        ECHELON
      </Link>
      <h1 className="mt-8 font-display text-5xl font-semibold">Request membership</h1>
      {invite && <p className="mt-2 text-mute">You were invited by a member. Your sponsor earns a bonus when you join.</p>}
      {error && ERRORS[error] && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {ERRORS[error]}
        </p>
      )}

      <section className="panel mt-8" aria-labelledby="consent-title">
        <h2 id="consent-title" className="font-display text-2xl font-semibold text-gold">
          {CONSENT_TITLE}
        </h2>
        <div className="mt-4 space-y-3 text-sm leading-relaxed text-cream/90">
          {CONSENT_PARAGRAPHS.map((p) => (
            <p key={p.slice(0, 24)}>{p}</p>
          ))}
        </div>
      </section>

      <ActionForm action={startSignup} label="Send my sign-in link" className="panel mt-6 space-y-4" buttonClass="btn-gold w-full">
        {invite && <input type="hidden" name="invite" value={invite} />}
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="consent" required className="mt-1 accent-[var(--color-gold)]" />
          <span>I have read the notice above and agree to take part in this study.</span>
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="age" required className="mt-1 accent-[var(--color-gold)]" />
          <span>I am 18 or older.</span>
        </label>
        <div>
          <label htmlFor="display_name" className="mb-1 block text-sm text-mute">
            Display name (shown to other members)
          </label>
          <input id="display_name" name="display_name" required minLength={2} maxLength={24} className="field" />
        </div>
        <div>
          <label htmlFor="email" className="mb-1 block text-sm text-mute">
            Email (never shown to anyone, never used for research)
          </label>
          <input id="email" name="email" type="email" required autoComplete="email" className="field" />
        </div>
      </ActionForm>

      <p className="mt-6 text-center text-sm text-mute">
        Already a member?{" "}
        <Link href="/login" className="text-gold hover:underline">
          Sign in
        </Link>
      </p>
    </main>
  );
}
