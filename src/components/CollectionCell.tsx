import { Show } from "solid-js";
import { PortfolioCollection } from "~/types";
import CardDitherGlow from "./CardDitherGlow";
import CardImageSlideshow, { buildProjectCardSlides } from "./CardImageSlideshow";

const TOP_ANCHORED_SLUGS = new Set([
  "samantha-the-teaching-bcba",
  "edgar-studio",
  "louka",
  "andrewjay",
  "in-good-company",
  "woahkat",
]);

export function CollectionCell(props: {
  data: PortfolioCollection;
  enableFull?: boolean;
  galleryCover?: boolean;
  index?: number;
}) {
  return (
    <article
      data-dither-trigger
      class={`cell-container group relative flex flex-col has-[a[data-card-link]:focus-visible]:outline-2 has-[a[data-card-link]:focus-visible]:outline-offset-4 ${
        !props.enableFull ? "w-72 shrink-0 md:w-96" : "w-full"
      }`}
    >
      <div class="dither-card relative z-20 aspect-16/10 w-full">
        <CardDitherGlow blend="normal" />
        <div class="relative z-2 h-full w-full overflow-hidden border border-black/15 bg-neutral-100 transition-colors group-hover:border-black/55 dark:border-white/15 dark:bg-neutral-950 dark:group-hover:border-white/55">
          <CardImageSlideshow
            slides={buildProjectCardSlides(props.data, {
              topAnchored: TOP_ANCHORED_SLUGS.has(props.data.slug),
              maxSlides: 4,
            })}
            label={props.data.title}
            href={`/projects/${props.data.slug}`}
            staggerIndex={props.index ?? 0}
            eagerFirst={(props.index ?? 99) < 2}
            fetchPriorityFirst={(props.index ?? 99) === 0 ? "high" : undefined}
          />
        </div>
      </div>

      <header class="mt-5 flex flex-col gap-1">
        <p class="type-label text-black/65 dark:text-white/65">
          {props.data.clientName}
        </p>
        <h2 class="type-card-title text-black dark:text-white">
          <a
            href={`/projects/${props.data.slug}`}
            data-card-link
            class="after:absolute after:inset-0 after:z-10 after:content-[''] focus-visible:outline-none"
          >
            <span class="eq-link eq-link--hover-only">{props.data.title}</span>
          </a>
        </h2>
        <Show when={props.data.caseStudy?.role}>
          <p class="mt-1.5 inline-flex w-fit items-center gap-2 border border-black/15 bg-black/[0.03] px-2.5 py-1 text-xs leading-snug font-medium text-black/75 dark:border-white/15 dark:bg-white/[0.04] dark:text-white/80">
            <span
              aria-hidden="true"
              class="h-1.5 w-1.5 shrink-0 bg-current opacity-70"
            />
            <span>{props.data.caseStudy?.role}</span>
          </p>
        </Show>
      </header>
    </article>
  );
}
