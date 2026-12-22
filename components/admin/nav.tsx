"use client";
import { Clapperboard, Images, LayoutDashboard, Settings, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/admin", "סקירה", LayoutDashboard],
  ["/admin/courses", "קורסים", Clapperboard],
  ["/admin/students", "תלמידים", Users],
  ["/admin/content", "גלריה והמלצות", Images],
  ["/admin/settings", "הגדרות האתר", Settings],
] as const;

export function AdminNav() {
  const path = usePathname();
  const active = (href: string) =>
    href === "/admin" ? path === href : path.startsWith(href) || (href === "/admin/courses" && path.startsWith("/admin/lessons"));
  return (
    <nav aria-label="ניהול" className="flex flex-wrap gap-1 lg:flex-col">
      {LINKS.map(([href, label, Icon]) => (
        <Link key={href} href={href} aria-current={active(href) ? "page" : undefined}
          className={`btn btn-sm justify-start ${active(href) ? "bg-slate text-paper" : "text-ash hover:text-paper"}`}>
          <Icon size={18} aria-hidden /> {label}
        </Link>
      ))}
    </nav>
  );
}
