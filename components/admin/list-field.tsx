"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { ListItem } from "@/lib/types";

/** Edits a list of title + text rows, submitted as one JSON field. */
export function ListField({ name, label, initial, titleLabel = "כותרת", textLabel = "תיאור" }: { name: string; label: string; initial: ListItem[]; titleLabel?: string; textLabel?: string }) {
  const [rows, setRows] = useState(() => initial.map((r, key) => ({ ...r, key })));
  const edit = (key: number, change: Partial<ListItem>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...change } : r)));
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-2 text-xl font-semibold">{label}</legend>
      <input type="hidden" name={name} value={JSON.stringify(rows.map(({ title, text }) => ({ title, text })))} />
      {rows.map((r) => (
        <div key={r.key} className="grid gap-2 sm:grid-cols-[15rem_1fr_auto]">
          <input className="input" aria-label={titleLabel} placeholder={titleLabel} value={r.title} onChange={(e) => edit(r.key, { title: e.target.value })} />
          <textarea className="input !min-h-[2.875rem]" rows={1} aria-label={textLabel} placeholder={textLabel} value={r.text} onChange={(e) => edit(r.key, { text: e.target.value })} />
          <button type="button" className="btn btn-icon justify-self-end" aria-label={`מחיקת ${r.title || "שורה"}`} onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}><Trash2 size={18} /></button>
        </div>
      ))}
      <button type="button" className="btn btn-quiet btn-sm justify-self-start" onClick={() => setRows((all) => [...all, { title: "", text: "", key: Date.now() }])}><Plus size={18} aria-hidden /> הוספת שורה</button>
    </fieldset>
  );
}
