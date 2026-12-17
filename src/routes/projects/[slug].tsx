import { createAsync, useParams } from "@solidjs/router";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
  onMount,
  Show,
} from "solid-js";
import { H1, H2, SectionHeading } from "~/layout/Headings";
import VideoLib from "~/components/VideoLib";
import VideoPlayer from "~/components/VideoPlayer";
import { Lightbox, type LightboxItem } from "~/components/Lightbox";
import SEO from "~/components/SEO";
import { RelatedProjects } from "~/components/RelatedProjects";
import { Breadcrumbs } from "~/components/Breadcrumbs";
import { Picture } from "~/components/Picture";
import TagPills from "~/components/TagPills";
import ProjectResponsibilities from "~/components/ProjectResponsibilities";
import ActionIcon from "~/components/ActionIcon";
import { fetchProject } from "~/utils/portfolio";
import { getProjectVideos } from "~/utils/media";
import { observeScrollReveals } from "~/utils/scroll-reveal";
import PageNotFound from "~/components/PageNotFound";
import { siteContent } from "~/content/site-content";
import type { PortfolioKeypoint } from "~/types";

export default function ProjectPage() {
  const params = useParams();
  const [mainEl, setMainEl] = createSignal<HTMLElement>();

  const projectContent = createAsync(() => fetchProject(params.slug ?? ""), { deferStream: true });
  const project = () => projectContent()?.project;

  onMount(() => {
    createEffect(() => {
      const main = mainEl();
      const current = project();
      void videos().length;
      if (current && main) {
        onCleanup(
          observeScrollReveals(
            main.querySelectorAll<HTMLElement>("[data-reveal='section']"),
            { staggerMs: 80, animateInView: true },
          ),
        );
      }
    });
  });

  const [lightboxImg, setLightboxImg] = createSignal<string>();
  const [lightboxAlt, setLightboxAlt] = createSignal<string>();
  const [lightboxType, setLightboxType] = createSignal<"image" | "video">();
  const [lightboxIndex, setLightboxIndex] = createSignal<number>(0);
  const [mobileMetaOpen, setMobileMetaOpen] = createSignal<"breadcrumbs" | "tags" | null>(null);

  const breadcrumbItems = createMemo(() => {
    const current = project();
    if (!current) return [];
    return [
      { name: "Work", url: "/projects" },
      ...(current.clientName && current.clientName !== current.title
        ? [
            {
              name: current.clientName,
              url: `/projects?client=${encodeURIComponent(current.clientName)}`,
            },
          ]
        : []),
      {
        name: current.title,
        url: `/projects/${current.slug}`,
      },
    ];
  });

  const toggleMobileMeta = (panel: "breadcrumbs" | "tags") => {
    setMobileMetaOpen((current) => (current === panel ? null : panel));
  };

  const videos = createMemo(() => project() ? getProjectVideos(project()!) : []);
  const videosAtEnd = () => project()?.videoPlacement === "end";

  const galleryItems = createMemo<LightboxItem[]>(() => {
    const current = project();
    if (!current) return [];
    const items: LightboxItem[] = [
      {
        src: current.cover,
        alt: current.coverAlt || `${current.title} cover image`,
        caption: current.coverAlt || current.title,
        type: "image",
      },
    ];
    for (const keypoint of current.projectKeypoints) {
      for (const mediaObj of keypoint.media) {
        items.push({
          src: mediaObj.url,
          alt: mediaObj.altText,
          caption: mediaObj.caption ?? mediaObj.altText,
          type: mediaObj.type,
        });
      }
    }
    return items;
  });

  const openGalleryAt = (index: number) => {
    const items = galleryItems();
    const item = items[index];
    if (!item) return;
    setLightboxIndex(index);
    setLightboxImg(item.src);
    setLightboxAlt(item.alt);
    setLightboxType(item.type ?? "image");
  };

  const openGalleryByMedia = (
    url: string,
    alt: string,
    type: "image" | "video",
  ) => {
    const items = galleryItems();
    const matchIndex = items.findIndex((item) => item.src === url);
    if (matchIndex >= 0) {
      openGalleryAt(matchIndex);
      return;
    }
    setLightboxIndex(0);
    setLightboxImg(url);
    setLightboxAlt(alt);
    setLightboxType(type);
  };

  createEffect(() => {
    params.slug;
    setLightboxIndex(0);
    setLightboxImg(undefined);
    setLightboxAlt(undefined);
    setLightboxType(undefined);
    setMobileMetaOpen(null);
  });

  return (
    <>
      <Show when={project()} keyed>
        {(p) => (
          <SEO
            title={`${p.title} | ${siteContent.name} — ${siteContent.role}`}
            description={`${p.caseStudy?.summary || p.projectObjective} Explore the project, Mike Angelo's contribution and the reported results.`}
            canonical={`https://mikeangelo.art/projects/${p.slug}`}
            ogImage={p.cover}
            ogType="article"
            breadcrumbs={[
              { name: "Home", url: "https://mikeangelo.art" },
              { name: "Projects", url: "https://mikeangelo.art/projects" },
              {
                name: p.title,
                url: `https://mikeangelo.art/projects/${p.slug}`,
              },
            ]}
            jsonLd={{
              "@context": "https://schema.org",
              "@type": "CreativeWork",
              name: p.title,
              description: p.projectObjective,
              image: p.cover,
              url: `https://mikeangelo.art/projects/${p.slug}`,
              creator: {
                "@type": "Person",
                name: siteContent.name,
                jobTitle: siteContent.role,
              },
              about: {
                "@type": "Organization",
                name: p.clientName,
              },
              keywords: p.tags?.join(", "),
              datePublished: p.dateAdded,
              dateModified: p.lastModified,
              genre: "Portfolio",
            }}
          />
        )}
      </Show>
      <div class="w-full">
        <Show
          when={project()}
          keyed
          fallback={
            <Show
              when={projectContent()}
              fallback={
                <main id="main-content" class="h-screen flex items-center justify-center" role="status">
                  Loading…
                </main>
              }
            >
              <PageNotFound />
            </Show>
          }
        >
          {(_currentProject) => (
          <main ref={setMainEl} id="main-content" class="w-full">
            <Show when={lightboxImg()}>
              <Lightbox
                src={{ get: lightboxImg, set: setLightboxImg }}
                altText={lightboxAlt}
                mediaType={lightboxType}
                items={galleryItems()}
                activeIndex={lightboxIndex}
                onSelectIndex={openGalleryAt}
              />
            </Show>
            <section class="bg-white dark:bg-black px-6 pt-28 pb-8 md:pb-12">
              <article class="grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-10 w-full max-w-[96rem] mx-auto">
                <header class="flex flex-col items-start gap-5 max-w-lg">
                  <div class="hero-enter w-fit" style={{ "--enter-delay": "0ms" }}>
                    <img
                      src={project()?.clientLogo}
                      class={
                        project()?.slug === "samantha-the-teaching-bcba"
                          ? "aspect-auto max-h-14 max-w-36 object-contain"
                          : project()?.slug === "louka"
                            ? "aspect-auto max-h-10 max-w-28 brightness-0 dark:invert object-contain"
                            : "aspect-auto max-w-20 brightness-0 dark:invert max-h-10"
                      }
                      loading="eager"
                      alt={`${project()?.clientName} logo`}
                    />
                  </div>
                  <div class="hero-enter" style={{ "--enter-delay": "70ms" }}>
                    <H1>{project()?.title as string}</H1>
                  </div>
                  <Show when={project()?.liveUrl}>
                    {(liveUrl) => (
                      <a
                        href={liveUrl().href}
                        target="_blank"
                        rel="noopener noreferrer"
                        class="hero-enter inline-flex min-h-11 items-center bg-black px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 dark:bg-white dark:text-black"
                        style={{ "--enter-delay": "140ms" }}
                      >
                        <span>{liveUrl().label}</span>
                      </a>
                    )}
                  </Show>
                </header>
                <button
                  type="button"
                  class="hero-enter block w-full overflow-hidden bg-black/3 dark:bg-white/3 cursor-zoom-in"
                  style={{ "--enter-delay": "110ms" }}
                  aria-label={`Enlarge: ${project()?.coverAlt || project()?.title}`}
                  onClick={() => openGalleryAt(0)}
                >
                  <Picture
                    src={project()?.cover as string}
                    alt={project()?.coverAlt || `${project()?.title} cover image`}
                    width={project()?.coverWidth}
                    height={project()?.coverHeight}
                    class="w-full h-auto object-cover object-top max-h-[50svh]"
                    loading="eager"
                    fetchPriority="high"
                  />
                </button>
              </article>
            </section>
            <section class="bg-white dark:bg-black border-t border-b border-black/10 dark:border-white/10">
              {/* Mobile compact icon + dropdown bar for breadcrumbs and tags */}
              <div
                class="lg:hidden border-b border-black/10 dark:border-white/10"
                onKeyDown={(e) => {
                  if (e.key === "Escape" && mobileMetaOpen()) {
                    setMobileMetaOpen(null);
                  }
                }}
              >
                <div class="flex items-center justify-between gap-3 px-6 py-2.5 max-w-[96rem] mx-auto">
                  <button
                    type="button"
                    aria-label="Project breadcrumbs"
                    aria-expanded={mobileMetaOpen() === "breadcrumbs"}
                    aria-controls="mobile-project-breadcrumbs"
                    onClick={() => toggleMobileMeta("breadcrumbs")}
                    class={`inline-flex min-h-11 items-center gap-1.5 border px-3 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                      mobileMetaOpen() === "breadcrumbs"
                        ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black"
                        : "border-black/15 text-black/80 hover:border-black hover:text-black dark:border-white/15 dark:text-white/80 dark:hover:border-white dark:hover:text-white"
                    }`}
                  >
                    <ActionIcon name="path" size={18} />
                    <ActionIcon
                      name="chevron-down"
                      size={16}
                      class={`transition-transform duration-200 ${
                        mobileMetaOpen() === "breadcrumbs" ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  <Show when={project()?.tags && project()!.tags.length > 0}>
                    <button
                      type="button"
                      aria-label="Project tags"
                      aria-expanded={mobileMetaOpen() === "tags"}
                      aria-controls="mobile-project-tags"
                      onClick={() => toggleMobileMeta("tags")}
                      class={`inline-flex min-h-11 items-center gap-1.5 border px-3 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                        mobileMetaOpen() === "tags"
                          ? "border-black bg-black text-white dark:border-white dark:bg-white dark:text-black"
                          : "border-black/15 text-black/80 hover:border-black hover:text-black dark:border-white/15 dark:text-white/80 dark:hover:border-white dark:hover:text-white"
                      }`}
                    >
                      <ActionIcon name="tag" size={18} />
                      <ActionIcon
                        name="chevron-down"
                        size={16}
                        class={`transition-transform duration-200 ${
                          mobileMetaOpen() === "tags" ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  </Show>
                </div>

                <Show when={mobileMetaOpen() === "breadcrumbs"}>
                  <div
                    id="mobile-project-breadcrumbs"
                    class="border-t border-black/10 bg-black/3 px-6 py-3 dark:border-white/10 dark:bg-white/3"
                  >
                    <Breadcrumbs items={breadcrumbItems()} />
                  </div>
                </Show>

                <Show when={mobileMetaOpen() === "tags"}>
                  <div
                    id="mobile-project-tags"
                    class="border-t border-black/10 bg-black/3 px-6 py-3 dark:border-white/10 dark:bg-white/3"
                  >
                    <TagPills tags={project()?.tags} class="justify-start" />
                  </div>
                </Show>
              </div>

              {/* Desktop inline breadcrumbs and tags */}
              <div class="hidden lg:block border-b border-black/10 dark:border-white/10">
                <div
                  data-reveal="section"
                  data-reveal-variant="subtle"
                  class="flex flex-row gap-3 justify-between items-center px-6 py-5 max-w-[96rem] mx-auto"
                >
                  <div class="w-fit">
                    <Breadcrumbs items={breadcrumbItems()} />
                  </div>
                  <div class="w-full max-w-3xl">
                    <TagPills tags={project()?.tags} class="justify-end" />
                  </div>
                </div>
              </div>

              <div class="builds-section-surface w-full">
                <div class="w-full max-w-7xl mx-auto px-6 sm:px-10 lg:px-12 py-12 md:py-16 flex flex-col gap-10 md:gap-12">
                <div
                  class={`grid grid-cols-1 gap-10 items-start ${
                    project()?.results.length
                      ? "lg:grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)] lg:gap-16"
                      : ""
                  }`}
                >
                  <p
                    data-reveal="section"
                    class="max-w-[54ch] text-xl md:text-2xl font-normal leading-relaxed text-black dark:text-white"
                  >
                    {project()?.projectObjective}
                  </p>

                  <Show when={project()?.results.length}>
                    <section
                      aria-labelledby="results-heading"
                      class="w-full pt-2 lg:pt-1"
                    >
                      <h2 id="results-heading" class="sr-only">
                        Impact &amp; Results
                      </h2>
                      <ul class="flex flex-col divide-y divide-black/10 dark:divide-white/10">
                        <For each={project()?.results}>
                          {(result) => (
                            <li
                              data-reveal="section"
                              class="py-4 first:pt-0 last:pb-0 text-black dark:text-white"
                            >
                              <span class="type-card-title block">{result.value}</span>
                              <Show when={result.label}>
                                <p class="mt-1 text-xs text-black/60 dark:text-white/60">
                                  {result.label}
                                </p>
                              </Show>
                              <Show when={result.context}>
                                <p class="mt-1.5 text-sm font-normal leading-relaxed text-black/70 dark:text-white/70">
                                  {result.context}
                                </p>
                              </Show>
                              <Show when={result.source}>
                                <p class="mt-1 text-xs font-normal text-black/60 dark:text-white/60">
                                  Source: {result.source}
                                </p>
                              </Show>
                            </li>
                          )}
                        </For>
                      </ul>
                    </section>
                  </Show>
                </div>

                <Show when={project()?.caseStudy} keyed>
                  {(profile) => (
                    <div data-reveal="section">
                      <ProjectResponsibilities profile={profile} />
                    </div>
                  )}
                </Show>
                </div>
              </div>

              <Show when={videos().length > 0 && !videosAtEnd()}>
                <section data-reveal="section" data-reveal-variant="subtle" class="w-full">
                  <SectionHeading>Featured Films</SectionHeading>
                </section>
                <section class="px-6">
                  <VideoLib videos={videos()} />
                </section>
              </Show>
              <section data-reveal="section" data-reveal-variant="subtle" class="w-full">
                <SectionHeading>Design &amp; Delivery</SectionHeading>
              </section>
              <section class="px-6">
                <KeypointSection
                  projectKeypoints={project()?.projectKeypoints}
                  onOpenMedia={openGalleryByMedia}
                />
              </section>
              <Show when={videos().length > 0 && videosAtEnd()}>
                <div class="builds-section-surface w-full">
                  <section data-reveal="section" data-reveal-variant="subtle" class="w-full">
                    <SectionHeading>Featured Films</SectionHeading>
                  </section>
                  <section class="px-6">
                    <VideoLib videos={videos()} />
                  </section>
                </div>
              </Show>
              <section data-reveal="section" data-reveal-variant="subtle" class="w-full">
                <SectionHeading>Related Projects</SectionHeading>
              </section>
              <RelatedProjects
                currentProject={project()!}
                allProjects={projectContent()?.related || []}
                maxItems={3}
              />
            </section>
          </main>
          )}
        </Show>
      </div>
    </>
  );
}

function KeypointSection(props: {
  projectKeypoints?: PortfolioKeypoint[];
  onOpenMedia: (url: string, alt: string, type: "image" | "video") => void;
}) {
  let containerRef: HTMLDivElement | undefined;

  onMount(() => {
    if (!containerRef) return;
    createEffect(() => {
      if (props.projectKeypoints?.length) {
        const stopReveals = observeScrollReveals(
          containerRef!.querySelectorAll<HTMLElement>(".keypoint-box, .keypoint-media"),
          { staggerMs: 85, animateInView: true },
        );

        const stickyCols = Array.from(
          containerRef!.querySelectorAll<HTMLElement>("[data-sticky-center]"),
        );
        const desktopQuery = window.matchMedia("(min-width: 1024px)");
        const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
        const stickyTopMap = new Map<HTMLElement, number>();
        const lastOpacityMap = new Map<HTMLElement, number>();
        let resizeRaf = 0;
        let scrollRaf = 0;

        const syncStickyFade = () => {
          scrollRaf = 0;
          const isDesktop = desktopQuery.matches;
          const reducedMotion = motionQuery.matches;

          // Read all bounding rects first to avoid forced synchronous layouts
          const tops = stickyCols.map((col) => col.getBoundingClientRect().top);

          for (let i = 0; i < stickyCols.length; i++) {
            const col = stickyCols[i];
            if (!isDesktop || reducedMotion || col.contains(document.activeElement)) {
              if (lastOpacityMap.get(col) !== 1) {
                lastOpacityMap.set(col, 1);
                col.style.removeProperty("opacity");
              }
              continue;
            }

            const stickTop = stickyTopMap.get(col) ?? 96;
            const currentTop = tops[i];
            // Only fade out once the end of the row pushes the sticky box upward past stickTop
            const pushedUp = stickTop - currentTop;
            let nextOpacity = 1;
            if (pushedUp > 1) {
              const fadeDist = Math.max(120, Math.min(240, stickTop - 48));
              const t = Math.max(0, Math.min(1, pushedUp / fadeDist));
              // Smoothstep ease out
              nextOpacity = 1 - t * t * (3 - 2 * t);
            }

            const prevOpacity = lastOpacityMap.get(col) ?? 1;
            if (
              Math.abs(nextOpacity - prevOpacity) >= 0.004 ||
              (nextOpacity === 1 && prevOpacity !== 1) ||
              (nextOpacity === 0 && prevOpacity !== 0)
            ) {
              lastOpacityMap.set(col, nextOpacity);
              if (nextOpacity >= 0.999) {
                col.style.removeProperty("opacity");
              } else {
                col.style.opacity = nextOpacity.toFixed(3);
              }
            }
          }
        };

        const syncStickyCenter = () => {
          resizeRaf = 0;
          const isDesktop = desktopQuery.matches;
          const vh = window.innerHeight || 900;
          const minTop = 96; // Clear the fixed navbar (6rem)
          for (const col of stickyCols) {
            if (!isDesktop) {
              stickyTopMap.delete(col);
              col.style.removeProperty("top");
              continue;
            }
            const h = col.offsetHeight;
            const centeredTop = Math.max(minTop, Math.round((vh - h) / 2));
            stickyTopMap.set(col, centeredTop);
            col.style.top = `${centeredTop}px`;
          }
          syncStickyFade();
        };

        const scheduleResize = () => {
          if (!resizeRaf) resizeRaf = requestAnimationFrame(syncStickyCenter);
        };

        const scheduleScroll = () => {
          if (!scrollRaf) scrollRaf = requestAnimationFrame(syncStickyFade);
        };

        syncStickyCenter();
        window.addEventListener("scroll", scheduleScroll, { passive: true });
        window.addEventListener("resize", scheduleResize, { passive: true });
        desktopQuery.addEventListener("change", scheduleResize);
        motionQuery.addEventListener("change", scheduleScroll);

        let resizeObserver: ResizeObserver | undefined;
        if (typeof ResizeObserver !== "undefined" && stickyCols.length > 0) {
          resizeObserver = new ResizeObserver(scheduleResize);
          for (const col of stickyCols) resizeObserver.observe(col);
        }

        onCleanup(() => {
          stopReveals();
          if (resizeRaf) cancelAnimationFrame(resizeRaf);
          if (scrollRaf) cancelAnimationFrame(scrollRaf);
          window.removeEventListener("scroll", scheduleScroll);
          window.removeEventListener("resize", scheduleResize);
          desktopQuery.removeEventListener("change", scheduleResize);
          motionQuery.removeEventListener("change", scheduleScroll);
          resizeObserver?.disconnect();
          for (const col of stickyCols) {
            col.style.removeProperty("top");
            col.style.removeProperty("opacity");
          }
        });
      }
    });
  });

  return (
    <section ref={containerRef} class="flex flex-col gap-12 lg:gap-16 py-8 md:py-12 max-w-[96rem] mx-auto">
      <For each={props.projectKeypoints}>
        {(keypoint) => (
          <div class={`w-full grid gap-5 lg:gap-10 items-start ${keypoint.media.length ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]" : "max-w-prose"}`}>
            <div
              data-sticky-center
              class="w-full min-w-0 h-fit lg:sticky lg:top-[clamp(6rem,34dvh,20rem)]"
            >
              <div class="keypoint-box flex flex-col gap-3 max-w-prose">
                <H2 compact>{keypoint.title}</H2>
                <For each={keypoint.paragraphs}>{(paragraph) => <p class="type-body text-black/80 dark:text-white/80">{paragraph}</p>}</For>
              </div>
            </div>
            <Show when={keypoint.media.length}>
              <div class="w-full min-w-0 flex flex-col gap-6 md:gap-8">
                <For each={keypoint.media}>
                  {(mediaObj) => {
                    const isVideo = mediaObj.type === "video";

                    const open = (url = mediaObj.url) => {
                      props.onOpenMedia(url, mediaObj.altText, mediaObj.type);
                    };
                    return (
                      <figure class="keypoint-media w-full">
                        <Show
                          when={isVideo}
                          fallback={
                            <button
                              type="button"
                              class="block w-full cursor-zoom-in"
                              aria-label={`Enlarge: ${mediaObj.altText}`}
                              onClick={() => open()}
                            >
                              <Picture
                                src={mediaObj.url}
                                loading="lazy"
                                alt={mediaObj.altText}
                                width={mediaObj.width}
                                height={mediaObj.height}
                                class="w-full h-auto object-contain max-h-180"
                              />
                            </button>
                          }
                        >
                          <VideoPlayer
                            video={{
                              url: mediaObj.url,
                              type: mediaObj.type,
                              title: mediaObj.caption ?? mediaObj.altText,
                              altText: mediaObj.altText,
                              thumbnail: mediaObj.poster ?? "",
                              client: "",
                              description: mediaObj.caption ?? "",
                            }}
                            class="w-full max-h-180 "
                          />
                        </Show>
                        <figcaption class="mt-3 px-2 text-sm text-black/70 dark:text-white/70">
                          {mediaObj.caption ?? mediaObj.altText}
                        </figcaption>
                        <Show when={isVideo}>
                          <button
                            type="button"
                            class="mt-2 inline-flex min-h-11 items-center px-3 py-2 text-sm font-normal underline underline-offset-4 text-black dark:text-white"
                            onClick={() => open()}
                          >
                            Open video in full view
                          </button>
                        </Show>
                      </figure>
                    );
                  }}
                </For>
              </div>
            </Show>
          </div>
        )}
      </For>
    </section>
  );
}
