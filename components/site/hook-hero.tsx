"use client";
import { useEffect, useState } from "react";
import type { ListItem } from "@/lib/types";
import { Phone } from "./phone";

const EVERY_MS = 7000;

/** The opening screen: the visitor's own questions, set large. One is lit at a time. */
export function HookHero({ hooks, title, text, children }: { hooks: ListItem[]; title: string; text: string; children: React.ReactNode }) {
  const [active, setActive] = useState(0);
  const [chosen, setChosen] = useState(false); // the visitor took over, so stop rotating
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true);
  }, []);
  useEffect(() => {
    if (chosen || paused || hooks.length < 2) return;
    const timer = setInterval(() => { if (!document.hidden) setActive((i) => (i + 1) % hooks.length); }, EVERY_MS);
    return () => clearInterval(timer);
  }, [chosen, paused, hooks.length]);

  return (
    <section className="stage">
      <div className="wrap grid items-center gap-x-12 gap-y-10 py-10 lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[1fr_auto] lg:py-12">
        <div>
          <h1 className="max-w-[34ch] text-xl font-medium text-[#d5cffb] sm:text-2xl">{title}</h1>
          <ul className="mt-6 grid gap-1 sm:mt-8">
            {hooks.map((h, i) => (
              <li key={h.title}>
                <button type="button" aria-expanded={i === active} onClick={() => { setActive(i); setChosen(true); }}
                  className={`hook ${i === active ? "text-paper" : "text-[#77729a] hover:text-[#b9b3dc]"}`}>
                  {h.title}
                </button>
                <div className={`fold ${i === active ? "fold-open" : ""}`} aria-hidden={i !== active}>
                  <p className="max-w-[52ch] overflow-hidden text-lg text-[#d3d0e2]"><span className="block pt-2 pb-5">{h.text}</span></p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap items-center gap-3">{children}</div>
          <p className="mt-5 max-w-[56ch] text-[#b5b1c9]">{text}</p>
        </div>
        <Phone clip={active} paused={paused} onToggle={() => setPaused((p) => !p)} />
      </div>
    </section>
  );
}
