import "server-only";
import { bunny } from "./env";
import { bunnyUploadSignature } from "./video";

async function call(path: string, init?: RequestInit) {
  const keys = bunny();
  if (!keys) throw new Error("Bunny Stream is not configured");
  const res = await fetch(`https://video.bunnycdn.com/library/${keys.libraryId}/videos${path}`, {
    ...init,
    headers: { AccessKey: keys.apiKey, "Content-Type": "application/json", Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Bunny Stream answered ${res.status}`);
  return { keys, body: await res.json() };
}

/** Creates an empty video and returns what the browser needs to upload into it. */
export async function createBunnyUpload(title: string) {
  const { keys, body } = await call("", { method: "POST", body: JSON.stringify({ title }) });
  const videoId = String(body.guid);
  const expires = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
  return {
    videoId,
    headers: {
      AuthorizationSignature: bunnyUploadSignature({ ...keys, videoId, expires }),
      AuthorizationExpire: String(expires),
      VideoId: videoId,
      LibraryId: keys.libraryId,
    },
  };
}

// Bunny's status codes: 0 created, 1 uploaded, 2 processing, 3 transcoding,
// 4 finished, 5 error, 6 upload failed. Later codes only add playable renditions.
export async function bunnyStatus(videoId: string) {
  const { body } = await call(`/${videoId}`);
  const status = Number(body.status);
  return {
    ready: status === 4,
    failed: status === 5 || status === 6,
    seconds: Math.round(Number(body.length) || 0),
  };
}
