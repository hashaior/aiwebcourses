import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteLesson, updateLesson } from "@/app/actions/admin";
import { FilesPanel } from "@/components/admin/files-panel";
import { MediaField } from "@/components/admin/media-field";
import { VideoPanel } from "@/components/admin/video-panel";
import { ActionForm, Check, Field } from "@/components/form";
import { requireAdmin } from "@/lib/auth";
import { bunny } from "@/lib/env";
import { formatDuration } from "@/lib/format";
import { db, must } from "@/lib/supabase";
import type { Course, Lesson, LessonFile, LessonVideo, Module } from "@/lib/types";

export const metadata: Metadata = { title: "עריכת שיעור" };

export default async function EditLesson({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const client = await db();
  const { data } = await client.from("lessons").select("*, modules(course_id, courses(id, title, slug))").eq("id", id).maybeSingle();
  if (!data) notFound();
  const lesson = data as Lesson;
  const course = data.modules.courses as Pick<Course, "id" | "title" | "slug">;
  const [modules, video, files] = await Promise.all([
    client.from("modules").select("*").eq("course_id", course.id).order("position").then((r) => must(r) as Module[]),
    client.from("lesson_videos").select("*").eq("lesson_id", id).limit(1).then((r) => (must(r)[0] ?? null) as LessonVideo | null),
    client.from("lesson_files").select("*").eq("lesson_id", id).order("created_at").then((r) => must(r) as LessonFile[]),
  ]);
  return (
    <>
      <p><Link className="link text-ash" href={`/admin/courses/${course.id}`}>{course.title}</Link></p>
      <div className="mt-2 mb-8 flex flex-wrap items-center gap-4">
        <h1 className="h-section">{lesson.title}</h1>
        <span className={`tag ${lesson.is_published ? "tag-on" : ""}`}>{lesson.is_published ? "מפורסם" : "טיוטה"}</span>
        <Link href={`/learn/${course.slug}/${id}`} className="btn btn-quiet btn-sm ms-auto">תצוגה מקדימה</Link>
      </div>
      <div className="grid items-start gap-8 xl:grid-cols-[1.25fr_1fr]">
        <ActionForm action={updateLesson} submit="שמירת השיעור">
          <input type="hidden" name="id" value={id} />
          <Field label="שם השיעור"><input className="input" name="title" defaultValue={lesson.title} required maxLength={200} /></Field>
          <Field label="תיאור"><textarea className="input" name="description" defaultValue={lesson.description} /></Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="מודול">
              <select className="input" name="module_id" defaultValue={lesson.module_id}>{modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select>
            </Field>
            <Field label="משך" hint="דקות:שניות. מתמלא לבד בהעלאה ל-Bunny">
              <input key={lesson.duration_seconds} className="input" dir="ltr" name="duration" defaultValue={formatDuration(lesson.duration_seconds)} placeholder="12:30" />
            </Field>
          </div>
          <MediaField name="thumbnail_url" label="תמונת השיעור" initial={lesson.thumbnail_url} hint="אפשר להשאיר ריק, ואז תוצג תמונת הקורס" />
          <div className="grid gap-1">
            <Check name="is_published" label="השיעור מפורסם" defaultChecked={lesson.is_published} />
            <Check name="is_free_preview" label="צפייה חופשית, גם בלי גישה לקורס" defaultChecked={lesson.is_free_preview} />
          </div>
        </ActionForm>
        <div className="grid gap-6">
          <VideoPanel lessonId={id} video={video} canUpload={Boolean(bunny())} />
          <FilesPanel lessonId={id} files={files} />
        </div>
      </div>
      <div className="mt-14 border-t border-line pt-6">
        <ActionForm action={deleteLesson} submit="מחיקת השיעור" buttonClass="btn btn-sm text-bad hover:bg-slate" confirm={`למחוק את "${lesson.title}"? גם הקבצים וההתקדמות של התלמידים בשיעור יימחקו.`}>
          <input type="hidden" name="id" value={id} /><input type="hidden" name="course_id" value={course.id} />
        </ActionForm>
      </div>
    </>
  );
}
