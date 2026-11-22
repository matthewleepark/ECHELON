"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAuthClient, createAdminClient } from "@/lib/supabase/server";
import { CONSENT_VERSION } from "@/lib/consent";
import { logEvent } from "@/lib/events/log";
import { currentUserId } from "@/lib/data/session";
import type { ActionResult } from "./types";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function callbackUrl(): Promise<string> {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? (await headers()).get("origin") ?? "http://localhost:3000";
  return `${site.replace(/\/$/, "")}/auth/callback`;
}

export async function startSignup(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const displayName = String(form.get("display_name") ?? "").trim();
  const invite = String(form.get("invite") ?? "").trim().toUpperCase();

  if (form.get("consent") !== "on") return { error: "You need to accept the consent notice to join." };
  if (form.get("age") !== "on") return { error: "You need to confirm you are 18 or older." };
  if (displayName.length < 2 || displayName.length > 24) return { error: "Display name must be 2 to 24 characters." };
  if (!EMAIL.test(email)) return { error: "Enter a valid email address." };

  const supabase = await createAuthClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: await callbackUrl(),
      shouldCreateUser: true,
      data: {
        display_name: displayName,
        consent_version: CONSENT_VERSION,
        age_confirmed: true,
        ...(invite ? { invite_code: invite } : {}),
      },
    },
  });
  if (error) return { error: error.message };
  redirect("/check-email");
}

export async function startLogin(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) return { error: "Enter a valid email address." };

  const supabase = await createAuthClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: await callbackUrl(), shouldCreateUser: false },
  });
  if (error) return { error: "We couldn't find a member with that email. New here? Join instead." };
  redirect("/check-email");
}

export async function signOut() {
  const supabase = await createAuthClient();
  await supabase.auth.signOut();
  redirect("/");
}

// Deletes the auth user. Every row the member owns is removed by ON DELETE CASCADE.
export async function deleteAccount(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  if (String(form.get("confirm") ?? "").trim().toUpperCase() !== "DELETE") {
    return { error: 'Type DELETE to confirm.' };
  }
  const userId = await currentUserId();
  if (!userId) redirect("/login");

  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  if (error) return { error: "Something went wrong deleting your account. Please try again." };
  await logEvent(null, "account_deleted");

  const supabase = await createAuthClient();
  await supabase.auth.signOut();
  redirect("/?deleted=1");
}
