import type { Metadata } from "next";
import Link from "next/link";
import { saveSettings } from "@/app/actions/admin";
import { ListField } from "@/components/admin/list-field";
import { MediaField } from "@/components/admin/media-field";
import { ActionForm, Field } from "@/components/form";
import { LEGAL } from "@/components/site/chrome";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data";

export const metadata: Metadata = { title: "הגדרות האתר" };

export default async function SettingsPage() {
  await requireAdmin();
  const s = await getSettings();
  return (
    <>
      <h1 className="h-section">הגדרות האתר</h1>
      <p className="mt-2 mb-8 text-ash">את המחיר קובעים בעמוד של כל <Link className="link" href="/admin/courses">קורס</Link>.</p>
      <ActionForm action={saveSettings} submit="שמירת ההגדרות" className="grid gap-10">
        <fieldset className="grid gap-5"><legend className="mb-4 text-2xl font-semibold">מותג</legend>
          <Field label="שם המותג"><input className="input" name="brand_name" defaultValue={s.brand_name} required maxLength={80} /></Field>
          <MediaField name="logo_url" label="לוגו" initial={s.logo_url} hint="PNG או WebP עם רקע שקוף, בצבע בהיר" />
        </fieldset>
        <fieldset className="grid gap-6"><legend className="mb-4 text-2xl font-semibold">טקסטים בדף הבית</legend>
          <ListField name="hooks" label="השאלות הגדולות בפתיחה" initial={s.hooks} titleLabel="שאלה" textLabel="מה עונים עליה" />
          <Field label="משפט ראשי"><input className="input" name="hero_title" defaultValue={s.hero_title} maxLength={200} /></Field>
          <Field label="משפט שני"><textarea className="input !min-h-20" name="hero_text" defaultValue={s.hero_text} maxLength={1000} /></Field>
          <Field label="כותרת השיחה עם העורך"><input className="input" name="chat_title" defaultValue={s.chat_title} maxLength={200} /></Field>
          <ListField name="chat" label="הודעות בשיחה" initial={s.chat} titleLabel="הודעה" textLabel='מי כותב. "אני" מופיע בצד שלך' />
          <Field label="המשפט אחרי השיחה"><input className="input" name="chat_answer" defaultValue={s.chat_answer} maxLength={300} /></Field>
          <Field label="כותרת לאנשים פרטיים"><input className="input" name="personal_title" defaultValue={s.personal_title} maxLength={200} /></Field>
          <ListField name="personal" label="מה מקבלים אנשים פרטיים" initial={s.personal} />
          <Field label="הבהרה על רווחים" hint="כדאי להשאיר. הבטחת רווח בפרסום עלולה להיחשב להטעיה"><input className="input" name="personal_note" defaultValue={s.personal_note} maxLength={500} /></Field>
          <Field label="כותרת לבעלי עסקים"><input className="input" name="business_title" defaultValue={s.business_title} maxLength={200} /></Field>
          <ListField name="business" label="מה מקבלים בעלי עסקים" initial={s.business} />
          <Field label="כותרת הסיום"><input className="input" name="closing_title" defaultValue={s.closing_title} maxLength={200} /></Field>
        </fieldset>
        <fieldset className="grid gap-5 sm:grid-cols-2"><legend className="mb-4 text-2xl font-semibold">יצירת קשר</legend>
          <Field label="מייל"><input className="input" dir="ltr" type="email" name="contact_email" defaultValue={s.contact_email} /></Field>
          <Field label="טלפון"><input className="input" dir="ltr" name="contact_phone" defaultValue={s.contact_phone} maxLength={30} /></Field>
          <Field label="WhatsApp"><input className="input" dir="ltr" name="whatsapp" defaultValue={s.whatsapp} placeholder="0501234567" /></Field>
          <Field label="Instagram"><input className="input" dir="ltr" name="instagram_url" defaultValue={s.instagram_url} placeholder="https://" /></Field>
          <Field label="YouTube"><input className="input" dir="ltr" name="youtube_url" defaultValue={s.youtube_url} placeholder="https://" /></Field>
          <Field label="TikTok"><input className="input" dir="ltr" name="tiktok_url" defaultValue={s.tiktok_url} placeholder="https://" /></Field>
          <div className="sm:col-span-2"><Field label="פרטי העסק" hint="שם העסק, מספר עוסק וכתובת. יופיעו בתחתית האתר"><textarea className="input" name="business_details" defaultValue={s.business_details} /></Field></div>
        </fieldset>
        <fieldset className="grid gap-5"><legend className="text-2xl font-semibold">עמודים משפטיים</legend>
          <p className="text-ash">עמוד ריק לא מוצג באתר. מומלץ לקבל את הנוסח מעורך דין לפני ההשקה.</p>
          {(Object.keys(LEGAL) as (keyof typeof LEGAL)[]).map((k) => (
            <Field key={k} label={LEGAL[k]}><textarea className="input" name={k} defaultValue={s[k]} /></Field>
          ))}
        </fieldset>
      </ActionForm>
    </>
  );
}
