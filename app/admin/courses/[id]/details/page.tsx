import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteCourse, updateCourse } from "@/app/actions/admin";
import { MediaField } from "@/components/admin/media-field";
import { ListField } from "@/components/admin/list-field";
import { ActionForm, Check, Field } from "@/components/form";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/supabase";
import type { Course } from "@/lib/types";

export const metadata: Metadata = { title: "פרטי הקורס" };

export default async function CourseDetails({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { data } = await (await db()).from("courses").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const c = data as Course;
  return (
    <>
      <p><Link className="link text-ash" href={`/admin/courses/${id}`}>{c.title}</Link></p>
      <h1 className="h-section mt-2 mb-8">מחיר, פרסום ודף מכירה</h1>
      <ActionForm action={updateCourse} submit="שמירת השינויים" className="grid gap-8">
        <input type="hidden" name="id" value={c.id} />
        <div className="panel grid gap-5 p-6 sm:grid-cols-2">
          <Field label="מחיר בשקלים" hint="אפשר להשאיר ריק עד שיוחלט"><input className="input" dir="ltr" inputMode="decimal" name="price" defaultValue={c.price_agorot === null ? "" : c.price_agorot / 100} /></Field>
          <div className="self-center"><Check name="is_published" label="הקורס מפורסם באתר" defaultChecked={c.is_published} /></div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="שם הקורס"><input className="input" name="title" defaultValue={c.title} required maxLength={200} /></Field>
          <Field label="כתובת באתר" hint="שינוי הכתובת שובר קישורים קיימים"><input className="input" dir="ltr" name="slug" defaultValue={c.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></Field>
        </div>
        <Field label="משפט קצר מתחת לשם"><input className="input" name="subtitle" defaultValue={c.subtitle} /></Field>
        <Field label="הסבר על הקורס"><textarea className="input" name="description" defaultValue={c.description} /></Field>
        <MediaField name="thumbnail_url" label="תמונת הקורס" initial={c.thumbnail_url} hint="יחס 16:9, למשל 1600 על 900" />
        <ListField name="outcomes" label="מה תדעו לעשות" initial={c.outcomes} />
        <ListField name="benefits" label="מה מקבלים" initial={c.benefits} />
        <ListField name="audience" label="למי הקורס מתאים" initial={c.audience} />
        <ListField name="faqs" label="שאלות נפוצות" initial={c.faqs} titleLabel="שאלה" textLabel="תשובה" />
      </ActionForm>
      <div className="mt-14 border-t border-line pt-6">
        <ActionForm action={deleteCourse} submit="מחיקת הקורס" buttonClass="btn btn-sm text-bad hover:bg-slate" confirm={`למחוק לצמיתות את "${c.title}" ואת כל התוכן שלו?`}>
          <input type="hidden" name="id" value={c.id} />
        </ActionForm>
      </div>
    </>
  );
}
