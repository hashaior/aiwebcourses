import "server-only";
import { cache } from "react";
import { db, must } from "./supabase";
import type { Course, Curriculum, ModuleWithLessons, Settings } from "./types";

export const getSettings = cache(async (): Promise<Settings> =>
  must(await (await db()).from("site_settings").select("*").single()));

export const publishedCourses = cache(async (): Promise<Course[]> =>
  must(await (await db()).from("courses").select("*").eq("is_published", true).order("position").order("created_at")));

export async function getCurriculum(courseId: string): Promise<Curriculum> {
  return must(await (await db()).rpc("get_curriculum", { p_course: courseId }));
}

/** Modules and lessons in order. Contains only what this visitor may see. */
export async function courseModules(courseId: string, includeDrafts = false): Promise<ModuleWithLessons[]> {
  let query = (await db())
    .from("modules")
    .select("*, lessons(*)")
    .eq("course_id", courseId)
    .order("position")
    .order("created_at")
    .order("position", { referencedTable: "lessons" })
    .order("created_at", { referencedTable: "lessons" });
  if (!includeDrafts) query = query.eq("is_published", true).eq("lessons.is_published", true);
  return must(await query) as ModuleWithLessons[];
}

/** Courses the user owns, including ones that are no longer on sale. */
export async function ownedCourses(userId: string): Promise<Course[]> {
  const rows = must(
    await (await db())
      .from("course_access")
      .select("courses(*)")
      .eq("user_id", userId)
      .is("revoked_at", null)
      .order("granted_at"),
  ) as unknown as { courses: Course }[];
  return rows.map((r) => r.courses);
}
