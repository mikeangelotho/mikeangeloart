import { createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { createStore } from "solid-js/store";
import { Picture } from "~/components/Picture";

export type CardMediaSlide = {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  objectClass?: string;
};

export type CardSliderGroupOptions = {
  /** Calm pause after the grid enters view before the first card transitions. */
  initialDelayMs?: number;
  /** Pause after one card finishes transitioning before the next card begins. */
  stepPauseMs?: number;
};

type SliderParticipant = {
  getOrder: () => number;
  canAdvance: () => boolean;
  isVisible: () => boolean;
  warmNext: () => void;
  advance: () => Promise<void>;
  cancel: () => void;
};

export type CardSliderGroup = {
  /** @internal */
  _register: (participant: SliderParticipant) => () => void;
  /** @internal */
  _notifyStateChange: () => void;
};

export type CardMediaSliderProps = {
  slides: CardMediaSlide[];
  eagerFirst?: boolean;
  fetchPriorityFirst?: "high" | "low" | "auto";
  /** Optional sequential grid coordinator; when provided, cards animate strictly one-by-one in order. */
  group?: CardSliderGroup;
  /** Position of this card inside its sequential grid (0-based). */
  sequenceIndex?: number;
  /** Legacy stagger index when rendered standalone without a sequential group. */
  staggerIndex?: number;
  class?: string;
};

const TRANSITION_DURATION_MS = 820;
const TRANSITION_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const STANDALONE_HOLD_MS = 5200;
const IMAGE_READY_TIMEOUT_MS = 4000;

/**
 * Coordinates a grid of CardMediaSliders so they animate strictly one card at a
 * time in sequential order (e.g., 1 -> 2 -> 3 -> 4 -> 1 for projects, or
 * 1 -> 2 -> 3 -> 1 for builds), proactively pre-warming the next card's image
 * while staying at 0% CPU when offscreen, hidden, or under prefers-reduced-motion.
 */
export function createCardSliderGroup(
  options: CardSliderGroupOptions = {},
): CardSliderGroup {
  const initialDelayMs = options.initialDelayMs ?? 1200;
  const stepPauseMs = options.stepPauseMs ?? 1350;

  const participants = new Set<SliderParticipant>();
  let motionQuery: MediaQueryList | undefined;
  let listenersAttached = false;
  let timerId: number | undefined;
  let isTransitioning = false;
  let hasStarted = false;
  let nextOrderCursor = 0;
  let runToken = 0;

  const getSorted = () =>
    Array.from(participants).sort((a, b) => a.getOrder() - b.getOrder());

  const clearTimer = () => {
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      timerId = undefined;
    }
  };

  const isPlaybackAllowed = () =>
    typeof document !== "undefined" &&
    !document.hidden &&
    !(motionQuery?.matches ?? false);

  const findNextEligible = (fromCursor: number) => {
    const sorted = getSorted();
    const total = sorted.length;
    if (total === 0) return null;
    const startIdx = ((fromCursor % total) + total) % total;
    for (let offset = 0; offset < total; offset++) {
      const idx = (startIdx + offset) % total;
      const candidate = sorted[idx];
      if (candidate.canAdvance() && candidate.isVisible()) {
        return { participant: candidate, idx, total };
      }
    }
    return null;
  };

  const countEligibleVisible = () => {
    let visible = 0;
    for (const p of participants) {
      if (p.canAdvance() && p.isVisible()) visible++;
    }
    return visible;
  };

  const pauseAll = (resetSequence: boolean) => {
    runToken++;
    clearTimer();
    isTransitioning = false;
    for (const p of participants) p.cancel();
    if (resetSequence) {
      hasStarted = false;
      nextOrderCursor = 0;
    }
  };

  const scheduleNext = () => {
    if (isTransitioning || timerId !== undefined) return;
    if (!isPlaybackAllowed()) {
      pauseAll(false);
      return;
    }

    const next = findNextEligible(nextOrderCursor);
    if (!next) {
      // Entire grid is offscreen (or has no multi-slide cards): pause at 0% CPU
      // and reset cursor so re-entering the section begins cleanly at Card 1.
      pauseAll(true);
      return;
    }

    // Quietly decode the upcoming card's next slide before its turn fires.
    next.participant.warmNext();

    // Keep sequential cadence brisk across multi-card desktop views, while
    // giving a single visible mobile card extra breathing room between slides.
    const visibleCount = countEligibleVisible();
    const activePause = visibleCount <= 1 ? Math.max(stepPauseMs, 3400) : stepPauseMs;
    const delay = hasStarted ? activePause : initialDelayMs;
    const token = runToken;

    timerId = window.setTimeout(async () => {
      timerId = undefined;
      if (token !== runToken || !isPlaybackAllowed()) return;

      const current = findNextEligible(nextOrderCursor);
      if (!current) {
        pauseAll(true);
        return;
      }

      hasStarted = true;
      nextOrderCursor = (current.idx + 1) % current.total;

      // Pre-warm the following card in sequence while the current card transitions.
      const following = findNextEligible(nextOrderCursor);
      if (following && following.participant !== current.participant) {
        following.participant.warmNext();
      }

      isTransitioning = true;
      try {
        await current.participant.advance();
      } finally {
        if (token === runToken) {
          isTransitioning = false;
          scheduleNext();
        }
      }
    }, delay);
  };

  const handleEnvironmentChange = () => {
    if (!isPlaybackAllowed()) {
      pauseAll(false);
    } else {
      scheduleNext();
    }
  };

  const attachListeners = () => {
    if (listenersAttached || typeof window === "undefined") return;
    motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    document.addEventListener("visibilitychange", handleEnvironmentChange);
    motionQuery.addEventListener("change", handleEnvironmentChange);
    listenersAttached = true;
  };

  const detachListeners = () => {
    if (!listenersAttached) return;
    document.removeEventListener("visibilitychange", handleEnvironmentChange);
    motionQuery?.removeEventListener("change", handleEnvironmentChange);
    motionQuery = undefined;
    listenersAttached = false;
  };

  return {
    _register(participant) {
      attachListeners();
      participants.add(participant);
      scheduleNext();
      return () => {
        participant.cancel();
        participants.delete(participant);
        if (participants.size === 0) {
          pauseAll(true);
          detachListeners();
        } else {
          scheduleNext();
        }
      };
    },
    _notifyStateChange() {
      if (!isPlaybackAllowed()) {
        pauseAll(false);
        return;
      }
      // If all participants are offscreen while a transition isn't running, reset cleanly.
      const anyVisible = Array.from(participants).some(
        (p) => p.canAdvance() && p.isVisible(),
      );
      if (!anyVisible) {
        pauseAll(true);
        return;
      }
      scheduleNext();
    },
  };
}

// Single shared IntersectionObserver for all mounted sliders (0% CPU offscreen).
const sliderVisibility = (() => {
  const callbacks = new Map<Element, (visible: boolean) => void>();
  let observer: IntersectionObserver | undefined;

  return {
    observe(el: Element, cb: (visible: boolean) => void) {
      callbacks.set(el, cb);
      if (!observer && typeof IntersectionObserver !== "undefined") {
        observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              callbacks.get(entry.target)?.(entry.isIntersecting);
            }
          },
          { rootMargin: "100px 0px 100px 0px", threshold: 0.01 },
        );
      }
      observer?.observe(el);
      return () => {
        callbacks.delete(el);
        observer?.unobserve(el);
        if (callbacks.size === 0) {
          observer?.disconnect();
          observer = undefined;
        }
      };
    },
  };
})();

const nextFrame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });

async function waitForLayerDecoded(layer: HTMLDivElement | undefined): Promise<void> {
  if (!layer) return;
  let img = layer.querySelector("img");
  if (!img) {
    await nextFrame();
    img = layer.querySelector("img");
  }
  if (!img) return;

  if (!img.complete || img.naturalWidth === 0) {
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        img!.removeEventListener("load", onLoad);
        img!.removeEventListener("error", onError);
        resolve();
      };
      const onLoad = () => done();
      const onError = () => {
        // Picture strips a failing WebP <source> and retries the original <img> src;
        // wait one microtask so we only give up if no fallback load is in progress.
        queueMicrotask(() => {
          if (!img || (img.complete && img.naturalWidth === 0 && !img.closest("picture")?.querySelector("source[srcset]"))) {
            done();
          }
        });
      };
      const timeout = window.setTimeout(done, IMAGE_READY_TIMEOUT_MS);
      img!.addEventListener("load", onLoad);
      img!.addEventListener("error", onError);
      // Guard against race where image finished loading before listeners attached.
      if (img!.complete && img!.naturalWidth > 0) done();
    });
  }

  if (typeof img.decode === "function" && img.naturalWidth > 0) {
    try {
      await img.decode();
    } catch {
      // Ignore decode failures on aborted or fallback images.
    }
  }
}

export default function CardMediaSlider(props: CardMediaSliderProps) {
  let rootEl!: HTMLDivElement;
  const layerRefs: Array<HTMLDivElement | undefined> = [];

  // Persistent per-slide mount map: slide 0 mounts immediately for SSR/LCP;
  // slides 1..N-1 mount once when warmed and stay mounted (zero src-swap flicker).
  const [mounted, setMounted] = createStore<Record<number, boolean>>({ 0: true });
  const [displayIdx, setDisplayIdx] = createSignal(0);

  const count = () => props.slides.length;

  onMount(() => {
    if (count() <= 1) return;

    let currentIdx = 0;
    let isVisible = false;
    let disposed = false;
    let transitionToken = 0;
    let activeAnimations: Animation[] = [];

    const cancelActiveAnimations = () => {
      for (const anim of activeAnimations) {
        try {
          anim.cancel();
        } catch {
          // Ignore already-cancelled animations.
        }
      }
      activeAnimations = [];
    };

    const restLayerStyles = (visibleIdx: number) => {
      const total = count();
      for (let i = 0; i < total; i++) {
        const el = layerRefs[i];
        if (!el) continue;
        if (i === visibleIdx) {
          el.style.zIndex = "2";
          el.style.opacity = "1";
          el.style.visibility = "visible";
          el.style.transform = "";
          el.style.willChange = "";
        } else {
          el.style.zIndex = "0";
          el.style.opacity = "0";
          el.style.visibility = "hidden";
          el.style.transform = "";
          el.style.willChange = "";
        }
      }
    };

    const warmSlide = (idx: number) => {
      if (disposed || idx < 0 || idx >= count()) return;
      if (!mounted[idx]) {
        setMounted(idx, true);
      }
    };

    const cancelTransition = () => {
      transitionToken++;
      cancelActiveAnimations();
      restLayerStyles(currentIdx);
      setDisplayIdx(currentIdx);
    };

    const advanceOnce = async (): Promise<void> => {
      const total = count();
      if (disposed || !isVisible || document.hidden || total <= 1) return;

      const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
      if (motion.matches) return;

      const fromIdx = currentIdx;
      const toIdx = (fromIdx + 1) % total;
      const token = ++transitionToken;

      warmSlide(toIdx);
      await nextFrame();
      if (disposed || token !== transitionToken || !isVisible || document.hidden) return;

      const fromLayer = layerRefs[fromIdx];
      const toLayer = layerRefs[toIdx];
      if (!fromLayer || !toLayer) return;

      // Ensure incoming layer is visible-at-0-opacity before decoding so the
      // browser uploads its GPU texture ahead of frame 0 (zero flash).
      toLayer.style.zIndex = "0";
      toLayer.style.opacity = "0";
      toLayer.style.visibility = "visible";

      await waitForLayerDecoded(toLayer);
      if (disposed || token !== transitionToken || !isVisible || document.hidden) {
        if (toIdx !== currentIdx) {
          toLayer.style.visibility = "hidden";
        }
        return;
      }

      // Let layout & decoded bitmap commit on one clean frame before animating.
      await nextFrame();
      if (disposed || token !== transitionToken || !isVisible || document.hidden) {
        if (toIdx !== currentIdx) {
          toLayer.style.visibility = "hidden";
        }
        return;
      }

      cancelActiveAnimations();

      // Keep outgoing at full opacity (z-1) beneath incoming (z-2) so combined
      // alpha stays 100% solid throughout the crossfade (no luminance dip).
      fromLayer.style.zIndex = "1";
      fromLayer.style.opacity = "1";
      fromLayer.style.visibility = "visible";
      fromLayer.style.willChange = "transform";

      toLayer.style.zIndex = "2";
      toLayer.style.opacity = "0";
      toLayer.style.visibility = "visible";
      toLayer.style.willChange = "opacity, transform";

      setDisplayIdx(toIdx);

      if (typeof toLayer.animate === "function") {
        // Both layers remain >= scale(1) throughout so edges stay 100% full-bleed
        // with zero border gap while creating subtle optical depth during crossfade.
        const inAnim = toLayer.animate(
          [
            { opacity: 0, transform: "translate3d(0, 0, 0) scale(1.03)" },
            { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
          ],
          {
            duration: TRANSITION_DURATION_MS,
            easing: TRANSITION_EASING,
            fill: "forwards",
          },
        );
        const outAnim = fromLayer.animate(
          [
            { transform: "translate3d(0, 0, 0) scale(1)" },
            { transform: "translate3d(0, 0, 0) scale(1.016)" },
          ],
          {
            duration: TRANSITION_DURATION_MS,
            easing: TRANSITION_EASING,
            fill: "forwards",
          },
        );
        activeAnimations = [inAnim, outAnim];

        try {
          await inAnim.finished;
        } catch {
          // Aborted via cancel() — state already reconciled.
          return;
        }

        if (disposed || token !== transitionToken) return;

        // Commit final resting styles on top layer BEFORE cancelling WAAPI fill
        // and hiding the outgoing layer underneath — guarantees zero swap blink.
        currentIdx = toIdx;
        toLayer.style.opacity = "1";
        toLayer.style.transform = "";
        toLayer.style.willChange = "";
        cancelActiveAnimations();
        restLayerStyles(toIdx);
      } else {
        currentIdx = toIdx;
        restLayerStyles(toIdx);
      }
    };

    // Coordinated sequential mode (preferred for multi-card grids).
    if (props.group) {
      const group = props.group;
      const participant: SliderParticipant = {
        getOrder: () => props.sequenceIndex ?? props.staggerIndex ?? 0,
        canAdvance: () => count() > 1,
        isVisible: () => isVisible,
        warmNext: () => warmSlide((currentIdx + 1) % Math.max(1, count())),
        advance: advanceOnce,
        cancel: cancelTransition,
      };

      const unregister = group._register(participant);
      const unobserve = sliderVisibility.observe(rootEl, (visible) => {
        if (visible === isVisible) return;
        isVisible = visible;
        if (!visible) cancelTransition();
        group._notifyStateChange();
      });

      onCleanup(() => {
        disposed = true;
        cancelTransition();
        unobserve();
        unregister();
      });
      return;
    }

    // Standalone fallback mode when rendered outside a coordinated grid group.
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let holdTimer: number | undefined;
    let firstCycle = true;

    const clearHold = () => {
      if (holdTimer !== undefined) {
        window.clearTimeout(holdTimer);
        holdTimer = undefined;
      }
    };

    const scheduleHold = () => {
      clearHold();
      if (disposed || !isVisible || document.hidden || motion.matches || count() <= 1) return;
      const stagger = firstCycle ? ((props.staggerIndex ?? 0) % 4) * 1150 : 0;
      firstCycle = false;
      warmSlide((currentIdx + 1) % count());
      holdTimer = window.setTimeout(async () => {
        holdTimer = undefined;
        await advanceOnce();
        scheduleHold();
      }, STANDALONE_HOLD_MS + stagger);
    };

    const syncStandalone = () => {
      if (isVisible && !document.hidden && !motion.matches) {
        if (holdTimer === undefined && activeAnimations.length === 0) {
          scheduleHold();
        }
      } else {
        clearHold();
        cancelTransition();
      }
    };

    const unobserve = sliderVisibility.observe(rootEl, (visible) => {
      isVisible = visible;
      syncStandalone();
    });

    document.addEventListener("visibilitychange", syncStandalone);
    motion.addEventListener("change", syncStandalone);

    onCleanup(() => {
      disposed = true;
      clearHold();
      cancelTransition();
      unobserve();
      document.removeEventListener("visibilitychange", syncStandalone);
      motion.removeEventListener("change", syncStandalone);
    });
  });

  return (
    <div
      ref={rootEl}
      class={`relative overflow-hidden bg-black/5 dark:bg-white/5 ${props.class ?? ""}`}
    >
      {/* Persistent per-slide layers: slide 0 renders on SSR/LCP; subsequent slides
          mount lazily on demand and stay mounted so GPU textures never blink on swap. */}
      <For each={props.slides}>
        {(slide, i) => {
          const isFirst = i() === 0;
          return (
            <Show when={mounted[i()]}>
              <div
                ref={(el) => {
                  layerRefs[i()] = el;
                }}
                aria-hidden={isFirst ? undefined : "true"}
                class="card-slide-layer pointer-events-none absolute inset-0 h-full w-full [&>picture]:block [&>picture]:h-full [&>picture]:w-full"
                style={
                  isFirst
                    ? { opacity: "1", visibility: "visible", "z-index": "2" }
                    : { opacity: "0", visibility: "hidden", "z-index": "0" }
                }
              >
                <Picture
                  src={slide.src}
                  alt={isFirst ? slide.alt : ""}
                  width={slide.width}
                  height={slide.height}
                  loading={isFirst ? (props.eagerFirst ? "eager" : "lazy") : "eager"}
                  fetchPriority={isFirst ? props.fetchPriorityFirst : undefined}
                  class={`block h-full w-full object-cover ${slide.objectClass ?? "object-center"}`}
                />
              </div>
            </Show>
          );
        }}
      </For>

      {/* Minimal architectural pixel-pip indicator (strictly visual, zero nested controls in <a>) */}
      <Show when={count() > 1}>
        <div
          aria-hidden="true"
          class="pointer-events-none absolute right-3 top-3 z-3 inline-flex items-center gap-1 border border-white/15 bg-black/55 px-1.5 py-1 backdrop-blur-xs"
        >
          <For each={props.slides}>
            {(_, i) => (
              <span
                class={`block h-1.5 w-1.5 bg-white transition-opacity duration-500 ease-out ${
                  displayIdx() === i() ? "opacity-100" : "opacity-35"
                }`}
              />
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
