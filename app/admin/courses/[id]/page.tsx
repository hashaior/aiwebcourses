import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createLesson, deleteModule, saveModule } from "@/app/actions/admin";
import { Move } from "@/components/admin/move";
import { ActionForm, Check, Field } from "@/components/form";
import { requireAdmin } from "@/lib/auth";
import { courseModules } from "@/lib/data";
import { formatDuration } from "@/lib/format";
import { db, must } from "@/lib/supabase";
import type { Course } from "@/lib/types";

export const metadata: Metadata = { title: "תוכן הקורס" };

export default async function CourseContent({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const client = await db();
  const { data } = await client.from("courses").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const course = data as Course;
  const modules = await courseModules(id, true);
  const videos = new Set((must(await client.from("lesson_videos").select("lesson_id")) as { lesson_id: string }[]).map((v) => v.lesson_id));
  const moduleIds = modules.map((m) => m.id);
  return (
    <>
      <p><Link className="link text-ash" href="/admin/courses">קורסים</Link></p>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        <h1 className="h-section">{course.title}</h1>
        <span className={`tag ${course.is_published ? "tag-on" : ""}`}>{course.is_published ? "מפורסם" : "טיוטה"}</span>
        <div className="ms-auto flex flex-wrap gap-2">
          <Link href={`/learn/${course.slug}`} className="btn btn-quiet btn-sm">תצוגת תלמיד</Link>
          <Link href={`/admin/courses/${id}/details`} className="btn btn-main btn-sm">מחיר, פרסום ודף מכירה</Link>
        </div>
      </div>
      <div className="mt-8 grid gap-6">
        {modules.map((m) => {
          const lessonIds = m.lessons.map((l) => l.id);
          return (
            <section key={m.id} className="panel p-5 sm:p-6" aria-label={m.title}>
              <div className="flex items-start gap-3">
                <div className="min-w-0">
                  <h2 className="text-xl">{m.title} {!m.is_published && <span className="tag ms-2">מוסתר</span>}</h2>
                  <p className="text-ash">{m.description}</p>
                </div>
                <div className="ms-auto"><Move kind="modules" parentId={id} ids={moduleIds} id={m.id} name={m.title} /></div>
              </div>
              <ol className="mt-4 border-t border-line">
                {m.lessons.map((l) => (
                  <li key={l.id} className="flex items-center gap-2 border-b border-line">
                    <Link href={`/admin/lessons/${l.id}`} className="flex min-h-12 min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 py-2 hover:text-lilac">
                      {l.title}
                      {!l.is_published && <span className="tag">טיוטה</span>}
                      {l.is_free_preview && <span className="tag tag-on">צפייה חופשית</span>}
                      <span className="ms-auto text-ash tabular-nums">{videos.has(l.id) ? formatDuration(l.duration_seconds) || "יש סרטון" : "חסר סרטון"}</span>
                    </Link>
                    <Move kind="lessons" parentId={m.id} ids={lessonIds} id={l.id} name={l.title} />
                  </li>
                ))}
              </ol>
              <div className="mt-4">
                <ActionForm action={createLesson} submit={<><Plus size={18} aria-hidden /> הוספת שיעור</>} buttonClass="btn btn-quiet btn-sm" className="flex flex-wrap items-center gap-3">
                  <input type="hidden" name="module_id" value={m.id} />
                  <input className="input !min-h-10 sm:!w-72" name="title" aria-label={`שם שיעור חדש במודול ${m.title}`} placeholder="שם השיעור" required maxLength={200} />
                </ActionForm>
              </div>
              <details className="mt-4">
                <summary className="link inline-block py-1 text-ash">עריכת המודול</summary>
                <div className="mt-4 grid gap-5">
                  <ActionForm action={saveModule} submit="שמירה">
                    <input type="hidden" name="id" value={m.id} /><input type="hidden" name="course_id" value={id} />
                    <Field label="שם המודול"><input className="input" name="title" defaultValue={m.title} required maxLength={200} /></Field>
                    <Field label="תיאור"><textarea className="input !min-h-20" name="description" defaultValue={m.description} /></Field>
                    <Check name="is_published" label="מוצג לתלמידים" defaultChecked={m.is_published} />
                  </ActionForm>
                  <ActionForm action={deleteModule} submit="מחיקת המודול" buttonClass="btn btn-sm text-bad hover:bg-slate" confirm={`למחוק את "${m.title}" ואת כל השיעורים שבו? גם ההתקדמות של התלמידים בשיעורים האלה תימחק.`}>
                    <input type="hidden" name="id" value={m.id} />
                  </ActionForm>
                </div>
              </details>
            </section>
          );
        })}
      </div>
      <section className="mt-8 rounded-[14px] border border-dashed border-line-strong p-6">
        <h2 className="mb-5 text-xl">מודול חדש</h2>
        <ActionForm action={saveModule} submit="הוספת מודול" resetOnSuccess>
          <input type="hidden" name="course_id" value={id} />
          <Field label="שם המודול"><input className="input" name="title" required maxLength={200} /></Field>
          <Field label="תיאור"><textarea className="input !min-h-20" name="description" /></Field>
        </ActionForm>
      </section>
    </>
  );
}
