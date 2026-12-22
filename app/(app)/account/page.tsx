import type { Metadata } from "next";
import Link from "next/link";
import { updateProfile } from "@/app/actions/auth";
import { ActionForm, Field } from "@/components/form";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { db, must } from "@/lib/supabase";

export const metadata: Metadata = { title: "החשבון שלי" };

export default async function Account() {
  const user = await requireUser("/account");
  const access = must(
    await (await db()).from("course_access").select("id, granted_at, courses(title)").eq("user_id", user.id).is("revoked_at", null).order("granted_at"),
  ) as unknown as { id: string; granted_at: string; courses: { title: string } }[];
  return (
    <main id="main" className="wrap grid gap-14 py-10 sm:py-14 lg:grid-cols-2">
      <section>
        <h1 className="h-section mb-7">החשבון שלי</h1>
        <ActionForm action={updateProfile} submit="שמירה">
          <Field label="שם מלא"><input className="input" name="full_name" defaultValue={user.full_name} autoComplete="name" required minLength={2} maxLength={120} /></Field>
          <Field label="טלפון"><input className="input" dir="ltr" name="phone" type="tel" defaultValue={user.phone} autoComplete="tel" maxLength={30} /></Field>
          <Field label="מייל"><input className="input opacity-70" dir="ltr" value={user.email} readOnly /></Field>
        </ActionForm>
        <p className="mt-8"><Link className="link" href="/account/password">החלפת סיסמה</Link></p>
      </section>
      <section>
        <h2 className="mb-5 text-2xl">הגישה שלי</h2>
        {access.length === 0 ? <p className="text-ash">עוד אין קורסים בחשבון.</p> : (
          <ul className="border-t border-line">
            {access.map((a) => (
              <li key={a.id} className="border-b border-line py-4">
                <span className="font-semibold">{a.courses.title}</span>
                <span className="block text-ash">גישה לכל החיים, מאז {formatDate(a.granted_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
