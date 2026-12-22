import { Check, Circle, Lock, Play } from "lucide-react";
import Link from "next/link";
import { formatDuration } from "@/lib/format";
import type { Curriculum } from "@/lib/types";

export type OutlineModule = Omit<Curriculum[number], "lessons"> & {
  lessons: (Curriculum[number]["lessons"][number] & { open: boolean; done: boolean; draft?: boolean })[];
};

export function Outline({ slug, modules, current }: { slug: string; modules: OutlineModule[]; current?: string }) {
  return (
    <div className="grid gap-7">
      {modules.map((m) => (
        <section key={m.id}>
          <h3 className="text-lg">{m.title}</h3>
          {!current && m.description && <p className="text-ash">{m.description}</p>}
          <ol className="mt-2 border-t border-line">
            {m.lessons.map((l) => {
              const active = l.id === current;
              const Icon = active ? Play : l.done ? Check : l.open ? Circle : Lock;
              const row = (
                <>
                  <Icon size={16} aria-hidden className={`shrink-0 ${l.done && !active ? "text-good" : ""}`} />
                  <span className="min-w-0">{l.title}{l.done && <span className="sr-only"> (הושלם)</span>}</span>
                  {l.draft && <span className="tag">טיוטה</span>}
                  <span className="ms-auto tabular-nums opacity-80">{formatDuration(l.duration_seconds)}</span>
                </>
              );
              const base = "flex min-h-12 items-center gap-3 border-b border-line px-2 py-2";
              return (
                <li key={l.id}>
                  {l.open ? (
                    <Link href={`/learn/${slug}/${l.id}`} aria-current={active ? "page" : undefined} className={`${base} ${active ? "bg-slate font-semibold" : "hover:bg-coal"}`}>{row}</Link>
                  ) : (
                    <span className={`${base} text-ash`}>{row}<span className="sr-only">נעול</span></span>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
