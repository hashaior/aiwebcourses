import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "./supabase";
import type { Profile } from "./types";

/** The signed-in user, verified with the auth server. Once per request. */
export const currentUser = cache(async (): Promise<Profile | null> => {
  const client = await db();
  const { data } = await client.auth.getUser();
  if (!data.user) return null;
  const { data: profile, error } = await client.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  if (error) throw new Error(`Database: ${error.message}`);
  return profile;
});

export async function requireUser(next = "/dashboard"): Promise<Profile> {
  return (await currentUser()) ?? redirect(`/login?next=${encodeURIComponent(next)}`);
}

/** Every admin page and every admin action goes through here. */
export async function requireAdmin(): Promise<Profile> {
  const user = await requireUser("/admin");
  if (user.role !== "admin") redirect("/dashboard");
  return user;
}
