import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { formatDuration, parseDuration, parsePrice } from "../../lib/format.ts";
import { percentDone, resumeLessonId } from "../../lib/progress.ts";
import { safePath } from "../../lib/safe-path.ts";
import { bunnyEmbedUrl, bunnyUploadSignature, parseVideoLink } from "../../lib/video.ts";

const GUID = "0a1b2c3d-0000-4000-8000-0123456789ab";
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

test("prices are stored in agorot", () => {
  assert.equal(parsePrice("499"), 49900);
  assert.equal(parsePrice("₪1,299.90"), 129990);
  assert.equal(parsePrice("19.99"), 1999);
  assert.equal(parsePrice(""), null);
  for (const bad of ["-5", "abc", "1.999", "1e5"]) assert.equal(parsePrice(bad), undefined, bad);
});

test("durations round-trip", () => {
  assert.equal(parseDuration("12:30"), 750);
  assert.equal(parseDuration("1:02:03"), 3723);
  assert.equal(formatDuration(3723), "1:02:03");
  assert.equal(formatDuration(750), "12:30");
  assert.equal(parseDuration("12:99"), undefined);
});

test("redirects stay on this site", () => {
  assert.equal(safePath("/learn/ai-video?x=1"), "/learn/ai-video?x=1");
  for (const bad of ["https://evil.com", "//evil.com", "/\\evil.com", "/.//evil.com", "javascript:alert(1)", "/\t/evil.com", null, 5])
    assert.equal(safePath(bad), "/dashboard", String(bad));
});

test("video links: known hosts only", () => {
  assert.deepEqual(parseVideoLink("https://www.youtube.com/watch?v=abcdefghijk&t=3"), { provider: "youtube", ref: "abcdefghijk" });
  assert.deepEqual(parseVideoLink("https://youtu.be/abcdefghijk"), { provider: "youtube", ref: "abcdefghijk" });
  assert.deepEqual(parseVideoLink("https://vimeo.com/123456/abc123"), { provider: "vimeo", ref: "123456:abc123" });
  assert.deepEqual(parseVideoLink("https://player.vimeo.com/video/123456?h=abc123"), { provider: "vimeo", ref: "123456:abc123" });
  assert.deepEqual(parseVideoLink(`https://iframe.mediadelivery.net/embed/77/${GUID}`, "77"), { provider: "bunny", ref: GUID });
  assert.equal(parseVideoLink(`https://iframe.mediadelivery.net/embed/78/${GUID}`, "77"), null);
  assert.equal(parseVideoLink("https://cdn.test/a.mp4")?.provider, "file");
  for (const bad of ["http://cdn.test/a.mp4", "javascript:alert(1)//a.mp4", "https://evil.test/page", "https://youtube.com.evil.test/watch?v=abcdefghijk", "", GUID])
    assert.equal(parseVideoLink(bad), null, bad);
});

test("Bunny signatures follow the documented order", () => {
  const url = new URL(bunnyEmbedUrl({ libraryId: "77", tokenKey: "key", videoId: GUID, expires: 1700000000 }));
  assert.equal(url.pathname, `/embed/77/${GUID}`);
  assert.equal(url.searchParams.get("token"), sha(`key${GUID}1700000000`));
  assert.equal(url.searchParams.get("expires"), "1700000000");
  assert.equal(bunnyUploadSignature({ libraryId: "77", apiKey: "api", videoId: GUID, expires: 1700000000 }), sha(`77api1700000000${GUID}`));
});

test("progress and resume", () => {
  const p = (lesson_id: string, done: boolean, at: number) => ({
    lesson_id, completed_at: done ? "2026-01-01" : null, updated_at: `2026-01-0${at}`,
  });
  const ids = ["a", "b", "c"];
  assert.equal(percentDone(ids, [p("a", true, 1), p("gone", true, 1)]), 33);
  assert.equal(percentDone([], []), 0);
  assert.equal(resumeLessonId(ids, []), "a");
  assert.equal(resumeLessonId(ids, [p("a", true, 1), p("b", false, 2)]), "b");
  assert.equal(resumeLessonId(ids, [p("b", true, 2)]), "c");
  assert.equal(resumeLessonId(ids, [p("c", true, 2)]), "a");
  assert.equal(resumeLessonId(ids, ids.map((i) => p(i, true, 1))), "a");
  assert.equal(resumeLessonId([], []), null);
});
