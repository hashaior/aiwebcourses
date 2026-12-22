import type { Metadata, Viewport } from "next";
import "@fontsource/ibm-plex-sans-hebrew/400.css";
import "@fontsource/ibm-plex-sans-hebrew/500.css";
import "@fontsource/ibm-plex-sans-hebrew/600.css";
import "@fontsource-variable/rubik";
import "./globals.css";
import { getSettings } from "@/lib/data";
import { siteUrl } from "@/lib/env";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: s.brand_name, template: `%s | ${s.brand_name}` },
    description: s.hero_text || undefined,
    openGraph: { siteName: s.brand_name, locale: "he_IL", type: "website" },
  };
}
export const viewport: Viewport = { themeColor: "#0b0b0e", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body>
        <a href="#main" className="btn btn-main fixed start-4 top-3 z-50 -translate-y-24 focus:translate-y-0">
          דילוג לתוכן
        </a>
        {children}
      </body>
    </html>
  );
}
