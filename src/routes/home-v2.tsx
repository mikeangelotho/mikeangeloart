import { A, createAsync } from "@solidjs/router";
import { Link } from "@solidjs/meta";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  lazy,
  onCleanup,
  onMount,
  Show,
  Suspense,
} from "solid-js";
import ActionIcon from "~/components/ActionIcon";
import CardMediaSlider, {
  createCardSliderGroup,
  type CardMediaSlide,
} from "~/components/CardMediaSlider";
import { Picture } from "~/components/Picture";
import { PixelMatrixGlyph } from "~/components/ScrollMatrixIndicator";
import SEO from "~/components/SEO";
import StackIcons from "~/components/StackIcons";
import { Web3Form } from "~/components/Web3Form";
import { siteContent as site } from "~/content/site-content";
import type { PortfolioCollection } from "~/types";
import { fetchPersonalContent } from "~/utils/content-database";
import { fetchPortfolio } from "~/utils/portfolio";
import { observeScrollReveals } from "~/utils/scroll-reveal";

const BgGradient = lazy(() => import("~/components/BgGradient"));
const Panel3d = lazy(() => import("~/components/Panel3d"));

const TOP_ANCHORED_SLUGS = new Set([
  "samantha-the-teaching-bcba",
  "edgar-studio",
  "louka",
]);

function buildCaseStudySlides(project: PortfolioCollection): CardMediaSlide[] {
  const objectClass = TOP_ANCHORED_SLUGS.has(project.slug)
    ? "object-top"
    : "object-center";
  const slides: CardMediaSlide[] = [
    {
      src: project.cover,
      alt: project.coverAlt || project.title,
      width: project.coverWidth,
      height: project.coverHeight,
      objectClass,
    },
  ];
  const seen = new Set<string>([project.cover]);
  for (const media of project.featuredMedia ?? []) {
    const src = media.type === "image" ? media.url : media.poster;
    if (!src || seen.has(src)) continue;
    seen.add(src);
    slides.push({
      src,
      alt: media.altText || project.title,
      width: media.width,
      height: media.height,
      objectClass,
    });
    if (slides.length >= 4) break;
  }
  return slides;
}

function DashboardWalkthrough(props: {
  src: string;
  poster?: string;
  alt: string;
  width?: number;
  height?: number;
}) {
  let videoEl!: HTMLVideoElement;

  onMount(() => {
    videoEl.muted = true;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;

    const sync = () => {
      if (inView && !motionQuery.matches && !document.hidden) {
        videoEl.play().catch(() => {});
      } else if (!videoEl.paused) {
        videoEl.pause();
      }
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              inView = entries.some((e) => e.isIntersecting);
              sync();
            },
            { threshold: 0.2 },
          )
        : undefined;

    if (observer) {
      observer.observe(videoEl);
    } else {
      inView = true;
      sync();
    }

    motionQuery.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);

    onCleanup(() => {
      observer?.disconnect();
      motionQuery.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    });
  });

  return (
    <video
      ref={videoEl}
      src={props.src}
      poster={props.poster}
      width={props.width}
      height={props.height}
      muted
      loop
      playsinline
      preload="metadata"
      aria-label={props.alt}
      class="block h-full w-full object-cover"
    />
  );
}

export default function HomeV2() {
  let mainRef!: HTMLElement;
  const portfolioCollection = createAsync(() => fetchPortfolio(), {
    deferStream: true,
  });
  const personalContent = createAsync(() => fetchPersonalContent(), {
    deferStream: true,
  });

  const projectSliderGroup = createCardSliderGroup({
    initialDelayMs: 2000,
    stepPauseMs: 2200,
  });

  const allProjects = createMemo(() => portfolioCollection() ?? []);
  const leadProject = createMemo(() => allProjects()[0]);
  const secondaryProjects = createMemo(() => allProjects().slice(1, 3));
  const archiveProjects = createMemo(() => allProjects().slice(3));

  const [hoveredArchiveSlug, setHoveredArchiveSlug] = createSignal<string | null>(null);
  const activeArchiveProject = createMemo(() => {
    const list = archiveProjects();
    if (!list.length) return undefined;
    const slug = hoveredArchiveSlug();
    return list.find((item) => item.slug === slug) ?? list[0];
  });

  const featuredBuilds = createMemo(() =>
    (personalContent()?.personalProjects ?? []).filter(
      (project) => project.presentation !== "compact",
    ),
  );
  const leadBuild = createMemo(() => featuredBuilds()[0]);
  const supportingBuilds = createMemo(() => featuredBuilds().slice(1, 4));

  onMount(() => {
    createEffect(() => {
      const ready = allProjects().length > 0 && featuredBuilds().length > 0;
      if (!mainRef || !ready) return;
      onCleanup(
        observeScrollReveals(
          mainRef.querySelectorAll<HTMLElement>("[data-reveal]"),
          { staggerMs: 70, animateInView: true, rootMargin: "0px 0px -36px 0px" },
        ),
      );
    });
  });

  const formatOutcome = (project: PortfolioCollection): string => {
    const metrics = (project.results ?? [])
      .map((r) => r.value)
      .filter(Boolean)
      .slice(0, 2);
    if (metrics.length > 0) return metrics.join(" · ");
    return project.caseStudy?.role ?? project.clientName;
  };

  return (
    <>
      <SEO
        title={`${site.name} | Monograph Prototype`}
        description={site.description}
        noindex={true}
      />
      <Link rel="preconnect" href="https://fonts.googleapis.com" />
      <Link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
      <Link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Instrument+Sans:wght@400;500;600&display=swap"
      />

      <main
        ref={mainRef}
        id="main-content"
        class="monograph-page w-full bg-white text-[#111111] dark:bg-[#080808] dark:text-[#f2f2f2]"
      >
        {/* ================================================================
            BAND 0: ASYMMETRIC EDITORIAL HERO + EXHIBITED 3D SHADER SPECIMEN
            ================================================================ */}
        <section class="mx-auto w-full max-w-7xl px-6 pt-28 pb-14 sm:pt-36 sm:pb-16">
          <div class="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            {/* Editorial positioning column */}
            <div class="flex flex-col items-start lg:col-span-7">
              <div
                class="hero-enter inline-flex items-center gap-3 text-black/60 dark:text-white/60"
                style={{ "--enter-delay": "0ms" }}
              >
                <PixelMatrixGlyph mode="matrix" class="scale-90" />
                <span class="monograph-mono">
                  Art Director &amp; Creative Technologist · NJ / NYC
                </span>
              </div>

              <h1
                class="monograph-display hero-enter mt-6 text-black dark:text-white"
                style={{ "--enter-delay": "80ms" }}
              >
                Brand systems, campaigns, and software—directed and built by one hand.
              </h1>

              <p
                class="hero-enter mt-6 max-w-[54ch] text-[1.0625rem] leading-[1.6] text-black/70 dark:text-white/70 sm:text-[1.125rem]"
                style={{ "--enter-delay": "150ms" }}
              >
                Six years directing multi-channel campaigns for Mercedes-Benz, Bahlsen, and Loopwell—and engineering production web platforms, WebGL graphics, and AI tools in SolidJS, TypeScript, and Cloudflare.
              </p>

              <div
                class="hero-enter mt-8 flex flex-wrap items-center gap-x-7 gap-y-4"
                style={{ "--enter-delay": "220ms" }}
              >
                <a
                  href="#selected-work"
                  class="inline-flex min-h-11 items-center gap-2.5 bg-black px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black dark:bg-white dark:text-black dark:focus-visible:outline-white"
                >
                  <span>Selected Work</span>
                  <ActionIcon name="arrow-down" size={15} />
                </a>

                <a
                  href={site.resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="group inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link eq-link--hero">Resume (PDF)</span>
                  <ActionIcon
                    name="arrow-up-right"
                    size={14}
                    class="opacity-65 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                  />
                </a>

                <a
                  href="#contact"
                  class="group inline-flex min-h-11 items-center text-sm font-medium text-black/75 transition-colors hover:text-black dark:text-white/75 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link eq-link--hero">Get in touch</span>
                </a>
              </div>
            </div>

            {/* Exhibited 3D Menger Fractal Specimen Chamber */}
            <figure
              class="hero-enter relative flex flex-col border border-black/15 bg-neutral-100 dark:border-white/15 dark:bg-[#050505] lg:col-span-5"
              style={{ "--enter-delay": "140ms" }}
            >
              {/* Subtle architectural corner ticks */}
              <span
                aria-hidden="true"
                class="pointer-events-none absolute -top-px -left-px z-20 h-2.5 w-2.5 border-t-2 border-l-2 border-black dark:border-white"
              />
              <span
                aria-hidden="true"
                class="pointer-events-none absolute -top-px -right-px z-20 h-2.5 w-2.5 border-t-2 border-r-2 border-black dark:border-white"
              />
              <span
                aria-hidden="true"
                class="pointer-events-none absolute -bottom-px -left-px z-20 h-2.5 w-2.5 border-b-2 border-l-2 border-black dark:border-white"
              />
              <span
                aria-hidden="true"
                class="pointer-events-none absolute -right-px -bottom-px z-20 h-2.5 w-2.5 border-r-2 border-b-2 border-black dark:border-white"
              />

              <div class="relative aspect-square w-full overflow-hidden">
                <Suspense>
                  <div class="pointer-events-none absolute inset-0 opacity-55 dark:opacity-75">
                    <BgGradient variant="compact" />
                  </div>
                  <div aria-hidden="true" class="hero-holo-beam">
                    <span class="hero-holo-beam__cone" />
                    <span class="hero-holo-beam__core" />
                    <span class="hero-holo-beam__grain" />
                    <span class="hero-holo-beam__emitter" />
                  </div>
                  <Panel3d model="/hero/MA_Logo_3D.glb" />
                </Suspense>
              </div>

              <figcaption class="flex items-center justify-between gap-3 border-t border-black/15 px-3.5 py-2.5 text-black/60 dark:border-white/15 dark:text-white/60">
                <span class="monograph-mono">Fig. 00 / MA_Logo_3D.glb</span>
                <span class="monograph-mono hidden sm:inline">4-Scale Fractal · GLSL</span>
              </figcaption>
            </figure>
          </div>

          {/* Recruiter Quick-Scan Proof Ledger */}
          <dl
            class="hero-enter mt-14 grid grid-cols-1 border-y border-black/15 divide-y divide-black/12 dark:border-white/15 dark:divide-white/12 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
            style={{ "--enter-delay": "280ms" }}
          >
            <div class="flex flex-col gap-1 py-4 sm:pr-5">
              <dt class="monograph-mono text-black/45 dark:text-white/45">Clients</dt>
              <dd class="text-sm font-medium text-black dark:text-white">
                Mercedes-Benz, Bahlsen, Loopwell, Edgar, Louka
              </dd>
            </div>
            <div class="flex flex-col gap-1 py-4 sm:pl-5 lg:px-5">
              <dt class="monograph-mono text-black/45 dark:text-white/45">Track Record</dt>
              <dd class="text-sm font-medium text-black dark:text-white">
                6+ yrs · Senior Art Director to Principal Creative Tech
              </dd>
            </div>
            <div class="flex flex-col gap-1 border-t border-black/12 py-4 sm:pr-5 dark:border-white/12 lg:border-t-0 lg:px-5">
              <dt class="monograph-mono text-black/45 dark:text-white/45">Measured Impact</dt>
              <dd class="text-sm font-medium text-black dark:text-white">
                +178% engagement · +28% sales · 60fps WebGL
              </dd>
            </div>
            <div class="flex flex-col gap-1 border-t border-black/12 py-4 sm:pl-5 dark:border-white/12 lg:border-t-0 lg:pl-5">
              <dt class="monograph-mono text-black/45 dark:text-white/45">Availability</dt>
              <dd class="text-sm font-medium text-black dark:text-white">
                Full-time (NYC / NJ / Remote) &amp; select builds
              </dd>
            </div>
          </dl>
        </section>

        {/* ================================================================
            BAND 1: SELECTED WORK — MONOGRAPH PLATES + INTERACTIVE LEDGER
            ================================================================ */}
        <section
          id="selected-work"
          aria-labelledby="v2-work-heading"
          class="scroll-mt-24 mx-auto w-full max-w-7xl px-6 py-16 sm:py-24"
        >
          <header
            data-reveal="section"
            class="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-black/15 pb-5 dark:border-white/15 sm:mb-12"
          >
            <div>
              <p class="monograph-mono text-black/50 dark:text-white/50">01 / Selected Work</p>
              <h2 id="v2-work-heading" class="monograph-section-title mt-1.5 text-black dark:text-white">
                Client Direction &amp; Production Web
              </h2>
            </div>
            <A
              href="/projects"
              class="group inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-black/80 transition-colors hover:text-black dark:text-white/80 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              <span class="eq-link eq-link--hero">All {allProjects().length || 9} case studies</span>
              <ActionIcon
                name="arrow-right"
                size={15}
                class="transition-transform duration-150 group-hover:translate-x-1"
              />
            </A>
          </header>

          {/* PLATE 01: Full-width Flagship Feature (Edgar) */}
          <Show when={leadProject()} keyed>
            {(project) => (
              <article data-reveal="plate" class="mb-14 sm:mb-20">
                <A
                  href={`/projects/${project.slug}`}
                  class="group block focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <div class="relative overflow-hidden border border-black/15 bg-neutral-100 transition-colors group-hover:border-black/50 dark:border-white/15 dark:bg-neutral-950 dark:group-hover:border-white/50">
                    <CardMediaSlider
                      slides={buildCaseStudySlides(project)}
                      eagerFirst={true}
                      fetchPriorityFirst="high"
                      group={projectSliderGroup}
                      sequenceIndex={0}
                      class="aspect-16/10 w-full lg:aspect-[21/10]"
                    />
                  </div>

                  <div class="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start lg:gap-8">
                    <div class="lg:col-span-5">
                      <p class="monograph-mono text-black/50 dark:text-white/50">
                        01 / {project.clientName}
                      </p>
                      <h3 class="monograph-card-title mt-1.5 text-black dark:text-white">
                        <span class="eq-link eq-link--hover-only">{project.title}</span>
                      </h3>
                      <Show when={project.caseStudy?.role}>
                        <p class="mt-1.5 text-xs text-black/55 dark:text-white/55">
                          {project.caseStudy?.role}
                        </p>
                      </Show>
                    </div>

                    <p class="text-[0.95rem] leading-[1.6] text-black/75 dark:text-white/75 lg:col-span-4">
                      {project.projectObjective}
                    </p>

                    <div class="flex flex-col items-start justify-between gap-3 lg:col-span-3 lg:items-end lg:text-right">
                      <p class="monograph-mono text-black/80 dark:text-white/80">
                        {formatOutcome(project)}
                      </p>
                      <span class="inline-flex items-center gap-1.5 text-xs font-medium text-black/60 transition-colors group-hover:text-black dark:text-white/60 dark:group-hover:text-white">
                        <span>Read case study</span>
                        <ActionIcon
                          name="arrow-right"
                          size={14}
                          class="transition-transform duration-150 group-hover:translate-x-1"
                        />
                      </span>
                    </div>
                  </div>
                </A>
              </article>
            )}
          </Show>

          {/* PLATES 02 & 03: Two-Column Unobstructed Editorial Spread */}
          <Show when={secondaryProjects().length > 0}>
            <div class="grid grid-cols-1 gap-x-8 gap-y-14 md:grid-cols-2 lg:gap-x-10">
              <For each={secondaryProjects()}>
                {(project, index) => (
                  <article data-reveal="plate">
                    <A
                      href={`/projects/${project.slug}`}
                      class="group flex h-full flex-col focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                      <div class="relative overflow-hidden border border-black/15 bg-neutral-100 transition-colors group-hover:border-black/50 dark:border-white/15 dark:bg-neutral-950 dark:group-hover:border-white/50">
                        <CardMediaSlider
                          slides={buildCaseStudySlides(project)}
                          eagerFirst={index() === 0}
                          group={projectSliderGroup}
                          sequenceIndex={index() + 1}
                          class="aspect-16/10 w-full"
                        />
                      </div>

                      <div class="mt-4 flex flex-1 flex-col">
                        <div class="flex items-baseline justify-between gap-3">
                          <span class="monograph-mono text-black/50 dark:text-white/50">
                            {String(index() + 2).padStart(2, "0")} / {project.clientName}
                          </span>
                          <span class="monograph-mono text-black/75 dark:text-white/75">
                            {project.results?.[0]?.value ?? ""}
                          </span>
                        </div>

                        <h3 class="monograph-card-title mt-1.5 text-black dark:text-white">
                          <span class="eq-link eq-link--hover-only">{project.title}</span>
                        </h3>

                        <p class="mt-2 line-clamp-2 text-[0.95rem] leading-[1.6] text-black/72 dark:text-white/72">
                          {project.projectObjective}
                        </p>

                        <Show when={project.caseStudy?.role}>
                          <p class="mt-auto pt-3 text-xs text-black/55 dark:text-white/55">
                            {project.caseStudy?.role}
                          </p>
                        </Show>
                      </div>
                    </A>
                  </article>
                )}
              </For>
            </div>
          </Show>

          {/* INTERACTIVE ARCHIVE LEDGER: Remaining Projects Scannable in 5 Seconds */}
          <Show when={archiveProjects().length > 0}>
            <div data-reveal="section" class="mt-16 border-t border-black/15 pt-10 dark:border-white/15 sm:mt-20">
              <div class="mb-6 flex items-baseline justify-between gap-4">
                <p class="monograph-mono text-black/50 dark:text-white/50">
                  Selected Archive — Hover to preview
                </p>
                <span class="monograph-mono hidden text-black/45 dark:text-white/45 sm:inline">
                  Outcome / Scope
                </span>
              </div>

              <div class="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
                <ul class="divide-y divide-black/12 border-y border-black/12 dark:divide-white/12 dark:border-white/12 lg:col-span-8">
                  <For each={archiveProjects()}>
                    {(project, index) => {
                      const isActive = () => activeArchiveProject()?.slug === project.slug;
                      return (
                        <li>
                          <A
                            href={`/projects/${project.slug}`}
                            onMouseEnter={() => setHoveredArchiveSlug(project.slug)}
                            onFocus={() => setHoveredArchiveSlug(project.slug)}
                            class={`group grid grid-cols-[2rem_minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 py-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] sm:grid-cols-[2.25rem_8.5rem_minmax(0,1fr)_auto_1.25rem] ${
                              isActive()
                                ? "text-black dark:text-white"
                                : "text-black/75 hover:text-black dark:text-white/75 dark:hover:text-white"
                            }`}
                          >
                            <span class="monograph-mono text-black/40 dark:text-white/40">
                              {String(index() + 4).padStart(2, "0")}
                            </span>
                            <span class="monograph-mono hidden truncate text-black/55 dark:text-white/55 sm:inline">
                              {project.clientName}
                            </span>
                            <span class="min-w-0 font-medium text-black dark:text-white">
                              <span class="eq-link eq-link--hover-only">{project.title}</span>
                              <span class="monograph-mono mt-0.5 block text-black/50 dark:text-white/50 sm:hidden">
                                {project.clientName}
                                <Show when={project.results?.[0]?.value}>
                                  {(val) => ` · ${val()}`}
                                </Show>
                              </span>
                            </span>
                            <span class="monograph-mono hidden text-right text-black/60 dark:text-white/60 sm:inline">
                              {project.results?.[0]?.value ?? project.tags[0] ?? ""}
                            </span>
                            <ActionIcon
                              name="arrow-right"
                              size={14}
                              class="justify-self-end text-black/45 transition-transform duration-150 group-hover:translate-x-1 group-hover:text-black dark:text-white/45 dark:group-hover:text-white"
                            />
                          </A>
                        </li>
                      );
                    }}
                  </For>
                </ul>

                {/* Desktop Live Preview Plate */}
                <Show when={activeArchiveProject()} keyed>
                  {(preview) => (
                    <aside class="hidden lg:sticky lg:top-28 lg:col-span-4 lg:block">
                      <A
                        href={`/projects/${preview.slug}`}
                        class="group block focus-visible:outline-2 focus-visible:outline-offset-4"
                      >
                        <div class="relative aspect-16/10 w-full overflow-hidden border border-black/15 bg-neutral-100 dark:border-white/15 dark:bg-neutral-950 [&>picture]:absolute [&>picture]:inset-0 [&>picture]:block [&>picture]:h-full [&>picture]:w-full">
                          <Picture
                            src={preview.cover}
                            alt={preview.coverAlt || preview.title}
                            width={preview.coverWidth}
                            height={preview.coverHeight}
                            loading="lazy"
                            class={`block h-full w-full object-cover ${
                              TOP_ANCHORED_SLUGS.has(preview.slug) ? "object-top" : ""
                            }`}
                          />
                        </div>
                        <div class="mt-3 flex flex-col gap-1">
                          <p class="monograph-mono text-black/50 dark:text-white/50">
                            {preview.clientName} · {preview.caseStudy?.role}
                          </p>
                          <p class="line-clamp-3 text-sm leading-relaxed text-black/72 dark:text-white/72">
                            {preview.projectObjective}
                          </p>
                        </div>
                      </A>
                    </aside>
                  )}
                </Show>
              </div>
            </div>
          </Show>
        </section>

        {/* ================================================================
            BAND 2: SOFTWARE & CREATIVE TECH — UNICORN ENGINEERING PROOF
            ================================================================ */}
        <section
          id="builds"
          aria-labelledby="v2-builds-heading"
          class="scroll-mt-24 border-t border-black/15 dark:border-white/15"
        >
          <div class="mx-auto w-full max-w-7xl px-6 py-16 sm:py-24">
            <header
              data-reveal="section"
              class="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-black/15 pb-5 dark:border-white/15 sm:mb-12"
            >
              <div>
                <p class="monograph-mono text-black/50 dark:text-white/50">
                  02 / Software &amp; Creative Tech
                </p>
                <h2 id="v2-builds-heading" class="monograph-section-title mt-1.5 text-black dark:text-white">
                  Systems, Tools &amp; Local AI Builds
                </h2>
              </div>
              <A
                href="/personal"
                class="group inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-black/80 transition-colors hover:text-black dark:text-white/80 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <span class="eq-link eq-link--hero">All builds &amp; specs</span>
                <ActionIcon
                  name="arrow-right"
                  size={15}
                  class="transition-transform duration-150 group-hover:translate-x-1"
                />
              </A>
            </header>

            {/* Lead Engineered Platform: Edgar Dashboard */}
            <Show when={leadBuild()} keyed>
              {(build) => (
                <article
                  data-reveal="plate"
                  class="mb-12 grid grid-cols-1 gap-8 border-b border-black/12 pb-12 dark:border-white/12 lg:grid-cols-12 lg:items-center lg:gap-10"
                >
                  <div class="lg:col-span-7">
                    <A
                      href={`/personal#${build.id}`}
                      aria-label={`Inspect ${build.title}`}
                      class="group block overflow-hidden border border-black/15 bg-black transition-colors hover:border-black/55 focus-visible:outline-2 focus-visible:outline-offset-4 dark:border-white/15 dark:hover:border-white/55"
                    >
                      <div class="relative aspect-16/10 w-full">
                        <Show
                          when={build.demoVideo?.src}
                          fallback={
                            <Show when={build.screenshots[0]?.src}>
                              {(src) => (
                                <Picture
                                  src={src()}
                                  alt={build.screenshots[0].alt}
                                  width={build.screenshots[0].width}
                                  height={build.screenshots[0].height}
                                  loading="lazy"
                                  class="block h-full w-full object-cover"
                                />
                              )}
                            </Show>
                          }
                        >
                          <DashboardWalkthrough
                            src={build.demoVideo!.src}
                            poster={build.demoVideo!.poster}
                            alt={build.demoVideo!.alt}
                            width={build.demoVideo!.width}
                            height={build.demoVideo!.height}
                          />
                        </Show>
                      </div>
                    </A>
                  </div>

                  <div class="flex flex-col lg:col-span-5">
                    <p class="monograph-mono text-black/50 dark:text-white/50">
                      {build.category}
                      <Show when={build.status}> · {build.status}</Show>
                    </p>
                    <h3 class="monograph-card-title mt-1.5 text-black dark:text-white">
                      <A
                        href={`/personal#${build.id}`}
                        class="group focus-visible:outline-2 focus-visible:outline-offset-4"
                      >
                        <span class="eq-link eq-link--hover-only">{build.title}</span>
                      </A>
                    </h3>

                    <Show when={build.stack && build.stack.length > 0}>
                      <div class="mt-3">
                        <StackIcons items={build.stack!} label={`${build.title} stack`} />
                      </div>
                    </Show>

                    <p class="mt-4 text-[0.95rem] leading-[1.6] text-black/75 dark:text-white/75">
                      {build.summary}
                    </p>

                    <Show when={build.architecture?.steps.length}>
                      <div class="mt-5 border-t border-black/12 pt-3.5 dark:border-white/12">
                        <p class="monograph-mono mb-2 text-black/45 dark:text-white/45">
                          Architecture
                        </p>
                        <ol class="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                          <For each={build.architecture!.steps}>
                            {(step, i) => (
                              <li class="inline-flex items-center gap-2 text-xs font-medium text-black/80 dark:text-white/85">
                                <span title={step.detail}>{step.label}</span>
                                <Show when={i() < build.architecture!.steps.length - 1}>
                                  <ActionIcon
                                    name="arrow-right"
                                    size={11}
                                    class="text-black/35 dark:text-white/35"
                                  />
                                </Show>
                              </li>
                            )}
                          </For>
                        </ol>
                      </div>
                    </Show>

                    <div class="mt-5">
                      <A
                        href={`/personal#${build.id}`}
                        class="group inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                      >
                        <span class="eq-link eq-link--hero">Inspect platform</span>
                        <ActionIcon
                          name="arrow-right"
                          size={14}
                          class="transition-transform duration-150 group-hover:translate-x-1"
                        />
                      </A>
                    </div>
                  </div>
                </article>
              )}
            </Show>

            {/* 3-Column Supporting Engineering Builds (Indigo, Cruio, RAID) */}
            <Show when={supportingBuilds().length > 0}>
              <div class="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-3">
                <For each={supportingBuilds()}>
                  {(build) => {
                    const shot = build.screenshots[0];
                    const isWide =
                      shot?.width && shot?.height && shot.width / shot.height > 2.05;
                    return (
                      <article data-reveal="plate">
                        <A
                          href={`/personal#${build.id}`}
                          class="group flex h-full flex-col focus-visible:outline-2 focus-visible:outline-offset-4"
                        >
                          <div class="relative aspect-16/10 w-full overflow-hidden border border-black/15 bg-neutral-100 transition-colors group-hover:border-black/50 dark:border-white/15 dark:bg-neutral-950 dark:group-hover:border-white/50 [&>picture]:absolute [&>picture]:inset-0 [&>picture]:block [&>picture]:h-full [&>picture]:w-full">
                            <Show when={shot?.src}>
                              <Picture
                                src={shot!.src!}
                                alt={shot!.alt}
                                width={shot!.width}
                                height={shot!.height}
                                loading="lazy"
                                class={`block h-full w-full ${
                                  isWide ? "object-contain" : "object-cover"
                                }`}
                              />
                            </Show>
                          </div>

                          <p class="monograph-mono mt-4 text-black/50 dark:text-white/50">
                            {build.category}
                            <Show when={build.status}> · {build.status}</Show>
                          </p>
                          <h3 class="monograph-card-title mt-1 text-black dark:text-white">
                            <span class="eq-link eq-link--hover-only">{build.title}</span>
                          </h3>
                          <p class="mt-2 line-clamp-2 text-sm leading-relaxed text-black/72 dark:text-white/72">
                            {build.summary}
                          </p>
                          <Show when={build.stack && build.stack.length > 0}>
                            <div class="mt-auto pt-4">
                              <StackIcons items={build.stack!} label={`${build.title} stack`} />
                            </div>
                          </Show>
                        </A>
                      </article>
                    );
                  }}
                </For>
              </div>
            </Show>
          </div>
        </section>

        {/* ================================================================
            BAND 3: CAREER TRAJECTORY & CAPABILITIES (RECRUITER LEDGER)
            ================================================================ */}
        <section
          id="experience"
          aria-labelledby="v2-experience-heading"
          class="scroll-mt-24 border-t border-black/15 dark:border-white/15"
        >
          <div class="mx-auto w-full max-w-7xl px-6 py-16 sm:py-24">
            <div class="grid grid-cols-1 gap-12 lg:grid-cols-12">
              <div data-reveal="section" class="lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
                <p class="monograph-mono text-black/50 dark:text-white/50">03 / Background</p>
                <h2 id="v2-experience-heading" class="monograph-section-title mt-1.5 text-black dark:text-white">
                  Experience &amp; Capabilities
                </h2>
                <p class="mt-4 text-[0.95rem] leading-[1.65] text-black/70 dark:text-white/70">
                  I move fluently between Figma, Adobe Creative Cloud, camera rigs, and production TypeScript—keeping creative intent intact from first concept through deployment.
                </p>

                <div class="mt-6 flex flex-wrap items-center gap-6">
                  <a
                    href={site.resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="group inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                  >
                    <span class="eq-link eq-link--hero">Download Resume</span>
                    <ActionIcon name="arrow-up-right" size={14} />
                  </a>
                  <A
                    href="/about"
                    class="group inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-black/70 hover:text-black dark:text-white/70 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                  >
                    <span class="eq-link eq-link--hero">Full About</span>
                  </A>
                </div>
              </div>

              <div class="lg:col-span-8">
                {/* Chronological Roles Ledger */}
                <ol
                  data-reveal="section"
                  class="divide-y divide-black/12 border-y border-black/12 dark:divide-white/12 dark:border-white/12"
                >
                  <For each={site.aboutPage.experience}>
                    {(entry) => (
                      <li class="grid grid-cols-1 gap-2 py-6 sm:grid-cols-12 sm:gap-6">
                        <div class="sm:col-span-4">
                          <p class="monograph-mono text-black/50 dark:text-white/50">
                            {entry.period}
                          </p>
                          <p class="mt-1 text-base font-medium text-black dark:text-white">
                            {entry.company}
                          </p>
                          <p class="text-xs text-black/50 dark:text-white/50">
                            {entry.location}
                          </p>
                        </div>

                        <div class="sm:col-span-8">
                          <p class="text-base font-medium text-black dark:text-white">
                            {entry.role}
                          </p>
                          <p class="mt-2 text-sm leading-relaxed text-black/72 dark:text-white/72">
                            {entry.summary}
                          </p>
                          <Show when={entry.highlights.length > 0}>
                            <ul class="mt-3 space-y-1.5 text-sm leading-relaxed text-black/68 dark:text-white/68">
                              <For each={entry.highlights}>
                                {(item) => (
                                  <li class="flex items-start gap-2.5">
                                    <span
                                      aria-hidden="true"
                                      class="mt-2 h-1 w-1 shrink-0 bg-black/50 dark:bg-white/50"
                                    />
                                    <span>{item}</span>
                                  </li>
                                )}
                              </For>
                            </ul>
                          </Show>
                        </div>
                      </li>
                    )}
                  </For>

                  {/* Education Row */}
                  <li class="grid grid-cols-1 gap-2 py-6 sm:grid-cols-12 sm:gap-6">
                    <div class="sm:col-span-4">
                      <p class="monograph-mono text-black/50 dark:text-white/50">
                        {site.aboutPage.education.year} · Education
                      </p>
                      <p class="mt-1 text-base font-medium text-black dark:text-white">
                        {site.aboutPage.education.school}
                      </p>
                    </div>
                    <div class="sm:col-span-8">
                      <p class="text-base font-medium text-black dark:text-white">
                        {site.aboutPage.education.degree} · {site.aboutPage.education.honors}
                      </p>
                      <p class="mt-1 text-sm text-black/65 dark:text-white/65">
                        {site.aboutPage.education.college}
                      </p>
                    </div>
                  </li>
                </ol>

                {/* 3-Column Capabilities Matrix */}
                <div
                  data-reveal="section"
                  class="mt-12 grid grid-cols-1 gap-8 sm:grid-cols-3"
                >
                  <For each={site.aboutPage.skills}>
                    {(group) => (
                      <div>
                        <h3 class="monograph-mono border-b border-black/12 pb-2.5 text-black/60 dark:border-white/12 dark:text-white/60">
                          {group.group}
                        </h3>
                        <ul class="mt-3.5 space-y-1.5 text-sm text-black/78 dark:text-white/78">
                          <For each={group.items}>
                            {(skill) => <li>{skill}</li>}
                          </For>
                        </ul>
                      </div>
                    )}
                  </For>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            BAND 4: DIRECT CONTACT
            ================================================================ */}
        <section
          id="contact"
          aria-labelledby="v2-contact-heading"
          class="scroll-mt-24 border-t border-black/15 dark:border-white/15"
        >
          <div class="mx-auto w-full max-w-7xl px-6 pt-16 pb-24 sm:pt-24 sm:pb-28">
            <div class="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
              <div data-reveal="section" class="lg:col-span-5">
                <p class="monograph-mono text-black/50 dark:text-white/50">04 / Contact</p>
                <h2 id="v2-contact-heading" class="monograph-section-title mt-1.5 text-black dark:text-white">
                  Let&apos;s build something sharp.
                </h2>
                <p class="mt-4 max-w-[44ch] text-[0.95rem] leading-[1.65] text-black/72 dark:text-white/72">
                  {site.homePage.contactIntro}
                </p>

                <ul class="mt-8 divide-y divide-black/12 border-y border-black/12 text-sm dark:divide-white/12 dark:border-white/12">
                  <li>
                    <a
                      href={`mailto:${site.email}`}
                      class="group flex min-h-12 items-center justify-between gap-4 text-black/80 hover:text-black dark:text-white/80 dark:hover:text-white"
                    >
                      <span class="monograph-mono text-black/45 dark:text-white/45">Email</span>
                      <span class="eq-link eq-link--hero">{site.email}</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href={site.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="group flex min-h-12 items-center justify-between gap-4 text-black/80 hover:text-black dark:text-white/80 dark:hover:text-white"
                    >
                      <span class="monograph-mono text-black/45 dark:text-white/45">LinkedIn</span>
                      <span class="inline-flex items-center gap-1.5">
                        <span class="eq-link eq-link--hero">/in/mikeangelotho</span>
                        <ActionIcon name="arrow-up-right" size={14} />
                      </span>
                    </a>
                  </li>
                  <li>
                    <a
                      href={site.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="group flex min-h-12 items-center justify-between gap-4 text-black/80 hover:text-black dark:text-white/80 dark:hover:text-white"
                    >
                      <span class="monograph-mono text-black/45 dark:text-white/45">GitHub</span>
                      <span class="inline-flex items-center gap-1.5">
                        <span class="eq-link eq-link--hero">@mikeangelotho</span>
                        <ActionIcon name="arrow-up-right" size={14} />
                      </span>
                    </a>
                  </li>
                  <li>
                    <a
                      href={site.resumeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="group flex min-h-12 items-center justify-between gap-4 text-black/80 hover:text-black dark:text-white/80 dark:hover:text-white"
                    >
                      <span class="monograph-mono text-black/45 dark:text-white/45">Resume</span>
                      <span class="inline-flex items-center gap-1.5">
                        <span class="eq-link eq-link--hero">Download PDF</span>
                        <ActionIcon name="arrow-up-right" size={14} />
                      </span>
                    </a>
                  </li>
                </ul>
              </div>

              <div data-reveal="section" class="lg:col-span-7">
                <Web3Form />
              </div>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
