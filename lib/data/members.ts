import "server-only";
import { createAdminClient } from "../supabase/server";
import { isTier, type Tier } from "../economy/tiers";

export type PublicMember = {
  id: string;
  display_name: string;
  tier: Tier;
  streak: number;
  status_score: number;
  created_at: string;
};

const PUBLIC_COLUMNS = "id, display_name, tier, streak, status_score, created_at";

function clean(rows: Record<string, unknown>[]): PublicMember[] {
  return (rows as unknown as PublicMember[])
    .filter((r) => isTier(r.tier))
    .map((r) => ({ ...r, status_score: Number(r.status_score) }));
}

export async function leaderboard(limit = 100): Promise<PublicMember[]> {
  const { data } = await createAdminClient()
    .from("profiles")
    .select(PUBLIC_COLUMNS)
    .order("status_score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);
  return clean(data ?? []);
}

export async function membersByIds(ids: string[]): Promise<Map<string, PublicMember>> {
  if (ids.length === 0) return new Map();
  const { data } = await createAdminClient().from("profiles").select(PUBLIC_COLUMNS).in("id", ids);
  return new Map(clean(data ?? []).map((m) => [m.id, m]));
}

export async function myUnlocks(viewerId: string) {
  const { data } = await createAdminClient()
    .from("unlocks")
    .select("target_id, viewer_tier, target_tier")
    .eq("viewer_id", viewerId);
  return data ?? [];
}
