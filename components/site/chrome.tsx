import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { signOut } from "@/app/actions/auth";

export async function Brand() {
  const s = await getSettings();
  return (
    <Link href="/" className="flex items-center gap-2.5 text-lg font-semibold whitespace-nowrap">
      {s.logo_url ? (
        <img src={s.logo_url} alt={s.brand_name} className="h-9 w-auto max-w-44 object-contain" />
      ) : (
        <>
          <img src="/icon.svg" alt="" width={28} height={28} />
          {s.brand_name}
        </>
      )}
    </Link>
  );
}

export async function SiteHeader({ anchors = false }: { anchors?: boolean }) {
  const user = await currentUser();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/95">
      <div className="wrap flex h-16 items-center gap-8">
        <Brand />
        {anchors && (
          <nav aria-label="ניווט בעמוד" className="hidden gap-6 text-ash lg:flex">
            <a className="hover:text-paper" href="#learn">מה לומדים</a>
            <a className="hover:text-paper" href="#curriculum">תוכנית הקורס</a>
            <a className="hover:text-paper" href="#gallery">דוגמאות</a>
            <a className="hover:text-paper" href="#faq">שאלות נפוצות</a>
          </nav>
        )}
        <div className="ms-auto flex items-center gap-2">
          {user ? (
            <Link href="/dashboard" className="btn btn-main btn-sm">לאזור האישי</Link>
          ) : (
            <>
              <Link href="/login" className="btn btn-sm hover:bg-slate">התחברות</Link>
              <Link href="/signup" className="btn btn-main btn-sm max-sm:hidden">להצטרפות</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export async function AppHeader() {
  const user = await currentUser();
  return (
    <header className="border-b border-line">
      <div className="wrap flex min-h-16 flex-wrap items-center gap-x-6 gap-y-1 py-2">
        <Brand />
        <nav aria-label="ניווט ראשי" className="ms-auto flex flex-wrap items-center gap-x-1 text-ash">
          {user ? (
            <>
              <Link className="btn btn-sm hover:text-paper" href="/dashboard">הקורסים שלי</Link>
              <Link className="btn btn-sm hover:text-paper" href="/account">החשבון שלי</Link>
              {user.role === "admin" && <Link className="btn btn-sm hover:text-paper" href="/admin">ניהול</Link>}
              <form action={signOut}><button className="btn btn-sm hover:text-paper">יציאה</button></form>
            </>
          ) : (
            <Link className="btn btn-sm hover:text-paper" href="/login">התחברות</Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export const LEGAL = {
  terms: "תנאי שימוש",
  privacy: "מדיניות פרטיות",
  refunds: "ביטולים והחזרים",
  accessibility: "הצהרת נגישות",
} as const;

export async function SiteFooter() {
  const s = await getSettings();
  const pages = (Object.keys(LEGAL) as (keyof typeof LEGAL)[]).filter((k) => s[k]);
  const social = [["Instagram", s.instagram_url], ["YouTube", s.youtube_url], ["TikTok", s.tiktok_url]].filter(([, url]) => url);
  const contact = s.contact_email || s.contact_phone || s.whatsapp;
  return (
    <footer className="mt-24 border-t border-line py-12 text-ash">
      <div className="wrap flex flex-wrap justify-between gap-x-16 gap-y-8">
        <div className="max-w-sm">
          <p className="font-semibold text-paper">{s.brand_name}</p>
          {s.business_details && <p className="mt-2 whitespace-pre-line">{s.business_details}</p>}
        </div>
        {contact && (
          <address className="grid content-start gap-1 not-italic">
            {s.contact_email && <a className="link" href={`mailto:${s.contact_email}`} dir="ltr">{s.contact_email}</a>}
            {s.contact_phone && <a className="link" href={`tel:${s.contact_phone.replace(/[^\d+*]/g, "")}`} dir="ltr">{s.contact_phone}</a>}
            {s.whatsapp && <a className="link" href={`https://wa.me/${s.whatsapp}`}>WhatsApp</a>}
          </address>
        )}
        {(pages.length > 0 || social.length > 0) && (
          <nav aria-label="קישורים נוספים" className="flex flex-wrap content-start gap-x-6 gap-y-2">
            {pages.map((k) => <Link key={k} className="link" href={`/legal/${k}`}>{LEGAL[k]}</Link>)}
            {social.map(([name, url]) => <a key={name} className="link" href={url} rel="noopener">{name}</a>)}
          </nav>
        )}
      </div>
    </footer>
  );
}
