import { query } from "@solidjs/router";
import { loadContentDatabase } from "./content-loader";

const HOME_TEASER_IDS = ["cruio", "genjam", "solobook", "edgar-dashboard"] as const;

/** Keep the home preview small, and prefer featured projects with real images. */
export const fetchPersonalProjectTeasers = query(async () => {
  "use server";
  const db = await loadContentDatabase();
  const projects = db.personalProjects.filter((project) => project.visibility === "public");
  const ordered = [
    ...projects.filter((project) => project.presentation !== "compact"),
    ...projects.filter((project) => project.presentation === "compact"),
  ];
  const byId = new Map(ordered.map((project) => [project.id, project]));
  const prioritized = [
    ...HOME_TEASER_IDS.flatMap((id) => {
      const match = byId.get(id);
      return match ? [match] : [];
    }),
    ...ordered.filter(
      (project) =>
        !HOME_TEASER_IDS.includes(project.id as (typeof HOME_TEASER_IDS)[number]),
    ),
  ];

  return prioritized.flatMap((project) => {
    const screenshots = project.screenshots.filter((image) => !!image.src).slice(0, 4);
    const screenshot = screenshots[0];
    return screenshot ? [{
      id: project.id,
      title: project.title,
      category: project.category,
      status: project.status,
      stack: project.stack,
      summary: project.summary,
      link: project.link,
      screenshot,
      screenshots,
    }] : [];
  }).slice(0, 4);
}, "personal-project-teasers");

/** Send this page only its content, without sending the case-study walkthroughs. */
export const fetchPersonalContent = query(async () => {
  "use server";
  const db = await loadContentDatabase();
  return {
    personalProjects: db.personalProjects.filter((project) => project.visibility === "public"),
    creativePieces: db.creativePieces.filter((piece) => piece.visibility === "public"),
  };
}, "personal-content");
