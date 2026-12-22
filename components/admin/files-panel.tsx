"use client";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { addLessonFile, deleteLessonFile } from "@/app/actions/admin";
import { ActionForm } from "@/components/form";
import { formatSize } from "@/lib/format";
import type { LessonFile } from "@/lib/types";
import { uploadFile } from "./upload";

export function FilesPanel({ lessonId, files }: { lessonId: string; files: LessonFile[] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <section className="panel grid gap-4 p-6">
      <h2 className="text-xl">קבצים להורדה</h2>
      {files.length > 0 && (
        <ul>
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 border-b border-line py-1">
              <a className="link" href={`/api/files/${f.id}`}><bdi>{f.name}</bdi></a>
              <span className="text-ash" dir="ltr">{formatSize(f.size_bytes)}</span>
              <div className="ms-auto">
                <ActionForm action={deleteLessonFile} submit={<Trash2 size={18} />} label={`מחיקת ${f.name}`} buttonClass="btn btn-icon" className="" confirm={`למחוק את ${f.name}?`}>
                  <input type="hidden" name="id" value={f.id} />
                </ActionForm>
              </div>
            </li>
          ))}
        </ul>
      )}
      <label className="btn btn-quiet justify-self-start focus-within:outline-2 focus-within:outline-sky">
        {busy ? "מעלה..." : "הוספת קובץ"}
        <input type="file" accept=".pdf,.zip,.png,.jpg,.jpeg,.txt" className="sr-only" disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setBusy(true); setError("");
            try {
              const { path } = await uploadFile("lesson-files", file);
              const saved = await addLessonFile(lessonId, file.name, path, file.size);
              if (!saved?.ok) throw new Error(saved?.message);
            } catch (x) { setError((x as Error).message); }
            setBusy(false);
          }} />
      </label>
      <p className="text-[.9375rem] text-ash">PDF, ZIP, תמונות או טקסט, עד 50 MB לקובץ.</p>
      <p role="status" className="text-bad">{error}</p>
    </section>
  );
}
