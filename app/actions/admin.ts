"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { bunnyStatus, createBunnyUpload } from "@/lib/bunny";
import { bunny } from "@/lib/env";
import { parseDuration, parsePrice } from "@/lib/format";
import { db, must, serviceDb } from "@/lib/supabase";
import type { ActionState, LessonVideo } from "@/lib/types";
import { parseVideoLink } from "@/lib/video";

// Every function here starts with requireAdmin(). Writes also go through the
// admin's own session, so the database checks the role a second time.

const SAVED: ActionState = { ok: true, message: "נשמר." };
const fail = (message: string): ActionState => ({ ok: false, message });
const id = z.uuid();
const title = z.string().trim().min(1).max(200);
const text = z.string().trim().max(20_000);
const checkbox = (form: FormData, name: string) => form.get(name) === "on";
const refresh = () => revalidatePath("/", "layout");
const problem = (error: { message: string }) => {
  console.error("admin action failed:", error.message);
  return fail("השמירה נכשלה. נסו שוב.");
};

const mediaUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => !v || /^https:\/\//.test(v) || /^\/[^/]/.test(v) || v.startsWith(process.env.NEXT_PUBLIC_SUPABASE_URL + "/"))
  .transform((v) => v || null);

const list = z
  .string()
  .transform((raw, ctx) => {
    try {
      return JSON.parse(raw);
    } catch {
      ctx.addIssue("bad json");
      return z.NEVER;
    }
  })
  .pipe(z.array(z.object({ title: z.string().trim().max(300), text: z.string().trim().max(3000) })).max(50))
  .transform((rows) => rows.filter((r) => r.title));

async function nextPosition(table: "courses" | "modules" | "lessons" | "gallery_items" | "testimonials", column?: string, value?: string) {
  let query = (await db()).from(table).select("position").order("position", { ascending: false }).limit(1);
  if (column && value) query = query.eq(column, value);
  return (must(await query)[0]?.position ?? 0) + 1;
}

// ------------------------------------------------------------------ courses

export async function createCourse(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = z
    .object({ title, slug: z.string().trim().toLowerCase().max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("מלאו שם, וכתובת באותיות אנגליות קטנות, ספרות ומקפים.");
  const { data, error } = await (await db())
    .from("courses")
    .insert({ ...parsed.data, position: await nextPosition("courses") })
    .select("id")
    .single();
  if (error) return error.code === "23505" ? fail("הכתובת הזו כבר תפוסה.") : problem(error);
  refresh();
  redirect(`/admin/courses/${data.id}`);
}

export async function updateCourse(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = z
    .object({
      id,
      title,
      slug: z.string().trim().toLowerCase().max(80).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
      subtitle: text,
      description: text,
      thumbnail_url: mediaUrl,
      outcomes: list,
      benefits: list,
      audience: list,
      faqs: list,
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("יש שדה שלא מולא נכון. בדקו את השם, הכתובת והתמונה.");
  const price = parsePrice(String(form.get("price") ?? ""));
  if (price === undefined) return fail("המחיר לא תקין. כתבו מספר בשקלים, למשל 499 או 499.90.");
  const { id: courseId, ...values } = parsed.data;
  const { error } = await (await db())
    .from("courses")
    .update({ ...values, price_agorot: price, is_published: checkbox(form, "is_published") })
    .eq("id", courseId);
  if (error) return error.code === "23505" ? fail("הכתובת הזו כבר תפוסה.") : problem(error);
  refresh();
  return SAVED;
}

export async function deleteCourse(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const { error } = await (await db()).from("courses").delete().eq("id", id.parse(form.get("id")));
  if (error?.code === "23503" || error?.code === "23001")
    return fail("אי אפשר למחוק קורס שיש לו תלמידים. אפשר לבטל את הפרסום שלו, והתלמידים ימשיכו לראות אותו.");
  if (error) return problem(error);
  refresh();
  redirect("/admin/courses");
}

// ------------------------------------------------------------------ modules

export async function saveModule(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = z
    .object({ id: id.optional(), course_id: id, title, description: text })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("כתבו שם למודול.");
  const { id: moduleId, ...values } = parsed.data;
  const client = await db();
  const { error } = moduleId
    ? await client.from("modules").update({ ...values, is_published: checkbox(form, "is_published") }).eq("id", moduleId)
    : await client.from("modules").insert({ ...values, position: await nextPosition("modules", "course_id", values.course_id) });
  if (error) return problem(error);
  refresh();
  return SAVED;
}

export async function deleteModule(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const { error } = await (await db()).from("modules").delete().eq("id", id.parse(form.get("id")));
  if (error) return problem(error);
  refresh();
  return SAVED;
}

export async function reorder(kind: "modules" | "lessons", parentId: string, ids: string[]): Promise<ActionState> {
  await requireAdmin();
  const p_ids = z.array(id).max(500).parse(ids);
  const parent = id.parse(parentId);
  const client = await db();
  const { error } =
    kind === "modules"
      ? await client.rpc("reorder_modules", { p_course: parent, p_ids })
      : await client.rpc("reorder_lessons", { p_module: parent, p_ids });
  if (error) return problem(error);
  refresh();
  return SAVED;
}

// ------------------------------------------------------------------ lessons

export async function createLesson(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = z.object({ module_id: id, title }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("כתבו שם לשיעור.");
  const { data, error } = await (await db())
    .from("lessons")
    .insert({ ...parsed.data, position: await nextPosition("lessons", "module_id", parsed.data.module_id) })
    .select("id")
    .single();
  if (error) return problem(error);
  refresh();
  redirect(`/admin/lessons/${data.id}`);
}

export async function updateLesson(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = z
    .object({ id, module_id: id, title, description: text, thumbnail_url: mediaUrl })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("יש שדה שלא מולא נכון. בדקו את שם השיעור והתמונה.");
  const duration = parseDuration(String(form.get("duration") ?? ""));
  if (duration === undefined) return fail("משך השיעור לא תקין. כתבו דקות ושניות, למשל 12:30.");
  const { id: lessonId, ...values } = parsed.data;
  const client = await db();
  const before = must(await client.from("lessons").select("module_id").eq("id", lessonId).single());
  const moved = before.module_id !== values.module_id;
  const { error } = await client
    .from("lessons")
    .update({
      ...values,
      duration_seconds: duration,
      is_published: checkbox(form, "is_published"),
      is_free_preview: checkbox(form, "is_free_preview"),
      ...(moved ? { position: await nextPosition("lessons", "module_id", values.module_id) } : {}),
    })
    .eq("id", lessonId);
  if (error) return problem(error);
  refresh();
  return SAVED;
}

export async function deleteLesson(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const lessonId = id.parse(form.get("id"));
  const client = await db();
  const files = must(await client.from("lesson_files").select("storage_path").eq("lesson_id", lessonId));
  const { error } = await client.from("lessons").delete().eq("id", lessonId);
  if (error) return problem(error);
  if (files.length) await serviceDb().storage.from("lesson-files").remove(files.map((f) => f.storage_path));
  refresh();
  redirect(`/admin/courses/${id.parse(form.get("course_id"))}`);
}

// -------------------------------------------------------------------- video

async function saveVideo(lessonId: string, provider: LessonVideo["provider"], ref: string, ready: boolean) {
  return (await db()).from("lesson_videos").upsert({ lesson_id: lessonId, provider, ref, ready });
}

export async function setVideoLink(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const lessonId = id.parse(form.get("lesson_id"));
  const video = parseVideoLink(String(form.get("url") ?? ""), bunny()?.libraryId);
  if (!video) return fail("הקישור לא נתמך. אפשר להדביק קישור מ-YouTube או מ-Vimeo, או קישור https לקובץ mp4.");
  const { error } = await saveVideo(lessonId, video.provider, video.ref, video.provider !== "bunny");
  if (error) return problem(error);
  if (video.provider === "bunny") return checkVideo(lessonId);
  refresh();
  return SAVED;
}

export async function removeVideo(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const { error } = await (await db()).from("lesson_videos").delete().eq("lesson_id", id.parse(form.get("lesson_id")));
  if (error) return problem(error);
  refresh();
  return SAVED;
}

/** Step 1 of an upload. The current video stays in place until the new one has arrived. */
export async function startVideoUpload(lessonId: string) {
  await requireAdmin();
  const lesson = must(await (await db()).from("lessons").select("title").eq("id", id.parse(lessonId)).single());
  try {
    return { ok: true as const, ...(await createBunnyUpload(lesson.title)) };
  } catch (error) {
    console.error(error);
    return { ok: false as const, message: "לא הצלחנו להתחבר ל-Bunny. בדקו את מפתחות החיבור." };
  }
}

/** Step 2: the browser finished uploading, so attach the video to the lesson. */
export async function finishVideoUpload(lessonId: string, videoId: string): Promise<ActionState> {
  await requireAdmin();
  const { error } = await saveVideo(id.parse(lessonId), "bunny", id.parse(videoId), false);
  if (error) return problem(error);
  refresh();
  return SAVED;
}

/** Asks Bunny whether processing is done, and fills in the duration. */
export async function checkVideo(lessonId: string): Promise<ActionState> {
  await requireAdmin();
  const client = await db();
  const video = must(await client.from("lesson_videos").select("*").eq("lesson_id", id.parse(lessonId)).single()) as LessonVideo;
  if (video.provider !== "bunny") return SAVED;
  let status;
  try {
    status = await bunnyStatus(video.ref);
  } catch (error) {
    console.error(error);
    return fail("לא הצלחנו לבדוק את הסרטון ב-Bunny. ודאו שהסרטון קיים בספרייה ושהמפתחות נכונים.");
  }
  if (status.failed) return fail("העיבוד ב-Bunny נכשל. העלו את הקובץ מחדש.");
  if (!status.ready) return { ok: true, message: "הסרטון עדיין בעיבוד. זה יכול לקחת כמה דקות." };
  const saved = await client.from("lesson_videos").update({ ready: true }).eq("lesson_id", lessonId);
  if (saved.error) return problem(saved.error);
  if (status.seconds) {
    const { error } = await client.from("lessons").update({ duration_seconds: status.seconds }).eq("id", lessonId);
    if (error) return problem(error);
  }
  refresh();
  return { ok: true, message: "הסרטון מוכן לצפייה." };
}

// -------------------------------------------------------------------- files

const EXTENSIONS = {
  media: ["png", "jpg", "jpeg", "webp", "mp4", "webm"],
  "lesson-files": ["pdf", "zip", "png", "jpg", "jpeg", "txt"],
} as const;

/** One-time upload permission; the file goes from the browser straight to storage. */
export async function signUpload(bucket: keyof typeof EXTENSIONS, filename: string) {
  await requireAdmin();
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  const allowed: readonly string[] | undefined = EXTENSIONS[bucket];
  if (!allowed?.includes(ext)) return { ok: false as const, message: `סוג הקובץ לא נתמך. אפשר להעלות: ${(allowed ?? []).join(", ")}.` };
  const storage = serviceDb().storage.from(bucket);
  const path = `${randomUUID()}.${ext}`;
  const { data, error } = await storage.createSignedUploadUrl(path);
  if (error) {
    console.error(error);
    return { ok: false as const, message: "לא הצלחנו להתחיל את ההעלאה. נסו שוב." };
  }
  return { ok: true as const, path, url: data.signedUrl, publicUrl: storage.getPublicUrl(path).data.publicUrl };
}

export async function addLessonFile(lessonId: string, name: string, path: string, size: number): Promise<ActionState> {
  await requireAdmin();
  const parsed = z
    .object({ lesson_id: id, name: title, storage_path: z.string().regex(/^[0-9a-f-]{36}\.[a-z]+$/), size_bytes: z.number().int().min(0) })
    .safeParse({ lesson_id: lessonId, name, storage_path: path, size_bytes: size });
  if (!parsed.success) return fail("פרטי הקובץ לא תקינים.");
  const { error } = await (await db()).from("lesson_files").insert(parsed.data);
  if (error) return problem(error);
  refresh();
  return SAVED;
}

export async function deleteLessonFile(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const { data, error } = await (await db())
    .from("lesson_files").delete().eq("id", id.parse(form.get("id"))).select("storage_path").single();
  if (error) return problem(error);
  await serviceDb().storage.from("lesson-files").remove([data.storage_path]);
  refresh();
  return SAVED;
}

// ---------------------------------------------------------- students, access

async function grant(userId: string, courseId: string, adminId: string) {
  return (await db()).from("course_access").upsert(
    { user_id: userId, course_id: courseId, source: "manual", granted_by: adminId, granted_at: new Date().toISOString(), revoked_at: null },
    { onConflict: "user_id,course_id" },
  );
}

export async function grantAccess(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const { error } = await grant(id.parse(form.get("user_id")), id.parse(form.get("course_id")), admin.id);
  if (error) return problem(error);
  refresh();
  return { ok: true, message: "הגישה נפתחה." };
}

export async function revokeAccess(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const { error } = await (await db())
    .from("course_access").update({ revoked_at: new Date().toISOString() }).eq("id", id.parse(form.get("id")));
  if (error) return problem(error);
  refresh();
  return { ok: true, message: "הגישה בוטלה." };
}

/** Opens a course for an email address, inviting the person if they have no account. */
export async function inviteStudent(_: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = z
    .object({ email: z.string().trim().toLowerCase().pipe(z.email()), full_name: z.string().trim().max(120), course_id: id })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("מלאו כתובת מייל תקינה ובחרו קורס.");
  const { email, full_name, course_id } = parsed.data;
  const existing = must(await (await db()).from("profiles").select("id").eq("email", email).limit(1))[0];
  let userId = existing?.id as string | undefined;
  if (!userId) {
    const { data, error } = await serviceDb().auth.admin.inviteUserByEmail(email, { data: { full_name } });
    if (error) {
      console.error("invite failed:", error.message);
      return fail(error.status === 429 ? "נשלחו יותר מדי הזמנות. נסו שוב מאוחר יותר." : "שליחת ההזמנה נכשלה. בדקו את הגדרות המייל ב-Supabase.");
    }
    userId = data.user.id;
  }
  const { error } = await grant(userId, course_id, admin.id);
  if (error) return problem(error);
  refresh();
  return { ok: true, message: existing ? "לכתובת הזו כבר יש חשבון, והגישה נפתחה בו." : "נשלחה הזמנה במייל, והגישה תחכה בחשבון." };
}

// ------------------------------------------------------------- site content

export async function saveGalleryItem(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = z
    .object({ id: id.optional(), title, caption: text, poster_url: mediaUrl, video_url: mediaUrl })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("מלאו שם ובדקו את התמונה.");
  const { id: itemId, ...values } = parsed.data;
  const row = { ...values, is_published: checkbox(form, "is_published") };
  const client = await db();
  const { error } = itemId
    ? await client.from("gallery_items").update(row).eq("id", itemId)
    : await client.from("gallery_items").insert({ ...row, position: await nextPosition("gallery_items") });
  if (error) return problem(error);
  refresh();
  return SAVED;
}

export async function saveTestimonial(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const parsed = z
    .object({ id: id.optional(), author: z.string().trim().min(1).max(120), role: text, quote: z.string().trim().min(1).max(2000) })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("מלאו שם והמלצה.");
  const { id: itemId, ...values } = parsed.data;
  const row = { ...values, is_published: checkbox(form, "is_published") };
  const client = await db();
  const { error } = itemId
    ? await client.from("testimonials").update(row).eq("id", itemId)
    : await client.from("testimonials").insert({ ...row, position: await nextPosition("testimonials") });
  if (error) return problem(error);
  refresh();
  return SAVED;
}

export async function deleteContent(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const table = z.enum(["gallery_items", "testimonials"]).parse(form.get("table"));
  const { error } = await (await db()).from(table).delete().eq("id", id.parse(form.get("id")));
  if (error) return problem(error);
  refresh();
  return SAVED;
}

export async function saveSettings(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const link = z.string().trim().max(500).refine((v) => !v || /^https:\/\//.test(v));
  const parsed = z
    .object({
      brand_name: z.string().trim().min(1).max(80),
      logo_url: mediaUrl,
      hero_title: z.string().trim().max(200),
      hero_text: z.string().trim().max(1000),
      hooks: list,
      chat_title: z.string().trim().max(200),
      chat: list,
      chat_answer: z.string().trim().max(300),
      personal_title: z.string().trim().max(200),
      personal: list,
      personal_note: z.string().trim().max(500),
      business_title: z.string().trim().max(200),
      business: list,
      closing_title: z.string().trim().max(200),
      contact_email: z.union([z.literal(""), z.email()]),
      contact_phone: z.string().trim().max(30).regex(/^[\d+\-() *]*$/),
      whatsapp: z.string().trim().transform((v) => v.replace(/\D/g, "").replace(/^0/, "972")),
      instagram_url: link,
      youtube_url: link,
      tiktok_url: link,
      business_details: text,
      terms: z.string().trim().max(100_000),
      privacy: z.string().trim().max(100_000),
      refunds: z.string().trim().max(100_000),
      accessibility: z.string().trim().max(100_000),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail("יש שדה שלא מולא נכון. בדקו את שם המותג, המייל והקישורים (צריכים להתחיל ב-https).");
  const { error } = await (await db()).from("site_settings").update(parsed.data).eq("id", 1);
  if (error) return problem(error);
  refresh();
  return SAVED;
}
