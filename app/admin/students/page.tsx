import type { Metadata } from "next";
import Link from "next/link";
import { inviteStudent } from "@/app/actions/admin";
import { ActionForm, Field } from "@/components/form";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { db, must } from "@/lib/supabase";
import type { Course, Profile } from "@/lib/types";

export const metadata: Metadata = { title: "תלמידים" };
const PAGE = 50;

export default async function Students({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireAdmin();
  const params = await searchParams;
  // Letters, digits and address characters only: the text goes into a filter expression.
  const q = (params.q ?? "").replace(/[^\p{L}\p{N}@.+\- ]/gu, "").trim().slice(0, 100);
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);
  const client = await db();
  let query = client.from("profiles").select("*, course_access!course_access_user_id_fkey(revoked_at)", { count: "exact" })
    .order("created_at", { ascending: false }).order("id").range((page - 1) * PAGE, page * PAGE - 1);
  if (q) query = query.or(`email.ilike."%${q}%",full_name.ilike."%${q}%"`);
  const result = await query;
  if (result.error && result.error.code !== "PGRST103") throw new Error(result.error.message);
  const people = (result.data ?? []) as (Profile & { course_access: { revoked_at: string | null }[] })[];
  const total = result.count ?? 0;
  const courses = must(await client.from("courses").select("id, title").order("position")) as Pick<Course, "id" | "title">[];
  const link = (n: number) => `/admin/students?${new URLSearchParams({ ...(q ? { q } : {}), page: String(n) })}`;
  return (
    <>
      <h1 className="h-section">תלמידים</h1>
      <details className="panel mt-8 p-6">
        <summary className="text-xl font-semibold">פתיחת גישה לפי מייל</summary>
        <p className="mt-2 mb-5 text-ash">אם אין חשבון לכתובת הזו, תישלח אליה הזמנה לבחור סיסמה.</p>
        <ActionForm action={inviteStudent} submit="פתיחת גישה" resetOnSuccess>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="מייל"><input className="input" dir="ltr" type="email" name="email" required /></Field>
            <Field label="שם מלא"><input className="input" name="full_name" maxLength={120} /></Field>
            <Field label="קורס"><select className="input" name="course_id" required>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
          </div>
        </ActionForm>
      </details>
      <form className="mt-8 flex max-w-lg gap-3" role="search">
        <input className="input" type="search" name="q" defaultValue={q} aria-label="חיפוש תלמיד" placeholder="שם או מייל" />
        <button className="btn btn-quiet">חיפוש</button>
      </form>
      {people.length === 0 ? <p className="mt-8 text-ash">{q ? "לא נמצאו תוצאות." : "עוד אין תלמידים רשומים."}</p> : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-start">
            <thead className="text-ash"><tr>{["שם", "מייל", "הצטרפות", "קורסים"].map((h) => <th key={h} className="border-b border-line py-2 pe-4 text-start font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id} className="border-b border-line hover:bg-coal">
                  <td className="py-3 pe-4"><Link className="link" href={`/admin/students/${p.id}`}>{p.full_name || "ללא שם"}</Link>{p.role === "admin" && <span className="tag ms-2">מנהל</span>}</td>
                  <td className="py-3 pe-4"><bdi>{p.email}</bdi></td>
                  <td className="py-3 pe-4 whitespace-nowrap">{formatDate(p.created_at)}</td>
                  <td className="py-3 tabular-nums">{p.course_access.filter((a) => !a.revoked_at).length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {total > PAGE && (
        <nav aria-label="עמודים" className="mt-6 flex items-center gap-4">
          {page > 1 && <Link className="btn btn-quiet btn-sm" href={link(page - 1)}>הקודם</Link>}
          <span className="text-ash">עמוד {page} מתוך {Math.ceil(total / PAGE)}</span>
          {page * PAGE < total && <Link className="btn btn-quiet btn-sm" href={link(page + 1)}>הבא</Link>}
        </nav>
      )}
    </>
  );
}
