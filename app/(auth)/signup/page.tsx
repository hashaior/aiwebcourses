import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signUp } from "@/app/actions/auth";
import { ActionForm, Field } from "@/components/form";
import { currentUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";

export const metadata: Metadata = { title: "פתיחת חשבון" };

export default async function Signup() {
  if (await currentUser()) redirect("/dashboard");
  const s = await getSettings();
  return (
    <>
      <h1 className="text-3xl">פתיחת חשבון</h1>
      <p className="mt-2 mb-7 text-ash">החשבון ישמש לכניסה לקורסים ולשמירת ההתקדמות.</p>
      <ActionForm action={signUp} submit="פתיחת חשבון">
        <Field label="שם מלא"><input className="input" name="full_name" autoComplete="name" required minLength={2} maxLength={120} /></Field>
        <Field label="מייל"><input className="input" dir="ltr" name="email" type="email" autoComplete="email" required /></Field>
        <Field label="סיסמה" hint="לפחות 8 תווים"><input className="input" dir="ltr" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /></Field>
        {(s.terms || s.privacy) && (
          <p className="text-[.9375rem] text-ash">
            פתיחת חשבון היא הסכמה ל{s.terms && <Link className="link" href="/legal/terms">תנאי השימוש</Link>}
            {s.terms && s.privacy && " ול"}{s.privacy && <Link className="link" href="/legal/privacy">מדיניות הפרטיות</Link>}.
          </p>
        )}
      </ActionForm>
      <p className="mt-6">כבר יש לך חשבון? <Link className="link" href="/login">התחברות</Link></p>
    </>
  );
}
