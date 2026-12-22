import type { Metadata } from "next";
import { AppHeader } from "@/components/site/chrome";

export const metadata: Metadata = { robots: { index: false } };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (<><AppHeader />{children}</>);
}
