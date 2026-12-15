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
import SEO from "~/components/SEO";
import ActionIcon from "~/components/ActionIcon";
import StackIcons from "~/components/StackIcons";
import CardDitherGlow from "~/components/CardDitherGlow";
import CardMediaSlider, {
  createCardSliderGroup,
  type CardMediaSlide,
} from "~/components/CardMediaSlider";
import { Picture } from "~/components/Picture";
import {
  HeroScrollIndicator,
  PixelMatrixGlyph,
  SectionMatrixDivider,
  setPixelMatrixMorphTarget,
  type PixelMatrixMorphState,
} from "~/components/ScrollMatrixIndicator";
import WorkSideRails, {
  setWorkSideRailsTarget,
  type WorkSideRailsState,
} from "~/components/WorkSideRails";
import { Web3Form } from "~/components/Web3Form";
import { A, createAsync } from "@solidjs/router";
import { observeScrollReveals } from "~/utils/scroll-reveal";
import { fetchPersonalContent } from "~/utils/content-database";
import { fetchPortfolio } from "~/utils/portfolio";
import type { PersonalProject } from "~/content/content-model";
import type { PortfolioCollection } from "~/types";

import { siteContent as site } from "~/content/site-content";

const TOP_ANCHORED_SLUGS = new Set([
  "samantha-the-teaching-bcba",
  "edgar-studio",
  "louka",
]);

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

export default function HomeCanvasVariant() {
  let introPanel!: HTMLDivElement;
  let introLogoRef!: HTMLDivElement;
  let bgFadeRef!: HTMLDivElement;
  let bgScrimRef!: HTMLDivElement;
  let contentStackRef!: HTMLDivElement;
  const [workSectionEl, setWorkSectionEl] = createSignal<HTMLElement>();
  const [buildsSectionEl, setBuildsSectionEl] = createSignal<HTMLElement>();
  let fixedScrollIndicator: HTMLAnchorElement | undefined;
  let scrollDockSlot!: HTMLDivElement;
  const [scrollDocked, setScrollDocked] = createSignal(false);
  const [hoveredArchiveSlug, setHoveredArchiveSlug] = createSignal<string | null>(null);
  const sharedMorph: PixelMatrixMorphState = { current: 0, target: 0 };
  const sideRailsState: WorkSideRailsState = { target: 0 };

  // Independent sequential coordinators so Selected Work plates and
  // Software & Creative Tech cards each glide smoothly one card at a time.
  const projectSliderGroup = createCardSliderGroup({
    initialDelayMs: 1400,
    stepPauseMs: 1600,
  });
  const buildsSliderGroup = createCardSliderGroup({
    initialDelayMs: 1400,
    stepPauseMs: 1700,
  });

  const featuredCardDescriptions: Record<string, string> = {
    "edgar-studio":
      "Flagship studio site pairing custom typography, worker-offloaded WebGL physics, D3 process diagrams, and scrubbable video walkthroughs on Cloudflare.",
    "loopwell-the-space-for-well-being":
      "Brand identity, custom-extended Squarespace booking platform, and multi-camera A/V production turning an empty Montclair building into a 10+ weekly event wellness space.",
    "benzel-busch-mercedes-benz-marketing":
      "Ongoing multi-channel campaign creative spanning commercials, motion, paid social, print, and landing pages for Mercedes-Benz and Genesis dealerships.",
    "bahlsen-drone-drop-pop-up":
      "Montclair drone-delivery pop-up extended into event films, interactive HTML5 banners, paid social motion, and campaign landing pages for Bahlsen.",
    louka:
      "Elemental artist platform and SolidStart album-launch site for Something More, uniting Spotify previews, direct fan support, accessible motion controls, and Cloudflare edge delivery.",
    "samantha-the-teaching-bcba":
      "Tactile brand system and SolidStart web platform organizing 64 exam-prep resources, live workshops, and self-serve R2 publishing with zero developer handoffs.",
  };

  // Curated object-position framing so each slide highlights the focal artwork/UI cleanly
  const slideFocalClass = (slugOrId: string, src: string, isCover: boolean): string => {
    if (slugOrId === "benzel-busch-mercedes-benz-marketing" && isCover) {
      return "object-[center_64%]";
    }
    if (slugOrId === "louka") {
      return "object-top";
    }
    if (slugOrId === "samantha-the-teaching-bcba") {
      return isCover ? "object-[center_18%]" : "object-top";
    }
    if (slugOrId === "edgar-studio") {
      return src.includes("work.webp") ? "object-top" : "object-center";
    }
    if (slugOrId === "cruio") {
      return src.includes("canvas-v1") ? "object-center" : "object-top";
    }
    if (slugOrId === "edgar-dashboard" || slugOrId === "indigo") {
      return "object-top";
    }
    return "object-center";
  };

  const buildCaseStudySlides = (project: PortfolioCollection): CardMediaSlide[] => {
    const slides: CardMediaSlide[] = [
      {
        src: project.cover,
        alt: project.coverAlt || project.title,
        width: project.coverWidth,
        height: project.coverHeight,
        objectClass: slideFocalClass(project.slug, project.cover, true),
      },
    ];
    const seen = new Set<string>([project.cover]);
    for (const item of project.featuredMedia ?? []) {
      const src = item?.type === "image" ? item.url : item?.poster;
      if (!item || !src || seen.has(src)) continue;
      seen.add(src);
      slides.push({
        src,
        alt: item.altText || project.title,
        width: item.width,
        height: item.height,
        objectClass: slideFocalClass(project.slug, src, false),
      });
      if (slides.length >= 4) break;
    }
    return slides;
  };

  const buildPersonalSlides = (project: PersonalProject): CardMediaSlide[] =>
    (project.screenshots ?? [])
      .filter((shot) => !!shot?.src)
      .slice(0, 4)
      .map((shot, sIdx) => ({
        src: shot.src!,
        alt: shot.alt,
        width: shot.width,
        height: shot.height,
        objectClass: slideFocalClass(project.id, shot.src!, sIdx === 0),
      }));

  const formatOutcome = (project: PortfolioCollection): string => {
    const metrics = (project.results ?? [])
      .map((r) => r.value)
      .filter(Boolean)
      .slice(0, 2);
    if (metrics.length > 0) return metrics.join(" · ");
    return project.caseStudy?.role ?? project.clientName;
  };

  const BgGradient = lazy(() => import("../components/BgGradient"));
  const Panel3d = lazy(() => import("../components/Panel3d"));

  const portfolioCollection = createAsync(() => fetchPortfolio(), {
    deferStream: true,
  });
  const personalContent = createAsync(() => fetchPersonalContent(), {
    deferStream: true,
  });

  const allProjects = createMemo(() => portfolioCollection() ?? []);
  const leadProject = createMemo(() => allProjects()[0]);
  const secondaryProjects = createMemo(() => allProjects().slice(1, 3));
  const archiveProjects = createMemo(() => allProjects().slice(3));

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
    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );

    let isDocked = false;
    let cachedDockScroll = 136;
    let cachedMorphEnd = 520;
    let lastIntroProgress = -1;
    let lastLogoProgress = -1;
    let lastBgFade = -1;
    let lastRailProgress = -1;
    let lastScrollYPx = -1;

    const syncScrollGlyph = (forceMeasure = false) => {
      if (!scrollDockSlot || !fixedScrollIndicator) return;
      const currentScroll = Math.max(0, window.scrollY);

      // Fast-path below the morph runway: skip getBoundingClientRect() reads once docked & full square.
      if (
        !forceMeasure &&
        isDocked &&
        currentScroll > cachedMorphEnd + 120
      ) {
        setPixelMatrixMorphTarget(sharedMorph, 1);
        return;
      }

      const vh = window.innerHeight || 844;
      const slotRect = scrollDockSlot.getBoundingClientRect();
      const fixedRect = fixedScrollIndicator.getBoundingClientRect();
      const slotCenterY = slotRect.top + slotRect.height * 0.5;
      const fixedCenterY = fixedRect.top + fixedRect.height * 0.5;
      const slotDocY = currentScroll + slotCenterY;

      cachedDockScroll = Math.max(1, slotDocY - fixedCenterY);
      cachedMorphEnd = cachedDockScroll + Math.min(400, vh * 0.44);

      const nextDocked = slotCenterY <= fixedCenterY;
      const nextTarget = motionPreference.matches
        ? nextDocked
          ? 1
          : 0
        : Math.max(
            0,
            Math.min(1, (currentScroll - 24) / Math.max(1, cachedMorphEnd - 24)),
          );

      setPixelMatrixMorphTarget(sharedMorph, nextTarget);

      if (nextDocked !== isDocked) {
        isDocked = nextDocked;
        setScrollDocked(nextDocked);
      }
    };

    const updateIntro = (forceMeasure = false) => {
      const currentScroll = Math.max(0, window.scrollY);
      const vh = window.innerHeight || 844;
      const keyboardFocused = !!introPanel.querySelector("a:focus-visible, button:focus-visible");
      const progress = keyboardFocused ? 0 : Math.min(1, currentScroll / 360);
      // Let the 3D hologram dissolve gradually across ~1.18 viewports so the next section
      // rises substantially into view before the hologram fades out completely.
      const logoFadeEnd = Math.max(820, Math.round(vh * 1.18));
      const logoProgress = keyboardFocused
        ? 0
        : Math.max(0, Math.min(1, (currentScroll - 40) / Math.max(1, logoFadeEnd - 40)));
      const bgFade = Math.min(1, currentScroll / 520);
      // Longer unhurried runway (60px -> 720px) so the side rails emerge gradually
      // and compress smoothly inward as Selected Work arrives.
      const railRaw = keyboardFocused
        ? 0
        : Math.max(0, Math.min(1, (currentScroll - 60) / 660));
      const nextScrollPx = motionPreference.matches || keyboardFocused ? 0 : Math.round(currentScroll);

      if (progress !== lastIntroProgress) {
        lastIntroProgress = progress;
        const pStr = progress.toFixed(3);
        introPanel.style.setProperty("--intro-progress", pStr);
        introPanel.inert = progress === 1;
      }

      if (logoProgress !== lastLogoProgress) {
        lastLogoProgress = logoProgress;
        if (introLogoRef) {
          introLogoRef.style.setProperty("--intro-progress", logoProgress.toFixed(3));
          if (logoProgress === 1) {
            introLogoRef.setAttribute("data-hero-offscreen", "true");
          } else {
            introLogoRef.removeAttribute("data-hero-offscreen");
          }
        }
      }

      if (railRaw !== lastRailProgress) {
        lastRailProgress = railRaw;
        setWorkSideRailsTarget(sideRailsState, railRaw);
      }

      // Only update --scroll-y while the hero copy is still visible (progress < 1).
      if (progress < 1 && nextScrollPx !== lastScrollYPx) {
        lastScrollYPx = nextScrollPx;
        introPanel.style.setProperty("--scroll-y", `${nextScrollPx}px`);
      }

      if (bgFade !== lastBgFade) {
        lastBgFade = bgFade;
        if (bgFadeRef) bgFadeRef.style.opacity = (1 - bgFade * 0.14).toFixed(3);
        if (bgScrimRef) bgScrimRef.style.opacity = bgFade.toFixed(3);
      }

      syncScrollGlyph(forceMeasure);
    };
    let scrollFrame = 0;
    const updateScroll = () => {
      scrollFrame = 0;
      updateIntro();
    };
    const scheduleScroll = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
    };
    const handleResize = () => {
      updateIntro(true);
    };
    const handleFocusOrMotion = () => {
      updateIntro(true);
    };
    window.addEventListener("scroll", scheduleScroll, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });
    introPanel.addEventListener("focusin", handleFocusOrMotion);
    introPanel.addEventListener("focusout", handleFocusOrMotion);
    motionPreference.addEventListener("change", handleFocusOrMotion);
    updateIntro(true);

    const stopStaticReveals = observeScrollReveals(
      contentStackRef.querySelectorAll<HTMLElement>("[data-reveal='section']"),
      { staggerMs: 90, rootMargin: "0px 0px -48px 0px" },
    );

    createEffect(() => {
      const section = workSectionEl();
      if (allProjects().length > 0 && section) {
        onCleanup(
          observeScrollReveals(
            section.querySelectorAll<HTMLElement>("[data-reveal='work-card']"),
            { staggerMs: 110, animateInView: true, rootMargin: "0px 0px -40px 0px" },
          ),
        );
      }
    });

    createEffect(() => {
      const section = buildsSectionEl();
      if (featuredBuilds().length > 0 && section) {
        onCleanup(
          observeScrollReveals(
            section.querySelectorAll<HTMLElement>("[data-reveal='build-card']"),
            { staggerMs: 110, animateInView: true, rootMargin: "0px 0px -40px 0px" },
          ),
        );
      }
    });

    onCleanup(() => {
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener("scroll", scheduleScroll);
      window.removeEventListener("resize", handleResize);
      introPanel.removeEventListener("focusin", handleFocusOrMotion);
      introPanel.removeEventListener("focusout", handleFocusOrMotion);
      motionPreference.removeEventListener("change", handleFocusOrMotion);
      stopStaticReveals();
    });
  });

  return (
    <>
      <SEO
        title={`${site.name} | Canvas Scroll Prototype`}
        description={site.description}
        noindex={true}
      />
      <main id="main-content" class="w-full relative flex flex-col justify-center items-center">
        <section
          aria-hidden="true"
          class="pointer-events-none w-full home-intro-height fixed top-0 left-0 -z-10 bg-white dark:bg-black"
        >
          <Suspense>
            <div
              ref={bgFadeRef}
              class="pointer-events-none fixed inset-0 z-0 transition-opacity duration-300 ease-out will-change-[opacity]"
              style={{ opacity: "1" }}
            >
              <BgGradient keepAlive />
            </div>
            {/* Scroll-driven bottom darkening scrim: preserves the vibrant hero glow at y=0,
                then tames the bright lower gradient on scroll without crushing the top edge. */}
            <div
              ref={bgScrimRef}
              class="pointer-events-none fixed inset-0 z-1 bg-linear-to-t from-black/18 via-black/7 via-46% to-transparent dark:from-black/74 dark:via-black/42 dark:via-54% dark:to-transparent transition-opacity duration-300 ease-out will-change-[opacity]"
              style={{ opacity: "0" }}
            />
            <div
              ref={introLogoRef}
              class="home-intro-logo home-intro-height w-full flex justify-center items-center relative z-10 overflow-hidden"
              style={{ "--intro-progress": "0" }}
            >
              <div class="relative h-full w-full">
                <div aria-hidden="true" class="hero-holo-beam">
                  <span class="hero-holo-beam__cone" />
                  <span class="hero-holo-beam__core" />
                  <span class="hero-holo-beam__grain" />
                  <span class="hero-holo-beam__emitter" />
                </div>
                <Panel3d model="/hero/MA_Logo_3D.glb" />
              </div>
            </div>
          </Suspense>
        </section>
        <div
          aria-hidden="true"
          class="pointer-events-none w-full home-intro-height"
        />
        <section class="pointer-events-none px-6 z-0 fixed top-0 left-0 overflow-hidden perspective-normal home-intro-height w-full flex justify-center items-center">
          <article
            ref={introPanel}
            class="home-intro-copy pointer-events-auto select-text w-full max-w-7xl mx-auto"
          >
            <div class="mx-auto text-black dark:text-white flex flex-col items-center gap-4 justify-center text-center w-full max-w-6xl">
              <h1 class="type-display hero-enter lg:whitespace-nowrap" style={{ "--enter-delay": "0ms" }}>
                Art Director &amp; Creative Technologist
              </h1>
              <p
                class="type-intro hero-enter transition-opacity duration-100 ease-out max-w-3xl text-balance text-black/85 dark:text-white/85"
                style={{ "--enter-delay": "110ms" }}
              >
                I design brand systems, web experiences, and motion campaigns — and build production web platforms and AI tools with SolidJS, TypeScript, and Cloudflare.
              </p>
              <div
                class="hero-enter mt-2 flex flex-wrap items-center justify-center gap-x-8 gap-y-3"
                style={{ "--enter-delay": "210ms" }}
              >
                <a
                  href="#selected-work"
                  class="group inline-flex min-h-11 items-center text-base font-medium text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link eq-link--hero">Selected Work</span>
                </a>
                <A
                  href="/personal"
                  class="group inline-flex min-h-11 items-center text-base font-medium text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link eq-link--hero">Builds &amp; AI</span>
                </A>
                <a
                  href={site.resumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="group inline-flex min-h-11 items-center gap-1.5 text-base font-medium text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link eq-link--hero">Resume (PDF)</span>
                  <ActionIcon
                    name="arrow-up-right"
                    size={16}
                    class="opacity-70 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                  />
                </a>
              </div>
            </div>
          </article>
        </section>

        <HeroScrollIndicator
          ref={(el) => {
            fixedScrollIndicator = el;
          }}
          docked={scrollDocked()}
          mode="arrow"
          morphState={sharedMorph}
        />

        <WorkSideRails state={sideRailsState} />

        {/* Transparent scroll stack over the fixed animated canvas background.
            No z-index on this wrapper or isolate on the grids so CardDitherGlow's
            mix-blend-overlay blends directly with the live BgGradient canvas behind it,
            while card surfaces sit at z-2 above every card's z-1 dither canvas. */}
        <div ref={contentStackRef} class="w-full text-black dark:text-white">
          {/* ================================================================
              BAND 1: PROOF LEDGER + 01 / SELECTED WORK
              ================================================================ */}
          <section
            ref={setWorkSectionEl}
            id="selected-work"
            aria-labelledby="selected-work-heading"
            class="scroll-mt-24 w-full"
          >
            <div class="mx-auto w-full max-w-7xl px-6 pt-16 pb-12 sm:pt-20 sm:pb-14">
              {/* In-flow handoff slot: receives the fixed hero arrow at exact Y match
                  and matches the 64px / sm:80px spacing of SectionMatrixDivider blocks. */}
              <div
                ref={scrollDockSlot}
                aria-hidden="true"
                class="relative z-2 mb-16 flex justify-center sm:mb-20"
              >
                <PixelMatrixGlyph
                  mode="matrix"
                  paused={!scrollDocked()}
                  morphState={sharedMorph}
                  class={scrollDocked() ? "opacity-100" : "opacity-0"}
                />
              </div>

              {/* Recruiter Quick-Scan Proof Ledger */}
              <dl
                data-reveal="section"
                class="card-info-overlay relative z-2 mb-14 grid grid-cols-1 border border-black/15 divide-y divide-black/12 dark:border-white/15 dark:divide-white/12 sm:mb-16 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
              >
                <div class="flex flex-col gap-1 p-4 sm:p-5">
                  <dt class="type-label text-black/55 dark:text-white/55">Clients</dt>
                  <dd class="text-base text-black dark:text-white">
                    Mercedes-Benz, Bahlsen, Loopwell, Edgar, Louka
                  </dd>
                </div>
                <div class="flex flex-col gap-1 p-4 sm:border-l sm:border-black/12 sm:p-5 dark:sm:border-white/12 lg:border-l-0">
                  <dt class="type-label text-black/55 dark:text-white/55">Track Record</dt>
                  <dd class="text-base text-black dark:text-white">
                    6+ yrs · Senior Art Director to Principal Creative Tech
                  </dd>
                </div>
                <div class="flex flex-col gap-1 border-t border-black/12 p-4 sm:p-5 dark:border-white/12 lg:border-t-0">
                  <dt class="type-label text-black/55 dark:text-white/55">Measured Impact</dt>
                  <dd class="text-base text-black dark:text-white">
                    +178% engagement · +28% sales · 60fps WebGL
                  </dd>
                </div>
                <div class="flex flex-col gap-1 border-t border-black/12 p-4 sm:border-l sm:border-black/12 sm:p-5 dark:border-white/12 dark:sm:border-white/12 lg:border-t-0 lg:border-l-0">
                  <dt class="type-label text-black/55 dark:text-white/55">Availability</dt>
                  <dd class="text-base text-black dark:text-white">
                    Full-time (NYC / NJ / Remote) &amp; select builds
                  </dd>
                </div>
              </dl>

              <header
                data-reveal="section"
                class="relative z-2 mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-black/15 pb-5 dark:border-white/15 sm:mb-12"
              >
                <div>
                  <p class="type-label text-black/55 dark:text-white/55">01 / Selected Work</p>
                  <h2 id="selected-work-heading" class="type-heading mt-1">
                    Client Direction &amp; Production Web
                  </h2>
                </div>
                <A
                  href="/projects"
                  class="group inline-flex min-h-11 items-center gap-1.5 text-base font-medium text-black/80 transition-colors hover:text-black dark:text-white/80 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link eq-link--hero">All {allProjects().length || 9} case studies</span>
                  <ActionIcon
                    name="arrow-right"
                    size={16}
                    class="transition-transform duration-150 group-hover:translate-x-1"
                  />
                </A>
              </header>

              {/* PLATE 01: Full-width Flagship Spread (Edgar) with live CardDitherGlow */}
              <Show when={leadProject()} keyed>
                {(project) => (
                  <article class="dither-card mb-10 flex flex-col sm:mb-12">
                    <CardDitherGlow />
                    <A
                      href={`/projects/${project.slug}`}
                      data-reveal="work-card"
                      class="group relative z-2 flex w-full flex-col overflow-hidden border border-black/15 bg-black/5 transition-colors hover:border-black/45 focus-visible:outline-2 focus-visible:outline-offset-4 dark:border-white/15 dark:bg-white/5 dark:hover:border-white/45"
                    >
                      <CardMediaSlider
                        slides={buildCaseStudySlides(project)}
                        eagerFirst={true}
                        fetchPriorityFirst="high"
                        group={projectSliderGroup}
                        sequenceIndex={0}
                        class="aspect-16/10 w-full lg:aspect-[21/10]"
                      />
                      <div class="card-info-overlay relative z-10 grid grid-cols-1 gap-4 border-t border-black/15 p-5 dark:border-white/15 sm:p-6 lg:grid-cols-12 lg:items-start lg:gap-8 lg:p-7">
                        <div class="lg:col-span-5">
                          <p class="type-label text-black/55 dark:text-white/55">
                            01 / {project.clientName}
                          </p>
                          <h3 class="type-heading mt-1 text-black dark:text-white">
                            <span class="eq-link eq-link--hover-only">{project.title}</span>
                          </h3>
                          <Show when={project.caseStudy?.role}>
                            <p class="mt-1.5 text-xs text-black/60 dark:text-white/60">
                              {project.caseStudy?.role}
                            </p>
                          </Show>
                        </div>

                        <p class="text-base leading-relaxed text-black/75 dark:text-white/75 lg:col-span-4">
                          {featuredCardDescriptions[project.slug] ?? project.projectObjective}
                        </p>

                        <div class="flex flex-col items-start justify-between gap-3 lg:col-span-3 lg:items-end lg:text-right">
                          <p class="type-label text-black/80 dark:text-white/80">
                            {formatOutcome(project)}
                          </p>
                          <span class="inline-flex items-center gap-1.5 text-base font-medium text-black/65 transition-colors group-hover:text-black dark:text-white/65 dark:group-hover:text-white">
                            <span>Read case study</span>
                            <ActionIcon
                              name="arrow-right"
                              size={16}
                              class="transition-transform duration-150 group-hover:translate-x-1"
                            />
                          </span>
                        </div>
                      </div>
                    </A>
                  </article>
                )}
              </Show>

              {/* PLATES 02 & 03: Two-Column Unobstructed Spread with live CardDitherGlow */}
              <Show when={secondaryProjects().length > 0}>
                <div class="grid grid-cols-1 gap-7 md:grid-cols-2 md:gap-6">
                  <For each={secondaryProjects()}>
                    {(project, index) => (
                      <article class="dither-card flex flex-col">
                        <CardDitherGlow />
                        <A
                          href={`/projects/${project.slug}`}
                          data-reveal="work-card"
                          class="group relative z-2 flex h-full w-full flex-col overflow-hidden border border-black/15 bg-black/5 transition-colors hover:border-black/45 focus-visible:outline-2 focus-visible:outline-offset-4 dark:border-white/15 dark:bg-white/5 dark:hover:border-white/45"
                        >
                          <CardMediaSlider
                            slides={buildCaseStudySlides(project)}
                            eagerFirst={index() === 0}
                            group={projectSliderGroup}
                            sequenceIndex={index() + 1}
                            class="aspect-16/10 w-full shrink-0"
                          />
                          <div class="card-info-overlay relative z-10 flex flex-1 flex-col border-t border-black/15 p-5 dark:border-white/15 sm:p-6">
                            <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                              <span class="type-label text-black/55 dark:text-white/55">
                                {String(index() + 2).padStart(2, "0")} / {project.clientName}
                              </span>
                              <Show when={project.results?.[0]?.value}>
                                {(metric) => (
                                  <span class="type-label text-black/80 dark:text-white/80">
                                    {metric()}
                                  </span>
                                )}
                              </Show>
                            </div>

                            <h3 class="type-card-title mt-1.5 text-black dark:text-white">
                              <span class="eq-link eq-link--hover-only">{project.title}</span>
                            </h3>

                            <p class="mt-2 line-clamp-2 text-base leading-relaxed text-black/75 dark:text-white/75">
                              {featuredCardDescriptions[project.slug] ?? project.projectObjective}
                            </p>

                            <Show when={project.caseStudy?.role}>
                              <p class="mt-auto pt-3 text-xs text-black/60 dark:text-white/60">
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

              {/* INTERACTIVE ARCHIVE LEDGER: Remaining Case Studies with Live Preview */}
              <Show when={archiveProjects().length > 0}>
                <div
                  data-reveal="work-card"
                  class="card-info-overlay relative z-2 mt-12 border border-black/15 p-5 dark:border-white/15 sm:mt-14 sm:p-6 lg:p-8"
                >
                  <div class="mb-5 flex items-baseline justify-between gap-4 border-b border-black/12 pb-3 dark:border-white/12">
                    <p class="type-label text-black/60 dark:text-white/60">
                      Selected Archive — Hover to preview
                    </p>
                    <span class="type-label hidden text-black/50 dark:text-white/50 sm:inline">
                      Outcome / Scope
                    </span>
                  </div>

                  <div class="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
                    <ul class="divide-y divide-black/12 border-b border-black/12 dark:divide-white/12 dark:border-white/12 lg:col-span-8">
                      <For each={archiveProjects()}>
                        {(project, index) => {
                          const isActive = () => activeArchiveProject()?.slug === project.slug;
                          return (
                            <li>
                              <A
                                href={`/projects/${project.slug}`}
                                onMouseEnter={() => setHoveredArchiveSlug(project.slug)}
                                onFocus={() => setHoveredArchiveSlug(project.slug)}
                                class={`group grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 py-3.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] sm:grid-cols-[2.5rem_8.5rem_minmax(0,1fr)_auto_1.25rem] ${
                                  isActive()
                                    ? "text-black dark:text-white"
                                    : "text-black/75 hover:text-black dark:text-white/75 dark:hover:text-white"
                                }`}
                              >
                                <span class="font-mono text-[0.875rem] tabular-nums text-black/45 dark:text-white/45">
                                  {String(index() + 4).padStart(2, "0")}
                                </span>
                                <span class="type-label hidden truncate text-black/60 dark:text-white/60 sm:inline">
                                  {project.clientName}
                                </span>
                                <span class="min-w-0 text-base font-medium text-black dark:text-white">
                                  <span class="eq-link eq-link--hover-only">{project.title}</span>
                                  <span class="mt-0.5 block text-xs text-black/55 dark:text-white/55 sm:hidden">
                                    {project.clientName}
                                    <Show when={project.results?.[0]?.value}>
                                      {(val) => ` · ${val()}`}
                                    </Show>
                                  </span>
                                </span>
                                <span class="hidden text-right text-xs text-black/65 dark:text-white/65 sm:inline">
                                  {project.results?.[0]?.value ?? project.tags[0] ?? ""}
                                </span>
                                <ActionIcon
                                  name="arrow-right"
                                  size={15}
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
                              <p class="type-label text-black/55 dark:text-white/55">
                                {preview.clientName}
                              </p>
                              <p class="line-clamp-3 text-base leading-relaxed text-black/75 dark:text-white/75">
                                {featuredCardDescriptions[preview.slug] ?? preview.projectObjective}
                              </p>
                            </div>
                          </A>
                        </aside>
                      )}
                    </Show>
                  </div>
                </div>
              </Show>

              <div
                data-reveal="section"
                class="relative z-2 mt-10 flex justify-center sm:mt-12"
              >
                <A
                  href="/projects"
                  class="group type-heading inline-flex min-h-11 shrink-0 items-center text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link eq-link--hero">View all work</span>
                </A>
              </div>
            </div>
          </section>

          <div data-reveal="section" data-reveal-variant="fade">
            <SectionMatrixDivider />
          </div>

          {/* ================================================================
              BAND 2: 02 / SOFTWARE & CREATIVE TECH
              ================================================================ */}
          <section
            ref={setBuildsSectionEl}
            id="builds"
            aria-labelledby="home-projects-heading"
            class="scroll-mt-24 w-full"
          >
            <div class="mx-auto w-full max-w-7xl px-6 py-12 sm:py-14">
              <header
                data-reveal="section"
                class="relative z-2 mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-black/15 pb-5 dark:border-white/15 sm:mb-12"
              >
                <div>
                  <p class="type-label text-black/55 dark:text-white/55">
                    02 / Software &amp; Creative Tech
                  </p>
                  <h2 id="home-projects-heading" class="type-heading mt-1">
                    Systems, Tools &amp; Local AI Builds
                  </h2>
                </div>
                <A
                  href="/personal"
                  class="group inline-flex min-h-11 items-center gap-1.5 text-base font-medium text-black/80 transition-colors hover:text-black dark:text-white/80 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link eq-link--hero">All builds &amp; specs</span>
                  <ActionIcon
                    name="arrow-right"
                    size={16}
                    class="transition-transform duration-150 group-hover:translate-x-1"
                  />
                </A>
              </header>

              {/* Lead Engineered Platform: Edgar Dashboard with live CardDitherGlow */}
              <Show when={leadBuild()} keyed>
                {(build) => (
                  <article class="dither-card mb-10 flex flex-col sm:mb-12">
                    <CardDitherGlow />
                    <A
                      href={`/personal#${build.id}`}
                      data-reveal="build-card"
                      class="group relative z-2 grid w-full grid-cols-1 overflow-hidden border border-black/15 bg-black/5 transition-colors hover:border-black/45 focus-visible:outline-2 focus-visible:outline-offset-4 dark:border-white/15 dark:bg-white/5 dark:hover:border-white/45 lg:grid-cols-12"
                    >
                      <div class="relative aspect-16/10 w-full bg-black lg:col-span-7 lg:h-full">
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

                      <div class="card-info-overlay relative z-10 flex flex-col justify-between gap-4 border-t border-black/15 p-5 dark:border-white/15 sm:p-6 lg:col-span-5 lg:border-t-0 lg:border-l lg:p-7">
                        <div>
                          <p class="type-label text-black/55 dark:text-white/55">
                            {build.category}
                            <Show when={build.status}> · {build.status}</Show>
                          </p>
                          <h3 class="type-heading mt-1 text-black dark:text-white">
                            <span class="eq-link eq-link--hover-only">{build.title}</span>
                          </h3>
                          <Show when={build.stack && build.stack.length > 0}>
                            <div class="mt-3">
                              <StackIcons items={build.stack!} label={`${build.title} tech stack`} />
                            </div>
                          </Show>
                          <p class="mt-3.5 text-base leading-relaxed text-black/75 dark:text-white/75">
                            {build.summary}
                          </p>
                        </div>

                        <div>
                          <Show when={build.architecture?.steps.length}>
                            <div class="border-t border-black/12 pt-3.5 dark:border-white/12">
                              <p class="type-label mb-1.5 text-black/55 dark:text-white/55">
                                Architecture
                              </p>
                              <ol class="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <For each={build.architecture!.steps}>
                                  {(step, i) => (
                                    <li class="inline-flex items-center gap-2 text-xs font-medium text-black/80 dark:text-white/85">
                                      <span title={step.detail}>{step.label}</span>
                                      <Show when={i() < build.architecture!.steps.length - 1}>
                                        <ActionIcon
                                          name="arrow-right"
                                          size={12}
                                          class="text-black/35 dark:text-white/35"
                                        />
                                      </Show>
                                    </li>
                                  )}
                                </For>
                              </ol>
                            </div>
                          </Show>

                          <div class="mt-4 flex items-center justify-between border-t border-black/12 pt-3 text-base font-medium uppercase tracking-[0.06em] text-black/65 transition-colors group-hover:text-black dark:border-white/12 dark:text-white/65 dark:group-hover:text-white">
                            <span>Inspect platform</span>
                            <ActionIcon
                              name="arrow-right"
                              size={16}
                              class="transition-transform duration-150 group-hover:translate-x-1"
                            />
                          </div>
                        </div>
                      </div>
                    </A>
                  </article>
                )}
              </Show>

              {/* 3-Column Supporting Engineering Builds (Indigo, Cruio, RAID) */}
              <Show when={supportingBuilds().length > 0}>
                <ul
                  class="grid min-w-0 grid-cols-1 gap-7 md:grid-cols-3 md:gap-5"
                  aria-label="Software and creative tech project previews"
                >
                  <For each={supportingBuilds()}>
                    {(project, index) => (
                      <li class="dither-card flex min-w-0 flex-col">
                        <CardDitherGlow compact />
                        <A
                          href={`/personal#${project.id}`}
                          data-reveal="build-card"
                          aria-label={`Explore ${project.title}`}
                          aria-describedby={`home-project-summary-${project.id}`}
                          class="group relative z-2 flex h-full w-full min-w-0 flex-col overflow-hidden border border-black/15 bg-black/5 transition-colors hover:border-black/45 focus-visible:outline-2 focus-visible:outline-offset-4 dark:border-white/15 dark:bg-white/5 dark:hover:border-white/45"
                        >
                          <CardMediaSlider
                            slides={buildPersonalSlides(project)}
                            group={buildsSliderGroup}
                            sequenceIndex={index()}
                            class="aspect-16/10 w-full shrink-0"
                          />
                          <div class="card-info-overlay relative z-10 flex flex-1 flex-col border-t border-black/15 p-4 dark:border-white/15 sm:p-5">
                            <div class="min-w-0">
                              <p class="type-label text-black/60 dark:text-white/60">
                                {project.category}
                                <Show when={project.status}>
                                  <span aria-hidden="true"> · </span>{project.status}
                                </Show>
                              </p>
                              <h3 class="type-card-title mt-1 break-words text-black dark:text-white">
                                <span class="eq-link eq-link--hover-only">
                                  {project.title}
                                </span>
                              </h3>
                            </div>
                            <p
                              id={`home-project-summary-${project.id}`}
                              class="mt-1.5 line-clamp-2 text-base leading-relaxed text-black/75 dark:text-white/75"
                            >
                              {project.summary}
                            </p>
                            <Show when={project.stack && project.stack.length > 0}>
                              <div class="mt-auto pt-3.5">
                                <StackIcons
                                  items={project.stack!}
                                  label={`${project.title} tech stack`}
                                />
                              </div>
                            </Show>
                          </div>
                        </A>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>

              <div
                data-reveal="section"
                class="relative z-2 mt-10 flex justify-center sm:mt-12"
              >
                <A
                  href="/personal"
                  class="group type-heading inline-flex min-h-11 shrink-0 items-center text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link eq-link--hero">View all builds</span>
                </A>
              </div>
            </div>
          </section>

          <div data-reveal="section" data-reveal-variant="fade">
            <SectionMatrixDivider />
          </div>

          {/* ================================================================
              BAND 3: 03 / BACKGROUND — EXPERIENCE & CAPABILITIES LEDGER
              ================================================================ */}
          <section
            id="experience"
            aria-labelledby="home-experience-heading"
            class="scroll-mt-24 w-full"
          >
            <div class="mx-auto w-full max-w-7xl px-6 py-12 sm:py-14">
              <div class="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
                <div
                  data-reveal="section"
                  class="relative z-2 lg:sticky lg:top-28 lg:col-span-4"
                >
                  <p class="type-label text-black/55 dark:text-white/55">03 / Background</p>
                  <h2 id="home-experience-heading" class="type-heading mt-1">
                    Experience &amp; Capabilities
                  </h2>
                  <p class="mt-3 text-base leading-relaxed text-black/75 dark:text-white/75">
                    I move fluently between Figma, Adobe Creative Cloud, camera rigs, and production TypeScript—keeping creative intent intact from first concept through deployment.
                  </p>

                  <div class="mt-6 flex flex-wrap items-center gap-6">
                    <a
                      href={site.resumeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="group inline-flex min-h-11 items-center gap-1.5 text-base font-medium text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                      <span class="eq-link eq-link--hero">Download Resume</span>
                      <ActionIcon name="arrow-up-right" size={16} />
                    </a>
                    <A
                      href="/about"
                      class="group inline-flex min-h-11 items-center gap-1.5 text-base font-medium text-black/75 hover:text-black dark:text-white/75 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                      <span class="eq-link eq-link--hero">Full About</span>
                    </A>
                  </div>
                </div>

                <div class="relative z-2 flex flex-col gap-6 lg:col-span-8">
                  {/* Chronological Roles Ledger */}
                  <ol
                    data-reveal="section"
                    class="card-info-overlay divide-y divide-black/12 border border-black/15 px-5 dark:divide-white/12 dark:border-white/15 sm:px-6"
                  >
                    <For each={site.aboutPage.experience}>
                      {(entry) => (
                        <li class="grid grid-cols-1 gap-2 py-6 sm:grid-cols-12 sm:gap-6">
                          <div class="sm:col-span-4">
                            <p class="font-mono text-[0.8125rem] uppercase tracking-[0.08em] text-black/55 dark:text-white/55">
                              {entry.period}
                            </p>
                            <p class="type-card-title mt-1 text-black dark:text-white">
                              {entry.company}
                            </p>
                            <p class="text-xs text-black/55 dark:text-white/55">
                              {entry.location}
                            </p>
                          </div>

                          <div class="sm:col-span-8">
                            <p class="text-base font-medium text-black dark:text-white">
                              {entry.role}
                            </p>
                            <p class="mt-2 text-base leading-relaxed text-black/75 dark:text-white/75">
                              {entry.summary}
                            </p>
                            <Show when={entry.highlights.length > 0}>
                              <ul class="mt-3 space-y-1.5 text-xs leading-relaxed text-black/70 dark:text-white/70">
                                <For each={entry.highlights}>
                                  {(item) => (
                                    <li class="flex items-start gap-2.5">
                                      <span
                                        aria-hidden="true"
                                        class="mt-2 h-1.5 w-1.5 shrink-0 bg-black/55 dark:bg-white/55"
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
                        <p class="font-mono text-[0.8125rem] uppercase tracking-[0.08em] text-black/55 dark:text-white/55">
                          {site.aboutPage.education.year} · Education
                        </p>
                        <p class="type-card-title mt-1 text-black dark:text-white">
                          {site.aboutPage.education.school}
                        </p>
                      </div>
                      <div class="sm:col-span-8">
                        <p class="text-base font-medium text-black dark:text-white">
                          {site.aboutPage.education.degree} · {site.aboutPage.education.honors}
                        </p>
                        <p class="mt-1 text-xs text-black/65 dark:text-white/65">
                          {site.aboutPage.education.college}
                        </p>
                      </div>
                    </li>
                  </ol>

                  {/* 3-Column Capabilities Matrix */}
                  <div
                    data-reveal="section"
                    class="card-info-overlay grid grid-cols-1 gap-8 border border-black/15 p-5 dark:border-white/15 sm:grid-cols-3 sm:p-6"
                  >
                    <For each={site.aboutPage.skills}>
                      {(group) => (
                        <div>
                          <h3 class="type-label border-b border-black/12 pb-2 text-black/65 dark:border-white/12 dark:text-white/65">
                            {group.group}
                          </h3>
                          <ul class="mt-3 space-y-1.5 text-xs text-black/80 dark:text-white/80">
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

          <div data-reveal="section" data-reveal-variant="fade">
            <SectionMatrixDivider />
          </div>

          {/* ================================================================
              BAND 4: 04 / DIRECT CONTACT
              ================================================================ */}
          <section
            id="contact"
            aria-labelledby="contact-heading"
            class="relative z-2 flex w-full items-start pt-12 pb-16 sm:pt-14 sm:pb-20"
          >
            <div class="mx-auto grid w-full max-w-7xl grid-cols-1 gap-10 px-6 lg:grid-cols-12 lg:items-start lg:gap-12">
              <div data-reveal="section" class="lg:col-span-5">
                <p class="type-label text-black/55 dark:text-white/55">04 / Contact</p>
                <h2 id="contact-heading" class="type-heading mt-1">
                  Let&apos;s build something sharp.
                </h2>
                <p class="mt-3 max-w-[44ch] text-base leading-relaxed text-black/75 dark:text-white/75">
                  {site.homePage.contactIntro}
                </p>

                <ul class="card-info-overlay mt-6 divide-y divide-black/12 border border-black/15 px-4 dark:divide-white/12 dark:border-white/15 sm:px-5">
                  <li>
                    <a
                      href={`mailto:${site.email}`}
                      class="group flex min-h-12 items-center justify-between gap-4 text-base text-black/80 hover:text-black dark:text-white/80 dark:hover:text-white"
                    >
                      <span class="type-label text-black/50 dark:text-white/50">Email</span>
                      <span class="eq-link eq-link--hero">{site.email}</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href={site.linkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="group flex min-h-12 items-center justify-between gap-4 text-base text-black/80 hover:text-black dark:text-white/80 dark:hover:text-white"
                    >
                      <span class="type-label text-black/50 dark:text-white/50">LinkedIn</span>
                      <span class="inline-flex items-center gap-1.5">
                        <span class="eq-link eq-link--hero">/in/mikeangelotho</span>
                        <ActionIcon name="arrow-up-right" size={15} />
                      </span>
                    </a>
                  </li>
                  <li>
                    <a
                      href={site.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="group flex min-h-12 items-center justify-between gap-4 text-base text-black/80 hover:text-black dark:text-white/80 dark:hover:text-white"
                    >
                      <span class="type-label text-black/50 dark:text-white/50">GitHub</span>
                      <span class="inline-flex items-center gap-1.5">
                        <span class="eq-link eq-link--hero">@mikeangelotho</span>
                        <ActionIcon name="arrow-up-right" size={15} />
                      </span>
                    </a>
                  </li>
                  <li>
                    <a
                      href={site.resumeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="group flex min-h-12 items-center justify-between gap-4 text-base text-black/80 hover:text-black dark:text-white/80 dark:hover:text-white"
                    >
                      <span class="type-label text-black/50 dark:text-white/50">Resume</span>
                      <span class="inline-flex items-center gap-1.5">
                        <span class="eq-link eq-link--hero">Download PDF</span>
                        <ActionIcon name="arrow-up-right" size={15} />
                      </span>
                    </a>
                  </li>
                </ul>
              </div>

              <div data-reveal="section" class="lg:col-span-7">
                <Web3Form />
              </div>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
