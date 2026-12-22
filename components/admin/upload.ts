"use client";
import { signUpload } from "@/app/actions/admin";

/** Sends a file straight to storage with a one-time link. Returns its location, or throws a readable message. */
export async function uploadFile(bucket: "media" | "lesson-files", file: File) {
  const limit = file.type.startsWith("image/") && bucket === "media" ? 5 : 50;
  if (file.size > limit * 1024 * 1024) throw new Error(`הקובץ גדול מדי. הגודל המרבי הוא ${limit} MB.`);
  const signed = await signUpload(bucket, file.name);
  if (!signed.ok) throw new Error(signed.message);
  const res = await fetch(signed.url, {
    method: "PUT", body: file,
    headers: { "Content-Type": file.type || "application/octet-stream", "Cache-Control": "max-age=31536000" },
  }).catch(() => null);
  if (!res?.ok) throw new Error("ההעלאה נכשלה. בדקו את החיבור ונסו שוב.");
  return signed;
}
