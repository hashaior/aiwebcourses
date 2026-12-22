import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { db, must } from "@/lib/supabase";
import type { Profile } from "@/lib/types";

type Stats = Record<"students" | "new_30d" | "with_access" | "started" | "active_7d" | "completed_lessons", number>;

export default async function Overview() {
  await requireAdmin();
  const client = await db();
  const [stats, recent, access] = await Promise.all([
    client.rpc("admin_stats").then((r) => must(r) as Stats),
    client.from("profiles").select("*").eq("role", "student").order("created_at", { ascending: false }).limit(6).then((r) => must(r) as Profile[]),
    client.from("course_access").select("id, granted_at, profiles!course_access_user_id_fkey(id, email, full_name), courses(title)")
      .is("revoked_at", null).order("granted_at", { ascending: false }).limit(6)
      .then((r) => must(r) as unknown as { id: string; granted_at: string; profiles: Profile; courses: { title: string } }[]),
  ]);
  const share = (n: number) => (stats.students ? Math.round((n / stats.students) * 100) : 0);
  const funnel = [["פתחו חשבון", stats.students], ["קיבלו גישה לקורס", stats.with_access], ["התחילו ללמוד", stats.started]] as const;
  return (
    <>
      <h1 className="h-section">סקירה</h1>
      <dl className="panel mt-8 grid grid-cols-2 gap-px overflow-hidden bg-line lg:grid-cols-4">
        {([["תלמידים רשומים", stats.students], ["נרשמו ב-30 הימים האחרונים", stats.new_30d], ["פעילים בשבוע האחרון", stats.active_7d], ["שיעורים שהושלמו", stats.completed_lessons]] as const).map(([k, v]) => (
          <div key={k} className="flex flex-col-reverse justify-end bg-coal p-5"><dt className="text-ash">{k}</dt><dd className="text-4xl font-semibold tabular-nums">{v}</dd></div>
        ))}
      </dl>
      <section className="mt-12">
        <h2 className="text-2xl">מהרשמה ללמידה</h2>
        <ul className="mt-4 grid gap-3">
          {funnel.map(([label, value]) => (
            <li key={label} className="grid items-center gap-x-5 gap-y-1 sm:grid-cols-[11rem_1fr_6.5rem]">
              <span>{label}</span>
              <span className="h-7 rounded-sm bg-coal" aria-hidden><span className="block h-full rounded-sm bg-violet-hi" style={{ width: `${share(value)}%` }} /></span>
              <span className="tabular-nums">{value} <span className="text-ash">({share(value)}%)</span></span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-ash">נתוני מכירות והכנסות יתווספו לכאן יחד עם הסליקה.</p>
      </section>
      <div className="mt-12 grid gap-10 md:grid-cols-2">
        <section>
          <h2 className="text-2xl">הרשמות אחרונות</h2>
          {recent.length === 0 ? <p className="mt-3 text-ash">עוד אין תלמידים רשומים.</p> : (
            <ul className="mt-3 border-t border-line">
              {recent.map((p) => (
                <li key={p.id} className="border-b border-line">
                  <Link href={`/admin/students/${p.id}`} className="flex min-h-13 items-center justify-between gap-3 py-2 hover:text-lilac"><span className="min-w-0 break-words">{p.full_name || <bdi>{p.email}</bdi>}</span><span className="shrink-0 text-ash">{formatDate(p.created_at)}</span></Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h2 className="text-2xl">גישות שנפתחו</h2>
          {access.length === 0 ? <p className="mt-3 text-ash">עוד לא נפתחה גישה לאף תלמיד.</p> : (
            <ul className="mt-3 border-t border-line">
              {access.map((a) => (
                <li key={a.id} className="border-b border-line">
                  <Link href={`/admin/students/${a.profiles.id}`} className="flex min-h-13 items-center justify-between gap-3 py-2 hover:text-lilac"><span className="min-w-0 break-words">{a.profiles.full_name || <bdi>{a.profiles.email}</bdi>}<span className="block text-ash">{a.courses.title}</span></span><span className="shrink-0 text-ash">{formatDate(a.granted_at)}</span></Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
