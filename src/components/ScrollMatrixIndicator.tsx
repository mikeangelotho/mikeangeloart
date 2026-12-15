import { A } from "@solidjs/router";
import { createEffect, createSignal, onCleanup, onMount } from "solid-js";

const GRID = 7;
const CELL = 2;
const STEP = 3;
const SVG_SIZE = (GRID - 1) * STEP + CELL; // 20px crisp integer grid
const MORPH_DURATION_S = 1.25;

// Precomputed 0..100 opacity strings to avoid per-pixel toFixed() allocations
const OPACITY_STR: string[] = Array.from({ length: 101 }, (_, v) =>
  v === 0 ? "0" : v === 100 ? "1" : (v / 100).toFixed(2),
);

// 7x7 downward pixel arrow weights (row-major, 0..1)
const ARROW_PATTERN = new Float32Array([
  0, 0, 0, 0.58, 0, 0, 0,
  0, 0, 0, 0.78, 0, 0, 0,
  0, 0, 0, 0.96, 0, 0, 0,
  0, 0.94, 0, 1.0, 0, 0.94, 0,
  0, 0, 1.0, 1.0, 1.0, 0, 0,
  0, 0, 0, 1.0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0,
]);

// Precomputed per-cell geometry, deterministic seed, and concentric ring expansion delay
const CELL_COORDS: Array<{
  x: number;
  y: number;
  row: number;
  col: number;
  seed: number;
  ringDelay: number;
}> = [];
for (let row = 0; row < GRID; row++) {
  for (let col = 0; col < GRID; col++) {
    const raw = Math.sin(col * 12.9898 + row * 78.233) * 43758.5453;
    const seed = raw - Math.floor(raw);
    // Chebyshev ring distance from center (0 = center, 1 = 3x3, 2 = 5x5, 3 = 7x7 outer)
    // Start Ring 1 immediately (~0.02) so expansion visibly blooms out of the arrow with zero delay.
    const ring = Math.max(Math.abs(col - 3), Math.abs(row - 3));
    const ringBase = ring <= 1 ? 0.02 : ring === 2 ? 0.28 : 0.54;
    const ringDelay = ringBase + seed * 0.16;
    CELL_COORDS.push({
      x: col * STEP,
      y: row * STEP,
      row,
      col,
      seed,
      ringDelay,
    });
  }
}

/** Quantize continuous intensity into 4 crisp digital LED/LCD brightness steps. */
function quantizeLed(v: number): number {
  if (v < 0.22) return 0.12;
  if (v < 0.48) return 0.34;
  if (v < 0.74) return 0.66;
  return 1.0;
}

export type PixelMatrixMorphState = {
  current: number;
  /** Optional continuous 0..1 morph target driven directly by scroll progress. */
  target?: number;
  /** @internal listeners woken whenever `target` changes without Solid signal churn. */
  _listeners?: Set<() => void>;
};

export function setPixelMatrixMorphTarget(
  state: PixelMatrixMorphState,
  target: number,
) {
  const clamped = target <= 0 ? 0 : target >= 1 ? 1 : target;
  if (state.target === clamped) return;
  state.target = clamped;
  if (state._listeners) {
    for (const fn of state._listeners) fn();
  }
}

export type PixelMatrixGlyphProps = {
  mode: "arrow" | "matrix";
  paused?: boolean;
  flicker?: boolean;
  morphState?: PixelMatrixMorphState;
  class?: string;
};

/**
 * Containerless crisp 7x7 (20x20px) pixel-matrix glyph that animates directly
 * from a downward pixel scroll arrow into a square digital-screen pixel matrix
 * via concentric ring-by-ring pixel ignition (0% CPU when offscreen, paused, or
 * under prefers-reduced-motion: reduce).
 */
export function PixelMatrixGlyph(props: PixelMatrixGlyphProps) {
  let hostEl!: HTMLSpanElement;
  const rects: Array<SVGRectElement | undefined> = new Array(GRID * GRID);
  const prevQuantized = new Int16Array(GRID * GRID).fill(-1);
  // Snapshot initial mode once for SSR/first paint so Solid never reactively overwrites
  // rect fill-opacity and snaps past the concentric morph animation when props.mode flips.
  const initialIsMatrix = props.mode === "matrix";

  const resolveTarget = () =>
    props.morphState?.target !== undefined
      ? props.morphState.target
      : props.mode === "matrix"
        ? 1
        : 0;

  let targetMorph = resolveTarget();
  let currentMorph = props.morphState ? props.morphState.current : targetMorph;
  let isPaused = !!props.paused;
  let isFlickering = !!props.flicker;
  let triggerRender: (() => void) | undefined;

  createEffect(() => {
    const nextTarget = resolveTarget();
    const nextPaused = !!props.paused;
    const nextFlicker = !!props.flicker;
    targetMorph = nextTarget;
    isPaused = nextPaused;
    isFlickering = nextFlicker;
    if (props.morphState) {
      // Sync seamlessly across fixed -> in-flow handoff without restarting the animation.
      currentMorph = props.morphState.current;
    } else if (nextPaused && nextTarget === 0) {
      // Reset cleanly when hidden back in arrow state so re-entry replays the full expansion.
      currentMorph = 0;
    }
    triggerRender?.();
  });

  onMount(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let isInView = true;
    let rafId = 0;
    let lastDraw = 0;
    let lastStep = performance.now();
    let tickPhase = Math.random() * 12;

    const renderFrame = (now: number, force = false) => {
      const dt = force ? 0 : Math.min(0.05, Math.max(0, (now - lastStep) / 1000));
      lastStep = now;

      if (props.morphState?.target !== undefined) {
        targetMorph = props.morphState.target;
      }
      const morphing = Math.abs(targetMorph - currentMorph) > 0.002;
      if (morphing && !force) {
        if (motion.matches) {
          currentMorph = targetMorph;
        } else {
          const step = dt / MORPH_DURATION_S;
          currentMorph =
            targetMorph > currentMorph
              ? Math.min(targetMorph, currentMorph + step)
              : Math.max(targetMorph, currentMorph - step);
        }
      } else if (morphing && force && motion.matches) {
        currentMorph = targetMorph;
      }
      if (props.morphState) {
        props.morphState.current = currentMorph;
      }

      // Run 60fps during arrow->square animation; ~13fps stepped hover flicker; ~11fps idle shimmer
      const minInterval = morphing ? 16 : isFlickering ? 75 : 90;
      if (!force && !morphing && now - lastDraw < minInterval) return;
      const drawDt = force || lastDraw === 0 ? 0 : Math.min(0.15, Math.max(0, (now - lastDraw) / 1000));
      lastDraw = now;

      if (!motion.matches) {
        tickPhase += (morphing ? dt : drawDt) * 2.8;
      }

      const m = currentMorph;
      const scanRow = (tickPhase * 0.85) % (GRID + 2);
      const arrowPulseRow = (tickPhase * 1.15) % (GRID + 1.5);
      const flickerTickA = Math.floor(tickPhase * 2.35);
      const flickerTickB = Math.floor(tickPhase * 1.73 + 5);
      const flickerSolidBeat = flickerTickA % 8 === 3;

      for (let i = 0; i < CELL_COORDS.length; i++) {
        const rect = rects[i];
        if (!rect) continue;
        const { row, col, seed, ringDelay } = CELL_COORDS[i];

        // 1. Arrow state brightness (downward LED signal pulse, plus .eq-link-style
        //    organic sparse pixel flicker when hovered or keyboard-focused)
        let arrowVal = ARROW_PATTERN[i];
        if (arrowVal > 0 && !motion.matches) {
          const dist = Math.abs(row - arrowPulseRow);
          const boost = dist < 1.3 ? (1 - dist / 1.3) * 0.24 : 0;
          arrowVal = Math.min(1, arrowVal * 0.86 + boost);
          if (isFlickering) {
            if (!flickerSolidBeat) {
              const hA = ((i * 37 + flickerTickA * 17) ^ (flickerTickA * 29 + i * 13)) & 31;
              const hB = ((i * 53 + flickerTickB * 19) ^ (flickerTickB * 11 + i * 7)) & 31;
              if (hA < 4 || hB < 2) {
                arrowVal = hA < 2 ? 0.2 : 0.22;
              } else {
                arrowVal = Math.min(1, arrowVal + 0.14);
              }
            } else {
              arrowVal = Math.min(1, arrowVal + 0.14);
            }
          }
        }

        // 2. Digital screen pixel-matrix brightness (travelling wave + scanline + shimmer)
        let matrixVal: number;
        if (motion.matches) {
          const staticWave =
            0.5 + 0.35 * Math.sin(col * 0.95 + row * 0.75) + (seed - 0.5) * 0.3;
          matrixVal = quantizeLed(staticWave);
        } else {
          const waveA = Math.sin(col * 0.85 - tickPhase * 0.9 + row * 0.55);
          const waveB = Math.cos(row * 1.05 + tickPhase * 0.65 - col * 0.4);
          const scanDist = Math.abs(row - scanRow);
          const scanBoost = scanDist < 1.1 ? (1 - scanDist / 1.1) * 0.34 : 0;
          const sparkle = Math.sin(seed * 24 + tickPhase * (1.2 + seed * 1.4)) * 0.16;
          const raw = 0.44 + 0.26 * waveA + 0.18 * waveB + scanBoost + sparkle;
          matrixVal = quantizeLed(raw);
        }

        // 3. Concentric ring-by-ring pixel expansion with crisp ignition flash
        let out: number;
        if (m <= 0.002) {
          out = arrowVal;
        } else if (m >= 0.998) {
          out = matrixVal;
        } else {
          const p = Math.max(0, Math.min(1, (m - ringDelay) / 0.28));
          const eased = p * p * (3 - 2 * p);
          const igniteFlash = p > 0 && p < 1 ? Math.sin(p * Math.PI) * 0.55 : 0;
          out = Math.min(1, arrowVal * (1 - eased) + matrixVal * eased + igniteFlash);
        }

        const q = out < 0.01 ? 0 : out >= 0.995 ? 100 : Math.round(out * 100);
        if (q !== prevQuantized[i]) {
          prevQuantized[i] = q;
          rect.setAttribute("fill-opacity", OPACITY_STR[q]);
        }
      }
    };

    const loop = (now: number) => {
      const morphing = Math.abs(targetMorph - currentMorph) > 0.002;
      if (isPaused || (!isInView && !morphing) || document.hidden || (motion.matches && !morphing)) {
        rafId = 0;
        return;
      }
      renderFrame(now);
      rafId = requestAnimationFrame(loop);
    };

    const ensureRunning = () => {
      if (isPaused) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        return;
      }
      if (!isInView && hostEl) {
        const r = hostEl.getBoundingClientRect();
        if (r.bottom >= -48 && r.top <= window.innerHeight + 48) {
          isInView = true;
        }
      }
      lastStep = performance.now();
      renderFrame(lastStep, true);
      const morphing = Math.abs(targetMorph - currentMorph) > 0.002;
      if (!rafId && (isInView || morphing) && !document.hidden && (!motion.matches || morphing)) {
        rafId = requestAnimationFrame(loop);
      }
    };

    triggerRender = ensureRunning;

    const handleTargetUpdate = () => {
      if (props.morphState?.target !== undefined) {
        targetMorph = props.morphState.target;
      }
      if (!isPaused && !rafId) ensureRunning();
    };
    if (props.morphState) {
      if (!props.morphState._listeners) props.morphState._listeners = new Set();
      props.morphState._listeners.add(handleTargetUpdate);
    }

    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver !== "undefined" && hostEl) {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[entries.length - 1];
          if (!entry) return;
          isInView = entry.isIntersecting;
          if (isInView) {
            ensureRunning();
          } else if (rafId && Math.abs(targetMorph - currentMorph) <= 0.002) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
        },
        { rootMargin: "48px 0px 48px 0px" },
      );
      observer.observe(hostEl);
    }

    const handleVisibilityOrMotion = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        ensureRunning();
      }
    };

    motion.addEventListener("change", handleVisibilityOrMotion);
    document.addEventListener("visibilitychange", handleVisibilityOrMotion);
    ensureRunning();

    onCleanup(() => {
      triggerRender = undefined;
      props.morphState?._listeners?.delete(handleTargetUpdate);
      if (rafId) cancelAnimationFrame(rafId);
      observer?.disconnect();
      motion.removeEventListener("change", handleVisibilityOrMotion);
      document.removeEventListener("visibilitychange", handleVisibilityOrMotion);
    });
  });

  return (
    <span
      ref={hostEl}
      class={`relative inline-flex h-5 w-5 shrink-0 items-center justify-center text-black dark:text-white ${props.class ?? ""}`}
    >
      <svg
        aria-hidden="true"
        {...{ focusable: "false" }}
        width={SVG_SIZE}
        height={SVG_SIZE}
        viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
        fill="currentColor"
        shape-rendering="crispEdges"
        class="block shrink-0"
      >
        {CELL_COORDS.map((cell, i) => (
          <rect
            ref={(el) => {
              rects[i] = el;
            }}
            x={cell.x}
            y={cell.y}
            width={CELL}
            height={CELL}
            fill-opacity={
              initialIsMatrix
                ? quantizeLed(0.5 + 0.35 * Math.sin(cell.col * 0.95 + cell.row * 0.75))
                : ARROW_PATTERN[i]
            }
          />
        ))}
      </svg>
    </span>
  );
}

/**
 * Fixed bottom-centered scroll prompt arrow for the Hero section.
 * Remains fixed until the first in-flow section dock slot reaches its exact
 * vertical position as the Selected Client Work headline enters view.
 */
export function HeroScrollIndicator(props: {
  docked: boolean;
  mode?: "arrow" | "matrix";
  morphState?: PixelMatrixMorphState;
  ref?: (el: HTMLAnchorElement) => void;
}) {
  const [hovered, setHovered] = createSignal(false);
  const glyphMode = () => props.mode ?? "arrow";

  createEffect(() => {
    if (props.docked) setHovered(false);
  });

  return (
    <A
      ref={props.ref}
      href="#selected-work"
      aria-label="Scroll to Selected Work"
      aria-hidden={props.docked}
      tabIndex={props.docked ? -1 : 0}
      onPointerEnter={(e) => {
        if (e.pointerType !== "touch") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={(e) => {
        if (e.currentTarget.matches(":focus-visible")) setHovered(true);
      }}
      onBlur={() => setHovered(false)}
      class={`fixed left-1/2 -translate-x-1/2 z-20 inline-flex min-h-11 min-w-11 items-center justify-center text-black/85 hover:text-black dark:text-white/85 dark:hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 ${
        props.docked ? "pointer-events-none opacity-0" : "pointer-events-auto opacity-100"
      }`}
      style={{ bottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
    >
      <PixelMatrixGlyph
        mode={glyphMode()}
        paused={props.docked}
        flicker={hovered() && !props.docked && glyphMode() === "arrow"}
        morphState={props.morphState}
      />
    </A>
  );
}

/**
 * Centered animated digital-screen pixel-matrix square divider placed between
 * homepage sections and beneath the Builds section's View all builds link.
 */
export function SectionMatrixDivider(props: { class?: string }) {
  return (
    <div
      aria-hidden="true"
      class={`relative z-2 flex w-full justify-center py-4 sm:py-6 ${props.class ?? ""}`}
    >
      <PixelMatrixGlyph mode="matrix" />
    </div>
  );
}
