import { CourseGrid, CourseLanding } from "@/components/site/course-landing";
import { getSettings, publishedCourses } from "@/lib/data";

/** The first published course is the featured one. */
export default async function Home() {
  const [featured, ...others] = await publishedCourses();
  if (!featured) {
    const s = await getSettings();
    return (
      <main id="main" className="wrap grid min-h-[60vh] content-center gap-4">
        <h1 className="h-display">{s.hero_title || s.brand_name}</h1>
        <p className="max-w-xl text-lg text-ash">{s.hero_text || "הקורסים שלנו עולים בקרוב."}</p>
      </main>
    );
  }
  return (<><CourseLanding course={featured} home />{others.length > 0 && <CourseGrid courses={others} />}</>);
}
