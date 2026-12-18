import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onSettled,
  Show,
} from "solid-js";
import ActionIcon from "~/components/ActionIcon";
import CardDitherGlow from "~/components/CardDitherGlow";
import CardImageSlideshow, {
  buildProjectCardSlides,
} from "~/components/CardImageSlideshow";
import DitheredLogo3d, {
  setDitherLogoDissolve,
  type DitherLogoDissolveState,
} from "~/components/DitheredLogo3d";
import PortfolioMosaic from "~/components/PortfolioMosaic";
import SEO from "~/components/SEO";
import StackIcons from "~/components/StackIcons";
import { Web3Form } from "~/components/Web3Form";
import { siteContent as site } from "~/content/site-content";
import { fetchContactAccessKey } from "~/utils/contact";
import {
  fetchPersonalProjectTeasers,
  fetchPortfolioMosaic,
} from "~/utils/content-database";
import { applyDitherDissolve } from "~/utils/dither-mask";
import { fetchPortfolio } from "~/utils/portfolio";
import {
  getHeroIntroScrollProgress,
  HERO_INTRO_SCROLL_START,
} from "~/utils/scroll-navigation";
import { observeScrollReveals } from "~/utils/scroll-reveal";

const TOP_ANCHORED_SLUGS = new Set([
  "samantha-the-teaching-bcba",
  "edgar-studio",
  "louka",
  "andrewjay",
  "in-good-company",
  "woahkat",
]);

const isGitHubLink = (href: string) => {
  try {
    return new URL(href).hostname.endsWith("github.com");
  } catch {
    return false;
  }
};

const FEATURED_CARD_DESCRIPTIONS: Record<string, string> = {
  "edgar-studio":
    "Flagship studio site uniting custom typography, responsive interactive motion, scrubbable client walkthroughs, and illustrated process diagrams.",
  "loopwell-the-space-for-well-being":
    "Founding brand identity, custom-extended booking and membership website, and multi-camera A/V production supporting 10+ weekly community events.",
  andrewjay:
    "Calm, gallery-grade tattoo portfolio, studio film archive, and print viewing room with horizontal desktop pacing, 3D artwork previews, and Stripe checkout.",
  "benzel-busch-mercedes-benz-marketing":
    "Multi-year campaign direction spanning commercials, motion graphics, paid social, print, and landing pages for Mercedes-Benz and Genesis dealerships.",
  "bahlsen-drone-drop-pop-up":
    "Montclair drone-delivery pop-up extended into event films, interactive HTML5 banners, paid social motion, and campaign landing pages for Bahlsen.",
  louka:
    "Elemental artist website for Louka's album Something More—pairing custom rune navigation, inline Spotify previews, live events, and accessible motion controls.",
  "samantha-the-teaching-bcba":
    "Tactile study-note brand identity and interactive exam-prep platform organizing 64+ study guides, live workshops, tutoring booking, and self-serve updates.",
};

export default function Home() {
  let heroBackdropRef!: HTMLElement;
  let introLogoRef!: HTMLDivElement;
  let introSectionRef!: HTMLElement;
  let introPanel!: HTMLDivElement;
  let introHeadlineRef!: HTMLDivElement;
  let introSubcopyRef!: HTMLDivElement;
  let introButtonsRef!: HTMLDivElement;
  let contentStackRef!: HTMLDivElement;
  let selectedWorkHeaderRef!: HTMLElement;
  const [workGridEl, setWorkGridEl] = createSignal<HTMLDivElement>();
  const [buildsGridEl, setBuildsGridEl] = createSignal<HTMLUListElement>();
  const [motionPlaying, setMotionPlaying] = createSignal(false);
  const logoDissolveState: DitherLogoDissolveState = { value: 0 };

  const portfolioCollection = createMemo(() => fetchPortfolio(), {
    deferStream: true,
  });
  const personalProjectTeasers = createMemo(
    () => fetchPersonalProjectTeasers(),
    { deferStream: true },
  );
  const portfolioMosaic = createMemo(() => fetchPortfolioMosaic(), {
    deferStream: true,
  });
  const contactAccessKey = createMemo(() => fetchContactAccessKey(), {
    deferStream: true,
  });

  const featuredCaseStudies = createMemo(() =>
    portfolioCollection().slice(0, 4),
  );

  onSettled(() => {
    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const simpleDissolveQuery = window.matchMedia(
      "(hover: none), (pointer: coarse), (max-width: 1023px)",
    );
    const syncMotionPreference = () =>
      setMotionPlaying(!motionPreference.matches);
    syncMotionPreference();

    let lastProgress = -1;
    let lastLogoProgress = -1;
    let lastWorkHeadingProgress = -1;
    let lastCopyMaskStep = 0;
    let lastReducedMotion = motionPreference.matches;
    let lastSimpleDissolve = simpleDissolveQuery.matches;
    let scrollFrame = 0;

    // Cache viewport height & heading offset so mobile URL-bar collapse/expand
    // never shifts scroll math or triggers forced layout reads mid-scroll.
    let stableWidth = window.innerWidth;
    let stableVh = window.innerHeight || 844;
    let selectedWorkAbsTop = 0;

    const measureLayout = () => {
      stableWidth = window.innerWidth;
      stableVh = window.innerHeight || 844;
      if (selectedWorkHeaderRef) {
        let top = 0;
        let node: HTMLElement | null = selectedWorkHeaderRef;
        while (node) {
          top += node.offsetTop;
          node = node.offsetParent as HTMLElement | null;
        }
        selectedWorkAbsTop = top;
      }
    };
    measureLayout();

    const updateIntro = () => {
      // Pure math during scroll — zero layout reads or forced reflows.
      const currentScroll = Math.max(0, window.scrollY);
      const vh = stableVh;
      const reducedMotion = motionPreference.matches;
      const simpleDissolve = reducedMotion || simpleDissolveQuery.matches;
      const keyboardFocused = !!introPanel.querySelector(
        "a:focus-visible, button:focus-visible",
      );
      const selectedWorkTop = selectedWorkHeaderRef
        ? selectedWorkAbsTop - currentScroll
        : 0;

      const progress = keyboardFocused
        ? 0
        : getHeroIntroScrollProgress(currentScroll, vh);
      const logoFadeEnd = Math.max(700, Math.round(vh * 0.92));
      const logoProgress = keyboardFocused
        ? 0
        : Math.max(
            0,
            Math.min(
              1,
              (currentScroll - HERO_INTRO_SCROLL_START) /
                Math.max(1, logoFadeEnd - HERO_INTRO_SCROLL_START),
            ),
          );

      // Slowly fade "Selected Client Work" in across 70% of the viewport scroll
      // as the user scrolls down from the hero.
      let workHeadingProgress = 1;
      if (!reducedMotion && selectedWorkHeaderRef) {
        const startY = vh * 0.98;
        const endY = vh * 0.28;
        const raw = Math.max(
          0,
          Math.min(1, (startY - selectedWorkTop) / Math.max(1, startY - endY)),
        );
        // Smoothstep eased slow optical rise
        workHeadingProgress = raw * raw * (3 - 2 * raw);
      }

      if (
        progress !== lastProgress ||
        reducedMotion !== lastReducedMotion ||
        simpleDissolve !== lastSimpleDissolve
      ) {
        lastProgress = progress;
        lastReducedMotion = reducedMotion;
        lastSimpleDissolve = simpleDissolve;
        const progressStr = progress.toFixed(3);
        const targets = [introHeadlineRef, introSubcopyRef, introButtonsRef];
        let nextMaskStep = lastCopyMaskStep;
        for (const el of targets) {
          el.style.setProperty("--intro-progress", progressStr);
          nextMaskStep = applyDitherDissolve(
            el,
            progress,
            lastCopyMaskStep,
            simpleDissolve,
          );
        }
        lastCopyMaskStep = nextMaskStep;
        const hidden = progress === 1;
        introPanel.inert = hidden;
        introPanel.style.pointerEvents = progress >= 0.95 ? "none" : "";
        introSectionRef.style.visibility = hidden ? "hidden" : "";
      }

      if (logoProgress !== lastLogoProgress) {
        lastLogoProgress = logoProgress;
        setDitherLogoDissolve(logoDissolveState, logoProgress);
        if (introLogoRef) {
          introLogoRef.style.setProperty(
            "--intro-progress",
            logoProgress.toFixed(3),
          );
          if (logoProgress === 1) {
            introLogoRef.setAttribute("data-hero-offscreen", "true");
          } else {
            introLogoRef.removeAttribute("data-hero-offscreen");
          }
        }
        if (heroBackdropRef) {
          heroBackdropRef.style.visibility =
            logoProgress === 1 ? "hidden" : "";
        }
      }

      if (
        selectedWorkHeaderRef &&
        (Math.abs(workHeadingProgress - lastWorkHeadingProgress) >= 0.002 ||
          (workHeadingProgress === 0 && lastWorkHeadingProgress !== 0) ||
          (workHeadingProgress === 1 && lastWorkHeadingProgress !== 1))
      ) {
        lastWorkHeadingProgress = workHeadingProgress;
        selectedWorkHeaderRef.style.setProperty(
          "--selected-work-opacity",
          workHeadingProgress.toFixed(3),
        );
        const yOffset = reducedMotion ? 0 : (1 - workHeadingProgress) * 22;
        selectedWorkHeaderRef.style.setProperty(
          "--selected-work-y",
          `${yOffset.toFixed(1)}px`,
        );
        if (workHeadingProgress >= 0.999) {
          selectedWorkHeaderRef.setAttribute("data-reveal-settled", "true");
        } else {
          selectedWorkHeaderRef.removeAttribute("data-reveal-settled");
        }
      }
    };

    const updateScroll = () => {
      scrollFrame = 0;
      updateIntro();
    };

    const scheduleScroll = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
    };

    const handleResize = () => {
      // Ignore mobile browser toolbar height jitters while width is unchanged.
      if (
        simpleDissolveQuery.matches &&
        Math.abs(window.innerWidth - stableWidth) < 2
      ) {
        return;
      }
      measureLayout();
      scheduleScroll();
    };

    const handleMotionChange = () => {
      syncMotionPreference();
      updateIntro();
    };
    window.addEventListener("scroll", scheduleScroll, { passive: true });
    window.addEventListener("resize", handleResize, { passive: true });
    introPanel.addEventListener("focusin", updateIntro);
    introPanel.addEventListener("focusout", updateIntro);
    motionPreference.addEventListener("change", handleMotionChange);
    simpleDissolveQuery.addEventListener("change", updateIntro);
    updateIntro();

    const stopStaticReveals = observeScrollReveals(
      contentStackRef.querySelectorAll<HTMLElement>("[data-reveal='section']"),
      { staggerMs: 90 },
    );

    return () => {
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener("scroll", scheduleScroll);
      window.removeEventListener("resize", handleResize);
      introPanel.removeEventListener("focusin", updateIntro);
      introPanel.removeEventListener("focusout", updateIntro);
      motionPreference.removeEventListener("change", handleMotionChange);
      simpleDissolveQuery.removeEventListener("change", updateIntro);
      stopStaticReveals();
    };
  });

  createEffect(
    () => ({ grid: workGridEl(), count: featuredCaseStudies().length }),
    ({ grid, count }) => {
      if (count > 0 && grid) {
        return observeScrollReveals(
          grid.querySelectorAll<HTMLElement>("[data-reveal='work-card']"),
          { staggerMs: 110, animateInView: true },
        );
      }
    },
  );

  createEffect(
    () => ({ grid: buildsGridEl(), count: personalProjectTeasers().length }),
    ({ grid, count }) => {
      if (count > 0 && grid) {
        return observeScrollReveals(
          grid.querySelectorAll<HTMLElement>("[data-reveal='build-card']"),
          { staggerMs: 110, animateInView: true },
        );
      }
    },
  );

  return (
    <>
      <SEO
        title={`${site.name} | ${site.role}`}
        description={site.description}
        canonical={site.url}
        ogImage={site.ogImage}
        localBusiness={true}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: site.name,
          alternateName: site.legalName,
          jobTitle: site.role,
          description: site.description,
          url: site.url,
          email: `mailto:${site.email}`,
          sameAs: [site.linkedin, site.github],
          address: {
            "@type": "PostalAddress",
            addressRegion: "NJ",
            addressCountry: "US",
          },
          knowsAbout: [
            "Creative Technology",
            "Art Direction",
            "Brand Design",
            "Campaign Design",
            "Web Design",
            "Web Development",
            "SolidJS",
            "TypeScript",
            "Cloudflare Workers",
            "Motion Design",
            "3D Design",
            "GSAP",
            "D3.js",
            "AI Workflows",
          ],
        }}
      />

      <main
        id="main-content"
        class="w-full relative flex flex-col justify-center items-center"
      >
        {/* Fixed hero visuals: variable-scale micro-square halftone 3D logo */}
        <section
          ref={heroBackdropRef}
          aria-hidden="true"
          class="home-intro-stage pointer-events-none w-full home-intro-backdrop-height fixed top-0 left-0 -z-10"
        >
          <div
            ref={introLogoRef}
            class="home-intro-logo--dither home-intro-backdrop-height w-full flex justify-center items-center relative z-10 overflow-hidden"
            style={{ "--intro-progress": "0" }}
          >
            <div class="relative h-full w-full">
              <DitheredLogo3d
                model="/hero/MA_Logo_3D.glb"
                dissolveState={logoDissolveState}
              />
            </div>
          </div>
        </section>

        {/* Flow spacer reserving the hero viewport height while the hero copy stays pinned in place */}
        <div aria-hidden="true" class="home-intro-height w-full shrink-0" />

        <section
          ref={introSectionRef}
          aria-labelledby="hero-heading"
          class="pointer-events-none fixed inset-x-0 top-0 z-10 flex w-full flex-col justify-end overflow-x-clip home-intro-height pt-24 pb-16 sm:pb-20"
        >
          <article
            ref={introPanel}
            class="pointer-events-auto select-text mx-auto w-full max-w-[100rem] px-6"
          >
            <div class="home-intro-stage grid w-full grid-cols-1 gap-y-4 text-black dark:text-white lg:grid-cols-12 lg:gap-x-10 lg:gap-y-3">
              <div
                ref={introHeadlineRef}
                class="home-intro-copy--dither home-intro-copy--left lg:col-span-7 lg:row-start-1"
                style={{ "--intro-progress": "0" }}
              >
                <h1
                  id="hero-heading"
                  class="type-display hero-enter text-left"
                  style={{ "--enter-delay": "0ms" }}
                >
                  Art Director &amp; Creative Technologist
                </h1>
              </div>
              <div
                ref={introSubcopyRef}
                class="home-intro-copy--dither home-intro-copy--left lg:col-span-7 lg:row-start-2"
                style={{ "--intro-progress": "0" }}
              >
                <p
                  class="hero-enter max-w-2xl font-sans text-lg leading-[1.45] font-normal text-left text-black/85 dark:text-white/85"
                  style={{ "--enter-delay": "110ms" }}
                >
                  I direct brand systems, web experiences, and motion campaigns —
                  and build custom websites, creative tools, and AI workflows
                  from concept to launch.
                </p>
              </div>
              <div
                ref={introButtonsRef}
                class="home-intro-copy--dither home-intro-copy--right lg:col-span-5 lg:col-start-8 lg:row-start-1 lg:self-end"
                style={{ "--intro-progress": "0" }}
              >
                <div
                  class="hero-enter flex flex-wrap items-end justify-start gap-8 lg:justify-end"
                  style={{ "--enter-delay": "210ms" }}
                >
                  <a
                    href="#selected-work"
                    class="group inline-flex min-h-11 items-end text-base font-bold text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                  >
                    <span class="eq-link eq-link--hero">Selected Work</span>
                  </a>
                  <a
                    href="/personal"
                    class="group inline-flex min-h-11 items-end text-base font-bold text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                  >
                    <span class="eq-link eq-link--hero">Builds &amp; AI</span>
                  </a>
                </div>
              </div>
            </div>
          </article>
        </section>

        <div
          ref={contentStackRef}
          class="relative z-20 mt-32 w-full bg-canvas text-black dark:text-white sm:mt-40"
        >
          <div
            aria-hidden="true"
            class="content-top-feather pointer-events-none absolute inset-x-0 bottom-full h-32 w-full sm:h-40"
          />
          <section
            id="selected-work"
            aria-labelledby="selected-work-heading"
            class="relative scroll-mt-24 w-full"
          >
            <div class="mx-auto w-full max-w-[90rem] px-6 pt-16 sm:pt-20">
              <header
                ref={selectedWorkHeaderRef}
                class="selected-work-heading-reveal mb-14 flex flex-col items-center text-center sm:mb-16"
              >
                <h2
                  id="selected-work-heading"
                  class="type-heading inline-flex items-center justify-center bg-black px-3.5 py-1.5 text-white dark:bg-white dark:text-black sm:px-4 sm:py-2"
                >
                  Selected Client Work
                </h2>
              </header>

              <Show when={featuredCaseStudies().length > 0}>
                <div ref={setWorkGridEl} class="flex flex-col gap-14 sm:gap-16">
                  <For each={featuredCaseStudies()}>
                    {(project, index) => (
                      <article
                        data-reveal="work-card"
                        class="dither-card flex flex-col"
                      >
                        <CardDitherGlow blend="normal" />
                        <div class="group/card relative z-2 grid w-full grid-cols-1 overflow-hidden border border-black/15 bg-black/5 transition-colors hover:border-black/45 dark:border-white/15 dark:bg-white/5 dark:hover:border-white/45 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                          <div class="relative z-20 aspect-16/10 w-full overflow-hidden bg-black/5 dark:bg-white/5 md:h-full md:min-h-[19rem] lg:aspect-16/9 lg:min-h-[22rem]">
                            <CardImageSlideshow
                              slides={buildProjectCardSlides(project, {
                                topAnchored: TOP_ANCHORED_SLUGS.has(project.slug),
                                maxSlides: 4,
                              })}
                              label={project.title}
                              staggerIndex={index()}
                              eagerFirst={index() === 0}
                            />
                          </div>
                          <div class="card-info-overlay flex flex-col justify-between gap-7 border-t border-black/15 p-6 dark:border-white/15 sm:p-7 md:border-t-0 md:border-l lg:p-9">
                            <div class="flex flex-col gap-5">
                              <h3 class="type-heading text-black dark:text-white">
                                <a
                                  href={`/projects/${project.slug}`}
                                  class="group inline-block focus-visible:outline-2 focus-visible:outline-offset-4"
                                >
                                  <span class="eq-link eq-link--hover-only">
                                    {project.title}
                                  </span>
                                </a>
                              </h3>
                              <div class="flex flex-col gap-2.5">
                                <p class="max-w-[44ch] text-base leading-relaxed text-black/80 dark:text-white/80">
                                  {FEATURED_CARD_DESCRIPTIONS[project.slug] ??
                                    project.projectObjective}
                                </p>
                                <Show when={project.caseStudy?.role}>
                                  <p class="mt-1.5 inline-flex w-fit items-center gap-2 border border-black/15 bg-black/[0.03] px-2.5 py-1 text-xs leading-snug font-medium text-black/75 dark:border-white/15 dark:bg-white/[0.04] dark:text-white/80">
                                    <span
                                      aria-hidden="true"
                                      class="h-1.5 w-1.5 shrink-0 bg-current opacity-70"
                                    />
                                    <span>{project.caseStudy?.role}</span>
                                  </p>
                                </Show>
                              </div>
                            </div>

                            <div class="flex items-center">
                              <a
                                href={`/projects/${project.slug}`}
                                aria-label={`View Project: ${project.title}`}
                                class="group inline-flex min-h-11 items-center gap-2 text-base font-medium uppercase tracking-[0.08em] text-black/75 transition-colors hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 dark:text-white/75 dark:hover:text-white"
                              >
                                <span class="eq-link eq-link--hover-only">
                                  View Project
                                </span>
                                <ActionIcon
                                  name="arrow-right"
                                  size={16}
                                  class="mb-1.5 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-x-1"
                                />
                              </a>
                            </div>
                          </div>
                        </div>
                      </article>
                    )}
                  </For>
                </div>
              </Show>

              <div
                data-reveal="section"
                class="flex justify-center py-14 sm:py-16"
              >
                <a
                  href="/projects"
                  class="group inline-flex min-h-11 items-center text-base font-medium uppercase tracking-[0.08em] text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link eq-link--hero">View all work</span>
                </a>
              </div>
            </div>
          </section>

          <section
            aria-labelledby="home-projects-heading"
            class="builds-section-surface w-full border-t border-black/10 dark:border-white/10"
          >
            <div class="mx-auto w-full max-w-[90rem] px-6 pt-16 sm:pt-20">
              <header
                data-reveal="section"
                class="mb-14 flex flex-col items-center text-center sm:mb-16"
              >
                <h2
                  id="home-projects-heading"
                  class="type-heading inline-flex items-center justify-center bg-black px-3.5 py-1.5 text-white dark:bg-white dark:text-black sm:px-4 sm:py-2"
                >
                  Software &amp; Creative Tech
                </h2>
              </header>
              <Show when={personalProjectTeasers().length > 0}>
                <ul
                  ref={setBuildsGridEl}
                  class="flex flex-col gap-14 sm:gap-16"
                  aria-label="Software and creative tech project previews"
                >
                  <For each={personalProjectTeasers()}>
                    {(project, index) => (
                      <li
                        data-reveal="build-card"
                        class="dither-card flex flex-col"
                      >
                        <CardDitherGlow blend="normal" />
                        <div class="group/card relative z-2 grid w-full grid-cols-1 overflow-hidden border border-black/15 bg-black/5 transition-colors hover:border-black/45 dark:border-white/15 dark:bg-white/5 dark:hover:border-white/45 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                          <div class="relative z-20 aspect-16/10 w-full overflow-hidden bg-neutral-100 dark:bg-neutral-950 md:h-full md:min-h-[19rem] lg:aspect-16/9 lg:min-h-[22rem]">
                            <CardImageSlideshow
                              slides={project.screenshots.map((shot) => ({
                                src: shot.src || "",
                                alt: shot.alt,
                                width: shot.width,
                                height: shot.height,
                                objectPosition: "top",
                                fit: "cover",
                              }))}
                              label={project.title}
                              staggerIndex={index()}
                            />
                          </div>
                          <div class="card-info-overlay flex flex-col justify-between gap-7 border-t border-black/15 p-6 dark:border-white/15 sm:p-7 md:border-t-0 md:border-l lg:p-9">
                            <div class="flex flex-col gap-4">
                              <div class="flex flex-col gap-2.5">
                                <h3 class="type-heading text-black dark:text-white">
                                  <a
                                    href={`/personal#${project.id}`}
                                    aria-describedby={`home-project-summary-${project.id}`}
                                    class="group inline-block focus-visible:outline-2 focus-visible:outline-offset-4"
                                  >
                                    <span class="eq-link eq-link--hover-only">
                                      {project.title}
                                    </span>
                                  </a>
                                </h3>
                                <p class="inline-flex w-fit items-center gap-2 border border-black/15 bg-black/[0.03] px-2.5 py-1 text-xs leading-snug font-medium text-black/75 dark:border-white/15 dark:bg-white/[0.04] dark:text-white/80">
                                  <span
                                    aria-hidden="true"
                                    class="h-1.5 w-1.5 shrink-0 bg-current opacity-70"
                                  />
                                  <span>{project.category}</span>
                                </p>
                              </div>
                              <div class="flex flex-col gap-4">
                                <p
                                  id={`home-project-summary-${project.id}`}
                                  class="max-w-[44ch] text-base leading-relaxed text-black/80 dark:text-white/80"
                                >
                                  {project.summary}
                                </p>
                                <Show when={project.stack && project.stack.length > 0}>
                                  <StackIcons
                                    items={project.stack!}
                                    label={`${project.title} tech stack`}
                                  />
                                </Show>
                              </div>
                            </div>

                            <div class="flex flex-wrap items-center justify-between gap-3">
                              <a
                                href={`/personal#${project.id}`}
                                aria-label={`View Build: ${project.title}`}
                                class="group inline-flex min-h-11 items-center gap-2 text-base font-medium uppercase tracking-[0.08em] text-black/75 transition-colors hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 dark:text-white/75 dark:hover:text-white"
                              >
                                <span class="eq-link eq-link--hover-only">
                                  View Build
                                </span>
                                <ActionIcon
                                  name="arrow-right"
                                  size={16}
                                  class="mb-1.5 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-x-1"
                                />
                              </a>
                              <Show
                                when={project.link}
                                fallback={
                                  <Show
                                    when={
                                      project.status === "Internal only" ||
                                      project.status === "Live demo coming soon"
                                    }
                                  >
                                    <span class="text-xs font-medium uppercase tracking-[0.06em] text-black/55 dark:text-white/55">
                                      {project.status === "Live demo coming soon"
                                        ? "Live demo soon"
                                        : "Internal only"}
                                    </span>
                                  </Show>
                                }
                              >
                                {(link) => {
                                  const external = () =>
                                    /^https?:\/\//i.test(link().href);
                                  return (
                                    <a
                                      href={link().href}
                                      target={external() ? "_blank" : undefined}
                                      rel={
                                        external()
                                          ? "noopener noreferrer"
                                          : undefined
                                      }
                                      aria-label={`${link().label} — ${project.title}`}
                                      class="group inline-flex min-h-11 items-center gap-2 text-sm font-medium uppercase tracking-[0.08em] text-black/80 transition-colors hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 dark:text-white/80 dark:hover:text-white"
                                    >
                                      <Show when={isGitHubLink(link().href)}>
                                        <svg
                                          aria-hidden="true"
                                          width="16"
                                          height="16"
                                          viewBox="0 0 24 24"
                                          fill="currentColor"
                                          class="mb-1.5 shrink-0 opacity-80 transition-opacity group-hover:opacity-100"
                                        >
                                          <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
                                        </svg>
                                      </Show>
                                      <span class="eq-link">{link().label}</span>
                                    </a>
                                  );
                                }}
                              </Show>
                            </div>
                          </div>
                        </div>
                      </li>
                    )}
                  </For>
                </ul>
              </Show>

              <div
                data-reveal="section"
                class="flex justify-center py-14 sm:py-16"
              >
                <a
                  href="/personal"
                  class="group inline-flex min-h-11 items-center text-base font-medium uppercase tracking-[0.08em] text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link eq-link--hero">View all builds</span>
                </a>
              </div>
            </div>
          </section>

          <section
            id="contact"
            aria-labelledby="contact-heading"
            class="scroll-mt-24 flex w-full items-center border-t border-black/10 bg-canvas py-20 dark:border-white/10 sm:py-28"
          >
            <div class="mx-auto flex w-full max-w-xl flex-col items-center gap-10 px-6 text-center sm:gap-12">
              <header data-reveal="section" class="flex flex-col items-center">
                <h2
                  id="contact-heading"
                  class="type-heading inline-flex items-center justify-center bg-black px-3.5 py-1.5 text-white dark:bg-white dark:text-black sm:px-4 sm:py-2"
                >
                  Contact
                </h2>
              </header>
              <div data-reveal="section" class="w-full text-left">
                <Web3Form accessKey={contactAccessKey() ?? undefined} />
              </div>
            </div>
          </section>

          <Show when={portfolioMosaic().length > 0}>
            <section
              id="work-mosaic"
              aria-label="Work mosaic"
              class="builds-section-surface -mb-[var(--footer-space)] w-full border-t border-black/10 pb-[var(--footer-space)] dark:border-white/10"
            >
              <div class="mx-auto w-full max-w-[100rem] px-4 pt-8 pb-12 sm:px-6 sm:pt-10 sm:pb-14">
                <PortfolioMosaic
                  items={portfolioMosaic()}
                  autoplay={motionPlaying()}
                />

                <div
                  data-reveal="section"
                  class="flex justify-center pt-12 sm:pt-14"
                >
                  <a
                    href="/projects"
                    class="group inline-flex min-h-11 items-center text-base font-medium uppercase tracking-[0.08em] text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                  >
                    <span class="eq-link eq-link--hero">View all work</span>
                  </a>
                </div>
              </div>
            </section>
          </Show>
        </div>
      </main>
    </>
  );
}
