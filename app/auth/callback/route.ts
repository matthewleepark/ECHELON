import { NextResponse, type NextRequest } from "next/server";
import { createAuthClient, createAdminClient } from "@/lib/supabase/server";
import { ensureProfile } from "@/lib/data/signup";

// The magic link lands here. Exchanges the code for a session, then creates the profile on first sign-in.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (!code) return NextResponse.redirect(`${origin}/login?error=link`);

  const supabase = await createAuthClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(`${origin}/login?error=link`);

  if (!(await ensureProfile(data.user))) {
    // No consent on record: no account. Remove the auth user so nothing is kept.
    await supabase.auth.signOut();
    await createAdminClient().auth.admin.deleteUser(data.user.id);
    return NextResponse.redirect(`${origin}/signup?error=consent`);
  }
  return NextResponse.redirect(`${origin}/home`);
}
