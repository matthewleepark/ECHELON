import { requireProfile } from "@/lib/data/session";
import { deleteAccount } from "@/app/actions/auth";
import { Shell } from "@/components/Shell";
import { ActionForm } from "@/components/ActionForm";
import { CONSENT_PARAGRAPHS, CONSENT_TITLE } from "@/lib/consent";

export const dynamic = "force-dynamic";

export default async function Settings() {
  const me = await requireProfile();
  return (
    <Shell me={me}>
      <h1 className="font-display text-5xl font-semibold">Settings</h1>

      <details className="panel mt-8">
        <summary className="cursor-pointer font-semibold">{CONSENT_TITLE}</summary>
        <div className="mt-4 space-y-3 text-sm text-cream/90">
          {CONSENT_PARAGRAPHS.map((p) => (
            <p key={p.slice(0, 24)}>{p}</p>
          ))}
        </div>
      </details>

      <section className="panel mt-6 border-danger/40">
        <p className="eyebrow text-danger">Leave the study</p>
        <h2 className="mt-2 font-display text-3xl font-semibold">Delete my account</h2>
        <p className="mt-2 text-sm text-mute">
          This permanently deletes your account and every record tied to it, including your research data. It
          cannot be undone.
        </p>
        <ActionForm action={deleteAccount} label="Delete everything" buttonClass="btn-danger mt-3" className="mt-4">
          <label htmlFor="confirm" className="mb-1 block text-sm text-mute">
            Type DELETE to confirm
          </label>
          <input id="confirm" name="confirm" autoComplete="off" className="field max-w-xs" />
        </ActionForm>
      </section>
    </Shell>
  );
}
