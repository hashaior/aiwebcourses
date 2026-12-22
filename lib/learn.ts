import "server-only";
import type { OutlineModule } from "@/components/learn/outline";
import { currentUser } from "./auth";
import { courseModules, getCurriculum } from "./data";
import { percentDone, resumeLessonId } from "./progress";
import { db, must } from "./supabase";
import type { Course, Progress } from "./types";

/**
 * Everything the learning area shows for one course. The database decides which
 * lessons come back; the public table of contents fills in the locked ones.
 */
export async function loadLearning(slug: string) {
  const client = await db();
  const course = must(await client.from("courses").select("*").eq("slug", slug).limit(1))[0] as Course | undefined;
  if (!course) return null;
  const user = await currentUser();
  const admin = user?.role === "admin";
  const [modules, contents, progress, hasAccess] = await Promise.all([
    courseModules(course.id, admin),
    getCurriculum(course.id),
    user ? client.from("lesson_progress").select("*").eq("user_id", user.id).then((r) => must(r) as Progress[]) : [],
    user ? client.rpc("has_course_access", { p_course: course.id }).then((r) => Boolean(must(r))) : false,
  ]);
  const full = hasAccess || admin;
  const lessons = modules.flatMap((m) => m.lessons);
  const open = new Set(lessons.map((l) => l.id));
  const done = new Set(progress.filter((p) => p.completed_at).map((p) => p.lesson_id));
  const outline: OutlineModule[] = (full ? modules : contents).map((m) => ({
    id: m.id, title: m.title, description: m.description,
    lessons: m.lessons.map((l) => ({
      id: l.id, title: l.title, duration_seconds: l.duration_seconds, is_free_preview: l.is_free_preview,
      open: open.has(l.id), done: done.has(l.id), draft: "is_published" in l && !l.is_published,
    })),
  }));
  const ids = lessons.map((l) => l.id);
  return { course, user, admin, full, lessons, outline, progress, percent: percentDone(ids, progress), resumeId: resumeLessonId(ids, progress) };
}
