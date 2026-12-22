"use client";
import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function CompleteButton({ lessonId, initial }: { lessonId: string; initial: boolean }) {
  const router = useRouter();
  const [done, setDone] = useState(initial);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const onComplete = () => { setDone(true); router.refresh(); };
    window.addEventListener("lesson-completed", onComplete);
    return () => window.removeEventListener("lesson-completed", onComplete);
  }, [router]);

  async function toggle() {
    const completed = !done;
    setDone(completed);
    const res = await fetch("/api/progress", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lessonId, completed }),
    }).catch(() => null);
    setFailed(!res?.ok);
    if (res?.ok) router.refresh();
    else setDone(!completed);
  }
  return (
    <span className="flex flex-wrap items-center gap-3">
      <button onClick={toggle} aria-pressed={done} className={`btn ${done ? "btn-quiet text-good" : "btn-quiet"}`}>
        <Check size={18} aria-hidden /> {done ? "השיעור הושלם" : "סימון כהושלם"}
      </button>
      <span role="status" className="text-bad">{failed && "לא נשמר. בדקו את החיבור ונסו שוב."}</span>
    </span>
  );
}
