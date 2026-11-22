import Link from "next/link";

export default function CheckEmail() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 text-center">
      <p className="eyebrow">One more step</p>
      <h1 className="mt-3 font-display text-5xl font-semibold">Check your email</h1>
      <p className="mt-4 text-mute">
        We sent you a sign-in link. Open it in this same browser to enter the club. It may take a minute, and it
        might land in spam.
      </p>
      <Link href="/" className="btn-ghost mx-auto mt-8">
        Back
      </Link>
    </main>
  );
}
