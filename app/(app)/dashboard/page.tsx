import type { Metadata } from "next";
import Link from "next/link";
import { Frame } from "@/components/frame";
import { ProgressBar } from "@/components/learn/progress-bar";
import { requireUser } from "@/lib/auth";
import { courseModules, getSettings, ownedCourses, publishedCourses } from "@/lib/data";
import { percentDone, resumeLessonId } from "@/lib/progress";
import { db, must } from "@/lib/supabase";
import type { Progress } from "@/lib/types";

export const metadata: Metadata = { title: "הקורסים שלי" };

export default async function Dashboard() {
  const user = await requireUser();
  const client = await db();
  const [owned, published, progress, settings] = await Promise.all([
    ownedCourses(user.id),
    publishedCourses(),
    client.from("lesson_progress").select("*").eq("user_id", user.id).then((r) => must(r) as Progress[]),
    getSettings(),
  ]);
  const courses = await Promise.all(
    owned.map(async (course) => {
      const lessons = (await courseModules(course.id)).flatMap((m) => m.lessons);
      const ids = lessons.map((l) => l.id);
      const seen = progress.filter((p) => ids.includes(p.lesson_id));
      const next = lessons.find((l) => l.id === resumeLessonId(ids, seen));
      const last = seen.map((p) => p.updated_at).sort().at(-1) ?? "";
      return { course, percent: percentDone(ids, seen), next, last };
    }),
  );
  courses.sort((a, b) => b.last.localeCompare(a.last));
  const more = published.filter((c) => !owned.some((o) => o.id === c.id));
  const name = user.full_name.split(" ")[0];

  return (
    <main id="main" className="wrap py-10 sm:py-14">
      <h1 className="h-section">{name ? `שלום, ${name}` : "שלום"}</h1>

      {courses.length === 0 && (
        <div className="panel mt-8 max-w-2xl p-7">
          <h2 className="text-2xl">עוד אין קורסים בחשבון</h2>
          <p className="mt-2 text-ash">קורס יופיע כאן ברגע שתיפתח לו גישה. עד אז אפשר לצפות בשיעורים הפתוחים.</p>
          {settings.contact_email && (
            <p className="mt-2 text-ash">כבר נרשמת? כתבו לנו: <a className="link" dir="ltr" href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a></p>
          )}
        </div>
      )}

      <ul className="mt-8 grid gap-6">
        {courses.map(({ course, percent, next, last }) => (
          <li key={course.id} className="panel grid overflow-hidden md:grid-cols-[1fr_1.4fr]">
            <Frame src={course.thumbnail_url} className="h-full !border-0 !bg-slate" />
            <div className="flex flex-col justify-center gap-4 p-6 sm:p-8">
              <h2 className="text-2xl"><Link href={`/learn/${course.slug}`} className="hover:text-lilac">{course.title}</Link></h2>
              <ProgressBar value={percent} label={`התקדמות בקורס ${course.title}`} />
              {next ? (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  <Link href={`/learn/${course.slug}/${next.id}`} className="btn btn-main">
                    {percent === 100 ? "צפייה מההתחלה" : last ? "להמשיך מאיפה שעצרתי" : "להתחיל את הקורס"}
                  </Link>
                  <span className="text-ash">{next.title}</span>
                </div>
              ) : <p className="text-ash">השיעורים יעלו בקרוב.</p>}
            </div>
          </li>
        ))}
      </ul>

      {more.length > 0 && (
        <section className="mt-14">
          <h2 className="text-2xl">{courses.length ? "קורסים נוספים" : "הקורסים שלנו"}</h2>
          <ul className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((c) => (
              <li key={c.id}>
                <Link href={`/courses/${c.slug}`} className="group block">
                  <Frame src={c.thumbnail_url} className="rounded-xl" />
                  <span className="mt-3 block text-lg font-semibold group-hover:text-lilac">{c.title}</span>
                  <span className="text-ash">{c.subtitle}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
