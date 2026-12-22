"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="main" className="wrap grid min-h-dvh content-center justify-items-start gap-4">
      <h1 className="h-section">העמוד לא נטען</h1>
      <p className="text-ash">הייתה תקלה אצלנו. ההתקדמות והפרטים שלך שמורים.</p>
      <button onClick={reset} className="btn btn-main">ניסיון נוסף</button>
    </main>
  );
}
