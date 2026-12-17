import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { PortfolioCollection } from "~/types";
import { observeScrollReveals } from "~/utils/scroll-reveal";
import CardDitherGlow from "./CardDitherGlow";

const TOP_ANCHORED_SLUGS = new Set([
  "samantha-the-teaching-bcba",
  "edgar-studio",
  "louka",
  "andrewjay",
  "in-good-company",
  "woahkat",
]);

interface RelatedProjectsProps {
  currentProject: PortfolioCollection;
  allProjects: PortfolioCollection[];
  maxItems?: number;
}

export function RelatedProjects(props: RelatedProjectsProps) {
  const [gridEl, setGridEl] = createSignal<HTMLDivElement>();
  const relatedProjects = createMemo(() => {
    const currentTags = props.currentProject.tags || [];

    return props.allProjects
      .filter((project) => project.id !== props.currentProject.id)
      .map((project) => {
        const projectTags = project.tags || [];
        const sharedTags = currentTags.filter((tag) =>
          projectTags.includes(tag),
        );
        const similarity =
          sharedTags.length / Math.max(1, currentTags.length, projectTags.length);

        return {
          ...project,
          similarity,
          sharedTags,
        };
      })
      .filter((project) => project.similarity > 0)
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, props.maxItems ?? 3);
  });

  createEffect(
    () => ({ grid: gridEl(), count: relatedProjects().length }),
    ({ grid, count }) => {
      if (count > 0 && grid) {
        return observeScrollReveals(grid.querySelectorAll<HTMLElement>("article"), {
          staggerMs: 95,
          animateInView: true,
        });
      }
    },
  );

  return (
    <section class="w-full bg-canvas">
      <div class="max-w-[96rem] mx-auto px-6 py-10 md:py-14">
        <Show
          when={relatedProjects().length > 0}
          fallback={
            <div class="text-center py-8">
              <p class="text-black/65 dark:text-white/65">
                <a
                  href="/projects"
                  class="group inline-flex items-center text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link">View all work</span>
                </a>
              </p>
            </div>
          }
        >
          <div ref={setGridEl} class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <For each={relatedProjects()}>
              {(project) => (
                <article
                  data-dither-trigger
                  class="group relative flex flex-col has-[a[data-card-link]:focus-visible]:outline-2 has-[a[data-card-link]:focus-visible]:outline-offset-4"
                >
                  <div class="dither-card relative z-20 aspect-16/10 w-full">
                    <CardDitherGlow blend="normal" />
                    <div class="absolute inset-0 z-2 overflow-hidden border border-black/15 bg-black/3 transition-colors group-hover:border-black/55 dark:border-white/15 dark:bg-white/3 dark:group-hover:border-white/55">
                      <img
                        src={project.cover}
                        alt={project.coverAlt || project.title}
                        width={project.coverWidth}
                        height={project.coverHeight}
                        class={`block h-full w-full object-cover ${
                          TOP_ANCHORED_SLUGS.has(project.slug)
                            ? "object-top"
                            : ""
                        }`}
                        loading="lazy"
                      />
                    </div>
                  </div>
                  <div class="mt-4 flex flex-col gap-1">
                    <p class="type-label text-black/65 dark:text-white/65">
                      {project.clientName}
                    </p>
                    <h3 class="type-card-title text-black dark:text-white">
                      <a
                        href={`/projects/${project.slug}`}
                        data-card-link
                        class="after:absolute after:inset-0 after:z-10 after:content-[''] focus-visible:outline-none"
                      >
                        <span class="eq-link eq-link--hover-only">
                          {project.title}
                        </span>
                      </a>
                    </h3>
                  </div>
                </article>
              )}
            </For>
          </div>
        </Show>
      </div>
    </section>
  );
}
