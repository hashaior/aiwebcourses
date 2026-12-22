// One command for local work: starts Supabase in Docker, writes .env.local,
// and creates a local admin. Safe to run again. Never touches a remote project.
import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const ADMIN = { email: "admin@example.com", password: "local-admin-123" };

try {
  execSync("npx supabase start", { stdio: "inherit" });
} catch {
  console.error("\nSupabase לא עלה. ודאו ש-Docker Desktop מותקן ופועל, והריצו שוב.");
  process.exit(1);
}
const status = Object.fromEntries(
  execSync("npx supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
    .split(/\r?\n/)
    .map((line) => line.match(/^([A-Z0-9_]+)="?(.*?)"?$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
const values = {
  NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY ?? status.ANON_KEY,
  SUPABASE_SECRET_KEY: status.SECRET_KEY ?? status.SERVICE_ROLE_KEY,
};
if (Object.values(values).some((v) => !v)) {
  console.error("לא הצלחנו לקרוא את המפתחות מ-supabase status.");
  process.exit(1);
}

if (existsSync(".env.local") && !readFileSync(".env.local", "utf8").includes(values.NEXT_PUBLIC_SUPABASE_URL)) {
  console.error("הקובץ .env.local כבר קיים ומצביע על פרויקט אחר. שנו את שמו והריצו שוב.");
  process.exit(1);
}
if (!existsSync(".env.local")) {
  const text = Object.entries(values).reduce(
    (all, [key, value]) => all.replace(new RegExp(`^${key}=.*$`, "m"), () => `${key}=${value}`),
    readFileSync(".env.example", "utf8"),
  );
  writeFileSync(".env.local", text);
}

const service = createClient(values.NEXT_PUBLIC_SUPABASE_URL, values.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const created = await service.auth.admin.createUser({ ...ADMIN, email_confirm: true, user_metadata: { full_name: "מנהל מקומי" } });
if (created.error && created.error.code !== "email_exists") throw created.error;
const { error } = await service.from("profiles").update({ role: "admin" }).eq("email", ADMIN.email);
if (error) throw new Error(error.message);

console.log(`
הכול מוכן. עכשיו הריצו: npm run dev

האתר:    http://localhost:3000
מנהל:    ${ADMIN.email}
סיסמה:   ${ADMIN.password}
מיילים:  http://127.0.0.1:54324
`);
