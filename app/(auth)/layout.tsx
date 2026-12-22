import { Brand } from "@/components/site/chrome";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(26rem,1fr)_1.3fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10">
        <Brand />
        <main id="main" className="m-auto w-full max-w-sm py-10">{children}</main>
      </div>
      <img src="/placeholder/dunes.webp" alt="" className="hidden h-full w-full object-cover lg:block" />
    </div>
  );
}
