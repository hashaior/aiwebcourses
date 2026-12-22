import type { Metadata } from "next";
import { setPassword } from "@/app/actions/auth";
import { ActionForm, Field } from "@/components/form";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "בחירת סיסמה" };

export default async function Password() {
  const user = await requireUser("/account/password");
  return (
    <main id="main" className="wrap max-w-sm py-14">
      <h1 className="mb-7 text-3xl">בחירת סיסמה</h1>
      <ActionForm action={setPassword} submit="שמירת הסיסמה">
        <input type="hidden" name="username" autoComplete="username" value={user.email} />
        <Field label="סיסמה חדשה" hint="לפחות 8 תווים"><input className="input" dir="ltr" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /></Field>
      </ActionForm>
    </main>
  );
}
