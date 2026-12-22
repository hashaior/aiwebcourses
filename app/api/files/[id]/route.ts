import { z } from "zod";
import { db, serviceDb } from "@/lib/supabase";

/** Hands out a one-minute download link, only if the visitor may open the lesson. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response("Not found", { status: 404 });
  // Read as the visitor: the access rules return nothing for a closed lesson.
  const { data: file } = await (await db()).from("lesson_files").select("name, storage_path").eq("id", id).maybeSingle();
  if (!file) return new Response("Not found", { status: 404 });
  const { data, error } = await serviceDb()
    .storage.from("lesson-files")
    .createSignedUrl(file.storage_path, 60, { download: file.name });
  if (error) return new Response("File unavailable", { status: 502 });
  return new Response(null, { status: 302, headers: { Location: data.signedUrl, "Cache-Control": "no-store" } });
}
