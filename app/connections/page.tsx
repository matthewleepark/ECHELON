import Link from "next/link";
import { requireProfile } from "@/lib/data/session";
import { createAdminClient } from "@/lib/supabase/server";
import { membersByIds, type PublicMember } from "@/lib/data/members";
import { respondToConnection } from "@/app/actions/social";
import { Shell } from "@/components/Shell";
import { TierBadge } from "@/components/TierBadge";
import { ActionForm } from "@/components/ActionForm";

export const dynamic = "force-dynamic";

function MemberLine({ m }: { m?: PublicMember }) {
  if (!m) return <span className="text-mute">Former member</span>;
  return (
    <Link href={`/u/${m.id}`} className="flex items-center gap-3 hover:text-gold">
      <span className="font-semibold">{m.display_name}</span>
      <TierBadge tier={m.tier} />
    </Link>
  );
}

export default async function Connections() {
  const me = await requireProfile();
  const { data } = await createAdminClient()
    .from("connections")
    .select("id, requester_id, addressee_id, status")
    .or(`requester_id.eq.${me.id},addressee_id.eq.${me.id}`)
    .order("created_at", { ascending: false });
  const rows = data ?? [];
  const other = (r: (typeof rows)[number]) => (r.requester_id === me.id ? r.addressee_id : r.requester_id);
  const people = await membersByIds(rows.map(other));

  const incoming = rows.filter((r) => r.status === "pending" && r.addressee_id === me.id);
  const sent = rows.filter((r) => r.status === "pending" && r.requester_id === me.id);
  const connected = rows.filter((r) => r.status === "accepted");

  return (
    <Shell me={me}>
      <h1 className="font-display text-5xl font-semibold">Connections</h1>

      <section className="panel mt-8">
        <p className="eyebrow">Requests for you</p>
        {incoming.length === 0 && <p className="mt-3 text-sm text-mute">No pending requests.</p>}
        <ul className="mt-3 space-y-3">
          {incoming.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3">
              <MemberLine m={people.get(other(r))} />
              <div className="flex gap-2">
                <ActionForm action={respondToConnection} hidden={{ connection_id: r.id, decision: "accept" }} label="Accept" buttonClass="btn-gold text-xs" />
                <ActionForm action={respondToConnection} hidden={{ connection_id: r.id, decision: "decline" }} label="Decline" buttonClass="btn-ghost text-xs" />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel mt-6">
        <p className="eyebrow">Your circle</p>
        {connected.length === 0 && (
          <p className="mt-3 text-sm text-mute">
            No connections yet. Find members on the <Link href="/members" className="text-gold">registry</Link>.
          </p>
        )}
        <ul className="mt-3 space-y-3">
          {connected.map((r) => (
            <li key={r.id}>
              <MemberLine m={people.get(other(r))} />
            </li>
          ))}
        </ul>
      </section>

      {sent.length > 0 && (
        <section className="panel mt-6">
          <p className="eyebrow">Waiting on a reply</p>
          <ul className="mt-3 space-y-3">
            {sent.map((r) => (
              <li key={r.id}>
                <MemberLine m={people.get(other(r))} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Shell>
  );
}
