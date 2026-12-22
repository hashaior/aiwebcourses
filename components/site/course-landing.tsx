import { ArrowLeft, Check, ChevronDown, Play } from "lucide-react";
import Link from "next/link";
import { Frame } from "@/components/frame";
import { currentUser } from "@/lib/auth";
import { getCurriculum, getSettings } from "@/lib/data";
import { formatDuration, formatPrice, lessonCount } from "@/lib/format";
import { db, must } from "@/lib/supabase";
import type { Course, GalleryItem, ListItem, Testimonial } from "@/lib/types";
import { HookHero } from "./hook-hero";

async function owns(courseId: string) {
  return (await currentUser()) ? Boolean(must(await (await db()).rpc("has_course_access", { p_course: courseId }))) : false;
}

export async function CourseLanding({ course, home }: { course: Course; home?: boolean }) {
  const client = await db();
  const [settings, curriculum, gallery, testimonials, owned, user] = await Promise.all([
    getSettings(),
    getCurriculum(course.id),
    client.from("gallery_items").select("*").eq("is_published", true).order("position").then((r) => must(r) as GalleryItem[]),
    client.from("testimonials").select("*").eq("is_published", true).order("position").then((r) => must(r) as Testimonial[]),
    owns(course.id),
    currentUser(),
  ]);
  const lessons = curriculum.flatMap((m) => m.lessons);
  const free = lessons.filter((l) => l.is_free_preview);
  const href = owned ? `/learn/${course.slug}` : user ? "/dashboard" : "/signup";
  const label = owned ? "להמשך הלמידה" : "להצטרפות לקורס";
  const price = course.price_agorot === null ? null : formatPrice(course.price_agorot);
  const cta = <Link href={href} className="btn btn-main min-h-13 px-7 text-lg">{label}</Link>;
  const watch = free[0] && (
    <Link href={`/learn/${course.slug}/${free[0].id}`} className="btn btn-quiet min-h-13 px-6 text-lg">
      <Play size={18} aria-hidden /> צפייה בשיעור ראשון
    </Link>
  );
  const pitch = home && settings.hooks.length > 0;

  return (
    <main id="main" className="pb-16 sm:pb-0">
      {pitch ? (
        <HookHero hooks={settings.hooks} title={settings.hero_title || course.title} text={settings.hero_text}>{cta}{watch}</HookHero>
      ) : (
        <section className="stage">
          <div className="wrap grid items-center gap-10 py-14 lg:grid-cols-2 lg:py-20">
            <div>
              <h1 className="big">{course.title}</h1>
              <p className="mt-4 text-xl text-[#d3d0e2]">{course.subtitle}</p>
              {course.description && <p className="mt-4 whitespace-pre-line text-[#b5b1c9]">{course.description}</p>}
              <div className="mt-7 flex flex-wrap gap-3">{cta}{watch}</div>
            </div>
            <Frame src={course.thumbnail_url} className="rounded-2xl" />
          </div>
        </section>
      )}

      {pitch && settings.chat.length > 0 && (
        <section className="wrap mt-24 grid items-center gap-x-16 gap-y-10 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <h2 className="big">{settings.chat_title}</h2>
            {settings.chat_answer && <p className="mt-5 max-w-[24ch] text-2xl text-lilac sm:text-3xl">{settings.chat_answer}</p>}
          </div>
          <ul className="panel grid gap-2.5 p-5 sm:p-8">
            {settings.chat.map((m, i) => (
              <li key={i} className={`bubble ${m.text === "אני" ? "bubble-me" : "bubble-them"}`}><span className="sr-only">{m.text}: </span>{m.title}</li>
            ))}
          </ul>
        </section>
      )}

      {pitch && (settings.personal.length > 0 || settings.business.length > 0) && (
        <section className="mt-28 grid lg:grid-cols-2" aria-label="למי הקורס מתאים">
          <Door color="bg-violet" who="בשבילך" title={settings.personal_title} items={settings.personal} note={settings.personal_note} href={href} label={label} />
          <Door color="bg-[#1f4fd8]" who="בשביל העסק שלך" title={settings.business_title} items={settings.business} href={href} label={label} />
        </section>
      )}

      {free.length > 0 && (
        <section className="wrap rise mt-28 grid items-center gap-8 lg:grid-cols-[1.5fr_1fr] lg:gap-14">
          <Link href={`/learn/${course.slug}/${free[0].id}`} className="group relative block aspect-video overflow-hidden rounded-2xl" aria-label={`צפייה בשיעור ${free[0].title}`}>
            <Frame src={course.thumbnail_url} className="rounded-2xl" />
            <span className="absolute inset-0 grid place-items-center">
              <span className="grid size-20 place-items-center rounded-full bg-paper text-ink"><Play size={30} fill="currentColor" aria-hidden /></span>
            </span>
          </Link>
          <div>
            <h2 className="h-section">מתחילים לצפות עכשיו</h2>
            <p className="mt-3 text-ash">השיעורים האלה פתוחים לכולם, בלי הרשמה.</p>
            <ul className="mt-5 border-t border-line">
              {free.map((l) => (
                <li key={l.id} className="border-b border-line">
                  <Link href={`/learn/${course.slug}/${l.id}`} className="flex min-h-14 items-center gap-3 hover:text-lilac">
                    <Play size={16} aria-hidden /> {l.title}
                    <span className="ms-auto text-ash tabular-nums">{formatDuration(l.duration_seconds)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {course.outcomes.length > 0 && (
        <section id="learn" className="wrap rise mt-28">
          <h2 className="big">מה יוצא לך מהידיים</h2>
          <ul className="mt-8 grid gap-x-14 sm:grid-cols-2">
            {course.outcomes.map((o) => (
              <li key={o.title} className="border-t border-line py-6">
                <h3 className="font-display text-2xl font-bold">{o.title}</h3>
                <p className="mt-1.5 text-ash">{o.text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {curriculum.length > 0 && (
        <section id="curriculum" className="wrap rise mt-28">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="h-section">תוכנית הקורס</h2>
            <p className="text-ash">{curriculum.length} מודולים, {lessonCount(lessons.length)}</p>
          </div>
          <div className="panel mt-8 divide-y divide-line overflow-hidden">
            {curriculum.map((m, i) => (
              <details key={m.id} className="group" open={i === 0}>
                <summary className="grid items-center gap-x-8 gap-y-3 px-5 py-5 hover:bg-slate sm:px-7 md:grid-cols-[1.1fr_1fr_auto]">
                  <span>
                    <span className="block text-xl font-semibold">{m.title}</span>
                    <span className="block text-ash">{m.description}</span>
                  </span>
                  {/* The module drawn as a track in an editor: one clip per lesson. */}
                  <span className="flex h-9 gap-1" aria-hidden>
                    {m.lessons.map((l) => (
                      <span key={l.id} className={`flex-1 rounded-sm ${l.is_free_preview ? "bg-sky" : "bg-violet/55"}`} />
                    ))}
                  </span>
                  <span className="flex items-center gap-2 text-ash">
                    {lessonCount(m.lessons.length)}
                    <ChevronDown size={20} aria-hidden className="transition-transform group-open:rotate-180" />
                  </span>
                </summary>
                <ol className="px-5 pb-5 sm:px-7">
                  {m.lessons.map((l) => (
                    <li key={l.id} className="flex min-h-12 items-center gap-3 border-t border-line">
                      {l.is_free_preview ? (
                        <Link href={`/learn/${course.slug}/${l.id}`} className="link">{l.title}</Link>
                      ) : l.title}
                      {l.is_free_preview && <span className="tag tag-on">צפייה חופשית</span>}
                      <span className="ms-auto text-ash tabular-nums">{formatDuration(l.duration_seconds)}</span>
                    </li>
                  ))}
                </ol>
              </details>
            ))}
          </div>
        </section>
      )}

      {gallery.length > 0 && (
        <section id="gallery" className="rise mt-28">
          <div className="wrap"><h2 className="h-section">דוגמאות לסרטונים</h2></div>
          <ul className="wrap mt-8 grid gap-x-5 gap-y-8 md:grid-cols-3">
            {gallery.map((g) => (
              <li key={g.id}>
                {g.video_url ? (
                  <video src={g.video_url} poster={g.poster_url ?? undefined} controls preload="metadata" playsInline aria-label={g.title} className="aspect-video w-full rounded-2xl bg-black object-contain" />
                ) : (
                  <Frame src={g.poster_url} className="rounded-2xl">הסרטון יעלה בקרוב</Frame>
                )}
                <h3 className="mt-3 text-lg">{g.title}</h3>
                <p className="text-ash">{g.caption}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(course.benefits.length > 0 || course.audience.length > 0) && (
        <section className={`wrap rise mt-28 grid gap-x-14 gap-y-16 ${course.audience.length && course.benefits.length ? "lg:grid-cols-2" : ""}`}>
          {course.benefits.length > 0 && (
            <div>
              <h2 className="h-section">מה מקבלים</h2>
              <ul className={`mt-6 grid gap-x-10 gap-y-6 ${course.audience.length ? "" : "sm:grid-cols-2 lg:grid-cols-4"}`}>
                {course.benefits.map((b) => (
                  <li key={b.title} className="grid grid-cols-[1.75rem_1fr] gap-x-2">
                    <Check className="mt-1 text-sky" size={20} aria-hidden />
                    <div><h3 className="text-lg leading-7">{b.title}</h3><p className="text-ash">{b.text}</p></div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {course.audience.length > 0 && (
            <div>
              <h2 className="h-section">למי הקורס מתאים</h2>
              <dl className="mt-6">
                {course.audience.map((a) => (
                  <div key={a.title} className="grid gap-x-6 border-b border-line py-4 first:pt-0 sm:grid-cols-[9.5rem_1fr]">
                    <dt className="text-lg font-semibold">{a.title}</dt><dd className="text-ash">{a.text}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>
      )}

      <section className="wrap rise mt-28">
        <h2 className="h-section">מה אומרים התלמידים</h2>
        <ul className="mt-8 grid gap-5 md:grid-cols-3">
          {testimonials.length > 0
            ? testimonials.map((t) => (
                <li key={t.id} className="panel p-6">
                  <figure className="flex h-full flex-col justify-between gap-5">
                    <blockquote className="text-lg whitespace-pre-line">{t.quote}</blockquote>
                    <figcaption><span className="font-semibold">{t.author}</span>{t.role && <span className="block text-ash">{t.role}</span>}</figcaption>
                  </figure>
                </li>
              ))
            : [1, 2, 3].map((n) => (
                <li key={n} className="grid min-h-40 place-items-center rounded-[14px] border border-dashed border-line-strong p-6 text-center text-ash">
                  מקום שמור להמלצה של תלמיד
                </li>
              ))}
        </ul>
      </section>

      {course.faqs.length > 0 && (
        <section id="faq" className="wrap rise mt-28 grid gap-6 lg:grid-cols-[1fr_1.6fr]">
          <h2 className="h-section">שאלות נפוצות</h2>
          <div className="border-t border-line">
            {course.faqs.map((f) => (
              <details key={f.title} className="group border-b border-line">
                <summary className="flex min-h-16 items-center justify-between gap-4 py-3 text-lg font-medium hover:text-lilac">
                  {f.title}
                  <ChevronDown size={20} aria-hidden className="shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="pb-5 whitespace-pre-line text-ash">{f.text}</p>
              </details>
            ))}
          </div>
        </section>
      )}

      <section id="join" className="wrap mt-28">
        <div className="grid items-center gap-8 rounded-2xl border border-line bg-linear-to-l from-[#1b1539] to-[#101c38] p-7 sm:p-12 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <h2 className="big">{(home && settings.closing_title) || course.title}</h2>
            <p className="mt-4 max-w-xl text-lg text-[#c9c6d8]">תשלום אחד, גישה לכל החיים, כולל שיעורים שיתווספו לקורס בהמשך.</p>
          </div>
          <div className="lg:text-center">
            <p className={price ? "text-5xl font-semibold tabular-nums" : "text-xl font-medium"}>{price ?? "המחיר יפורסם בקרוב"}</p>
            <div className="mt-5">{cta}</div>
            {!owned && <p className="mt-3 text-[#c9c6d8]">התשלום באתר עוד לא נפתח. בינתיים אפשר לפתוח חשבון.</p>}
          </div>
        </div>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-line bg-coal px-5 py-2.5 sm:hidden">
        <span className="font-semibold tabular-nums">{price ?? "גישה לכל החיים"}</span>
        <Link href={href} className="btn btn-main">{label}</Link>
      </div>
    </main>
  );
}

/** One of two full-colour halves: the same course, sold to two kinds of people. */
function Door({ color, who, title, items, note, href, label }: { color: string; who: string; title: string; items: ListItem[]; note?: string; href: string; label: string }) {
  if (!items.length) return null;
  return (
    <div className={`door flex flex-col px-5 py-14 sm:px-12 lg:px-16 lg:py-20 ${color}`}>
      <p className="text-xl font-medium">{who}</p>
      <h2 className="mt-2 text-[clamp(2.1rem,4vw,3.5rem)]">{title}</h2>
      <ul className="mt-8 mb-9 grid gap-6">
        {items.map((i) => (
          <li key={i.title} className="border-t border-white/35 pt-4">
            <h3 className="font-display text-2xl font-bold">{i.title}</h3>
            <p className="mt-1 max-w-[46ch] text-lg">{i.text}</p>
          </li>
        ))}
      </ul>
      <div className="mt-auto">
        <Link href={href} className="btn min-h-13 bg-white px-7 text-lg text-ink hover:bg-[#e6e3f5]">{label}</Link>
        {note && <p className="mt-4 max-w-[52ch]">{note}</p>}
      </div>
    </div>
  );
}

export function CourseGrid({ courses }: { courses: Course[] }) {
  return (
    <section className="wrap mt-28">
      <h2 className="h-section">קורסים נוספים</h2>
      <ul className="mt-8 grid gap-6 md:grid-cols-3">
        {courses.map((c) => (
          <li key={c.id}>
            <Link href={`/courses/${c.slug}`} className="group block">
              <Frame src={c.thumbnail_url} className="rounded-xl" />
              <span className="mt-3 flex items-center gap-2 text-lg font-semibold group-hover:text-lilac">{c.title} <ArrowLeft size={18} aria-hidden /></span>
              <span className="text-ash">{c.subtitle}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
