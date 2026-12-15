import { createSignal, For, Match, Show, Switch } from "solid-js";
import SEO from "~/components/SEO";
import ActionIcon from "~/components/ActionIcon";
import AboutWindow, { aboutWindowId } from "~/components/AboutWindow";
import { useLenis } from "~/components/LenisProvider";
import { siteContent as site } from "~/content/site-content";

function ProfileSummary(props: { site: typeof site }) {
  return (
    <div
      class="flex min-w-0 w-full flex-col gap-6 cursor-auto select-text"
      role="region"
      aria-label={`About ${props.site.name}`}
    >
      <div class="pb-2 gap-6 w-full flex flex-col justify-start">
        <div class="py-2 gap-5 w-full flex flex-col-reverse sm:flex-row items-start sm:items-center">
          <img
            class="w-full max-w-64 aspect-square object-cover ring-1 ring-black/15 dark:ring-white/15 shrink-0"
            src="https://cdn.mikeangelo.art/MA_Headshot_FINAL_BLUR.png"
            alt={`${props.site.name} standing in front of a brick wall`}
            width="256"
            height="256"
          />
          <div class="flex flex-col gap-2 min-w-0 w-full">
            <div class="type-label text-black/65 dark:text-white/65">
              {props.site.role}
            </div>
            <h1 class="type-title text-black dark:text-white wrap-anywhere">
              {props.site.name}{" "}
              <span class="font-sans text-base font-normal tracking-normal text-black/60 dark:text-white/60">
                ({props.site.legalName})
              </span>
            </h1>
            <p class="mt-1">{props.site.aboutPage.intro}</p>
          </div>
        </div>

        <For each={props.site.aboutPage.sections}>
          {(section) => (
            <section aria-labelledby={`about-${section.id}`} class="flex flex-col gap-3 min-w-0 w-full">
              <h2 id={`about-${section.id}`} class="type-heading">{section.title}</h2>
              <For each={section.paragraphs}>{(paragraph) => <p>{paragraph}</p>}</For>
            </section>
          )}
        </For>

        <section
          aria-labelledby="about-experience"
          class="flex flex-col gap-4 min-w-0 w-full border-t border-black/15 dark:border-white/15 pt-5"
        >
          <h2 id="about-experience" class="type-heading">Experience</h2>
          <ol class="flex flex-col gap-6">
            <For each={props.site.aboutPage.experience}>
              {(entry) => (
                <li class="border-l border-black/20 dark:border-white/20 pl-4">
                  <div class="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 class="type-card-title text-black dark:text-white">
                      {entry.company}
                    </h3>
                    <span class="font-mono text-[0.875rem] text-black/65 dark:text-white/65">
                      {entry.period}
                    </span>
                  </div>
                  <div class="mt-0.5 flex flex-wrap items-baseline justify-between gap-2">
                    <span class="text-sm font-semibold text-black dark:text-white">
                      {entry.role}
                    </span>
                    <span class="font-mono text-[0.875rem] text-black/65 dark:text-white/65">
                      {entry.location}
                    </span>
                  </div>
                  <Show when={entry.context}>
                    <div class="mt-0.5 text-xs text-black/65 dark:text-white/65">
                      {entry.context}
                    </div>
                  </Show>
                  <p class="mt-2 text-black/80 dark:text-white/80">{entry.summary}</p>
                  <Show when={entry.progression && entry.progression.length > 0}>
                    <ul
                      class="mt-3 flex flex-col gap-1 border-t border-black/10 dark:border-white/10 pt-2.5"
                      aria-label={`${entry.company} role progression`}
                    >
                      <For each={entry.progression}>
                        {(step) => (
                          <li class="flex flex-wrap items-baseline justify-between gap-2 text-xs text-black/75 dark:text-white/75">
                            <span class="font-medium">{step.title}</span>
                            <span class="font-mono text-[0.875rem] text-black/65 dark:text-white/65">{step.period}</span>
                          </li>
                        )}
                      </For>
                    </ul>
                  </Show>
                  <Show when={entry.highlights.length > 0}>
                    <ul class="mt-3 space-y-1.5 text-sm leading-relaxed text-black/80 dark:text-white/80">
                      <For each={entry.highlights}>
                        {(highlight) => (
                          <li class="flex items-start gap-2">
                            <span
                              aria-hidden="true"
                              class="mt-2 h-1.5 w-1.5 shrink-0 bg-black/55 dark:bg-white/55"
                            />
                            <span>{highlight}</span>
                          </li>
                        )}
                      </For>
                    </ul>
                  </Show>
                </li>
              )}
            </For>
          </ol>
        </section>

        <section
          aria-labelledby="about-education"
          class="flex flex-col gap-2 min-w-0 w-full border-t border-black/15 dark:border-white/15 pt-5"
        >
          <h2 id="about-education" class="type-heading">Education</h2>
          <div class="border-l border-black/20 dark:border-white/20 pl-4">
            <div class="flex flex-wrap items-baseline justify-between gap-2">
              <h3 class="type-card-title text-black dark:text-white">
                {props.site.aboutPage.education.school}
              </h3>
              <span class="font-mono text-[0.875rem] text-black/65 dark:text-white/65">
                {props.site.aboutPage.education.year}
              </span>
            </div>
            <div class="mt-1 text-sm text-black/80 dark:text-white/80">
              {props.site.aboutPage.education.degree}
              <span aria-hidden="true"> · </span>
              {props.site.aboutPage.education.honors}
            </div>
            <div class="mt-0.5 text-xs text-black/65 dark:text-white/65">
              {props.site.aboutPage.education.college}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function ResumeContactPanel(props: { site: typeof site }) {
  return (
    <div class="max-w-md flex flex-col gap-4 select-text">
      <h2 class="type-heading">Resume &amp; Contact</h2>
      <p>Download my resume or reach out directly for creative technology, art direction, and web design roles.</p>
      <a
        href={props.site.resumeUrl}
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex min-h-11 items-center justify-center gap-2 px-5 py-3 text-center text-sm font-semibold bg-black text-white dark:bg-white dark:text-black hover:opacity-85 transition-opacity"
      >
        View Resume (PDF)
        <ActionIcon name="download" size={16} />
      </a>
      <div class="flex flex-col gap-2 pt-1">
        <a
          href={`mailto:${props.site.email}`}
          class="inline-flex min-h-11 items-center justify-between gap-2 border border-black/15 dark:border-white/15 px-3.5 py-2 text-sm text-black dark:text-white hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors"
        >
          <span class="truncate">{props.site.email}</span>
          <ActionIcon name="mail" size={16} />
        </a>
        <div class="grid grid-cols-2 gap-2">
          <a
            href={props.site.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex min-h-11 items-center justify-between gap-2 border border-black/15 dark:border-white/15 px-3.5 py-2 text-sm text-black dark:text-white hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors"
          >
            <span>LinkedIn</span>
            <ActionIcon name="arrow-up-right" size={16} />
          </a>
          <a
            href={props.site.github}
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex min-h-11 items-center justify-between gap-2 border border-black/15 dark:border-white/15 px-3.5 py-2 text-sm text-black dark:text-white hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors"
          >
            <span>GitHub</span>
            <ActionIcon name="arrow-up-right" size={16} />
          </a>
        </div>
      </div>
    </div>
  );
}

function TechStackPanel(props: { site: typeof site }) {
  return (
    <div class="max-w-md flex flex-col gap-4 select-text">
      <h2 class="type-heading">Tech &amp; Stack</h2>
      <For each={props.site.aboutPage.skills}>
        {(skillGroup) => (
          <section class="flex flex-col gap-1.5 border-t border-black/10 dark:border-white/10 pt-3 first:border-t-0 first:pt-0">
            <h3 class="type-label text-black/65 dark:text-white/65">
              {skillGroup.group}
            </h3>
            <p class="text-sm leading-relaxed text-black/85 dark:text-white/85">
              {skillGroup.items.join(" · ")}
            </p>
          </section>
        )}
      </For>
    </div>
  );
}

function windowPosition(label: string) {
  if (label === "Profile Summary") return { x: 0.02, y: 0.02 };
  if (label === "Resume") return { x: 0.68, y: 0.02 };
  if (label === "Tech & Stack") return { x: 0.62, y: 0.08 };
  return { x: 0.44, y: 0.16 };
}

export default function About() {
  const lenis = useLenis();
  const [windows, setWindows] = createSignal(["Profile Summary", "Resume"]);
  const [active, setActive] = createSignal("Profile Summary");
  let profileButton!: HTMLButtonElement;
  let resumeButton!: HTMLButtonElement;
  let stackButton!: HTMLButtonElement;

  const focusWindow = (label: string) => queueMicrotask(() => {
    const target = document.getElementById(aboutWindowId(label));
    target?.querySelector<HTMLButtonElement>("[data-window-title]")?.focus({ preventScroll: true });
    if (target && window.innerWidth < 1024) {
      const scrolling = lenis?.lenis();
      if (scrolling) {
        scrolling.resize();
        scrolling.scrollTo(target, { offset: -112, immediate: true });
      }
      else target.scrollIntoView({ block: "start" });
    }
  });
  const open = (label: string) => {
    setWindows((previous) => previous.includes(label) ? previous : [...previous, label]);
    setActive(label);
    focusWindow(label);
  };
  const close = (label: string) => {
    const remaining = windows().filter((item) => item !== label);
    setWindows(remaining);
    if (active() === label) setActive(remaining.at(-1) || "");
    queueMicrotask(() => {
      const launcher =
        label === "Profile Summary"
          ? profileButton
          : label === "Resume"
            ? resumeButton
            : stackButton;
      launcher?.focus({ preventScroll: true });
    });
  };

  const aboutUrl = `${site.url.replace(/\/$/, "")}/about`;
  const knowsAbout = site.aboutPage.skills.flatMap((group) => [...group.items]);

  return (
    <>
      <SEO
        title={`About ${site.name} | ${site.role}`}
        description={site.aboutPage.description}
        canonical={aboutUrl}
        ogImage={site.ogImage}
        breadcrumbs={[
          { name: "Home", url: site.url },
          { name: "About", url: aboutUrl },
        ]}
        organization={true}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: site.name,
          alternateName: site.legalName,
          jobTitle: site.role,
          email: `mailto:${site.email}`,
          sameAs: [site.linkedin, site.github],
          description: site.aboutPage.description,
          url: aboutUrl,
          alumniOf: {
            "@type": "CollegeOrUniversity",
            name: site.aboutPage.education.school,
          },
          knowsAbout,
        }}
      />
      <main id="main-content" class="about-workspace w-full relative min-h-dvh pt-28 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-32 px-4 sm:px-6">
        <Show when={!windows().includes("Profile Summary")}>
          <h1 class="sr-only">
            About {site.name} ({site.legalName}) — {site.role}
          </h1>
        </Show>
        <div class="relative mx-auto max-w-7xl min-h-[65dvh] lg:min-h-0 lg:h-[calc(100dvh-15rem)] flex flex-col gap-5">
          <For each={windows()}>
            {(label) => (
              <AboutWindow
                label={label}
                active={active() === label}
                raise={() => setActive(label)}
                close={() => close(label)}
                position={windowPosition(label)}
              >
                <Switch>
                  <Match when={label === "Profile Summary"}>
                    <ProfileSummary site={site} />
                  </Match>
                  <Match when={label === "Resume"}>
                    <ResumeContactPanel site={site} />
                  </Match>
                  <Match when={label === "Tech & Stack"}>
                    <TechStackPanel site={site} />
                  </Match>
                </Switch>
              </AboutWindow>
            )}
          </For>
          <Show when={windows().length === 0}>
            <p class="my-auto text-center text-sm text-black/55 dark:text-white/65">
              Open Profile, Resume, or Stack below.
            </p>
          </Show>
        </div>
        <nav
          aria-label="About windows"
          class="about-panel fixed inset-x-0 z-30 w-full lg:inset-x-6 lg:mx-auto lg:w-auto lg:max-w-xl"
        >
          <div class="about-panel-bar flex min-w-0 items-center gap-1 px-4 pt-1.5 sm:gap-2 sm:px-6 lg:p-1.5">
            <button
              ref={profileButton}
              type="button"
              onClick={() => open("Profile Summary")}
              aria-pressed={active() === "Profile Summary"}
              class="about-workspace-tab flex min-h-11 flex-1 min-w-0 items-center justify-center gap-2 whitespace-nowrap px-2 text-sm sm:flex-none sm:justify-start sm:px-3"
              classList={{ "is-active": active() === "Profile Summary", "is-open": windows().includes("Profile Summary") }}
            >
              <span aria-hidden="true" class="font-mono text-[0.875rem] opacity-65">01</span>Profile
            </button>
            <button
              ref={resumeButton}
              type="button"
              onClick={() => open("Resume")}
              aria-pressed={active() === "Resume"}
              class="about-workspace-tab flex min-h-11 flex-1 min-w-0 items-center justify-center gap-2 whitespace-nowrap px-2 text-sm sm:flex-none sm:justify-start sm:px-3"
              classList={{ "is-active": active() === "Resume", "is-open": windows().includes("Resume") }}
            >
              <span aria-hidden="true" class="font-mono text-[0.875rem] opacity-65">02</span>Resume
            </button>
            <button
              ref={stackButton}
              type="button"
              onClick={() => open("Tech & Stack")}
              aria-pressed={active() === "Tech & Stack"}
              class="about-workspace-tab flex min-h-11 flex-1 min-w-0 items-center justify-center gap-2 whitespace-nowrap px-2 text-sm sm:flex-none sm:justify-start sm:px-3"
              classList={{ "is-active": active() === "Tech & Stack", "is-open": windows().includes("Tech & Stack") }}
            >
              <span aria-hidden="true" class="font-mono text-[0.875rem] opacity-65">03</span>Stack
            </button>
            <span class="hidden min-w-0 flex-1 truncate px-3 font-mono text-[0.875rem] text-black/65 dark:text-white/65 sm:block">
              {active() || "No window open"}
            </span>
          </div>
        </nav>
      </main>
    </>
  );
}
