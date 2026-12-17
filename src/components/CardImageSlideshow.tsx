import { A } from "@solidjs/router";
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
} from "solid-js";
import ActionIcon from "~/components/ActionIcon";
import { Picture } from "~/components/Picture";
import type { PortfolioCollection } from "~/types";

export interface CardSlideImage {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  objectPosition?: "top" | "center";
  fit?: "cover" | "contain";
}

interface KeyedSlide {
  key: string;
  slide: CardSlideImage;
  isFirst: boolean;
}

const SLIDE_INTERVAL_MS = 4200;
const TRANSITION_MS = 700;
const WHEEL_COOLDOWN_MS = 450;

/**
 * Extracts up to `maxSlides` unique card images from a case study's cover and
 * featuredMedia (preferring landscape/square frames so wide cards stay cleanly framed).
 */
export function buildProjectCardSlides(
  project: PortfolioCollection,
  options?: { topAnchored?: boolean; maxSlides?: number },
): CardSlideImage[] {
  const maxSlides = options?.maxSlides ?? 4;
  const topAnchored = !!options?.topAnchored;
  const seen = new Set<string>();
  const landscape: CardSlideImage[] = [];
  const portraitFallback: CardSlideImage[] = [];

  if (project.cover) {
    seen.add(project.cover);
    landscape.push({
      src: project.cover,
      alt: project.coverAlt || project.title,
      width: project.coverWidth,
      height: project.coverHeight,
      objectPosition: topAnchored ? "top" : "center",
      fit: "cover",
    });
  }

  for (const media of project.featuredMedia ?? []) {
    const src = media.type === "image" ? media.url : media.poster;
    if (!src || seen.has(src)) continue;
    seen.add(src);

    const isPortrait =
      !!media.width && !!media.height && media.width / media.height < 0.95;

    const slide: CardSlideImage = {
      src,
      alt: media.altText || project.title,
      width: media.width,
      height: media.height,
      objectPosition: topAnchored ? "top" : "center",
      fit: isPortrait ? "contain" : "cover",
    };

    if (isPortrait) {
      portraitFallback.push(slide);
    } else {
      landscape.push(slide);
    }
  }

  const combined =
    landscape.length >= 2
      ? landscape
      : [...landscape, ...portraitFallback];

  return combined.slice(0, maxSlides);
}

/**
 * Smooth, viewport-aware horizontal card image slideshow with manual controls.
 *
 * - Auto-advances continuously with a distinct tail-clone object so wrapping
 *   N-1 -> 0 glides forward seamlessly without SolidJS <For> reference collisions
 * - Supports manual navigation via prev/next arrows, clickable slide tabs,
 *   touch swipes, and horizontal trackpad/wheel gestures
 * - Pauses automatically when offscreen, hovering/focusing the slideshow stage,
 *   tab-hidden, or when `prefers-reduced-motion: reduce` is active
 * - Keeps buttons outside any `<a>` by rendering an optional sibling link layer
 *   for clicking the slide image directly (valid accessible HTML)
 */
export default function CardImageSlideshow(props: {
  slides: CardSlideImage[];
  label?: string;
  href?: string;
  staggerIndex?: number;
  eagerFirst?: boolean;
  fetchPriorityFirst?: "high" | "low" | "auto";
  intervalMs?: number;
}) {
  let rootRef!: HTMLDivElement;
  const [trackIndex, setTrackIndex] = createSignal(0);
  const [instant, setInstant] = createSignal(false);
  const [visible, setVisible] = createSignal(false);
  const [hasBeenVisible, setHasBeenVisible] = createSignal(false);
  const [paused, setPaused] = createSignal(false);
  const [manualTick, setManualTick] = createSignal(0);

  let suppressNextClick = false;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchTracking = false;
  let lastWheelNavTime = 0;

  // Stabilize slides list so parent re-reads don't recreate keyed DOM nodes
  const stableSlides = createMemo<CardSlideImage[]>((prev) => {
    const next = props.slides;
    if (
      prev &&
      prev.length === next.length &&
      prev.every((item, i) => item.src === next[i]?.src)
    ) {
      return prev;
    }
    return next;
  });

  const count = () => stableSlides().length;
  const hasMultiple = () => count() > 1;

  // Build unique wrapper objects for <For> so slide 0 and its trailing wrap clone
  // never share the same JS object identity (which would corrupt <For> DOM order).
  const renderedSlides = createMemo<KeyedSlide[]>(() => {
    const list = stableSlides();
    if (list.length === 0) return [];
    if (list.length === 1 || !hasBeenVisible()) {
      return [{ key: `slide-0-${list[0].src}`, slide: list[0], isFirst: true }];
    }
    const items: KeyedSlide[] = list.map((slide, i) => ({
      key: `slide-${i}-${slide.src}`,
      slide,
      isFirst: i === 0,
    }));
    items.push({
      key: `clone-tail-${list[0].src}`,
      slide: list[0],
      isFirst: false,
    });
    return items;
  });

  const activeDot = () => {
    const total = count();
    if (total <= 1) return 0;
    return ((trackIndex() % total) + total) % total;
  };

  const goTo = (index: number) => {
    const total = count();
    if (total <= 1) return;
    setHasBeenVisible(true);
    setInstant(false);
    setTrackIndex(((index % total) + total) % total);
    setManualTick((n) => n + 1);
  };

  const goNext = () => {
    const total = count();
    if (total <= 1) return;
    setHasBeenVisible(true);
    setInstant(false);
    setTrackIndex((current) => {
      if (current >= total) return 1;
      return current + 1;
    });
    setManualTick((n) => n + 1);
  };

  const goPrev = () => {
    const total = count();
    if (total <= 1) return;
    setHasBeenVisible(true);
    setInstant(false);
    setTrackIndex((current) => {
      const normalized = ((current % total) + total) % total;
      return (normalized - 1 + total) % total;
    });
    setManualTick((n) => n + 1);
  };

  onMount(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const [reducedMotion, setReducedMotion] = createSignal(motionQuery.matches);
    const [docHidden, setDocHidden] = createSignal(document.hidden);

    const onMotionChange = () => {
      setReducedMotion(motionQuery.matches);
      if (motionQuery.matches) {
        setInstant(true);
        setTrackIndex(0);
      }
    };
    const onVisibilityChange = () => setDocHidden(document.hidden);

    motionQuery.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", onVisibilityChange);

    // Pause only when interacting directly with the slideshow stage (not the card text column)
    const onPause = () => setPaused(true);
    const onResume = () => setPaused(false);
    const onFocusOut = (event: FocusEvent) => {
      if (!rootRef.contains(event.relatedTarget as Node | null)) {
        setPaused(false);
      }
    };

    const onWheel = (event: WheelEvent) => {
      if (!hasMultiple()) return;
      const absX = Math.abs(event.deltaX);
      const absY = Math.abs(event.deltaY);
      if (absX < 20 || absX <= absY * 1.15) return;
      event.preventDefault();
      const now = performance.now();
      if (now - lastWheelNavTime < WHEEL_COOLDOWN_MS) return;
      lastWheelNavTime = now;
      if (event.deltaX > 0) goNext();
      else goPrev();
    };

    const onTouchStart = (event: TouchEvent) => {
      if (!hasMultiple() || event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
      touchTracking = true;
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (!touchTracking || !hasMultiple()) return;
      touchTracking = false;
      const touch = event.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        suppressNextClick = true;
        window.setTimeout(() => {
          suppressNextClick = false;
        }, 350);
        if (dx < 0) goNext();
        else goPrev();
      }
    };

    const onTouchCancel = () => {
      touchTracking = false;
    };

    rootRef.addEventListener("pointerenter", onPause);
    rootRef.addEventListener("pointerleave", onResume);
    rootRef.addEventListener("focusin", onPause);
    rootRef.addEventListener("focusout", onFocusOut);
    rootRef.addEventListener("wheel", onWheel, { passive: false });
    rootRef.addEventListener("touchstart", onTouchStart, { passive: true });
    rootRef.addEventListener("touchend", onTouchEnd, { passive: true });
    rootRef.addEventListener("touchcancel", onTouchCancel, { passive: true });

    let preloadObserver: IntersectionObserver | undefined;
    let visibilityObserver: IntersectionObserver | undefined;

    if ("IntersectionObserver" in window) {
      // Mount remaining slides slightly before the card enters the viewport
      preloadObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setHasBeenVisible(true);
            preloadObserver?.disconnect();
          }
        },
        { rootMargin: "200px 0px", threshold: 0.01 },
      );
      preloadObserver.observe(rootRef);

      // Drive auto-scroll whenever at least 15% of the slideshow stage is visible
      visibilityObserver = new IntersectionObserver(
        (entries) => {
          const intersecting = entries.some((entry) => entry.isIntersecting);
          setVisible(intersecting);
          if (intersecting) setHasBeenVisible(true);
        },
        { threshold: 0.15 },
      );
      visibilityObserver.observe(rootRef);
    } else {
      setVisible(true);
      setHasBeenVisible(true);
    }

    let firstAdvanceDone = false;
    let resetTimer: number | undefined;

    // Dedicated effect for seamless clone-to-0 snap so pause/visibility toggles
    // never leave trackIndex stranded on the tail clone.
    createEffect(() => {
      const total = count();
      const idx = trackIndex();
      if (total > 1 && idx === total) {
        resetTimer = window.setTimeout(() => {
          resetTimer = undefined;
          setInstant(true);
          setTrackIndex(0);
        }, TRANSITION_MS + 40);
        onCleanup(() => {
          if (resetTimer !== undefined) {
            window.clearTimeout(resetTimer);
            resetTimer = undefined;
          }
        });
      }
    });

    // Auto-advance timer effect
    createEffect(() => {
      const total = count();
      const idx = trackIndex();
      // Restart timer cadence whenever the user manually changes slides
      void manualTick();

      if (
        total <= 1 ||
        idx === total ||
        !visible() ||
        paused() ||
        reducedMotion() ||
        docHidden()
      ) {
        return;
      }

      const baseInterval = props.intervalMs ?? SLIDE_INTERVAL_MS;
      const stagger = ((props.staggerIndex ?? 0) % 4) * 750;
      const delay = firstAdvanceDone
        ? baseInterval
        : Math.max(1800, 1900 + stagger);

      const timer = window.setTimeout(() => {
        firstAdvanceDone = true;
        setInstant(false);
        setTrackIndex((current) => {
          if (current >= total) return 0;
          return current + 1;
        });
      }, delay);

      onCleanup(() => window.clearTimeout(timer));
    });

    onCleanup(() => {
      if (resetTimer !== undefined) window.clearTimeout(resetTimer);
      preloadObserver?.disconnect();
      visibilityObserver?.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      rootRef.removeEventListener("pointerenter", onPause);
      rootRef.removeEventListener("pointerleave", onResume);
      rootRef.removeEventListener("focusin", onPause);
      rootRef.removeEventListener("focusout", onFocusOut);
      rootRef.removeEventListener("wheel", onWheel);
      rootRef.removeEventListener("touchstart", onTouchStart);
      rootRef.removeEventListener("touchend", onTouchEnd);
      rootRef.removeEventListener("touchcancel", onTouchCancel);
    });
  });

  const labelText = () => props.label || "Project";

  return (
    <div
      ref={rootRef}
      data-lenis-prevent-horizontal
      role={hasMultiple() ? "region" : undefined}
      aria-roledescription={hasMultiple() ? "carousel" : undefined}
      aria-label={hasMultiple() ? `${labelText()} image slideshow` : undefined}
      class="group/stage relative h-full w-full overflow-hidden touch-pan-y"
    >
      <div
        class={`flex h-full w-full ${
          visible() && hasMultiple() ? "will-change-transform " : ""
        }${
          instant()
            ? "transition-none"
            : "transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
        }`}
        style={{ transform: `translate3d(-${trackIndex() * 100}%, 0, 0)` }}
      >
        <For each={renderedSlides()}>
          {(entry) => (
            <div class="relative h-full w-full shrink-0 overflow-hidden [&>picture]:absolute [&>picture]:inset-0 [&>picture]:block [&>picture]:h-full [&>picture]:w-full">
              <Picture
                src={entry.slide.src}
                alt={entry.isFirst ? entry.slide.alt : ""}
                width={entry.slide.width}
                height={entry.slide.height}
                loading={entry.isFirst && props.eagerFirst ? "eager" : "lazy"}
                fetchPriority={
                  entry.isFirst ? props.fetchPriorityFirst : undefined
                }
                class={`block h-full w-full ${
                  entry.slide.fit === "contain"
                    ? "bg-neutral-100 object-contain dark:bg-neutral-950"
                    : entry.slide.objectPosition === "top"
                      ? "object-cover object-top"
                      : "object-cover"
                }`}
              />
            </div>
          )}
        </For>
      </div>

      {/* Sibling navigation link covering the image frame (keeps control buttons outside <a>) */}
      <Show when={props.href}>
        {(href) => (
          <A
            href={href()}
            tabIndex={-1}
            aria-hidden="true"
            onClick={(event) => {
              if (suppressNextClick) {
                event.preventDefault();
                event.stopPropagation();
              }
            }}
            class="absolute inset-0 z-10 block"
          />
        )}
      </Show>

      {/* Manual slideshow controls: prev/next arrows + clickable micro-square tabs */}
      <Show when={hasMultiple()}>
        <button
          type="button"
          aria-label={`Previous ${labelText()} slide`}
          onClick={(event) => {
            event.stopPropagation();
            goPrev();
          }}
          class="absolute top-1/2 left-2.5 z-20 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center border border-white/25 bg-black/65 text-white/90 opacity-0 [@media(hover:none)]:opacity-90 backdrop-blur-xs transition-[opacity,background-color,border-color] duration-150 group-hover/stage:opacity-100 group-focus-within/stage:opacity-100 hover:border-white/75 hover:bg-black/90 hover:text-white focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <ActionIcon name="chevron-left" size={16} strokeWidth={1.8} />
        </button>

        <button
          type="button"
          aria-label={`Next ${labelText()} slide`}
          onClick={(event) => {
            event.stopPropagation();
            goNext();
          }}
          class="absolute top-1/2 right-2.5 z-20 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center border border-white/25 bg-black/65 text-white/90 opacity-0 [@media(hover:none)]:opacity-90 backdrop-blur-xs transition-[opacity,background-color,border-color] duration-150 group-hover/stage:opacity-100 group-focus-within/stage:opacity-100 hover:border-white/75 hover:bg-black/90 hover:text-white focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <ActionIcon name="chevron-right" size={16} strokeWidth={1.8} />
        </button>

        <div
          role="tablist"
          aria-label={`${labelText()} slides`}
          class="absolute right-2.5 bottom-2.5 z-20 inline-flex items-center gap-0.5 border border-white/20 bg-black/65 px-1.5 py-1 backdrop-blur-xs"
        >
          <For each={stableSlides()}>
            {(_, index) => {
              const isSelected = () => activeDot() === index();
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={isSelected()}
                  aria-label={`Show ${labelText()} slide ${index() + 1} of ${count()}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    goTo(index());
                  }}
                  class="group/tab relative inline-flex h-2.5 cursor-pointer items-center justify-center px-0.5 before:absolute before:-inset-y-2 before:-inset-x-0.5 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span
                    aria-hidden="true"
                    class={`h-[3px] transition-[width,background-color] duration-200 ${
                      isSelected()
                        ? "w-3 bg-white"
                        : "w-1 bg-white/45 group-hover/tab:bg-white/80"
                    }`}
                  />
                </button>
              );
            }}
          </For>
        </div>
      </Show>
    </div>
  );
}
