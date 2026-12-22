import type { Metadata } from "next";
import Link from "next/link";
import { requestReset } from "@/app/actions/auth";
import { ActionForm, Field } from "@/components/form";

export const metadata: Metadata = { title: "איפוס סיסמה" };

export default function ForgotPassword() {
  return (
    <>
      <h1 className="text-3xl">איפוס סיסמה</h1>
      <p className="mt-2 mb-7 text-ash">נשלח למייל קישור לבחירת סיסמה חדשה.</p>
      <ActionForm action={requestReset} submit="שליחת קישור">
        <Field label="מייל"><input className="input" dir="ltr" name="email" type="email" autoComplete="email" required /></Field>
      </ActionForm>
      <p className="mt-6"><Link className="link" href="/login">חזרה להתחברות</Link></p>
    </>
  );
}
