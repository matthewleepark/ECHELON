import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 text-center">
      <p className="eyebrow">Not on the list</p>
      <h1 className="mt-3 font-display text-5xl font-semibold">No such room</h1>
      <Link href="/" className="btn-ghost mx-auto mt-8">
        Return to the entrance
      </Link>
    </main>
  );
}
