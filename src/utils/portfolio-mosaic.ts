import type { ContentDatabase, ContentMedia } from "../content/content-model.ts";

export type PortfolioMosaicMedia = Pick<
  ContentMedia,
  "id" | "type" | "src" | "alt" | "width" | "height" | "poster"
> & {
  clientName: string;
  projectTitle: string;
  projectSlug: string;
};

/**
 * Curated homepage mosaic items across all public case studies, interleaved
 * deterministically round-robin by project so every masonry column displays a
 * balanced mix of clients, mediums, and motion pieces.
 */
export function portfolioMosaicMedia(db: ContentDatabase): PortfolioMosaicMedia[] {
  const buckets = db.caseStudies
    .filter((project) => project.visibility === "public")
    .map((project) =>
      project.sections.flatMap((section) =>
        section.media
          .filter((media) => media.showOnHomepage === true)
          .map((media) => ({
            id: media.id,
            type: media.type,
            src: media.src,
            alt: media.alt,
            width: media.width,
            height: media.height,
            poster: media.poster,
            clientName: project.client.name,
            projectTitle: project.title,
            projectSlug: project.slug,
          })),
      ),
    )
    .filter((items) => items.length > 0);

  const interleaved: PortfolioMosaicMedia[] = [];
  let round = 0;
  let remaining = true;

  while (remaining) {
    remaining = false;
    for (const bucket of buckets) {
      if (round < bucket.length) {
        interleaved.push(bucket[round]);
        if (round + 1 < bucket.length) remaining = true;
      }
    }
    round++;
  }

  return interleaved;
}
