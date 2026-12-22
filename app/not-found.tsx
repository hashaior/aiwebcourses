import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="wrap grid min-h-dvh content-center justify-items-start gap-4">
      <h1 className="h-section">העמוד לא נמצא</h1>
      <p className="text-ash">ייתכן שהקישור השתנה, או שהעמוד הוסר.</p>
      <Link href="/" className="btn btn-main">לדף הבית</Link>
    </main>
  );
}
