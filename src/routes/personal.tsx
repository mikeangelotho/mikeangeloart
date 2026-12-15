import { For, Show, createEffect, createMemo, createSignal, createUniqueId, onCleanup, onMount } from "solid-js";
import { createAsync } from "@solidjs/router";
import ActionIcon from "~/components/ActionIcon";
import CreativeMosaic from "~/components/CreativeMosaic";
import { PersonalProjectCard } from "~/components/PersonalProjectCard";
import SEO from "~/components/SEO";
import type { PersonalProject } from "~/content/content-model";
import { siteContent } from "~/content/site-content";
import { Tag } from "~/layout/Cards";
import { H1 } from "~/layout/Headings";
import { fetchPersonalContent } from "~/utils/content-database";
import { observeScrollReveals } from "~/utils/scroll-reveal";

function BuildFilters(props: {
  selectedStacks: string[];
  allStacks: string[];
  resultCount: number;
  onStacksChange: (values: string[]) => void;
  onReset: () => void;
}) {
  let container!: HTMLDivElement;
  let triggerBtn!: HTMLButtonElement;
  const id = createUniqueId();
  const [open, setOpen] = createSignal(false);

  const toggle = (value: string) =>
    props.selectedStacks.includes(value)
      ? props.selectedStacks.filter((item) => item !== value)
      : [...props.selectedStacks, value];

  const remove = (value: string) => {
    setOpen(false);
    props.onStacksChange(props.selectedStacks.filter((item) => item !== value));
    triggerBtn?.focus();
  };

  const reset = () => {
    setOpen(false);
    props.onReset();
    triggerBtn?.focus();
  };

  const controlClass =
    "group inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 px-2 text-xs font-medium cursor-pointer text-black/65 transition-colors hover:text-black dark:text-white/65 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2";

  onMount(() => {
    const dismissOutside = (event: Event) => {
      if (open() && event.target instanceof Node && !container.contains(event.target)) {
        setOpen(false);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (!open() || event.key !== "Escape") return;
      event.preventDefault();
      setOpen(false);
      triggerBtn?.focus();
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    container.addEventListener("keydown", escape);
    onCleanup(() => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      container.removeEventListener("keydown", escape);
    });
  });

  return (
    <div class="mx-auto max-w-7xl px-6">
      <div ref={container} class="relative flex flex-col items-center gap-2" aria-label="Build filters">
        {/* Containerless icon filter bar matching Work page ProjectFilters */}
        <div class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
          <div class="flex shrink-0 items-center gap-1">
            <button
              ref={triggerBtn}
              type="button"
              title="Tech stack"
              aria-label={
                props.selectedStacks.length
                  ? `Filter by tech stack (${props.selectedStacks.length} selected)`
                  : "Filter by tech stack"
              }
              class={controlClass}
              classList={{
                "text-black dark:text-white": open() || props.selectedStacks.length > 0,
              }}
              aria-expanded={open()}
              aria-controls={`${id}-stack`}
              onClick={() => setOpen((v) => !v)}
            >
              <ActionIcon name="layers" size={17} />
              <Show when={props.selectedStacks.length > 0}>
                <span class="font-mono text-[0.7rem] leading-none tabular-nums">
                  {props.selectedStacks.length}
                </span>
              </Show>
              <ActionIcon
                name="chevron-down"
                size={12}
                class={`opacity-65 transition-transform duration-150 ${open() ? "rotate-180 opacity-100" : ""}`}
              />
            </button>
          </div>

          <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {props.resultCount} {props.resultCount === 1 ? "build" : "builds"}
          </p>

          <Show when={props.selectedStacks.length > 0}>
            <span aria-hidden="true" class="h-3.5 w-px bg-black/15 dark:bg-white/15" />
            <button
              type="button"
              title="Reset filters"
              aria-label="Reset all filters"
              class={controlClass}
              onClick={reset}
            >
              <ActionIcon name="close" size={15} />
            </button>
          </Show>
        </div>

        <Show when={props.selectedStacks.length > 0}>
          <div
            class="flex max-w-full flex-wrap items-center justify-center gap-1.5"
            aria-label="Active stack filters"
          >
            <For each={props.selectedStacks}>
              {(stack) => (
                <Tag label={`Remove stack filter: ${stack}`} onClick={() => remove(stack)}>
                  {stack}
                  <ActionIcon name="close" size={12} class="ml-1.5" />
                </Tag>
              )}
            </For>
          </div>
        </Show>

        <Show when={open()}>
          <fieldset
            id={`${id}-stack`}
            class="absolute left-1/2 top-full z-30 mt-2 w-[min(calc(100vw-3rem),24rem)] -translate-x-1/2 border border-black/15 bg-white/95 p-2 backdrop-blur-md dark:border-white/15 dark:bg-black/95"
            data-lenis-prevent
          >
            <legend class="sr-only">Filter by tech stack</legend>
            <div class="mb-1.5 flex items-center gap-1.5 border-b border-black/10 px-2 pb-1.5 font-mono text-[0.7rem] tracking-[0.12em] uppercase text-black/55 dark:border-white/10 dark:text-white/55">
              <ActionIcon name="layers" size={13} />
              <span>Stack</span>
            </div>
            <div class="grid max-h-[min(60dvh,16rem)] grid-cols-2 gap-x-1 overflow-y-auto overscroll-contain">
              <For each={props.allStacks}>
                {(stack) => (
                  <label class="flex min-h-11 cursor-pointer items-center gap-2 px-2 text-xs text-black/70 hover:bg-black/5 hover:text-black dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white">
                    <input
                      type="checkbox"
                      checked={props.selectedStacks.includes(stack)}
                      onChange={() => props.onStacksChange(toggle(stack))}
                      class="h-3.5 w-3.5 shrink-0 accent-black dark:accent-white"
                    />
                    <span>{stack}</span>
                  </label>
                )}
              </For>
            </div>
          </fieldset>
        </Show>
      </div>
    </div>
  );
}

export default function PersonalProjects() {
  const [pageMainEl, setPageMainEl] = createSignal<HTMLElement>();
  const [selectedStacks, setSelectedStacks] = createSignal<string[]>([]);
  const personalContent = createAsync(() => fetchPersonalContent(), {
    deferStream: true,
  });

  const textButton =
    "inline-flex min-h-11 items-center gap-2 cursor-pointer text-sm font-medium text-black/65 hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 dark:text-white/65 dark:hover:text-white";

  onMount(() => {
    createEffect(() => {
      const main = pageMainEl();
      const stacks = selectedStacks();
      if (personalContent() && main && stacks.length >= 0) {
        onCleanup(
          observeScrollReveals(
            main.querySelectorAll<HTMLElement>(".build-card, [data-reveal='section']"),
            { staggerMs: 75, animateInView: true },
          ),
        );
      }
    });
  });

  return (
    <Show
      when={personalContent()}
      fallback={
        <main
          id="main-content"
          class="w-full px-6 pt-28 pb-12 text-center text-black dark:text-white sm:pt-32"
          aria-busy="true"
        >
          <p class="max-w-7xl mx-auto" role="status">Loading builds…</p>
        </main>
      }
    >
      {(content) => {
        const site = () => siteContent;
        const copy = () => site().personalPage;
        const siteUrl = () => site().url || "https://mikeangelo.art";
        const pageUrl = () => new URL("/personal", siteUrl()).href;

        const allStacks = createMemo(() => [
          ...new Set(content().personalProjects.flatMap((project) => project.stack ?? [])),
        ]);

        const matchesStack = (project: PersonalProject) => {
          const active = selectedStacks();
          if (active.length === 0) return true;
          const stack = project.stack ?? [];
          return active.some((item) => stack.includes(item));
        };

        const featuredProjects = createMemo(() =>
          content().personalProjects.filter(
            (project) => project.presentation !== "compact" && matchesStack(project),
          ),
        );
        const supportingProjects = createMemo(() =>
          content().personalProjects.filter(
            (project) => project.presentation === "compact" && matchesStack(project),
          ),
        );
        const totalVisible = createMemo(
          () => featuredProjects().length + supportingProjects().length,
        );

        return (
          <>
            <SEO
              title={`${copy().title} | ${site().name} — ${site().role}`}
              description={copy().description}
              canonical={pageUrl()}
              ogImage={site().ogImage}
              breadcrumbs={[
                { name: "Home", url: siteUrl() },
                { name: copy().title, url: pageUrl() },
              ]}
              jsonLd={{
                "@context": "https://schema.org",
                "@type": "CollectionPage",
                name: copy().title,
                description: copy().description,
                url: pageUrl(),
                author: {
                  "@type": "Person",
                  name: site().name,
                  url: siteUrl(),
                },
                mainEntity: {
                  "@type": "ItemList",
                  itemListElement: content().personalProjects.map((project, index) => ({
                    "@type": "ListItem",
                    position: index + 1,
                    item: {
                      "@type": "CreativeWork",
                      name: project.title,
                      description: project.summary,
                      url: `${pageUrl()}#${project.id}`,
                    },
                  })),
                },
              }}
            />
            <main
              ref={setPageMainEl}
              id="main-content"
              class="w-full pt-28 pb-6 text-black dark:text-white sm:pt-32 sm:pb-8"
            >
              <header class="max-w-7xl mx-auto px-6 pb-4 text-center">
                <div class="hero-enter" style={{ "--enter-delay": "0ms" }}>
                  <H1>{copy().title}</H1>
                </div>
                <p
                  class="type-intro hero-enter mx-auto mt-3 max-w-2xl text-balance text-black/65 dark:text-white/65"
                  style={{ "--enter-delay": "90ms" }}
                >
                  {copy().intro}
                </p>
              </header>

              <BuildFilters
                selectedStacks={selectedStacks()}
                allStacks={allStacks()}
                resultCount={totalVisible()}
                onStacksChange={setSelectedStacks}
                onReset={() => setSelectedStacks([])}
              />

              <Show
                when={totalVisible() > 0}
                fallback={
                  <div class="px-6 py-18 text-center text-black/65 dark:text-white/65">
                    <p>No builds match these filters.</p>
                    <button
                      type="button"
                      class={textButton + " mt-3 underline underline-offset-4"}
                      onClick={() => setSelectedStacks([])}
                    >
                      Reset filters
                    </button>
                  </div>
                }
              >
                <Show when={featuredProjects().length > 0}>
                  <section
                    id="software-builds"
                    aria-labelledby="software-builds-heading"
                    class="scroll-mt-28 pt-8 pb-16 sm:pb-20"
                  >
                    <h2 id="software-builds-heading" class="sr-only">
                      {copy().projectsHeading}
                    </h2>
                    <div class="mx-auto grid max-w-7xl grid-cols-1 gap-x-8 gap-y-12 px-6 md:grid-cols-2 lg:gap-x-10 lg:gap-y-16">
                      <For each={featuredProjects()}>
                        {(project) => <PersonalProjectCard project={project} />}
                      </For>
                    </div>
                  </section>
                </Show>

                <Show when={supportingProjects().length > 0}>
                  <section
                    id="smaller-utilities"
                    aria-labelledby="supporting-projects-heading"
                    class={`scroll-mt-28 pb-18 ${
                      featuredProjects().length > 0
                        ? "border-t border-black/10 pt-14 dark:border-white/10 sm:pt-16"
                        : "pt-8"
                    }`}
                  >
                    <div class="mx-auto max-w-7xl px-6">
                      <header
                        data-reveal="section"
                        class="mb-8 flex flex-col items-center gap-2 text-center sm:mb-10"
                      >
                        <h2 id="supporting-projects-heading" class="type-heading">
                          {copy().supportingHeading}
                        </h2>
                        <Show when={copy().supportingDescription}>
                          <p class="max-w-xl text-balance text-sm leading-relaxed text-black/65 dark:text-white/65">
                            {copy().supportingDescription}
                          </p>
                        </Show>
                      </header>
                      <div class="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2 lg:gap-x-10 lg:gap-y-14">
                        <For each={supportingProjects()}>
                          {(project) => <PersonalProjectCard project={project} />}
                        </For>
                      </div>
                    </div>
                  </section>
                </Show>
              </Show>

              <Show when={content().creativePieces.length > 0}>
                <section
                  id="creative-work"
                  aria-labelledby="creative-pieces-heading"
                  class="scroll-mt-28 border-t border-black/10 py-14 dark:border-white/10 sm:py-16"
                >
                  <div class="mx-auto mb-8 max-w-7xl px-6 text-center sm:mb-10">
                    <div data-reveal="section" class="flex flex-col items-center gap-2">
                      <h2 id="creative-pieces-heading" class="type-heading">
                        {copy().mosaicHeading}
                      </h2>
                      <p class="max-w-xl text-balance text-sm leading-relaxed text-black/65 dark:text-white/65">
                        {copy().mosaicDescription}
                      </p>
                    </div>
                  </div>
                  <CreativeMosaic items={content().creativePieces} />
                </section>
              </Show>
            </main>
          </>
        );
      }}
    </Show>
  );
}
