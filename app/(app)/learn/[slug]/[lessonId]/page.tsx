import { ArrowLeft, ArrowRight, Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CompleteButton } from "@/components/learn/complete-button";
import { Outline } from "@/components/learn/outline";
import { Player } from "@/components/learn/player";
import { ProgressBar } from "@/components/learn/progress-bar";
import { formatSize } from "@/lib/format";
import { loadLearning } from "@/lib/learn";
import { lessonPlayback } from "@/lib/playback";
import { db, must } from "@/lib/supabase";
import type { LessonFile } from "@/lib/types";

export const metadata: Metadata = { title: "שיעור" };

export default async function LessonPage({ params }: { params: Promise<{ slug: string; lessonId: string }> }) {
  const { slug, lessonId } = await params;
  const data = await loadLearning(slug);
  if (!data) notFound();
  const { course, user, full, lessons, outline, progress, percent } = data;

  // "lessons" holds only what the database agreed to show this visitor.
  const index = lessons.findIndex((l) => l.id === lessonId);
  const lesson = lessons[index];
  if (!lesson) {
    if (!outline.some((m) => m.lessons.some((l) => l.id === lessonId))) notFound();
    redirect(user ? `/courses/${slug}` : `/login?next=${encodeURIComponent(`/learn/${slug}/${lessonId}`)}`);
  }
  const [playback, files] = await Promise.all([
    lessonPlayback(lesson.id),
    db().then((c) => c.from("lesson_files").select("*").eq("lesson_id", lesson.id).order("created_at")).then((r) => must(r) as LessonFile[]),
  ]);
  const mine = progress.find((p) => p.lesson_id === lesson.id);
  const previous = lessons[index - 1];
  const next = lessons[index + 1];

  return (
    <main id="main" className="mx-auto grid max-w-[96rem] lg:grid-cols-[1fr_23rem]">
      <div className="min-w-0">
        <Player
          playback={playback} lessonId={lesson.id} title={lesson.title} track={Boolean(user)}
          poster={lesson.thumbnail_url ?? course.thumbnail_url}
          startAt={mine && !mine.completed_at ? mine.position_seconds : 0}
        />
        <div className="px-5 py-8 sm:px-8 lg:px-12">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <h1 className="text-3xl">{lesson.title}</h1>
            {user && <CompleteButton key={lesson.id} lessonId={lesson.id} initial={Boolean(mine?.completed_at)} />}
          </div>
          {lesson.description && <p className="mt-4 max-w-2xl text-lg whitespace-pre-line text-ash">{lesson.description}</p>}
          {files.length > 0 && (
            <section className="mt-9 max-w-2xl">
              <h2 className="text-xl">קבצים להורדה</h2>
              <ul className="mt-3 border-t border-line">
                {files.map((f) => (
                  <li key={f.id} className="border-b border-line">
                    <a href={`/api/files/${f.id}`} className="flex min-h-13 items-center gap-3 hover:text-lilac">
                      <Download size={18} aria-hidden /> <bdi>{f.name}</bdi>
                      <span className="ms-auto text-ash" dir="ltr">{formatSize(f.size_bytes)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <nav aria-label="מעבר בין שיעורים" className="mt-10 flex flex-wrap justify-between gap-3">
            {previous ? <Link href={`/learn/${slug}/${previous.id}`} className="btn btn-quiet"><ArrowRight size={18} aria-hidden /> השיעור הקודם</Link> : <span />}
            {next && <Link href={`/learn/${slug}/${next.id}`} className="btn btn-main">השיעור הבא <ArrowLeft size={18} aria-hidden /></Link>}
          </nav>
          {!full && (
            <div className="panel mt-10 flex flex-wrap items-center justify-between gap-5 p-6">
              <p className="text-lg">זה שיעור פתוח מתוך הקורס המלא.</p>
              <Link href={`/courses/${slug}#join`} className="btn btn-main">לפרטים על הקורס</Link>
            </div>
          )}
        </div>
      </div>
      <aside aria-label="תוכן הקורס" className="border-line px-5 py-8 max-lg:border-t lg:border-s">
        <Link href={full ? `/learn/${slug}` : `/courses/${slug}`} className="text-xl font-semibold hover:text-lilac">{course.title}</Link>
        {full && <div className="mt-3"><ProgressBar value={percent} label="התקדמות בקורס" /></div>}
        <div className="mt-7"><Outline slug={slug} modules={outline} current={lesson.id} /></div>
      </aside>
    </main>
  );
}
