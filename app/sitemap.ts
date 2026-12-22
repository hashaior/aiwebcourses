import type { MetadataRoute } from "next";
import { publishedCourses } from "@/lib/data";
import { siteUrl } from "@/lib/env";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const courses = await publishedCourses();
  return [{ url: siteUrl() }, ...courses.map((c) => ({ url: `${siteUrl()}/courses/${c.slug}` }))];
}
