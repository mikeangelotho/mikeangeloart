import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { PortfolioCollection } from "~/types";
import { A } from "@solidjs/router";
import { observeScrollReveals } from "~/utils/scroll-reveal";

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

  onMount(() => {
    createEffect(() => {
      const grid = gridEl();
      if (relatedProjects().length > 0 && grid) {
        onCleanup(
          observeScrollReveals(
            grid.querySelectorAll<HTMLElement>("article"),
            { staggerMs: 95, animateInView: true },
          ),
        );
      }
    });
  });

  return (
    <section class="w-full bg-white dark:bg-black">
      <div class="max-w-[96rem] mx-auto px-6 py-10 md:py-14">
        <Show
          when={relatedProjects().length > 0}
          fallback={
            <div class="text-center py-8">
              <p class="text-black/65 dark:text-white/65">
                <A
                  href="/projects"
                  class="text-black dark:text-white underline underline-offset-4"
                >
                  View all work
                </A>
              </p>
            </div>
          }
        >
          <div ref={setGridEl} class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <For each={relatedProjects()}>
              {(project) => (
                <article class="group flex flex-col">
                  <A
                    href={`/projects/${project.slug}`}
                    class="flex h-full flex-col focus-visible:outline-2 focus-visible:outline-offset-4"
                  >
                    <div class="aspect-16/10 overflow-hidden border border-black/15 bg-black/3 transition-colors group-hover:border-black/55 dark:border-white/15 dark:bg-white/3 dark:group-hover:border-white/55">
                      <img
                        src={project.cover}
                        alt={project.coverAlt || project.title}
                        width={project.coverWidth}
                        height={project.coverHeight}
                        class={`w-full h-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.02] ${
                          project.slug === "samantha-the-teaching-bcba" ||
                          project.slug === "edgar-studio" ||
                          project.slug === "louka"
                            ? "object-top"
                            : ""
                        }`}
                        loading="lazy"
                      />
                    </div>
                    <div class="mt-3.5 flex flex-col gap-1">
                      <p class="type-label text-black/65 dark:text-white/65">
                        {project.clientName}
                      </p>
                      <h3 class="type-card-title text-black group-hover:underline underline-offset-4 dark:text-white">
                        {project.title}
                      </h3>
                    </div>
                  </A>
                </article>
              )}
            </For>
          </div>
        </Show>
      </div>
    </section>
  );
}
