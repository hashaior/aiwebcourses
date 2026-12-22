import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { grantAccess, revokeAccess } from "@/app/actions/admin";
import { ActionForm } from "@/components/form";
import { ProgressBar } from "@/components/learn/progress-bar";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { percentDone } from "@/lib/progress";
import { db, must } from "@/lib/supabase";
import type { Access, Profile, Progress } from "@/lib/types";

export const metadata: Metadata = { title: "פרטי תלמיד" };

type CourseRow = { id: string; title: string; modules: { is_published: boolean; lessons: { id: string; is_published: boolean }[] }[] };

export default async function Student({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const client = await db();
  const { data } = await client.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const person = data as Profile;
  const [courses, access, progress] = await Promise.all([
    client.from("courses").select("id, title, modules(is_published, lessons(id, is_published))").order("position").then((r) => must(r) as CourseRow[]),
    client.from("course_access").select("*").eq("user_id", id).then((r) => must(r) as Access[]),
    client.from("lesson_progress").select("*").eq("user_id", id).then((r) => must(r) as Progress[]),
  ]);
  return (
    <>
      <p><Link className="link text-ash" href="/admin/students">תלמידים</Link></p>
      <h1 className="h-section mt-2">{person.full_name || "ללא שם"}</h1>
      <p className="mt-2 text-ash"><bdi>{person.email}</bdi>{person.phone && <>, <bdi>{person.phone}</bdi></>}</p>
      <p className="text-ash">הצטרפות: {formatDate(person.created_at)}</p>
      <h2 className="mt-10 text-2xl">גישה לקורסים</h2>
      <ul className="mt-4 border-t border-line">
        {courses.map((c) => {
          const mine = access.find((a) => a.course_id === c.id);
          const active = mine && !mine.revoked_at;
          const lessons = c.modules.filter((m) => m.is_published).flatMap((m) => m.lessons).filter((l) => l.is_published).map((l) => l.id);
          return (
            <li key={c.id} className="grid items-center gap-x-8 gap-y-3 border-b border-line py-5 md:grid-cols-[1.4fr_1fr_auto]">
              <div>
                <span className="text-lg font-semibold">{c.title}</span>
                <span className="block text-ash">
                  {active ? `גישה לכל החיים, מאז ${formatDate(mine.granted_at)}` : mine?.revoked_at ? `הגישה בוטלה ב-${formatDate(mine.revoked_at)}` : "אין גישה"}
                </span>
              </div>
              {mine ? <ProgressBar value={percentDone(lessons, progress)} label={`התקדמות ב${c.title}`} /> : <span />}
              {active ? (
                <ActionForm action={revokeAccess} submit="ביטול גישה" buttonClass="btn btn-sm text-bad hover:bg-slate" className="" confirm={`לבטל את הגישה ל"${c.title}"? ההתקדמות תישמר למקרה שהגישה תיפתח שוב.`}>
                  <input type="hidden" name="id" value={mine.id} />
                </ActionForm>
              ) : (
                <ActionForm action={grantAccess} submit="פתיחת גישה" buttonClass="btn btn-main btn-sm" className="">
                  <input type="hidden" name="user_id" value={id} /><input type="hidden" name="course_id" value={c.id} />
                </ActionForm>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
