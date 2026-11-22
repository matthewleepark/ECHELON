import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { loadProfile } from "@/lib/data/profile";
import { todayNumber } from "@/lib/economy/time";

// Daily job: resets streaks for members who missed their dues deadline but haven't opened the app,
// so the leaderboard stays honest. Vercel Cron calls this with `Authorization: Bearer $CRON_SECRET`.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { data, error } = await createAdminClient()
    .from("profiles")
    .select("id")
    .lt("cycle_end_day", todayNumber());
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let resolved = 0;
  for (const { id } of data ?? []) {
    try {
      await loadProfile(id); // applies the missed deadline and logs streak_reset / tier_changed
      resolved++;
    } catch (e) {
      console.error("resolve failed", id, e);
    }
  }
  return NextResponse.json({ resolved });
}
