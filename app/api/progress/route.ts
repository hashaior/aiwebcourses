import { z } from "zod";
import { db } from "@/lib/supabase";

const Body = z.object({
  lessonId: z.uuid(),
  position: z.number().int().min(0).max(86_400).optional(),
  completed: z.boolean().optional(),
});

export async function POST(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return new Response(null, { status: 403 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });

  const client = await db();
  const { data } = await client.auth.getUser();
  if (!data.user) return new Response(null, { status: 401 });

  const { lessonId, position, completed } = parsed.data;
  // Fields that were not sent keep their stored value.
  const { error } = await client.from("lesson_progress").upsert({
    user_id: data.user.id,
    lesson_id: lessonId,
    ...(position === undefined ? {} : { position_seconds: position }),
    ...(completed === undefined ? {} : { completed_at: completed ? new Date().toISOString() : null }),
  });
  // 42501: the database refused, because this lesson is not open to this user.
  if (error) return new Response(null, { status: error.code === "42501" ? 403 : 500 });
  return new Response(null, { status: 204 });
}
