import type { Metadata } from "next";
import Link from "next/link";
import { confirmLink } from "@/app/actions/auth";
import { ActionForm } from "@/components/form";

export const metadata: Metadata = { title: "אישור", robots: { index: false }, referrer: "no-referrer" };

const TEXT: Record<string, [string, string]> = {
  email: ["אימות כתובת המייל", "לחיצה אחת, והחשבון מוכן."],
  email_change: ["אימות כתובת חדשה", "לחיצה אחת, והכתובת תתעדכן."],
  invite: ["הגישה שלך מוכנה", "בשלב הבא תבחרו סיסמה."],
  recovery: ["איפוס סיסמה", "בשלב הבא תבחרו סיסמה חדשה."],
};

export default async function Confirm({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string }> }) {
  const { token_hash, type = "" } = await searchParams;
  const text = Object.hasOwn(TEXT, type) ? TEXT[type] : null;
  if (!token_hash || !text)
    return (
      <>
        <h1 className="text-3xl">הקישור לא תקין</h1>
        <p className="mt-2 mb-6 text-ash">ייתכן שהוא הועתק חלקית. נסו ללחוץ עליו שוב מתוך המייל.</p>
        <Link className="link" href="/login">להתחברות</Link>
      </>
    );
  return (
    <>
      <h1 className="text-3xl">{text[0]}</h1>
      <p className="mt-2 mb-7 text-ash">{text[1]}</p>
      <ActionForm action={confirmLink} submit="המשך">
        <input type="hidden" name="token_hash" value={token_hash} />
        <input type="hidden" name="type" value={type} />
      </ActionForm>
      <p className="mt-6"><Link className="link" href="/forgot-password">הקישור לא עובד? לבקשת קישור חדש</Link></p>
    </>
  );
}
