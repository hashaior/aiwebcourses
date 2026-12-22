import "server-only";
import { bunny } from "./env";
import { must, serviceDb } from "./supabase";
import type { LessonVideo } from "./types";
import { bunnyEmbedUrl, publicEmbedUrl } from "./video";

export type Playback =
  | { kind: "bunny" | "embed"; url: string }
  | { kind: "file"; url: string }
  | { kind: "processing" }
  | { kind: "none" };

const SIX_HOURS = 6 * 60 * 60;

/**
 * Turns a lesson into something the browser can play. The caller must already
 * have confirmed can_view_lesson for this visitor.
 */
export async function lessonPlayback(lessonId: string): Promise<Playback> {
  const video = must(
    await serviceDb().from("lesson_videos").select("*").eq("lesson_id", lessonId).limit(1),
  )[0] as LessonVideo | undefined;
  if (!video) return { kind: "none" };
  if (video.provider === "file") return { kind: "file", url: video.ref };
  if (video.provider !== "bunny") return { kind: "embed", url: publicEmbedUrl(video.provider, video.ref) };
  const keys = bunny();
  if (!keys) return { kind: "none" };
  if (!video.ready) return { kind: "processing" };
  const expires = Math.floor(Date.now() / 1000) + SIX_HOURS;
  return { kind: "bunny", url: bunnyEmbedUrl({ ...keys, videoId: video.ref, expires }) };
}
