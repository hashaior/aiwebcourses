"use client";
import { useState } from "react";
import { uploadFile } from "./upload";

/** Uploads an image, or a short clip for the gallery. The form saves only its address. */
export function MediaField({ name, label, initial, hint, video = false }: { name: string; label: string; initial: string | null; hint?: string; video?: boolean }) {
  const [url, setUrl] = useState(initial ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="grid gap-1.5">
      <span className="font-medium">{label}</span>
      <input type="hidden" name={name} value={url} />
      <div className="flex flex-wrap items-center gap-4">
        {url && (video
          ? <video src={url} controls preload="metadata" className="aspect-video w-56 rounded-lg bg-black" />
          : <img src={url} alt="" className="h-20 max-w-48 rounded-lg bg-slate object-contain" />)}
        <label className="btn btn-quiet btn-sm focus-within:outline-2 focus-within:outline-sky">
          {busy ? "מעלה..." : url ? "החלפה" : video ? "העלאת סרטון" : "העלאת תמונה"}
          <input type="file" accept={video ? "video/mp4,video/webm" : "image/png,image/jpeg,image/webp"} className="sr-only" disabled={busy} aria-label={label}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setBusy(true); setError("");
              try { setUrl((await uploadFile("media", file)).publicUrl); }
              catch (x) { setError((x as Error).message); }
              setBusy(false);
            }} />
        </label>
        {url && <button type="button" onClick={() => setUrl("")} className="btn btn-sm text-ash hover:text-paper">הסרה</button>}
      </div>
      <span role="status" className={error ? "text-bad" : "text-[.9375rem] text-ash"}>{error || (url !== (initial ?? "") ? "השינוי ייכנס לתוקף אחרי השמירה." : hint)}</span>
    </div>
  );
}
