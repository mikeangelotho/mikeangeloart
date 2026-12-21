import { For, Match, Switch, onSettled } from "solid-js";
import ActionIcon from "~/components/ActionIcon";
import SEO from "~/components/SEO";
import { siteContent as site } from "~/content/site-content";
import { observeScrollReveals } from "~/utils/scroll-reveal";

type AppStackItem =
  | {
      kind: "adobe";
      name: string;
      icon: string;
      /** Pre-compensated base color so multiplying by `fg` yields the exact official Adobe bg. */
      baseBg: string;
      fg: string;
      border: string;
    }
  | {
      kind: "figma" | "vscode" | "blender";
      name: string;
      bg: string;
      border: string;
    };

const APP_STACK: readonly AppStackItem[] = [
  {
    kind: "adobe",
    name: "Photoshop",
    icon: "https://cdn.mikeangelo.art/MA_WebIcons_Ps.svg",
    baseBg: "#002D36",
    fg: "#31A8FF",
    border: "rgba(49, 168, 255, 0.35)",
  },
  {
    kind: "adobe",
    name: "Illustrator",
    icon: "https://cdn.mikeangelo.art/MA_WebIcons_Ai.svg",
    baseBg: "#330000",
    fg: "#FF9A00",
    border: "rgba(255, 154, 0, 0.35)",
  },
  {
    kind: "adobe",
    name: "InDesign",
    icon: "https://cdn.mikeangelo.art/MA_WebIcons_Id.svg",
    baseBg: "#490A4D",
    fg: "#FF3366",
    border: "rgba(255, 51, 102, 0.35)",
  },
  {
    kind: "adobe",
    name: "Premiere Pro",
    icon: "https://cdn.mikeangelo.art/MA_WebIcons_Pr.svg",
    baseBg: "#00005B",
    fg: "#9999FF",
    border: "rgba(153, 153, 255, 0.35)",
  },
  {
    kind: "adobe",
    name: "After Effects",
    icon: "https://cdn.mikeangelo.art/MA_WebIcons_Ae.svg",
    baseBg: "#00005B",
    fg: "#9999FF",
    border: "rgba(153, 153, 255, 0.35)",
  },
  {
    kind: "figma",
    name: "Figma",
    bg: "#1E1E1E",
    border: "rgba(255, 255, 255, 0.16)",
  },
  {
    kind: "vscode",
    name: "VS Code",
    bg: "#1E1E1E",
    border: "rgba(31, 156, 240, 0.35)",
  },
  {
    kind: "blender",
    name: "Blender",
    bg: "#1E1E1E",
    border: "rgba(232, 117, 0, 0.35)",
  },
];

function OfficialAppIcon(props: { item: AppStackItem }) {
  return (
    <Switch>
      <Match when={props.item.kind === "adobe" && props.item}>
        {(adobe) => (
          <>
            <img
              src={adobe().icon}
              alt={adobe().name}
              width="28"
              height="28"
              loading="eager"
              decoding="async"
              class="h-full w-full object-contain"
            />
            <span
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 mix-blend-multiply"
              style={{ "background-color": adobe().fg }}
            />
          </>
        )}
      </Match>
      <Match when={props.item.kind === "figma"}>
        <svg
          role="img"
          aria-label="Figma"
          viewBox="0 0 128 129"
          class="h-6 w-6 sm:h-[1.625rem] sm:w-[1.625rem]"
        >
          <path
            fill="#0ACF83"
            d="M45.5 129c11.9 0 21.5-9.6 21.5-21.5V86H45.5C33.6 86 24 95.6 24 107.5S33.6 129 45.5 129z"
          />
          <path
            fill="#A259FF"
            d="M24 64.5C24 52.6 33.6 43 45.5 43H67v43H45.5C33.6 86 24 76.4 24 64.5z"
          />
          <path
            fill="#F24E1E"
            d="M24 21.5C24 9.6 33.6 0 45.5 0H67v43H45.5C33.6 43 24 33.4 24 21.5z"
          />
          <path
            fill="#FF7262"
            d="M67 0h21.5C100.4 0 110 9.6 110 21.5S100.4 43 88.5 43H67z"
          />
          <path
            fill="#1ABCFE"
            d="M110 64.5c0 11.9-9.6 21.5-21.5 21.5S67 76.4 67 64.5 76.6 43 88.5 43 110 52.6 110 64.5z"
          />
        </svg>
      </Match>
      <Match when={props.item.kind === "vscode"}>
        <svg
          role="img"
          aria-label="VS Code"
          viewBox="0 0 128 128"
          class="h-6 w-6 sm:h-[1.625rem] sm:w-[1.625rem]"
        >
          <defs>
            <mask
              id="about-vscode-mask"
              width="128"
              height="128"
              x="0"
              y="0"
              maskUnits="userSpaceOnUse"
              style={{ "mask-type": "alpha" }}
            >
              <path
                fill="#fff"
                fill-rule="evenodd"
                clip-rule="evenodd"
                d="M90.767 127.126a7.968 7.968 0 0 0 6.35-.244l26.353-12.681a8 8 0 0 0 4.53-7.209V21.009a8 8 0 0 0-4.53-7.21L97.117 1.12a7.97 7.97 0 0 0-9.093 1.548l-50.45 46.026L15.6 32.013a5.328 5.328 0 0 0-6.807.302l-7.048 6.411a5.335 5.335 0 0 0-.006 7.888L20.796 64 1.74 81.387a5.336 5.336 0 0 0 .006 7.887l7.048 6.411a5.327 5.327 0 0 0 6.807.303l21.974-16.68 50.45 46.025a7.96 7.96 0 0 0 2.743 1.793Zm5.252-92.183L57.74 64l38.28 29.058V34.943Z"
              />
            </mask>
            <linearGradient
              id="about-vscode-grad"
              x1="63.9222"
              x2="63.9222"
              y1="0.329902"
              y2="127.67"
              gradientUnits="userSpaceOnUse"
            >
              <stop stop-color="#fff" />
              <stop offset="1" stop-color="#fff" stop-opacity="0" />
            </linearGradient>
          </defs>
          <g mask="url(#about-vscode-mask)">
            <path
              fill="#0065A9"
              d="M123.471 13.82 97.097 1.12A7.973 7.973 0 0 0 88 2.668L1.662 81.387a5.333 5.333 0 0 0 .006 7.887l7.052 6.411a5.333 5.333 0 0 0 6.811.303l103.971-78.875c3.488-2.646 8.498-.158 8.498 4.22v-.306a8.001 8.001 0 0 0-4.529-7.208Z"
            />
            <path
              fill="#007ACC"
              d="m123.471 114.181-26.374 12.698A7.973 7.973 0 0 1 88 125.333L1.662 46.613a5.333 5.333 0 0 1 .006-7.887l7.052-6.411a5.333 5.333 0 0 1 6.811-.303l103.971 78.874c3.488 2.647 8.498.159 8.498-4.219v.306a8.001 8.001 0 0 1-4.529 7.208Z"
            />
            <path
              fill="#1F9CF0"
              d="M97.098 126.882A7.977 7.977 0 0 1 88 125.333c2.952 2.952 8 .861 8-3.314V5.98c0-4.175-5.048-6.266-8-3.313a7.977 7.977 0 0 1 9.098-1.549L123.467 13.8A8 8 0 0 1 128 21.01v85.982a8 8 0 0 1-4.533 7.21l-26.369 12.681Z"
            />
            <path
              fill="url(#about-vscode-grad)"
              fill-rule="evenodd"
              clip-rule="evenodd"
              opacity="0.25"
              d="M90.69 127.126a7.968 7.968 0 0 0 6.349-.244l26.353-12.681a8 8 0 0 0 4.53-7.21V21.009a8 8 0 0 0-4.53-7.21L97.039 1.12a7.97 7.97 0 0 0-9.093 1.548l-50.45 46.026-21.974-16.68a5.328 5.328 0 0 0-6.807.302l-7.048 6.411a5.336 5.336 0 0 0-.006 7.888L20.718 64 1.662 81.386a5.335 5.335 0 0 0 .006 7.888l7.048 6.411a5.328 5.328 0 0 0 6.807.303l21.975-16.681 50.45 46.026a7.959 7.959 0 0 0 2.742 1.793Zm5.252-92.184L57.662 64l38.28 29.057V34.943Z"
            />
          </g>
        </svg>
      </Match>
      <Match when={props.item.kind === "blender"}>
        <svg
          role="img"
          aria-label="Blender"
          viewBox="0 0 128 128"
          class="h-[1.625rem] w-[1.625rem] sm:h-7 sm:w-7"
        >
          <circle cx="83.6" cy="70.8" r="23.5" fill="#FFFFFF" />
          <path
            fill="#265787"
            d="M66.332 70.032c.24-4.242 2.327-7.987 5.485-10.634 3.094-2.602 7.248-4.193 11.809-4.193 4.537 0 8.69 1.59 11.78 4.193 3.163 2.647 5.237 6.392 5.485 10.634.24 4.35-1.523 8.41-4.605 11.417-3.158 3.05-7.627 4.977-12.66 4.977-5.037 0-9.526-1.915-12.664-4.977-3.094-3.006-4.853-7.044-4.606-11.397z"
          />
          <path
            fill="#EA7600"
            d="M39.245 79.002c.028 1.66.564 4.89 1.36 7.404 1.682 5.336 4.537 10.273 8.49 14.599 4.062 4.465 9.074 8.055 14.85 10.61 6.073 2.67 12.665 4.037 19.505 4.037 6.84-.009 13.432-1.4 19.504-4.102 5.776-2.582 10.79-6.168 14.85-10.657 3.974-4.374 6.82-9.307 8.491-14.647a37 37 0 0 0 1.595-8.163c.208-2.69.12-5.405-.263-8.12a37.535 37.535 0 0 0-5.417-14.714c-2.574-4.15-5.916-7.76-9.89-10.813l.012-.004-39.955-30.506c-.036-.028-.068-.056-.104-.08-2.619-2.002-7.044-1.994-9.91.008-2.914 2.031-3.25 5.385-.656 7.496l-.012.008 16.682 13.484-50.789.051h-.068c-4.197.004-8.239 2.739-9.03 6.213-.82 3.521 2.035 6.46 6.412 6.46l-.008.016 25.736-.048L4.58 82.524c-.056.044-.12.088-.176.132C.069 85.95-1.33 91.446 1.4 94.9c2.778 3.522 8.666 3.546 13.047.02L39.505 74.51s-.368 2.758-.336 4.397zm64.56 9.219c-5.168 5.228-12.416 8.21-20.227 8.21-7.831.012-15.079-2.918-20.248-8.142-2.526-2.559-4.377-5.473-5.528-8.591a22.202 22.202 0 0 1-1.271-9.602 22.446 22.446 0 0 1 2.778-9.039c1.507-2.714 3.59-5.18 6.14-7.267 5.033-4.058 11.42-6.28 18.1-6.28 6.709-.008 13.097 2.174 18.13 6.236 2.55 2.075 4.625 4.529 6.14 7.243a22.302 22.302 0 0 1 2.774 9.043 22.313 22.313 0 0 1-1.271 9.598c-1.147 3.142-3.002 6.056-5.533 8.615z"
          />
        </svg>
      </Match>
    </Switch>
  );
}

export default function About() {
  let windowBodyRef!: HTMLDivElement;

  onSettled(() => {
    document.documentElement.classList.add("about-page-lock");
    const stopReveals = windowBodyRef
      ? observeScrollReveals(
          windowBodyRef.querySelectorAll<HTMLElement>(
            "[data-reveal='section']",
          ),
          {
            root: windowBodyRef,
            rootMargin: "0px 0px -24px 0px",
            staggerMs: 75,
            animateInView: true,
          },
        )
      : undefined;

    return () => {
      document.documentElement.classList.remove("about-page-lock");
      stopReveals?.();
    };
  });

  const aboutUrl = `${site.url.replace(/\/$/, "")}/about`;
  const knowsAbout = site.aboutPage.skills.flatMap((group) => [...group.items]);
  const socialIconClass =
    "inline-flex h-11 w-11 items-center justify-center border border-black/15 text-black/80 transition-colors duration-150 hover:border-black hover:bg-black hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-white/15 dark:text-white/80 dark:hover:border-white dark:hover:bg-white dark:hover:text-black";

  return (
    <>
      <SEO
        title={`About ${site.name} | ${site.role}`}
        description={site.aboutPage.description}
        canonical={aboutUrl}
        ogImage={site.ogImage}
        ogImageAlt={site.ogImageAlt}
        ogImageWidth={site.ogImageWidth}
        ogImageHeight={site.ogImageHeight}
        breadcrumbs={[
          { name: "Home", url: site.url },
          { name: "About", url: aboutUrl },
        ]}
        organization={true}
        jsonLd={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "ProfilePage",
              "@id": `${aboutUrl}#profile`,
              name: `About ${site.name}`,
              description: site.aboutPage.description,
              url: aboutUrl,
              mainEntity: { "@id": `${site.url}/#person` },
            },
            {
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
            },
          ],
        }}
      />

      <main
        id="main-content"
        data-lenis-prevent
        class="about-workspace fixed inset-0 z-0 flex w-full flex-col overflow-hidden overscroll-none px-4 pt-[4.75rem] pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6"
      >
        {/* Consolidated full-width Linux window (max-w-7xl, ends cleanly above the taskbar; inner body scrolls) */}
        <article
          aria-labelledby="about-heading"
          class="about-window is-active about-window-enter mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col overflow-hidden"
        >
          {/* Quiet Linux window title bar */}
          <div class="about-window-title flex shrink-0 items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
            <div class="flex min-w-0 items-center gap-2.5 font-mono text-[0.8125rem] tracking-[0.06em] text-black/75 dark:text-white/75">
              <span
                aria-hidden="true"
                class="inline-block h-1.5 w-1.5 shrink-0 bg-current opacity-65"
              />
              <span class="truncate">about</span>
            </div>
            <div
              aria-hidden="true"
              class="flex shrink-0 items-center gap-2.5 text-black/40 dark:text-white/40"
            >
              <span class="block h-px w-2.5 bg-current" />
              <span class="block h-2.5 w-2.5 border border-current" />
              <ActionIcon name="close" size={12} strokeWidth={1.75} />
            </div>
          </div>

          <div
            ref={windowBodyRef}
            data-lenis-prevent
            tabindex={0}
            aria-label="About window content"
            class="about-window-body min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y select-text focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
          >
            <div class="flex flex-col gap-10 p-6 sm:gap-12 sm:p-8 lg:p-10">
            {/* Consolidated Bio */}
            <section
              aria-label={`About ${site.name}`}
              class="flex flex-col-reverse items-start gap-6 sm:flex-row sm:items-center sm:gap-10 lg:gap-12"
            >
              <img
                class="about-pfp aspect-square w-40 shrink-0 object-cover object-top ring-1 ring-black/15 dark:ring-white/15 sm:w-48 lg:w-56"
                src="https://cdn.mikeangelo.art/MA_Headshot_FINAL_BLUR.png"
                alt={`${site.name} standing in front of a brick wall`}
                width="256"
                height="256"
                decoding="async"
                fetchpriority="high"
              />
              <div class="flex min-w-0 flex-1 flex-col gap-3">
                <h1
                  id="about-heading"
                  class="type-title text-black dark:text-white wrap-anywhere"
                >
                  {site.name}{" "}
                  <span class="font-sans text-sm font-normal tracking-normal text-black/55 dark:text-white/55 sm:text-base">
                    ({site.legalName})
                  </span>
                </h1>
                <p class="inline-flex w-fit items-center gap-2 border border-black/15 bg-black/[0.03] px-2.5 py-1 text-xs leading-snug font-medium text-black/75 dark:border-white/15 dark:bg-white/[0.04] dark:text-white/80">
                  <span
                    aria-hidden="true"
                    class="h-1.5 w-1.5 shrink-0 bg-current opacity-70"
                  />
                  <span>{site.role}</span>
                </p>
                <div class="mt-1 flex flex-col gap-3 text-base leading-relaxed text-black/80 dark:text-white/80">
                  <p>
                    I use design and technology to solve hard problems
                    creatively across brand creative, engaging web experiences,
                    video and motion, and memorable social content. Moving
                    fluently between design and code lets me carry an idea from
                    early concept to finished work without losing the feel that
                    made it worth building.
                  </p>
                  <p>
                    Outside of client work, I like tinkering with AI systems and
                    software, from spatial workspaces to audio experiments. Away
                    from the screen, I’m usually out hiking, writing electric
                    guitar songs I immediately forget, or attempting to
                    skateboard. Open to full-time Creative Technologist, Art
                    Director, or Interactive Design roles across NYC, NJ, and
                    Remote.
                  </p>
                </div>
              </div>
            </section>

            {/* Basic Resume Details */}
            <section
              aria-labelledby="about-resume-heading"
              class="flex flex-col gap-8 border-t border-black/15 pt-8 dark:border-white/15 sm:gap-10 sm:pt-10"
            >
              <div
                data-reveal="section"
                class="flex flex-wrap items-center justify-between gap-4"
              >
                <h2
                  id="about-resume-heading"
                  class="type-heading inline-flex items-center justify-center bg-black px-3.5 py-1.5 text-white dark:bg-white dark:text-black sm:px-4 sm:py-2"
                >
                  Resume
                </h2>
                <div class="flex flex-wrap items-center gap-2">
                  <a
                    href={`mailto:${site.email}`}
                    aria-label={`Email ${site.name} (${site.email})`}
                    title={site.email}
                    class={socialIconClass}
                  >
                    <ActionIcon name="mail" size={18} strokeWidth={1.6} />
                  </a>
                  <a
                    href={site.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="View Mike Angelo's LinkedIn profile (opens in a new tab)"
                    title="LinkedIn"
                    class={socialIconClass}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="-1.5 -1.5 27 27"
                      width="18"
                      height="18"
                      fill="currentColor"
                      class="inline-block shrink-0"
                    >
                      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286ZM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065Zm1.782 13.019H3.555V9h3.564v11.452ZM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003Z" />
                    </svg>
                  </a>
                  <a
                    href={site.github}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="View Mike Angelo's GitHub profile (opens in a new tab)"
                    title="GitHub"
                    class={socialIconClass}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      width="18"
                      height="18"
                      fill="currentColor"
                      class="inline-block shrink-0"
                    >
                      <path d="M12 1C5.923 1 1 5.923 1 12c0 4.867 3.149 8.979 7.521 10.436.55.096.756-.233.756-.522 0-.262-.013-1.128-.013-2.049-2.764.509-3.479-.674-3.699-1.292-.124-.317-.66-1.293-1.127-1.554-.385-.207-.936-.715-.014-.729.866-.014 1.485.797 1.691 1.128.99 1.663 2.571 1.196 3.204.907.096-.715.385-1.196.701-1.471-2.448-.275-5.005-1.224-5.005-5.432 0-1.196.426-2.186 1.128-2.956-.111-.275-.496-1.402.11-2.915 0 0 .921-.288 3.024 1.128a10.193 10.193 0 0 1 2.75-.371c.936 0 1.871.123 2.75.371 2.104-1.43 3.025-1.128 3.025-1.128.605 1.513.221 2.64.111 2.915.701.77 1.127 1.747 1.127 2.956 0 4.222-2.571 5.157-5.019 5.432.399.344.743 1.004.743 2.035 0 1.471-.014 2.654-.014 3.025 0 .289.206.632.756.522C19.851 20.979 23 16.854 23 12c0-6.077-4.922-11-11-11Z" />
                    </svg>
                  </a>
                  <a
                    href={site.resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex h-11 items-center gap-2 border border-black bg-transparent px-5 text-sm font-medium uppercase tracking-[0.08em] text-black transition-colors duration-200 hover:bg-black hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 dark:border-white dark:text-white dark:hover:bg-white dark:hover:text-black"
                  >
                    <span>Resume PDF</span>
                    <ActionIcon name="download" size={15} />
                  </a>
                </div>
              </div>

              {/* Experience */}
              <div class="flex flex-col gap-4">
                <h3 class="type-label text-black/60 dark:text-white/60">
                  Experience
                </h3>
                <ol class="flex flex-col gap-5">
                  <For each={site.aboutPage.experience}>
                    {(entry) => (
                      <li
                        data-reveal="section"
                        class="border-l border-black/20 pl-4 dark:border-white/20"
                      >
                        <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                          <div class="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                            <h4 class="type-card-title text-black dark:text-white">
                              {entry.company}
                            </h4>
                            <span class="text-sm font-medium text-black/75 dark:text-white/80">
                              {entry.role}
                            </span>
                          </div>
                          <span class="font-mono text-[0.8125rem] text-black/60 dark:text-white/60">
                            {entry.period} · {entry.location}
                          </span>
                        </div>
                        <p class="mt-1.5 max-w-[82ch] text-sm leading-relaxed text-black/75 dark:text-white/75">
                          {entry.summary}
                        </p>
                      </li>
                    )}
                  </For>
                </ol>
              </div>

              {/* Education & Skills */}
              <div class="grid grid-cols-1 gap-8 border-t border-black/10 pt-8 dark:border-white/10 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-10">
                <div data-reveal="section" class="flex flex-col gap-3">
                  <h3 class="type-label text-black/60 dark:text-white/60">
                    Education
                  </h3>
                  <div class="border-l border-black/20 pl-4 dark:border-white/20">
                    <div class="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 class="type-card-title text-black dark:text-white">
                        {site.aboutPage.education.school}
                      </h4>
                      <span class="font-mono text-[0.8125rem] text-black/60 dark:text-white/60">
                        {site.aboutPage.education.year}
                      </span>
                    </div>
                    <p class="mt-1 text-sm text-black/80 dark:text-white/80">
                      {site.aboutPage.education.degree}
                      <span aria-hidden="true"> · </span>
                      {site.aboutPage.education.honors}
                    </p>
                    <p class="mt-0.5 text-xs text-black/60 dark:text-white/60">
                      {site.aboutPage.education.college}
                    </p>
                  </div>
                </div>

                <div data-reveal="section" class="flex flex-col gap-3">
                  <h3 class="type-label text-black/60 dark:text-white/60">
                    Capabilities
                  </h3>
                  <div class="flex flex-col gap-3">
                    <For each={site.aboutPage.skills}>
                      {(skillGroup) => (
                        <div class="flex flex-col gap-0.5">
                          <h4 class="text-xs font-semibold uppercase tracking-[0.08em] text-black/85 dark:text-white/85">
                            {skillGroup.group}
                          </h4>
                          <p class="text-xs leading-relaxed text-black/70 dark:text-white/70">
                            {skillGroup.items.join(" · ")}
                          </p>
                        </div>
                      )}
                    </For>
                  </div>
                </div>
              </div>
            </section>
            </div>
          </div>
        </article>

        {/* Visual App Stack Taskbar */}
        <aside
          aria-label="App stack"
          class="mt-3 flex shrink-0 justify-center"
        >
          <div class="about-panel-bar flex max-w-full items-center p-1.5">
            <ul
              class="flex items-center gap-1.5 overflow-x-auto touch-pan-x sm:overflow-visible"
              style={{ "scrollbar-width": "none" }}
            >
              <For each={APP_STACK}>
                {(tool) => (
                  <li
                    title={tool.name}
                    class="group relative h-9 w-9 shrink-0 transition-transform duration-200 hover:-translate-y-0.5 sm:h-10 sm:w-10"
                  >
                    <div
                      class="about-app-icon relative flex h-full w-full items-center justify-center overflow-hidden border p-1"
                      style={{
                        "background-color":
                          tool.kind === "adobe" ? tool.baseBg : tool.bg,
                        "border-color": tool.border,
                        isolation: "isolate",
                      }}
                    >
                      <OfficialAppIcon item={tool} />
                    </div>
                    <span
                      aria-hidden="true"
                      class="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 hidden -translate-x-1/2 whitespace-nowrap border border-black/15 bg-white px-2 py-0.5 font-mono text-[0.6875rem] tracking-[0.06em] text-black opacity-0 transition-opacity duration-150 group-hover:opacity-100 dark:border-white/15 dark:bg-black dark:text-white sm:block"
                    >
                      {tool.name}
                    </span>
                  </li>
                )}
              </For>
            </ul>
          </div>
        </aside>
      </main>
    </>
  );
}
