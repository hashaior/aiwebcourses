import type { Progress } from "./types.ts";

type Watched = Pick<Progress, "lesson_id" | "completed_at" | "updated_at">;

/** Completed lessons out of the lessons that exist now, as a whole percentage. */
export function percentDone(lessonIds: string[], progress: Watched[]): number {
  if (!lessonIds.length) return 0;
  const done = new Set(progress.filter((p) => p.completed_at).map((p) => p.lesson_id));
  return Math.floor((lessonIds.filter((id) => done.has(id)).length / lessonIds.length) * 100);
}

/**
 * The lesson to continue with: the last one opened if it is unfinished,
 * otherwise the next unfinished one after it, otherwise any unfinished one.
 * Falls back to the first lesson once everything is done.
 */
export function resumeLessonId(lessonIds: string[], progress: Watched[]): string | null {
  if (!lessonIds.length) return null;
  const known = progress.filter((p) => lessonIds.includes(p.lesson_id));
  const done = new Set(known.filter((p) => p.completed_at).map((p) => p.lesson_id));
  const last = known.toSorted((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
  const from = last ? lessonIds.indexOf(last.lesson_id) : 0;
  const inOrder = [...lessonIds.slice(from), ...lessonIds.slice(0, from)];
  return inOrder.find((id) => !done.has(id)) ?? lessonIds[0];
}
