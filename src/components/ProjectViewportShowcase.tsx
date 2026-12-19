import { For, onSettled, Show } from "solid-js";
import DotMatrixArrow from "~/components/DotMatrixArrow";
import MediaCluster from "~/components/MediaCluster";
import type { PortfolioCollection } from "~/types";

type DepthPlane = "back" | "mid" | "front";

interface ShowcaseAsset {
  key: string;
  src: string;
  type: "image" | "video";
  alt: string;
  width?: number;
  height?: number;
  poster?: string;
  objectPosition?: "top" | "center";
}

interface SlotPlacement {
  /** Mobile (< md) + Tablet (md..lg) layout classes inside the 2-col / 6-col responsive grid. */
  responsiveClass: string;
  /** Desktop (xl >= 1280px) placement inside the 12x12 full-viewport spatial collage. */
  desktopClass: string;
  plane: DepthPlane;
  /** Subtle xl+ spatial offset so foreground frames float over quiet background edges. */
  depthOffsetClass?: string;
}

interface ProjectLayoutSpec {
  copyDesktopClass: string;
  copyAlignClass?: string;
  slots: SlotPlacement[];
}

const TOP_ANCHORED_PATTERNS = [
  "loopwell-6",
  "loopwell-mobile-1",
  "ba-landing",
  "bb-email",
  "bb-goe-brand",
  "cyber-infocus",
  "edgar/mobile-hero",
];

function inferObjectPosition(src: string): "top" | "center" {
  const lower = src.toLowerCase();
  return TOP_ANCHORED_PATTERNS.some((token) => lower.includes(token))
    ? "top"
    : "center";
}

const HOMEPAGE_HERO_OVERRIDES: Record<string, ShowcaseAsset> = {
  "loopwell-the-space-for-well-being": {
    key: "loopwell-the-space-for-well-being-wheel-ui",
    src: "/case-studies/loopwell/wheel-ui.webp",
    type: "image",
    alt: "Interactive six-pillar Loopwell well-being wheel showing be well, move well, eat well, live well, work well, and think well",
    width: 1280,
    height: 720,
    objectPosition: "center",
  },
  "benzel-busch-mercedes-benz-marketing": {
    key: "benzel-busch-mercedes-benz-marketing-cla-social",
    src: "/case-studies/benzel-busch/cla-social.mp4",
    type: "video",
    alt: "Kinetic paid social video for the Mercedes-Benz CLA 250 reading 'Elevate Every Drive'",
    width: 900,
    height: 900,
    poster: "/case-studies/benzel-busch/cla-social-poster.webp",
    objectPosition: "center",
  },
  "bahlsen-drone-drop-pop-up": {
    key: "bahlsen-drone-drop-pop-up-drone-1",
    src: "https://cdn.mikeangelo.art/bahlsen-drone-drop-pop-up/keypoint-media/drone-1.png",
    type: "image",
    alt: "Drone hovering over a Montclair, NJ street carrying a Bahlsen Leibniz package",
    width: 1676,
    height: 939,
    objectPosition: "center",
  },
};

function collectShowcaseAssets(
  project: PortfolioCollection,
  maxItems: number,
): ShowcaseAsset[] {
  const assets: ShowcaseAsset[] = [];
  const seen = new Set<string>();

  const heroOverride = HOMEPAGE_HERO_OVERRIDES[project.slug];
  if (heroOverride) {
    seen.add(heroOverride.src);
    assets.push(heroOverride);
  } else if (project.cover) {
    seen.add(project.cover);
    assets.push({
      key: `${project.slug}-cover`,
      src: project.cover,
      type: "image",
      alt: project.coverAlt || project.title,
      width: project.coverWidth,
      height: project.coverHeight,
      objectPosition: "center",
    });
  }

  for (const media of project.featuredMedia ?? []) {
    if (assets.length >= maxItems) break;
    if (!media.width || !media.height) continue;
    if (!media.url || seen.has(media.url)) continue;
    seen.add(media.url);
    assets.push({
      key: `${project.slug}-${media.id}`,
      src: media.url,
      type: media.type === "video" ? "video" : "image",
      alt: media.altText || project.title,
      width: media.width,
      height: media.height,
      poster: media.poster,
      objectPosition: inferObjectPosition(media.url),
    });
  }

  return assets;
}

const PLANE_Z_CLASS: Record<DepthPlane, string> = {
  back: "z-10 depth-plane--back",
  mid: "z-20 depth-plane--mid",
  front: "z-30 depth-plane--front",
};

/**
 * Responsive 3-tier editorial spreads:
 * - Mobile (< 768px): 2-column balanced varied-scale gallery below header
 * - Tablet (768px–1279px): 6-column varied-scale gallery below wide header (zero CTA occlusion)
 * - Desktop (xl >= 1280px): full-viewport 12x12 spatial collage with 3-plane depth & parallax
 */
const SLUG_LAYOUTS: Record<string, ProjectLayoutSpec> = {
  // Loopwell: wheel-ui (1.78 static), logo-animation (1.25 video), loopwell-6 (1.78 video), loopwell-2 (1.50 static), loopwell-1 (1.78 static)
  "loopwell-the-space-for-well-being": {
    copyDesktopClass: "xl:col-start-1 xl:col-span-4 xl:row-start-7 xl:row-span-6",
    copyAlignClass: "xl:justify-end",
    slots: [
      {
        responsiveClass:
          "order-1 col-span-2 aspect-16/9 md:order-1 md:col-span-3 md:aspect-16/9 xl:order-none",
        desktopClass: "xl:col-start-1 xl:col-span-5 xl:row-start-1 xl:row-span-5",
        plane: "back",
      },
      {
        responsiveClass:
          "order-2 col-span-1 aspect-4/3 md:order-3 md:col-span-2 md:aspect-auto md:h-full xl:order-none",
        desktopClass: "xl:col-start-6 xl:col-span-3 xl:row-start-2 xl:row-span-5",
        plane: "front",
        depthOffsetClass: "xl:-ml-8",
      },
      {
        // Full 16:9 width on mobile & tablet so desktop Events calendar header never crops
        responsiveClass:
          "order-4 col-span-2 aspect-16/9 md:order-4 md:col-span-4 md:aspect-16/9 xl:order-none",
        desktopClass: "xl:col-start-5 xl:col-span-4 xl:row-start-8 xl:row-span-4",
        plane: "mid",
      },
      {
        responsiveClass:
          "order-3 col-span-1 aspect-4/3 md:order-2 md:col-span-3 md:aspect-16/9 xl:order-none",
        desktopClass: "xl:col-start-9 xl:col-span-4 xl:row-start-1 xl:row-span-6",
        plane: "back",
      },
      {
        responsiveClass:
          "order-5 col-span-2 aspect-16/9 md:order-5 md:col-span-6 md:aspect-[21/9] xl:order-none",
        desktopClass: "xl:col-start-9 xl:col-span-4 xl:row-start-8 xl:row-span-4",
        plane: "front",
      },
    ],
  },

  // Bahlsen: drone-1 (1.78), ba-retargeting (1.00), drone HTML shop (1.78), ba-landing (1.30)
  "bahlsen-drone-drop-pop-up": {
    copyDesktopClass: "xl:col-start-1 xl:col-span-4 xl:row-start-1 xl:row-span-6",
    copyAlignClass: "xl:justify-start",
    slots: [
      {
        responsiveClass:
          "order-1 col-span-2 aspect-16/9 md:col-span-4 md:aspect-16/9 xl:order-none",
        desktopClass: "xl:col-start-5 xl:col-span-5 xl:row-start-1 xl:row-span-6",
        plane: "back",
      },
      {
        responsiveClass:
          "order-2 col-span-1 aspect-square md:col-span-2 md:aspect-auto md:h-full xl:order-none",
        desktopClass: "xl:col-start-10 xl:col-span-3 xl:row-start-2 xl:row-span-6",
        plane: "front",
        depthOffsetClass: "xl:-ml-14",
      },
      {
        // Keep full 16:9 width on mobile & tablet so HTML5 banner headline never crops horizontally
        responsiveClass:
          "order-4 col-span-2 aspect-16/9 md:order-4 md:col-span-4 md:aspect-16/9 xl:order-none",
        desktopClass: "xl:col-start-6 xl:col-span-5 xl:row-start-8 xl:row-span-5",
        plane: "front",
        depthOffsetClass: "xl:-mt-6",
      },
      {
        responsiveClass:
          "order-3 col-span-1 aspect-square md:order-3 md:col-span-2 md:aspect-auto md:h-full xl:order-none",
        desktopClass: "xl:col-start-1 xl:col-span-4 xl:row-start-7 xl:row-span-6",
        plane: "mid",
      },
    ],
  },

  // Benzel-Busch: cla-social (1.00 video), g70-banner (0.50 tall video), ev-studio-shoot (1.60 static), garage-doors (1.26 static)
  "benzel-busch-mercedes-benz-marketing": {
    copyDesktopClass: "xl:col-start-5 xl:col-span-5 xl:row-start-1 xl:row-span-6",
    copyAlignClass: "xl:justify-start",
    slots: [
      {
        responsiveClass:
          "order-1 col-span-2 aspect-square max-w-md mx-auto w-full md:order-1 md:max-w-none md:col-span-4 md:aspect-16/9 xl:order-none",
        desktopClass: "xl:col-start-1 xl:col-span-4 xl:row-start-1 xl:row-span-7",
        plane: "back",
      },
      {
        // Native 540x1080 (1:2) Genesis G70 hyper-speed banner: tall right anchor matching 1:2 cleanly on tablet & desktop
        responsiveClass:
          "order-4 col-span-2 aspect-9/16 max-w-xs mx-auto w-full md:order-2 md:col-span-2 md:row-span-2 md:max-w-none md:aspect-auto md:h-full xl:order-none",
        desktopClass: "xl:col-start-10 xl:col-span-3 xl:row-start-1 xl:row-span-11",
        plane: "front",
      },
      {
        responsiveClass:
          "order-2 col-span-1 aspect-4/3 md:order-3 md:col-span-2 md:aspect-4/3 xl:order-none",
        desktopClass: "xl:col-start-1 xl:col-span-5 xl:row-start-8 xl:row-span-5",
        plane: "mid",
      },
      {
        responsiveClass:
          "order-3 col-span-1 aspect-4/3 md:order-4 md:col-span-2 md:aspect-4/3 xl:order-none",
        desktopClass: "xl:col-start-6 xl:col-span-4 xl:row-start-7 xl:row-span-5",
        plane: "front",
      },
    ],
  },

  // Chubb: cover (1.78 static), rec-motion-loop (1.78 video), tracking (1.72 static), infrared (1.78 static), cyber infocus spread (1.53 static)
  "chubb-risk-engineering-center": {
    copyDesktopClass: "xl:col-start-9 xl:col-span-4 xl:row-start-1 xl:row-span-6",
    copyAlignClass: "xl:justify-start",
    slots: [
      {
        responsiveClass:
          "order-1 col-span-2 aspect-16/9 md:col-span-4 md:aspect-16/9 xl:order-none",
        desktopClass: "xl:col-start-1 xl:col-span-5 xl:row-start-1 xl:row-span-6",
        plane: "back",
      },
      {
        responsiveClass:
          "order-2 col-span-1 aspect-16/10 md:order-3 md:col-span-2 md:aspect-16/10 xl:order-none",
        desktopClass: "xl:col-start-1 xl:col-span-4 xl:row-start-7 xl:row-span-4",
        plane: "back",
      },
      {
        responsiveClass:
          "order-3 col-span-1 aspect-16/10 md:order-4 md:col-span-2 md:aspect-16/10 xl:order-none",
        desktopClass: "xl:col-start-5 xl:col-span-4 xl:row-start-8 xl:row-span-4",
        plane: "front",
      },
      {
        responsiveClass:
          "order-4 col-span-1 aspect-4/3 md:order-2 md:col-span-2 md:aspect-auto md:h-full xl:order-none",
        desktopClass: "xl:col-start-6 xl:col-span-3 xl:row-start-2 xl:row-span-4",
        plane: "front",
        depthOffsetClass: "xl:-ml-14 xl:mt-4",
      },
      {
        responsiveClass:
          "order-5 col-span-1 aspect-4/3 md:order-5 md:col-span-2 md:aspect-16/10 xl:order-none",
        desktopClass: "xl:col-start-9 xl:col-span-4 xl:row-start-7 xl:row-span-5",
        plane: "mid",
      },
    ],
  },

  // Edgar: cover hero (1.57 static), mobile-hero (0.44 tall vertical), featured-build (1.57 dual-device), integrations (1.96 vibrant cards)
  "edgar-studio": {
    copyDesktopClass: "xl:col-start-1 xl:col-span-4 xl:row-start-1 xl:row-span-6",
    copyAlignClass: "xl:justify-start",
    slots: [
      {
        responsiveClass:
          "order-1 col-span-2 aspect-16/10 md:order-1 md:col-span-4 md:aspect-16/10 xl:order-none",
        desktopClass: "xl:col-start-5 xl:col-span-5 xl:row-start-1 xl:row-span-6",
        plane: "back",
      },
      {
        // Vertical 454x1024 mobile hero showcase anchoring the tall right column on tablet & desktop
        responsiveClass:
          "order-4 col-span-2 aspect-9/16 max-w-[16rem] mx-auto w-full md:order-2 md:col-span-2 md:row-span-2 md:max-w-none md:aspect-auto md:h-full xl:order-none",
        desktopClass: "xl:col-start-10 xl:col-span-3 xl:row-start-1 xl:row-span-11",
        plane: "front",
      },
      {
        responsiveClass:
          "order-2 col-span-2 aspect-16/10 md:order-3 md:col-span-4 md:aspect-16/10 xl:order-none",
        desktopClass: "xl:col-start-1 xl:col-span-4 xl:row-start-7 xl:row-span-5",
        plane: "mid",
      },
      {
        responsiveClass:
          "order-3 col-span-2 aspect-16/9 md:order-4 md:col-span-6 md:aspect-[21/9] xl:order-none",
        desktopClass: "xl:col-start-5 xl:col-span-5 xl:row-start-8 xl:row-span-5",
        plane: "front",
        depthOffsetClass: "xl:-mt-4",
      },
    ],
  },
};

const FALLBACK_LAYOUT: ProjectLayoutSpec = {
  copyDesktopClass: "xl:col-start-1 xl:col-span-4 xl:row-start-1 xl:row-span-6",
  copyAlignClass: "xl:justify-start",
  slots: [
    {
      responsiveClass: "col-span-2 aspect-16/10 md:col-span-4 md:aspect-16/10",
      desktopClass: "xl:col-start-5 xl:col-span-5 xl:row-start-1 xl:row-span-7",
      plane: "back",
    },
    {
      responsiveClass: "col-span-1 aspect-4/3 md:col-span-2 md:aspect-auto md:h-full",
      desktopClass: "xl:col-start-10 xl:col-span-3 xl:row-start-2 xl:row-span-6",
      plane: "front",
      depthOffsetClass: "xl:-ml-12",
    },
    {
      responsiveClass: "col-span-1 aspect-4/3 md:col-span-2 md:aspect-4/3",
      desktopClass: "xl:col-start-1 xl:col-span-4 xl:row-start-7 xl:row-span-6",
      plane: "mid",
    },
    {
      responsiveClass: "col-span-2 aspect-16/9 md:col-span-4 md:aspect-16/9",
      desktopClass: "xl:col-start-5 xl:col-span-6 xl:row-start-8 xl:row-span-5",
      plane: "front",
      depthOffsetClass: "xl:-mt-6",
    },
  ],
};

export interface ProjectViewportShowcaseProps {
  project: PortfolioCollection;
  index: number;
  description: string;
  autoplay: boolean;
}

export default function ProjectViewportShowcase(
  props: ProjectViewportShowcaseProps,
) {
  let stageRef!: HTMLDivElement;

  const layout = () => SLUG_LAYOUTS[props.project.slug] ?? FALLBACK_LAYOUT;
  const assets = () =>
    collectShowcaseAssets(props.project, layout().slots.length);

  onSettled(() => {
    if (!stageRef || typeof window === "undefined") return;
    const desktopParallax = window.matchMedia(
      "(min-width: 1280px) and (hover: hover) and (prefers-reduced-motion: no-preference)",
    );

    let inView = false;
    let rafId = 0;
    let lastProgress = Number.NaN;

    const syncDepth = () => {
      rafId = 0;
      if (!desktopParallax.matches) {
        if (lastProgress !== 0) {
          lastProgress = 0;
          stageRef.style.setProperty("--depth-progress", "0");
        }
        return;
      }
      if (!inView) return;
      const rect = stageRef.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const stageCenter = rect.top + rect.height * 0.5;
      const raw = (vh * 0.5 - stageCenter) / Math.max(1, vh * 0.65);
      const clamped = Math.max(-1, Math.min(1, raw));
      if (Math.abs(clamped - lastProgress) < 0.004) return;
      lastProgress = clamped;
      stageRef.style.setProperty("--depth-progress", clamped.toFixed(3));
    };

    const scheduleDepth = () => {
      if (!rafId) rafId = requestAnimationFrame(syncDepth);
    };

    const observer =
      "IntersectionObserver" in window
        ? new IntersectionObserver(
            (entries) => {
              inView = entries.some((entry) => entry.isIntersecting);
              if (inView) scheduleDepth();
            },
            { rootMargin: "200px 0px" },
          )
        : undefined;

    if (observer) observer.observe(stageRef);
    else inView = true;

    window.addEventListener("scroll", scheduleDepth, { passive: true });
    window.addEventListener("resize", scheduleDepth, { passive: true });
    desktopParallax.addEventListener("change", scheduleDepth);
    scheduleDepth();

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("scroll", scheduleDepth);
      window.removeEventListener("resize", scheduleDepth);
      desktopParallax.removeEventListener("change", scheduleDepth);
    };
  });

  return (
    <article class="group/project flex w-full flex-col justify-center py-14 last:pb-0 sm:py-20 sm:last:pb-0 xl:min-h-[calc(100svh-4rem)] xl:pt-24 xl:pb-16 xl:last:min-h-0 xl:last:pb-0">
      <div
        ref={stageRef}
        class="grid w-full grid-cols-2 gap-4 sm:gap-5 md:grid-cols-6 md:gap-6 xl:h-[clamp(42rem,calc(100svh-8.5rem),50rem)] xl:grid-cols-12 xl:grid-rows-12 xl:gap-8"
        style={{ "--depth-progress": "0" }}
      >
        {/* Editorial copy cell: full-width airy header on mobile/tablet, integrated open cell on xl+ desktop */}
        <div
          data-reveal="work-card"
          class={`relative z-20 col-span-2 mb-5 flex flex-col justify-between gap-5 px-1 py-3 sm:py-4 md:col-span-6 md:mb-4 md:flex-row md:items-end md:gap-8 md:px-2 xl:mb-0 xl:flex-col xl:items-stretch xl:gap-4 xl:px-8 xl:py-5 ${layout().copyDesktopClass} ${layout().copyAlignClass ?? ""}`}
        >
          <div class="flex flex-col gap-2.5 md:max-w-2xl xl:max-w-none">
            <p class="type-label text-black/50 dark:text-white/50">
              {props.project.clientName}
            </p>

            <h3 class="type-heading text-black dark:text-white">
              <a
                href={`/projects/${props.project.slug}`}
                class="group inline-block focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <span class="eq-link eq-link--hover-only">
                  {props.project.title}
                </span>
              </a>
            </h3>

            <p class="max-w-[44ch] text-sm leading-relaxed text-black/75 dark:text-white/75 md:max-w-[54ch] xl:max-w-[40ch]">
              {props.description}
            </p>

            <Show when={props.project.caseStudy?.role}>
              <p class="mt-0.5 inline-flex w-fit items-center gap-2 border border-black/15 bg-black/[0.03] px-2.5 py-1 text-xs leading-snug font-medium text-black/75 dark:border-white/15 dark:bg-white/[0.04] dark:text-white/80">
                <span
                  aria-hidden="true"
                  class="h-1.5 w-1.5 shrink-0 bg-current opacity-70"
                />
                <span>{props.project.caseStudy?.role}</span>
              </p>
            </Show>
          </div>

          <div class="flex shrink-0 items-center">
            <a
              href={`/projects/${props.project.slug}`}
              aria-label={`View Project: ${props.project.title}`}
              class="group inline-flex min-h-11 items-center gap-3 text-sm font-medium uppercase tracking-[0.08em] text-black/80 transition-colors hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 dark:text-white/80 dark:hover:text-white sm:text-base"
            >
              <span class="eq-link eq-link--hover-only">View Project</span>
              <DotMatrixArrow class="mb-1.5" />
            </a>
          </div>
        </div>

        {/* Multi-scale layered project frames across back, mid, and front depth planes */}
        <For each={assets()}>
          {(asset, assetIndex) => {
            const slot = () =>
              layout().slots[assetIndex()] ??
              layout().slots[layout().slots.length - 1];

            return (
              <div
                class={`depth-plane min-h-0 min-w-0 ${slot().responsiveClass} xl:aspect-auto xl:h-full xl:w-full xl:max-w-none ${slot().desktopClass} ${PLANE_Z_CLASS[slot().plane]} ${slot().depthOffsetClass ?? ""}`}
              >
                <div data-reveal="work-card" class="h-full w-full">
                  <a
                    href={`/projects/${props.project.slug}`}
                    aria-label={`View ${props.project.title}: ${asset.alt}`}
                    class="depth-frame block h-full w-full overflow-hidden border bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-4 dark:bg-neutral-950 [&>picture]:block [&>picture]:h-full [&>picture]:w-full"
                  >
                    <MediaCluster
                      src={asset.src}
                      mediaType={asset.type}
                      alt={asset.alt}
                      width={asset.width}
                      height={asset.height}
                      poster={asset.poster}
                      autoplay={props.autoplay}
                      respectReducedMotion={false}
                      class={`block h-full w-full object-cover ${
                        asset.objectPosition === "top"
                          ? "object-top"
                          : "object-center"
                      }`}
                    />
                  </a>
                </div>
              </div>
            );
          }}
        </For>
      </div>
    </article>
  );
}
