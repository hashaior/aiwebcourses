import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav } from "@/components/admin/nav";
import { Brand } from "@/components/site/chrome";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: { default: "ניהול", template: "%s | ניהול" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <div className="border-line bg-coal max-lg:border-b lg:border-e">
        <div className="flex flex-col gap-3 px-4 py-4 lg:sticky lg:top-0 lg:h-dvh lg:py-6">
          <div className="lg:mb-4 lg:px-2"><Brand /></div>
          <AdminNav />
          <Link href="/" className="btn btn-sm mt-auto justify-start text-ash hover:text-paper max-lg:hidden">לאתר</Link>
        </div>
      </div>
      <main id="main" className="min-w-0 px-5 py-8 sm:px-10 lg:py-10"><div className="mx-auto max-w-5xl">{children}</div></main>
    </div>
  );
}
