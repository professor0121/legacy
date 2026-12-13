import { HomeEditorialExperience } from "@/components/home/home-editorial-experience";
import { listPublishedCourses } from "@/services/courses.service";
import { getPublicHighlights, getPublicSiteShell } from "@/services/public-content.service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [shell, highlights, courses] = await Promise.all([
    getPublicSiteShell(),
    getPublicHighlights(),
    listPublishedCourses(),
  ]);

  return (
    <HomeEditorialExperience
      shell={shell}
      initialHighlights={highlights}
      courses={courses}
    />
  );
}
