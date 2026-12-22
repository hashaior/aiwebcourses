"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import * as tus from "tus-js-client";
import { checkVideo, finishVideoUpload, removeVideo, setVideoLink, startVideoUpload } from "@/app/actions/admin";
import { ActionForm, Field } from "@/components/form";
import type { ActionState, LessonVideo } from "@/lib/types";

const SOURCE = { bunny: "Bunny Stream", youtube: "YouTube", vimeo: "Vimeo", file: "קישור לקובץ" };

export function VideoPanel({ lessonId, video, canUpload }: { lessonId: string; video: LessonVideo | null; canUpload: boolean }) {
  const router = useRouter();
  const upload = useRef<tus.Upload | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [message, setMessage] = useState<ActionState>(null);
  const [checking, startCheck] = useTransition();

  async function send(file: File) {
    setMessage(null);
    setPercent(0);
    const ticket = await startVideoUpload(lessonId);
    if (!ticket.ok) { setPercent(null); setMessage(ticket); return; }
    // Uploads in chunks straight to Bunny and picks up again after a dropped connection.
    const job = new tus.Upload(file, {
      endpoint: "https://video.bunnycdn.com/tusupload",
      retryDelays: [0, 3000, 5000, 10000, 20000, 60000],
      headers: ticket.headers,
      metadata: { filetype: file.type, title: file.name },
      storeFingerprintForResuming: false,
      onProgress: (sent, total) => setPercent(Math.floor((sent / total) * 100)),
      onError: () => { setPercent(null); setMessage({ ok: false, message: "ההעלאה נקטעה. בדקו את החיבור ונסו שוב." }); },
      onSuccess: async () => {
        const result = await finishVideoUpload(lessonId, ticket.videoId);
        setPercent(null);
        setMessage(result?.ok ? { ok: true, message: "ההעלאה הסתיימה. עכשיו Bunny מעבד את הסרטון." } : result);
        router.refresh();
      },
    });
    upload.current = job;
    job.start();
  }

  return (
    <section className="panel grid gap-6 p-6">
      <h2 className="text-xl">סרטון</h2>
      {video ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-medium">{SOURCE[video.provider]}</span>
          <span className={`tag ${video.ready ? "tag-on" : ""}`}>{video.ready ? "מוכן לצפייה" : "בעיבוד"}</span>
          {!video.ready && (
            <button className="btn btn-quiet btn-sm" disabled={checking} onClick={() => startCheck(async () => setMessage(await checkVideo(lessonId)))}>
              {checking ? "בודק..." : "בדיקה אם מוכן"}
            </button>
          )}
          <ActionForm action={removeVideo} submit="ניתוק מהשיעור" buttonClass="btn btn-sm text-ash hover:text-paper" className="contents" confirm="לנתק את הסרטון מהשיעור? הקובץ עצמו לא יימחק.">
            <input type="hidden" name="lesson_id" value={lessonId} />
          </ActionForm>
        </div>
      ) : <p className="text-ash">עוד אין סרטון. התלמידים יראו "הסרטון יעלה בקרוב".</p>}

      {percent !== null ? (
        <div className="grid gap-2">
          <progress value={percent} max={100} className="h-2 w-full accent-violet-hi" aria-label="התקדמות ההעלאה" />
          <div className="flex items-center justify-between gap-3">
            <span>{percent}% הועלו. השאירו את העמוד פתוח.</span>
            <button className="btn btn-quiet btn-sm" onClick={() => { upload.current?.abort(); setPercent(null); }}>ביטול</button>
          </div>
        </div>
      ) : canUpload ? (
        <label className="btn btn-main justify-self-start focus-within:outline-2 focus-within:outline-sky">
          {video ? "העלאת סרטון חדש במקומו" : "העלאת סרטון"}
          <input type="file" accept="video/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void send(f); }} />
        </label>
      ) : <p className="text-ash">העלאה ישירה תיפתח אחרי חיבור Bunny Stream. ההסבר בקובץ docs/video.md.</p>}
      <p role="status" className={message?.ok ? "text-good" : "text-bad"}>{message?.message}</p>

      <ActionForm action={setVideoLink} submit="שמירת הקישור" buttonClass="btn btn-quiet" resetOnSuccess>
        <input type="hidden" name="lesson_id" value={lessonId} />
        <Field label="או קישור לסרטון" hint="YouTube, Vimeo, Bunny או קובץ mp4. סרטון מחוץ ל-Bunny לא מוגן מפני שיתוף הקישור.">
          <input className="input" dir="ltr" name="url" type="text" required placeholder="https://" />
        </Field>
      </ActionForm>
    </section>
  );
}
