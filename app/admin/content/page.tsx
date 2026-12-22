import type { Metadata } from "next";
import { deleteContent, saveGalleryItem, saveTestimonial } from "@/app/actions/admin";
import { MediaField } from "@/components/admin/media-field";
import { ActionForm, Check, Field } from "@/components/form";
import { requireAdmin } from "@/lib/auth";
import { db, must } from "@/lib/supabase";
import type { GalleryItem, Testimonial } from "@/lib/types";

export const metadata: Metadata = { title: "גלריה והמלצות" };

function GalleryForm({ item }: { item?: GalleryItem }) {
  return (
    <ActionForm action={saveGalleryItem} submit={item ? "שמירה" : "הוספה"} resetOnSuccess={!item}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="שם"><input className="input" name="title" defaultValue={item?.title} required maxLength={200} /></Field>
        <Field label="תיאור"><input className="input" name="caption" defaultValue={item?.caption} /></Field>
      </div>
      <MediaField video name="video_url" label="סרטון" initial={item?.video_url ?? null} hint="קטע קצר, mp4 או webm, עד 50 MB. הסרטון פתוח לכולם" />
      <MediaField name="poster_url" label="תמונת פתיחה" initial={item?.poster_url ?? null} hint="לא חובה. מוצגת עד שלוחצים על הסרטון" />
      <div className="flex flex-wrap gap-x-8">
        <Check name="is_published" label="מוצג באתר" defaultChecked={item?.is_published ?? true} />
      </div>
    </ActionForm>
  );
}

function TestimonialForm({ item }: { item?: Testimonial }) {
  return (
    <ActionForm action={saveTestimonial} submit={item ? "שמירה" : "הוספה"} resetOnSuccess={!item}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="שם"><input className="input" name="author" defaultValue={item?.author} required maxLength={120} /></Field>
        <Field label="תפקיד"><input className="input" name="role" defaultValue={item?.role} /></Field>
      </div>
      <Field label="ההמלצה"><textarea className="input" name="quote" defaultValue={item?.quote} required maxLength={2000} /></Field>
      <Check name="is_published" label="מוצג באתר" defaultChecked={item?.is_published} />
    </ActionForm>
  );
}

function Row({ table, id, name, shown, children }: { table: string; id: string; name: string; shown: boolean; children: React.ReactNode }) {
  return (
    <details className="border-b border-line">
      <summary className="flex min-h-14 items-center gap-3 hover:text-lilac">{name}{!shown && <span className="tag">מוסתר</span>}<span className="ms-auto text-ash">עריכה</span></summary>
      <div className="grid gap-5 py-5">
        {children}
        <ActionForm action={deleteContent} submit="מחיקה" buttonClass="btn btn-sm text-bad hover:bg-slate" confirm={`למחוק את "${name}"?`}>
          <input type="hidden" name="table" value={table} /><input type="hidden" name="id" value={id} />
        </ActionForm>
      </div>
    </details>
  );
}

export default async function Content() {
  await requireAdmin();
  const client = await db();
  const [gallery, testimonials] = await Promise.all([
    client.from("gallery_items").select("*").order("position").then((r) => must(r) as GalleryItem[]),
    client.from("testimonials").select("*").order("position").then((r) => must(r) as Testimonial[]),
  ]);
  return (
    <>
      <h1 className="h-section">גלריה והמלצות</h1>
      <section className="mt-10">
        <h2 className="text-2xl">גלריית סרטונים</h2>
        <div className="mt-3 border-t border-line">
          {gallery.map((g) => <Row key={g.id} table="gallery_items" id={g.id} name={g.title} shown={g.is_published}><GalleryForm item={g} /></Row>)}
        </div>
        <details className="panel mt-5 p-6"><summary className="font-semibold">הוספה לגלריה</summary><div className="mt-5"><GalleryForm /></div></details>
      </section>
      <section className="mt-14">
        <h2 className="text-2xl">המלצות</h2>
        <p className="mt-1 text-ash">כל עוד אין המלצה שמוצגת, האתר מציג מקומות ריקים. מפרסמים רק המלצות אמיתיות, באישור מי שכתב אותן.</p>
        <div className="mt-3 border-t border-line">
          {testimonials.map((t) => <Row key={t.id} table="testimonials" id={t.id} name={t.author} shown={t.is_published}><TestimonialForm item={t} /></Row>)}
        </div>
        <details className="panel mt-5 p-6"><summary className="font-semibold">הוספת המלצה</summary><div className="mt-5"><TestimonialForm /></div></details>
      </section>
    </>
  );
}
