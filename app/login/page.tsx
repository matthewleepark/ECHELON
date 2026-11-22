import Link from "next/link";
import { startLogin } from "@/app/actions/auth";
import { ActionForm } from "@/components/ActionForm";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <Link href="/" className="font-display text-2xl font-semibold tracking-[0.18em] text-gold">
        ECHELON
      </Link>
      <h1 className="mt-8 font-display text-5xl font-semibold">Welcome back</h1>
      <p className="mt-2 text-mute">We'll email you a one-time sign-in link.</p>
      {error === "link" && (
        <p role="alert" className="mt-4 text-sm text-danger">
          That sign-in link didn't work. Links expire, and must be opened in the same browser you requested them
          from. Request a new one below.
        </p>
      )}
      <ActionForm action={startLogin} label="Send my sign-in link" className="panel mt-8 space-y-4" buttonClass="btn-gold w-full">
        <div>
          <label htmlFor="email" className="mb-1 block text-sm text-mute">
            Email
          </label>
          <input id="email" name="email" type="email" required autoComplete="email" className="field" />
        </div>
      </ActionForm>
      <p className="mt-6 text-center text-sm text-mute">
        Not a member yet?{" "}
        <Link href="/signup" className="text-gold hover:underline">
          Request membership
        </Link>
      </p>
    </main>
  );
}
