// End-to-end test in a real browser against a running site.
//
// Needs: the site at BASE_URL, and a LOCAL Supabase (npx supabase start).
// It creates and deletes data, so it refuses to run against a remote project.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

try { process.loadEnvFile(".env.local"); } catch {}
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright"); } catch { return createRequire("/")("playwright"); } })();
const { createClient } = require("@supabase/supabase-js");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const API = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!["localhost", "127.0.0.1"].includes(new URL(API).hostname)) throw new Error("Refusing to run: this is not a local Supabase.");
const DB = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const sql = (q) => execFileSync("psql", [DB, "-X", "-q", "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
const service = createClient(API, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });

const run = Date.now().toString(36);
const PASSWORD = "Correct-horse-42";
const mail = (name) => `${name}-${run}@example.com`;
const people = {};
for (const name of ["admin", "student", "other"]) {
  const { data, error } = await service.auth.admin.createUser({ email: mail(name), password: PASSWORD, email_confirm: true, user_metadata: { full_name: `בדיקה ${name}` } });
  if (error) throw error;
  people[name] = data.user.id;
}
sql(`update profiles set role = 'admin' where id = '${people.admin}'`);

const browser = await chromium.launch();
const problems = [];
let count = 0;
const step = async (name, fn) => { await fn(); count++; console.log(`ok - ${name}`); };
async function person(name) {
  const context = await browser.newContext({ baseURL: BASE, reducedMotion: "reduce" });
  const page = await context.newPage();
  page.setDefaultTimeout(6_000);
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("console", (m) => m.type() === "error" && !/status of 40[134]/.test(m.text()) && problems.push(m.text()));
  page.on("dialog", (d) => d.accept());
  if (name) {
    await page.goto("/login");
    await page.fill("[name=email]", mail(name));
    await page.fill("[name=password]", PASSWORD);
    await page.getByRole("button", { name: "כניסה" }).click();
    await page.waitForURL("**/dashboard");
  }
  return page;
}
const saved = (page, text = "נשמר.") => page.getByRole("status").filter({ hasText: text }).first().waitFor();

const slug = `e2e-${run}`;
let courseId, lessonId, secondId;
try {
  const guest = await person();
  await step("signed-out visitors are sent to login and return afterwards", async () => {
    for (const path of ["/dashboard", "/account", "/admin", "/admin/students"]) {
      await guest.goto(path);
      assert.equal(new URL(guest.url()).pathname, "/login", path);
    }
    await guest.goto("/login?next=https://evil.example");
    assert.equal(await guest.inputValue("[name=next]"), "/dashboard");
  });
  await step("a wrong password is refused and keeps the email", async () => {
    await guest.goto("/login");
    await guest.fill("[name=email]", mail("student"));
    await guest.fill("[name=password]", "wrong");
    await guest.getByRole("button", { name: "כניסה" }).click();
    await guest.getByText("המייל או הסיסמה לא נכונים.").waitFor();
    assert.equal(await guest.inputValue("[name=email]"), mail("student"));
  });

  const [admin, student] = [await person("admin"), await person("student")];
  await step("students cannot open the admin area", async () => {
    for (const path of ["/admin", "/admin/courses", "/admin/settings"]) {
      await student.goto(path);
      assert.equal(new URL(student.url()).pathname, "/dashboard", path);
    }
  });

  await step("admin creates a course, a module and two lessons", async () => {
    await admin.goto("/admin/courses");
    await admin.fill("[name=title]", "קורס בדיקה");
    await admin.fill("[name=slug]", slug);
    await admin.getByRole("button", { name: "יצירת קורס" }).click();
    await admin.waitForURL(/courses\/[0-9a-f-]{36}$/);
    courseId = admin.url().split("/").pop();
    await admin.fill("[name=title]", "מודול א");
    await admin.getByRole("button", { name: "הוספת מודול" }).click();
    await admin.getByRole("heading", { name: "מודול א" }).waitFor();
    for (const title of ["שיעור ראשון", "שיעור שני"]) {
      await admin.goto(`/admin/courses/${courseId}`);
      await admin.getByPlaceholder("שם השיעור").fill(title);
      await admin.getByRole("button", { name: "הוספת שיעור" }).click();
      await admin.waitForURL(/lessons\/[0-9a-f-]{36}$/);
      await admin.fill("textarea[name=description]", `תיאור סודי ${title}`);
      await admin.check("[name=is_published]");
      await admin.getByRole("button", { name: "שמירת השיעור" }).click();
      await saved(admin);
      [lessonId, secondId] = [lessonId ?? admin.url().split("/").pop(), admin.url().split("/").pop()];
    }
  });

  await step("price and landing-page text change without code", async () => {
    await guest.goto(`/courses/${slug}`);
    await guest.getByText("העמוד לא נמצא").waitFor();
    await admin.goto(`/admin/courses/${courseId}/details`);
    await admin.fill("[name=price]", "abc");
    await admin.getByRole("button", { name: "שמירת השינויים" }).click();
    await saved(admin, "המחיר לא תקין");
    await admin.fill("[name=price]", "1299.90");
    await admin.check("[name=is_published]");
    const outcomes = admin.getByRole("group", { name: "מה תדעו לעשות" });
    await outcomes.getByRole("button", { name: "הוספת שורה" }).click();
    await outcomes.getByLabel("כותרת").fill("תוצאה חדשה");
    await admin.getByRole("button", { name: "שמירת השינויים" }).click();
    await saved(admin);
    await guest.goto(`/courses/${slug}`);
    await guest.getByText("1,299.9").first().waitFor();
    await guest.getByText("תוצאה חדשה").waitFor();
    assert.ok(!(await guest.content()).includes("תיאור סודי"), "paid descriptions must not reach the landing page");
  });

  await step("video link and lesson image are saved, unknown links are refused", async () => {
    await admin.goto(`/admin/lessons/${lessonId}`);
    await admin.fill("[name=url]", "https://example.com/page");
    await admin.getByRole("button", { name: "שמירת הקישור" }).click();
    await saved(admin, "הקישור לא נתמך");
    await admin.fill("[name=url]", "https://youtu.be/abcdefghijk");
    await admin.getByRole("button", { name: "שמירת הקישור" }).click();
    await admin.getByText("מוכן לצפייה").waitFor();
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
    await admin.getByLabel("תמונת השיעור").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: png });
    await admin.getByText("השינוי ייכנס לתוקף אחרי השמירה.").waitFor();
    await admin.getByRole("button", { name: "שמירת השיעור" }).click();
    // The link form above also says "saved", so wait for the row itself.
    for (let i = 0; i < 20 && !sql(`select thumbnail_url from lessons where id = '${lessonId}'`); i++) await admin.waitForTimeout(100);
    assert.match(sql(`select thumbnail_url from lessons where id = '${lessonId}'`), /\/media\/[0-9a-f-]{36}\.png$/);
  });

  await step("a PDF is uploaded to the lesson", async () => {
    await admin.locator("input[accept^='.pdf']").setInputFiles({ name: "חוברת.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") });
    await admin.getByRole("link", { name: "חוברת.pdf" }).waitFor();
  });
  const fileUrl = `/api/files/${sql(`select id from lesson_files where lesson_id = '${lessonId}'`)}`;

  await step("lessons are reordered", async () => {
    await admin.goto(`/admin/courses/${courseId}`);
    await admin.getByRole("button", { name: "הזזת שיעור שני למעלה" }).click();
    await admin.locator("ol li").first().getByText("שיעור שני").waitFor();
    await admin.getByRole("button", { name: "הזזת שיעור שני למטה" }).click();
    await admin.locator("ol li").first().getByText("שיעור ראשון").waitFor();
  });

  await step("without access: lesson, file and progress are all refused", async () => {
    await guest.goto(`/learn/${slug}/${lessonId}`);
    assert.equal(new URL(guest.url()).pathname, "/login");
    await student.goto(`/learn/${slug}/${lessonId}`);
    assert.equal(new URL(student.url()).pathname, `/courses/${slug}`);
    assert.equal((await student.request.get(fileUrl, { maxRedirects: 0 })).status(), 404);
    assert.equal((await student.request.post("/api/progress", { data: { lessonId, completed: true } })).status(), 403);
    assert.equal((await guest.request.post("/api/progress", { data: { lessonId, completed: true } })).status(), 401);
  });
  await step("the database API refuses a student who skips the site", async () => {
    const direct = createClient(API, ANON, { auth: { persistSession: false } });
    await direct.auth.signInWithPassword({ email: mail("student"), password: PASSWORD });
    assert.deepEqual((await direct.from("lesson_videos").select("*")).data, []);
    assert.deepEqual((await direct.from("lessons").select("*").eq("id", lessonId)).data, []);
    assert.ok((await direct.from("course_access").insert({ user_id: people.student, course_id: courseId })).error);
    assert.ok((await direct.from("profiles").update({ role: "admin" }).eq("id", people.student)).error);
  });

  await step("admin finds the student and opens access", async () => {
    await admin.goto(`/admin/students?q=${encodeURIComponent(mail("student"))}`);
    await admin.getByRole("link", { name: "בדיקה student" }).click();
    await admin.locator("li", { hasText: "קורס בדיקה" }).getByRole("button", { name: "פתיחת גישה" }).click();
    await admin.getByRole("button", { name: "ביטול גישה" }).waitFor();
  });
  await step("the student watches, downloads, completes, and resumes at the next lesson", async () => {
    await student.goto("/dashboard");
    await student.getByRole("link", { name: "להתחיל את הקורס" }).click();
    await student.waitForURL(`**/learn/${slug}/${lessonId}`);
    assert.match(await student.locator("iframe").getAttribute("src"), /youtube-nocookie\.com\/embed\/abcdefghijk/);
    const file = await student.request.get(fileUrl);
    assert.equal(await file.text(), "%PDF-1.4 test");
    await student.getByRole("button", { name: "סימון כהושלם" }).click();
    await student.getByRole("button", { name: "השיעור הושלם" }).waitFor();
    await student.getByText("50%").first().waitFor();
    await student.goto("/dashboard");
    await student.getByRole("link", { name: "להמשיך מאיפה שעצרתי" }).click();
    await student.waitForURL(`**/learn/${slug}/${secondId}`);
  });
  await step("playback position is stored, and a lesson can be reopened", async () => {
    const post = (data) => student.request.post("/api/progress", { data });
    assert.equal((await post({ lessonId: secondId, position: 125 })).status(), 204);
    assert.equal((await post({ lessonId: secondId, completed: true })).status(), 204);
    assert.equal(sql(`select position_seconds || ',' || (completed_at is not null) from lesson_progress where lesson_id = '${secondId}'`), "125,true");
    assert.equal((await post({ lessonId: secondId, position: -1 })).status(), 400);
  });
  await step("an unpublished course stays open to its owner and closed to everyone else", async () => {
    sql(`update courses set is_published = false where id = '${courseId}'`);
    await student.goto(`/learn/${slug}/${lessonId}`);
    await student.getByRole("heading", { name: "שיעור ראשון" }).waitFor();
    await guest.goto(`/courses/${slug}`);
    await guest.getByText("העמוד לא נמצא").waitFor();
    sql(`update courses set is_published = true where id = '${courseId}'`);
  });
  await step("revoking access closes the course at once", async () => {
    await admin.reload();
    await admin.getByRole("button", { name: "ביטול גישה" }).click();
    await admin.getByText("הגישה בוטלה ב").waitFor();
    await student.goto(`/learn/${slug}/${lessonId}`);
    assert.equal(new URL(student.url()).pathname, `/courses/${slug}`);
    assert.equal((await student.request.get(fileUrl, { maxRedirects: 0 })).status(), 404);
  });
  await step("a free preview opens without an account", async () => {
    await admin.goto(`/admin/lessons/${lessonId}`);
    await admin.check("[name=is_free_preview]");
    await admin.getByRole("button", { name: "שמירת השיעור" }).click();
    await saved(admin);
    await guest.goto(`/learn/${slug}/${lessonId}`);
    await guest.getByText("זה שיעור פתוח מתוך הקורס המלא.").waitFor();
  });
  await step("a course with a customer record cannot be deleted", async () => {
    await admin.goto(`/admin/courses/${courseId}/details`);
    await admin.getByRole("button", { name: "מחיקת הקורס" }).click();
    await admin.getByText("אי אפשר למחוק קורס שיש לו תלמידים").waitFor();
  });
  await step("profile changes are saved, and signing out ends the session", async () => {
    await student.goto("/account");
    await student.fill("[name=full_name]", "שם חדש");
    await student.getByRole("button", { name: "שמירה" }).click();
    await saved(student, "הפרטים נשמרו.");
    await student.getByRole("button", { name: "יציאה" }).click();
    await student.waitForURL(BASE + "/");
    await student.goto("/dashboard");
    assert.equal(new URL(student.url()).pathname, "/login");
  });
  await step("no page overflows on a phone", async () => {
    await admin.setViewportSize({ width: 360, height: 740 });
    for (const path of ["/", `/courses/${slug}`, `/learn/${slug}`, `/learn/${slug}/${lessonId}`, "/dashboard", "/account", "/admin", "/admin/courses", `/admin/courses/${courseId}`, `/admin/courses/${courseId}/details`, `/admin/lessons/${lessonId}`, "/admin/students", `/admin/students/${people.student}`, "/admin/content", "/admin/settings"]) {
      await admin.goto(path);
      const extra = await admin.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(extra <= 0, `${path} is ${extra}px too wide`);
    }
  });
  assert.deepEqual(problems, [], "browser errors");
  console.log(`\nAll ${count} end-to-end tests passed.`);
} finally {
  await browser.close();
  if (courseId) sql(`delete from course_access where course_id = '${courseId}'; delete from courses where id = '${courseId}'`);
  for (const id of Object.values(people)) await service.auth.admin.deleteUser(id);
}
