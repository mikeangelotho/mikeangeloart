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
import { H2 } from "~/layout/Headings";
import SEO from "~/components/SEO";
import ActionIcon from "~/components/ActionIcon";
import StackIcons from "~/components/StackIcons";
import CardDitherGlow from "~/components/CardDitherGlow";
import { Web3Form } from "~/components/Web3Form";
import { A, createAsync } from "@solidjs/router";
import { Picture } from "~/components/Picture";
import { observeScrollReveals } from "~/utils/scroll-reveal";
import { fetchPersonalProjectTeasers } from "~/utils/content-database";
import { fetchPortfolio } from "~/utils/portfolio";

import { siteContent as site } from "~/content/site-content";

export default function Home() {
  let introPanel!: HTMLDivElement;
  let contentStackRef!: HTMLDivElement;
  const [workGridEl, setWorkGridEl] = createSignal<HTMLDivElement>();
  const [buildsGridEl, setBuildsGridEl] = createSignal<HTMLUListElement>();
  const [introProgress, setIntroProgress] = createSignal(0);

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

  const BgGradient = lazy(() => import("../components/BgGradient"));
  const Panel3d = lazy(() => import("../components/Panel3d"));

  const portfolioCollection = createAsync(() => fetchPortfolio(), {
    deferStream: true,
  });
  const personalProjectTeasers = createAsync(
    () => fetchPersonalProjectTeasers(),
    { deferStream: true },
  );

  const featuredCaseStudies = createMemo(() =>
    (portfolioCollection() ?? []).slice(0, 4),
  );

  onMount(() => {
    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const updateIntro = () => {
      const currentScroll = Math.max(0, window.scrollY);
      const vh = window.innerHeight || 844;
      const keyboardFocused = !!introPanel.querySelector("a:focus-visible, button:focus-visible");
      const progress = keyboardFocused ? 0 : Math.min(1, currentScroll / 360);
      const logoFadeEnd = Math.max(780, Math.round(vh * 1.12));
      const logoProgress = keyboardFocused
        ? 0
        : Math.max(0, Math.min(1, (currentScroll - 40) / Math.max(1, logoFadeEnd - 40)));
      introPanel.style.setProperty("--intro-progress", `${progress}`);
      introPanel.inert = progress === 1;
      introPanel.style.setProperty(
        "--scroll-y",
        motionPreference.matches || keyboardFocused ? "0px" : `${currentScroll}px`,
      );
      setIntroProgress(logoProgress);
    };
    let scrollFrame = 0;
    const updateScroll = () => {
      scrollFrame = 0;
      updateIntro();
    };
    const scheduleScroll = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
    };
    window.addEventListener("scroll", scheduleScroll, { passive: true });
    introPanel.addEventListener("focusin", updateIntro);
    introPanel.addEventListener("focusout", updateIntro);
    motionPreference.addEventListener("change", updateIntro);
    updateScroll();

    const stopStaticReveals = observeScrollReveals(
      contentStackRef.querySelectorAll<HTMLElement>("[data-reveal='section']"),
      { staggerMs: 90 },
    );

    createEffect(() => {
      const grid = workGridEl();
      if (featuredCaseStudies().length > 0 && grid) {
        onCleanup(
          observeScrollReveals(
            grid.querySelectorAll<HTMLElement>("[data-reveal='work-card']"),
            { staggerMs: 110, animateInView: true },
          ),
        );
      }
    });

    createEffect(() => {
      const grid = buildsGridEl();
      if ((personalProjectTeasers()?.length ?? 0) > 0 && grid) {
        onCleanup(
          observeScrollReveals(
            grid.querySelectorAll<HTMLElement>("[data-reveal='build-card']"),
            { staggerMs: 110, animateInView: true },
          ),
        );
      }
    });

    onCleanup(() => {
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener("scroll", scheduleScroll);
      introPanel.removeEventListener("focusin", updateIntro);
      introPanel.removeEventListener("focusout", updateIntro);
      motionPreference.removeEventListener("change", updateIntro);
      stopStaticReveals();
    });
  });

  return (
    <>
      <SEO
        title={`${site.name} | ${site.role}`}
        description={site.description}
        canonical={site.url}
        ogImage={site.ogImage}
        localBusiness={true}
        organization={true}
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
      <main id="main-content" class="w-full relative flex flex-col justify-center items-center">
        <section
          aria-hidden="true"
          class="pointer-events-none w-full home-intro-height fixed top-0 left-0 -z-10"
        >
          <Suspense>
            <BgGradient />
            <div
              class="home-intro-logo home-intro-height w-full flex justify-center items-center relative z-10 overflow-hidden"
              style={{ "--intro-progress": `${introProgress()}` }}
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
                class="hero-enter mt-2 flex flex-wrap items-center justify-center gap-8"
                style={{ "--enter-delay": "210ms" }}
              >
                <A
                  href="#selected-work"
                  class="group inline-flex min-h-11 items-center text-base font-medium text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link eq-link--hero">Selected Work</span>
                </A>
                <A
                  href="/personal"
                  class="group inline-flex min-h-11 items-center text-base font-medium text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link eq-link--hero">Builds &amp; AI</span>
                </A>
              </div>
            </div>
          </article>
        </section>

        <div ref={contentStackRef} class="z-2 w-full bg-white text-black dark:bg-black dark:text-white">
          <section
            id="selected-work"
            aria-labelledby="selected-work-heading"
            class="scroll-mt-24 w-full border-t border-black/15 dark:border-white/15"
          >
            <div class="mx-auto w-full max-w-7xl px-6 py-16 sm:py-20">
              <header
                data-reveal="section"
                class="mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-10"
              >
                <h2 id="selected-work-heading" class="type-heading">
                  Selected Client Work.
                </h2>
                <A
                  href="/projects"
                  class="group inline-flex min-h-11 shrink-0 items-center text-sm text-black/85 hover:text-black dark:text-white/85 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link">View all work</span>
                </A>
              </header>

              <Show when={featuredCaseStudies().length > 0}>
                <div
                  ref={setWorkGridEl}
                  class="flex flex-col gap-7 sm:gap-8"
                >
                  <For each={featuredCaseStudies()}>
                    {(project, index) => (
                      <article class="dither-card flex flex-col">
                        <CardDitherGlow />
                        <A
                          href={`/projects/${project.slug}`}
                          data-reveal="work-card"
                          class="group relative z-2 grid w-full grid-cols-1 overflow-hidden border border-black/15 bg-black/5 transition-colors hover:border-black/45 focus-visible:outline-2 focus-visible:outline-offset-4 dark:border-white/15 dark:bg-white/5 dark:hover:border-white/45 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]"
                        >
                          <div class="relative aspect-16/10 w-full overflow-hidden bg-black/5 dark:bg-white/5 md:h-full md:min-h-[19rem] lg:aspect-16/9 lg:min-h-[22rem] [&>picture]:absolute [&>picture]:inset-0 [&>picture]:block [&>picture]:h-full [&>picture]:w-full">
                            <Picture
                              src={project.cover}
                              alt={project.coverAlt || project.title}
                              width={project.coverWidth}
                              height={project.coverHeight}
                              loading={index() < 2 ? "eager" : "lazy"}
                              fetchPriority={index() === 0 ? "high" : undefined}
                              class={`block h-full w-full object-cover ${
                                project.slug === "samantha-the-teaching-bcba" ||
                                project.slug === "edgar-studio" ||
                                project.slug === "louka"
                                  ? "object-top"
                                  : ""
                              }`}
                            />
                          </div>
                          <div class="card-info-overlay relative z-10 flex flex-col justify-between gap-5 border-t border-black/15 p-5 dark:border-white/15 sm:p-6 md:border-t-0 md:border-l lg:p-8">
                            <div class="flex items-center justify-between gap-3">
                              <span class="type-label text-black/60 dark:text-white/60">
                                {project.clientName}
                              </span>
                              <span class="font-mono text-[0.875rem] tracking-[0.12em] text-black/45 tabular-nums dark:text-white/45">
                                {String(index() + 1).padStart(2, "0")}
                              </span>
                            </div>

                            <div class="flex flex-col gap-2.5">
                              <h3 class="type-heading text-black dark:text-white">
                                <span class="eq-link eq-link--hover-only">
                                  {project.title}
                                </span>
                              </h3>
                              <p class="max-w-[44ch] text-base leading-relaxed text-black/75 dark:text-white/75">
                                {featuredCardDescriptions[project.slug] ?? project.projectObjective}
                              </p>
                              <Show when={project.caseStudy?.role}>
                                <p class="pt-0.5 text-xs text-black/55 dark:text-white/55">
                                  {project.caseStudy?.role}
                                </p>
                              </Show>
                            </div>

                            <div class="flex items-center justify-between border-t border-black/10 pt-3.5 text-base font-medium uppercase tracking-[0.08em] text-black/65 transition-colors group-hover:text-black dark:border-white/10 dark:text-white/65 dark:group-hover:text-white">
                              <span>View case study</span>
                              <ActionIcon
                                name="arrow-right"
                                size={16}
                                class="motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-x-1"
                              />
                            </div>
                          </div>
                        </A>
                      </article>
                    )}
                  </For>
                </div>
              </Show>
            </div>
          </section>

          <section
            aria-labelledby="home-projects-heading"
            class="builds-section-surface w-full border-t border-black/10 dark:border-white/10"
          >
            <div class="mx-auto w-full max-w-7xl px-6 py-16 sm:py-20">
              <header
                data-reveal="section"
                class="mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-10"
              >
                <h2 id="home-projects-heading" class="type-heading">
                  Software &amp; Creative Tech
                </h2>
                <A
                  href="/personal"
                  class="group inline-flex min-h-11 shrink-0 items-center text-sm text-black/85 hover:text-black dark:text-white/85 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
                >
                  <span class="eq-link">View all builds</span>
                </A>
              </header>
              <Show when={personalProjectTeasers()?.length}>
                <ul
                  ref={setBuildsGridEl}
                  class="grid min-w-0 grid-cols-1 gap-7 md:grid-cols-3 md:gap-5"
                  aria-label="Software and creative tech project previews"
                >
                  <For each={personalProjectTeasers()}>
                    {(project) => (
                      <li class="dither-card min-w-0">
                        <CardDitherGlow compact />
                        <A
                          href={`/personal#${project.id}`}
                          data-reveal="build-card"
                          aria-label={`Explore ${project.title}`}
                          aria-describedby={`home-project-summary-${project.id}`}
                          class="group relative z-2 block aspect-square w-full min-w-0 overflow-hidden border border-black/15 bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-4 dark:border-white/15 dark:bg-white/5 [&>picture]:absolute [&>picture]:inset-0 [&>picture]:block [&>picture]:h-full [&>picture]:w-full"
                        >
                          <Picture
                            src={project.screenshot.src || ""}
                            alt={project.screenshot.alt}
                            width={project.screenshot.width}
                            height={project.screenshot.height}
                            class="block h-full w-full object-cover object-top"
                          />
                          <div class="card-info-overlay absolute inset-x-0 bottom-0 z-10 flex flex-col border-t border-black/15 p-4 dark:border-white/15 sm:p-5">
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
                              class="mt-1.5 line-clamp-2 text-sm leading-relaxed text-black/75 dark:text-white/75"
                            >
                              {project.summary}
                            </p>
                            <Show when={project.stack && project.stack.length > 0}>
                              <div class="pt-3.5">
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
            </div>
          </section>

          <section class="flex min-h-[calc(75svh_-_var(--footer-space))] w-full items-center border-t border-black/10 bg-white py-16 dark:border-white/10 dark:bg-black sm:min-h-[calc(82svh_-_var(--footer-space))] sm:py-20">
            <div class="mx-auto flex w-full max-w-7xl flex-col items-start gap-8 px-6 lg:flex-row lg:items-center lg:gap-12">
              <div data-reveal="section" class="flex w-full flex-col gap-4 lg:max-w-md">
                <H2>Let's get to work.</H2>
                <p class="type-body max-w-[45ch] text-black/80 dark:text-white/80">
                  {site.homePage.contactIntro}
                </p>
              </div>
              <div data-reveal="section" class="w-full">
                <Web3Form />
              </div>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
