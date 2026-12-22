import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CourseLanding } from "@/components/site/course-landing";
import { publishedCourses } from "@/lib/data";

type Props = { params: Promise<{ slug: string }> };
const find = async (props: Props) => {
  const { slug } = await props.params;
  return (await publishedCourses()).find((c) => c.slug === slug);
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const course = await find(props);
  return course ? { title: course.title, description: course.subtitle, alternates: { canonical: `/courses/${course.slug}` } } : {};
}

export default async function CoursePage(props: Props) {
  const course = await find(props);
  if (!course) notFound();
  return <CourseLanding course={course} />;
}
