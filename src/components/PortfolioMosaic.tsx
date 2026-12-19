import { createEffect, createSignal, For } from "solid-js";
import { MediaCluster } from "~/components/MediaCluster";
import type { PortfolioMosaicMedia } from "~/utils/portfolio-mosaic";
import { observeScrollReveals } from "~/utils/scroll-reveal";

export default function PortfolioMosaic(props: {
  items: PortfolioMosaicMedia[];
  autoplay: boolean;
}) {
  const [gridEl, setGridEl] = createSignal<HTMLDivElement>();

  createEffect(
    () => ({ grid: gridEl(), count: props.items.length }),
    ({ grid, count }) => {
      if (count > 0 && grid) {
        return observeScrollReveals(
          grid.querySelectorAll<HTMLElement>(".mosaic-tile"),
          { staggerMs: 35, animateInView: true },
        );
      }
    },
  );

  return (
    <div
      ref={setGridEl}
      id="portfolio-mosaic"
      class="portfolio-mosaic columns-2 gap-1.5 sm:gap-2 md:columns-3 xl:columns-4"
    >
      <For each={props.items}>
        {(item) => (
          <a
            href={`/projects/${item.projectSlug}`}
            aria-label={`View ${item.projectTitle}: ${item.alt}`}
            class="mosaic-tile group relative mb-1.5 block break-inside-avoid overflow-hidden border border-black/15 bg-black/3 transition-colors duration-200 hover:border-black/55 focus-visible:outline-2 focus-visible:outline-offset-4 dark:border-white/15 dark:bg-white/3 dark:hover:border-white/55 sm:mb-2 [&>picture]:block [&>picture]:w-full"
          >
            <MediaCluster
              src={item.src}
              mediaType={item.type}
              alt={item.alt}
              width={item.width}
              height={item.height}
              poster={item.poster}
              autoplay={props.autoplay}
              respectReducedMotion={false}
              class="block h-auto w-full"
            />
            <div
              aria-hidden="true"
              class="card-info-overlay pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2.5 border-t border-black/15 px-3 py-2 text-black opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 dark:border-white/15 dark:text-white"
            >
              <div class="flex min-w-0 flex-col">
                <span class="type-label truncate text-[0.65rem] text-black/60 dark:text-white/60">
                  {item.clientName}
                </span>
                <span class="truncate text-xs font-medium leading-snug text-black dark:text-white">
                  {item.projectTitle}
                </span>
              </div>
              <span class="inline-flex shrink-0 items-center justify-center bg-black px-2 py-1 font-mono text-[0.6875rem] font-semibold uppercase leading-none tracking-[0.08em] text-white dark:bg-white dark:text-black">
                VIEW
              </span>
            </div>
          </a>
        )}
      </For>
    </div>
  );
}
