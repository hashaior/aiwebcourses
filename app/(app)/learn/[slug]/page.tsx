import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Outline } from "@/components/learn/outline";
import { ProgressBar } from "@/components/learn/progress-bar";
import { requireUser } from "@/lib/auth";
import { loadLearning } from "@/lib/learn";

export const metadata: Metadata = { title: "הקורס שלי" };

export default async function CourseHome({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireUser(`/learn/${slug}`);
  const data = await loadLearning(slug);
  if (!data) notFound();
  if (!data.full) redirect(`/courses/${slug}`);
  const { course, outline, percent, resumeId, progress } = data;
  return (
    <main id="main" className="wrap grid gap-10 py-10 sm:py-14 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
      <div className="grid content-start gap-5 lg:sticky lg:top-8 lg:self-start">
        <h1 className="h-section">{course.title}</h1>
        <p className="text-ash">{course.subtitle}</p>
        <ProgressBar value={percent} label="התקדמות בקורס" />
        {resumeId && <Link href={`/learn/${slug}/${resumeId}`} className="btn btn-main justify-self-start">{progress.length ? "להמשיך מאיפה שעצרתי" : "להתחיל את הקורס"}</Link>}
      </div>
      <Outline slug={slug} modules={outline} />
    </main>
  );
}
