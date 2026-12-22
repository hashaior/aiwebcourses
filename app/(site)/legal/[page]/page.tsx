import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LEGAL } from "@/components/site/chrome";
import { getSettings } from "@/lib/data";

type Props = { params: Promise<{ page: string }> };
const isPage = (page: string): page is keyof typeof LEGAL => Object.hasOwn(LEGAL, page);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await params;
  return isPage(page) ? { title: LEGAL[page] } : {};
}

export default async function LegalPage({ params }: Props) {
  const { page } = await params;
  const text = isPage(page) ? (await getSettings())[page] : "";
  if (!isPage(page) || !text) notFound();
  return (
    <main id="main" className="wrap max-w-3xl py-16">
      <h1 className="h-section">{LEGAL[page]}</h1>
      <div className="mt-8 whitespace-pre-line text-ash">{text}</div>
    </main>
  );
}
