import { For, Show, createEffect, createSignal, onCleanup, onMount } from "solid-js";
import { createAsync } from "@solidjs/router";
import CreativeMosaic from "~/components/CreativeMosaic";
import { PersonalProjectCard } from "~/components/PersonalProjectCard";
import SEO from "~/components/SEO";
import { siteContent } from "~/content/site-content";
import { H1 } from "~/layout/Headings";
import { fetchPersonalContent } from "~/utils/content-database";
import { observeScrollReveals } from "~/utils/scroll-reveal";

export default function PersonalProjects() {
  const [pageMainEl, setPageMainEl] = createSignal<HTMLElement>();
  const personalContent = createAsync(() => fetchPersonalContent(), {
    deferStream: true,
  });

  onMount(() => {
    createEffect(() => {
      const main = pageMainEl();
      if (personalContent() && main) {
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
          <p class="max-w-[90rem] mx-auto" role="status">Loading builds…</p>
        </main>
      }
    >
      {(content) => {
        const site = () => siteContent;
        const copy = () => site().personalPage;
        const siteUrl = () => site().url || "https://mikeangelo.art";
        const pageUrl = () => new URL("/personal", siteUrl()).href;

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
              <header class="max-w-[90rem] mx-auto px-6 pb-12 text-center sm:pb-16">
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

              <section
                id="software-builds"
                aria-labelledby="software-builds-heading"
                class="scroll-mt-28 pt-2 pb-18"
              >
                <h2 id="software-builds-heading" class="sr-only">
                  {copy().projectsHeading}
                </h2>
                <div class="mx-auto grid max-w-[90rem] grid-cols-1 gap-x-6 gap-y-16 px-6 md:grid-cols-2 md:items-start lg:gap-y-24">
                  <For each={content().personalProjects}>
                    {(project, index) => (
                      <PersonalProjectCard
                        project={project}
                        eager={index() < 2}
                        priority={index() === 0}
                      />
                    )}
                  </For>
                </div>
              </section>

              <Show when={content().creativePieces.length > 0}>
                <section
                  id="creative-work"
                  aria-labelledby="creative-pieces-heading"
                  class="scroll-mt-28 border-t border-black/10 py-14 dark:border-white/10 sm:py-16"
                >
                  <div class="mx-auto mb-8 max-w-[90rem] px-6 text-center sm:mb-10">
                    <div data-reveal="section" class="flex flex-col items-center gap-2">
                      <h2
                        id="creative-pieces-heading"
                        class="type-heading inline-flex items-center justify-center bg-black px-3.5 py-1.5 text-white dark:bg-white dark:text-black sm:px-4 sm:py-2"
                      >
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
