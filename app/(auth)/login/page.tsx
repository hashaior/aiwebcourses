import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn } from "@/app/actions/auth";
import { ActionForm, Field } from "@/components/form";
import { currentUser } from "@/lib/auth";
import { safePath } from "@/lib/safe-path";

export const metadata: Metadata = { title: "התחברות" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safePath((await searchParams).next);
  if (await currentUser()) redirect(next);
  return (
    <>
      <h1 className="mb-7 text-3xl">התחברות</h1>
      <ActionForm action={signIn} submit="כניסה">
        <input type="hidden" name="next" value={next} />
        <Field label="מייל"><input className="input" dir="ltr" name="email" type="email" autoComplete="email" required /></Field>
        <Field label="סיסמה"><input className="input" dir="ltr" name="password" type="password" autoComplete="current-password" required /></Field>
      </ActionForm>
      <p className="mt-6 flex flex-wrap justify-between gap-3">
        <Link className="link" href="/forgot-password">שכחתי סיסמה</Link>
        <Link className="link" href="/signup">פתיחת חשבון</Link>
      </p>
    </>
  );
}
