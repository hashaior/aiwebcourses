import { createHash } from "node:crypto";
import type { VideoProvider } from "./types.ts";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const GUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Bunny "embed view token": the player opens only with a valid, unexpired signature. */
export function bunnyEmbedUrl(
  o: { libraryId: string; tokenKey: string; videoId: string; expires: number },
): string {
  const token = sha256(o.tokenKey + o.videoId + o.expires);
  const query = new URLSearchParams({ token, expires: String(o.expires), responsive: "true", preload: "true" });
  return `https://iframe.mediadelivery.net/embed/${o.libraryId}/${o.videoId}?${query}`;
}

/** Signature that lets a browser upload one specific video, without seeing the API key. */
export const bunnyUploadSignature = (
  o: { libraryId: string; apiKey: string; videoId: string; expires: number },
) => sha256(o.libraryId + o.apiKey + o.expires + o.videoId);

/** Reads what an admin pasted. Returns null for anything we do not know how to play safely. */
export function parseVideoLink(
  input: string,
  bunnyLibraryId?: string,
): { provider: VideoProvider; ref: string } | null {
  const value = input.trim();
  if (GUID.test(value)) return bunnyLibraryId ? { provider: "bunny", ref: value.toLowerCase() } : null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  const host = url.hostname.replace(/^(www|m)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "youtu.be") {
    const id =
      host === "youtu.be" ? parts[0]
      : parts[0] === "watch" ? url.searchParams.get("v")
      : ["embed", "shorts", "live"].includes(parts[0]) ? parts[1]
      : null;
    return id && /^[\w-]{11}$/.test(id) ? { provider: "youtube", ref: id } : null;
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const at = parts.findIndex((p) => /^\d+$/.test(p));
    if (at < 0) return null;
    // Unlisted videos carry a hash, in the path or as ?h=
    const hash = url.searchParams.get("h") ?? parts[at + 1] ?? "";
    if (hash && !/^[0-9a-f]+$/i.test(hash)) return null;
    return { provider: "vimeo", ref: hash ? `${parts[at]}:${hash}` : parts[at] };
  }
  if (host.endsWith("mediadelivery.net")) {
    const [, library, id] = parts;
    return library === bunnyLibraryId && GUID.test(id ?? "") ? { provider: "bunny", ref: id.toLowerCase() } : null;
  }
  return /\.(mp4|webm|m4v)$/i.test(url.pathname) ? { provider: "file", ref: url.href } : null;
}

export function publicEmbedUrl(provider: "youtube" | "vimeo", ref: string): string {
  if (provider === "youtube") return `https://www.youtube-nocookie.com/embed/${ref}?rel=0&modestbranding=1&playsinline=1`;
  const [id, hash] = ref.split(":");
  return `https://player.vimeo.com/video/${id}?dnt=1${hash ? `&h=${hash}` : ""}`;
}
