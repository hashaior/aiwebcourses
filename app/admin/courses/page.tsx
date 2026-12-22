import type { Metadata } from "next";
import Link from "next/link";
import { createCourse } from "@/app/actions/admin";
import { ActionForm, Field } from "@/components/form";
import { requireAdmin } from "@/lib/auth";
import { formatPrice } from "@/lib/format";
import { db, must } from "@/lib/supabase";
import type { Course } from "@/lib/types";

export const metadata: Metadata = { title: "קורסים" };

export default async function Courses() {
  await requireAdmin();
  const courses = must(await (await db()).from("courses").select("*").order("position").order("created_at")) as Course[];
  return (
    <>
      <h1 className="h-section">קורסים</h1>
      <ul className="mt-8 border-t border-line">
        {courses.map((c) => (
          <li key={c.id} className="border-b border-line">
            <Link href={`/admin/courses/${c.id}`} className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:text-lilac">
              <span className="text-lg font-semibold">{c.title}</span>
              <span className={`tag ${c.is_published ? "tag-on" : ""}`}>{c.is_published ? "מפורסם" : "טיוטה"}</span>
              <span className="ms-auto text-ash">{c.price_agorot === null ? "עוד לא נקבע מחיר" : formatPrice(c.price_agorot)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <section className="panel mt-10 p-6">
        <h2 className="mb-5 text-xl">קורס חדש</h2>
        <ActionForm action={createCourse} submit="יצירת קורס">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="שם הקורס"><input className="input" name="title" required maxLength={200} /></Field>
            <Field label="כתובת באתר" hint="אותיות אנגליות קטנות, ספרות ומקפים"><input className="input" dir="ltr" name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="my-course" /></Field>
          </div>
        </ActionForm>
      </section>
    </>
  );
}
