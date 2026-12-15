import { query } from "@solidjs/router";
import { loadContentDatabase } from "./content-loader";
import { portfolioMosaicMedia } from "./portfolio-mosaic";

/** Send only the images and videos explicitly selected for the homepage mosaic. */
export const fetchPortfolioMosaic = query(async () => {
  "use server";
  return portfolioMosaicMedia(await loadContentDatabase());
}, "portfolio-mosaic");

/** Keep the home preview small, and prefer featured projects with real images. */
export const fetchPersonalProjectTeasers = query(async () => {
  "use server";
  const db = await loadContentDatabase();
  const projects = db.personalProjects.filter((project) => project.visibility === "public");
  const ordered = [
    ...projects.filter((project) => project.presentation !== "compact"),
    ...projects.filter((project) => project.presentation === "compact"),
  ];

  return ordered.flatMap((project) => {
    const screenshots = project.screenshots.filter((image) => !!image.src).slice(0, 4);
    const screenshot = screenshots[0];
    return screenshot ? [{
      id: project.id,
      title: project.title,
      category: project.category,
      status: project.status,
      stack: project.stack,
      summary: project.summary,
      screenshot,
      screenshots,
    }] : [];
  }).slice(0, 3);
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
