import { A } from "@solidjs/router";
import { Show } from "solid-js";
import { PortfolioCollection } from "~/types";
import CardDitherGlow from "./CardDitherGlow";
import { Picture } from "./Picture";

export function CollectionCell(props: {
  data: PortfolioCollection;
  enableFull?: boolean;
  galleryCover?: boolean;
}) {
  return (
    <article
      class={`cell-container flex flex-col ${
        !props.enableFull ? "w-72 shrink-0 md:w-96" : "w-full"
      }`}
    >
      <A
        href={`/projects/${props.data.slug}`}
        data-dither-trigger
        class="group flex h-full flex-col focus-visible:outline-2 focus-visible:outline-offset-4"
      >
        <div class="dither-card relative aspect-16/10 w-full">
          <CardDitherGlow blend="normal" />
          <div class="relative z-2 h-full w-full overflow-hidden border border-black/15 bg-neutral-100 transition-colors group-hover:border-black/55 dark:border-white/15 dark:bg-neutral-950 dark:group-hover:border-white/55 [&>picture]:absolute [&>picture]:inset-0 [&>picture]:block [&>picture]:h-full [&>picture]:w-full">
            <Picture
              src={props.data.cover}
              class={`block h-full w-full object-cover ${
                props.data.slug === "samantha-the-teaching-bcba" ||
                props.data.slug === "edgar-studio" ||
                props.data.slug === "louka"
                  ? "object-top"
                  : ""
              }`}
              loading="lazy"
              alt={props.data.coverAlt || props.data.title}
              width={props.data.coverWidth}
              height={props.data.coverHeight}
            />
          </div>
        </div>

        <header class="relative z-2 mt-4 flex flex-col gap-1">
          <p class="type-label text-black/65 dark:text-white/65">
            {props.data.clientName}
          </p>
          <h2 class="type-card-title text-black dark:text-white">
            <span class="eq-link eq-link--hover-only">{props.data.title}</span>
          </h2>
          <Show when={props.data.caseStudy?.role}>
            <p class="text-sm font-normal text-black/70 dark:text-white/75">
              {props.data.caseStudy?.role}
            </p>
          </Show>
        </header>
      </A>
    </article>
  );
}
