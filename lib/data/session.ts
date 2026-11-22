import "server-only";
import { redirect } from "next/navigation";
import { createAuthClient } from "../supabase/server";
import { loadProfile, type ProfileRow } from "./profile";

export async function currentUserId(): Promise<string | null> {
  const supabase = await createAuthClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

// For pages and actions that need a member. Sends visitors to /login.
export async function requireProfile(): Promise<ProfileRow> {
  const userId = await currentUserId();
  if (!userId) redirect("/login");
  const profile = await loadProfile(userId);
  if (!profile) redirect("/signup?error=profile");
  return profile;
}
