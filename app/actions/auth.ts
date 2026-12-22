"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { siteUrl } from "@/lib/env";
import { safePath } from "@/lib/safe-path";
import { db } from "@/lib/supabase";
import type { ActionState } from "@/lib/types";

const fail = (message: string): ActionState => ({ ok: false, message });
const email = z.string().trim().toLowerCase().pipe(z.email());
const password = z.string().min(8).max(72);
const TRY_AGAIN = "משהו השתבש. נסו שוב בעוד רגע.";
const TOO_MANY = "יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.";
const limited = (error: { status?: number }) => error.status === 429;

export async function signIn(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = z.object({ email, password: z.string().min(1).max(200) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("מלאו כתובת מייל וסיסמה.");
  const { error } = await (await db()).auth.signInWithPassword(parsed.data);
  if (error) {
    if (limited(error)) return fail(TOO_MANY);
    if (error.code === "email_not_confirmed") return fail("כתובת המייל עוד לא אומתה. חפשו את המייל ששלחנו ולחצו על הקישור.");
    if (error.code === "invalid_credentials") return fail("המייל או הסיסמה לא נכונים.");
    return fail(TRY_AGAIN);
  }
  redirect(safePath(form.get("next")));
}

export async function signUp(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = z
    .object({ full_name: z.string().trim().min(2).max(120), email, password })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const field = parsed.error.issues[0].path[0];
    return fail(
      field === "full_name" ? "כתבו שם מלא." : field === "email" ? "כתובת המייל לא תקינה." : "הסיסמה צריכה להכיל לפחות 8 תווים.",
    );
  }
  const { full_name, ...credentials } = parsed.data;
  const { data, error } = await (await db()).auth.signUp({
    ...credentials,
    options: { data: { full_name }, emailRedirectTo: siteUrl() },
  });
  if (error && error.code !== "user_already_exists") {
    if (limited(error)) return fail(TOO_MANY);
    return fail(error.code === "weak_password" ? "הסיסמה קלה מדי לניחוש. בחרו סיסמה אחרת." : TRY_AGAIN);
  }
  if (data?.session) redirect(safePath(form.get("next")));
  // Same answer whether or not the address is registered, so accounts cannot be probed.
  return { ok: true, message: "שלחנו מייל עם קישור לאימות. אם כבר יש לך חשבון, אפשר פשוט להתחבר." };
}

export async function requestReset(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return fail("כתובת המייל לא תקינה.");
  const { error } = await (await db()).auth.resetPasswordForEmail(parsed.data, { redirectTo: siteUrl() });
  if (error) return fail(limited(error) ? TOO_MANY : TRY_AGAIN);
  return { ok: true, message: "אם הכתובת רשומה אצלנו, נשלח אליה קישור לבחירת סיסמה חדשה." };
}

/** Runs on a button press, not on page load, so mail scanners cannot use up the link. */
export async function confirmLink(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = z
    .object({ token_hash: z.string().min(10).max(300), type: z.enum(["email", "invite", "recovery", "email_change"]) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("הקישור לא תקין.");
  const { error } = await (await db()).auth.verifyOtp(parsed.data);
  if (error) return fail("הקישור כבר נוצל או שפג תוקפו. אפשר לבקש קישור חדש.");
  redirect(parsed.data.type === "invite" || parsed.data.type === "recovery" ? "/account/password" : "/dashboard");
}

export async function setPassword(_: ActionState, form: FormData): Promise<ActionState> {
  await requireUser("/account/password");
  const parsed = password.safeParse(form.get("password"));
  if (!parsed.success) return fail("הסיסמה צריכה להכיל לפחות 8 תווים.");
  const { error } = await (await db()).auth.updateUser({ password: parsed.data });
  if (error) {
    if (error.code === "same_password") return fail("זו הסיסמה הנוכחית. בחרו סיסמה אחרת.");
    if (error.code === "weak_password") return fail("הסיסמה קלה מדי לניחוש. בחרו סיסמה אחרת.");
    return fail(TRY_AGAIN);
  }
  redirect("/dashboard");
}

export async function updateProfile(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser("/account");
  const parsed = z
    .object({ full_name: z.string().trim().min(2).max(120), phone: z.string().trim().max(30).regex(/^[\d+\-() ]*$/) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("בדקו את השם ואת מספר הטלפון.");
  const { error } = await (await db()).from("profiles").update(parsed.data).eq("id", user.id);
  return error ? fail(TRY_AGAIN) : { ok: true, message: "הפרטים נשמרו." };
}

export async function signOut() {
  await (await db()).auth.signOut({ scope: "local" });
  redirect("/");
}
