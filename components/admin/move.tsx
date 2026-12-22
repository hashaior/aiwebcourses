"use client";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useState, useTransition } from "react";
import { reorder } from "@/app/actions/admin";

export function Move({ kind, parentId, ids, id, name }: { kind: "modules" | "lessons"; parentId: string; ids: string[]; id: string; name: string }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const at = ids.indexOf(id);
  const go = (step: number) =>
    start(async () => {
      const next = [...ids];
      [next[at], next[at + step]] = [next[at + step], next[at]];
      const result = await reorder(kind, parentId, next);
      setFailed(!result?.ok);
    });
  return (
    <span className="flex items-center">
      <button type="button" className="btn btn-icon" disabled={pending || at === 0} onClick={() => go(-1)} aria-label={`הזזת ${name} למעלה`}><ArrowUp size={18} /></button>
      <button type="button" className="btn btn-icon" disabled={pending || at === ids.length - 1} onClick={() => go(1)} aria-label={`הזזת ${name} למטה`}><ArrowDown size={18} /></button>
      {failed && <span role="alert" className="text-bad">לא נשמר</span>}
    </span>
  );
}
