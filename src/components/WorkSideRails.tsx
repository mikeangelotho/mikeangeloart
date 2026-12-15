import { onCleanup, onMount } from "solid-js";

export type WorkSideRailsState = {
  /** Target scroll progress in [0..1] (0 = dematerialized over hero, 1 = materialized around work). */
  target: number;
  /** @internal wake callback registered by the mounted rails component. */
  _wake?: () => void;
};

export function setWorkSideRailsTarget(state: WorkSideRailsState, target: number) {
  const clamped = target <= 0 ? 0 : target >= 1 ? 1 : target;
  if (state.target === clamped) return;
  state.target = clamped;
  state._wake?.();
}

const TILE = 2;
const STEP = 3;
const RAIL_WIDTH = 5; // 2px outer col + 1px gap + 2px inner col
const OUTWARD_PAD = 44; // room for outward pixel scatter before locking into the rail
const INWARD_PAD = 16; // room for subtle inward scatter overshoot
const NORMAL_CANVAS_W = OUTWARD_PAD + RAIL_WIDTH + INWARD_PAD; // 65px
const SETTLE_SPAN = 0.24; // progress window each pixel takes to pull from scatter into its slot
const MATERIALIZE_DURATION_S = 0.92;
const FLICKER_INTERVAL_MS = 190; // calm ~5fps stepped digital beats

type RailPixel = {
  x: number;
  y: number;
  row: number;
  col: 0 | 1;
  threshold: number;
  scatterX: number;
  scatterY: number;
  edgeFade: number;
  phase: number;
  rate: number;
  dimBias: number;
};

function hashSeed(n: number): number {
  const raw = Math.sin(n) * 43758.5453;
  return raw - Math.floor(raw);
}

function buildRailPixels(height: number, side: "left" | "right"): RailPixel[] {
  const rows = Math.max(1, Math.floor(height / STEP));
  const outerX = side === "left" ? 0 : 3;
  const innerX = side === "left" ? 3 : 0;
  const outwardDir = side === "left" ? -1 : 1;
  const sideSeed = side === "left" ? 13.7 : 79.3;
  const pixels: RailPixel[] = [];

  for (let row = 0; row < rows; row++) {
    const y = row * STEP;
    const yNorm = rows > 1 ? row / (rows - 1) : 0.5;
    const distFromCenter = Math.abs(yNorm - 0.5) * 2; // 0 at vertical middle, 1 at tips

    // Outer primary column: full height with smooth tip taper
    const outerEdgeFade = Math.min(1, yNorm / 0.18, (1 - yNorm) / 0.18);
    if (outerEdgeFade > 0.04) {
      const seedA = hashSeed(row * 127.1 + sideSeed);
      const seedB = hashSeed(row * 269.5 + sideSeed * 2.3);
      const seedC = hashSeed(row * 389.3 + sideSeed * 4.1 + 9.2);
      const seedD = hashSeed(row * 521.7 + sideSeed * 1.7 + 3.8);
      // Heavy scatter across the full rail height with only a gentle center-out bias;
      // stays <= 0.74 so every pixel finishes locking in (threshold + SETTLE_SPAN <= 0.98).
      const threshold = Math.min(0.74, 0.01 + distFromCenter * 0.16 + seedA * 0.57);
      // Mostly outward scatter trailing the side compression, with occasional inward overshoot
      const scatterX =
        seedC < 0.78
          ? outwardDir * (4 + Math.pow(seedC / 0.78, 1.3) * 38)
          : -outwardDir * (3 + ((seedC - 0.78) / 0.22) * 11);
      const scatterY = (seedD * 2 - 1) * (5 + seedA * 13);
      pixels.push({
        x: outerX,
        y,
        row,
        col: 0,
        threshold,
        scatterX,
        scatterY,
        edgeFade: outerEdgeFade,
        phase: seedA * 62.83 + seedB * 17.1,
        rate: 0.45 + seedB * 1.15,
        dimBias: seedA,
      });
    }

    // Inner secondary column: inset 12% from top/bottom at half strength, matching .eq-link
    if (yNorm >= 0.12 && yNorm <= 0.88) {
      const innerNorm = (yNorm - 0.12) / 0.76;
      const innerEdgeFade = Math.min(1, innerNorm / 0.22, (1 - innerNorm) / 0.22);
      if (innerEdgeFade > 0.04) {
        const seedA = hashSeed(row * 311.7 + sideSeed * 1.9 + 5.1);
        const seedB = hashSeed(row * 419.2 + sideSeed * 3.1 + 1.7);
        const seedC = hashSeed(row * 613.9 + sideSeed * 2.7 + 11.4);
        const seedD = hashSeed(row * 743.1 + sideSeed * 5.3 + 6.2);
        const threshold = Math.min(0.75, 0.04 + distFromCenter * 0.14 + seedA * 0.57);
        const scatterX =
          seedC < 0.74
            ? outwardDir * (5 + Math.pow(seedC / 0.74, 1.25) * 35)
            : -outwardDir * (3 + ((seedC - 0.74) / 0.26) * 11);
        const scatterY = (seedD * 2 - 1) * (5 + seedA * 13);
        pixels.push({
          x: innerX,
          y,
          row,
          col: 1,
          threshold,
          scatterX,
          scatterY,
          edgeFade: innerEdgeFade,
          phase: seedA * 62.83 + seedB * 23.7,
          rate: 0.38 + seedB * 0.95,
          dimBias: seedA,
        });
      }
    }
  }

  return pixels;
}

/**
 * 2-column micro-square architectural side rails (matching .eq-link's 2x2px / 1px-gap
 * pixel language) that materialize pixel-by-pixel while compressing inward from the sides,
 * then smoothly transition into CardDitherGlow-style mix-blend-overlay blending against
 * the live BgGradient canvas with a sparse non-uniform digital flicker.
 */
export default function WorkSideRails(props: { state: WorkSideRailsState }) {
  let normalLayerEl!: HTMLDivElement;
  let overlayLayerEl!: HTMLDivElement;
  let frameEl!: HTMLDivElement;
  let leftNormalCanvas!: HTMLCanvasElement;
  let rightNormalCanvas!: HTMLCanvasElement;
  let leftOverlayCanvas!: HTMLCanvasElement;
  let rightOverlayCanvas!: HTMLCanvasElement;

  onMount(() => {
    const leftNormalCtx = leftNormalCanvas.getContext("2d");
    const rightNormalCtx = rightNormalCanvas.getContext("2d");
    const leftOverlayCtx = leftOverlayCanvas.getContext("2d");
    const rightOverlayCtx = rightOverlayCanvas.getContext("2d");
    if (!leftNormalCtx || !rightNormalCtx || !leftOverlayCtx || !rightOverlayCtx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let height = 0;
    let leftPixels: RailPixel[] = [];
    let rightPixels: RailPixel[] = [];
    let current = props.state.target;
    let isOverlayEngaged = false;
    let rafId = 0;
    let lastTime = 0;
    let lastFlickerDraw = 0;
    let flickerClock = 0;
    let isDark = document.documentElement.classList.contains("dark");

    const computeShiftPx = () => {
      const vw = window.innerWidth || 1280;
      return Math.max(32, Math.min(108, vw * 0.065));
    };

    const drawNormalRail = (
      ctx: CanvasRenderingContext2D,
      pixels: RailPixel[],
      progress: number,
      reducedMotion: boolean,
      railOriginX: number,
    ) => {
      ctx.clearRect(0, 0, NORMAL_CANVAS_W, height);
      if (progress <= 0.001 || height <= 0) return;

      const rgb = isDark ? "255,255,255" : "0,0,0";
      const globalScatter = 0.55 + 0.45 * (1 - progress);

      for (let i = 0; i < pixels.length; i++) {
        const px = pixels[i];
        const restAlpha = (px.col === 0 ? 0.38 : 0.19) * px.edgeFade;
        let alpha: number;
        let drawX = railOriginX + px.x;
        let drawY = px.y;

        if (reducedMotion || progress >= 0.999) {
          alpha = restAlpha * (reducedMotion ? progress : 1);
        } else {
          if (progress <= px.threshold) continue;
          const u = Math.min(1, (progress - px.threshold) / SETTLE_SPAN);
          const inv = 1 - u;
          // Cubic ease-out pull from scattered position into the crisp 2-column vertical rail
          const scatterFactor = inv * inv * inv * globalScatter;
          drawX = Math.round(railOriginX + px.x + px.scatterX * scatterFactor);
          drawY = Math.round(px.y + px.scatterY * scatterFactor);

          // Fast alpha ramp + early ignition spark so squares read clearly while scattered
          const fadeIn = Math.min(1, u / 0.32);
          const flash = u < 0.72 ? Math.sin((u / 0.72) * Math.PI) * (px.col === 0 ? 0.46 : 0.28) : 0;
          alpha = Math.min(1, restAlpha * fadeIn + flash);
        }

        if (alpha <= 0.01) continue;
        ctx.fillStyle = `rgba(${rgb},${alpha.toFixed(3)})`;
        ctx.fillRect(drawX, drawY, TILE, TILE);
      }
    };

    /**
     * Draws pure white (dark mode) / pure black (light mode) high-alpha pixels sized for
     * mix-blend-overlay against BgGradient, matching CardDitherGlow's luminous sheen.
     */
    const drawOverlayRail = (
      ctx: CanvasRenderingContext2D,
      pixels: RailPixel[],
      reducedMotion: boolean,
      sideOffset: number,
    ) => {
      ctx.clearRect(0, 0, RAIL_WIDTH, height);
      if (height <= 0) return;

      const rgb = isDark ? "255,255,255" : "0,0,0";
      const outerMax = isDark ? 0.92 : 0.84;
      const innerMax = isDark ? 0.54 : 0.48;

      const steppedT = Math.floor(flickerClock * 4.5) / 4.5;
      const tSide = steppedT + sideOffset * 3.17;
      const quietWave = Math.sin(tSide * 0.41) + Math.sin(tSide * 0.19 + 1.3);
      const isQuietBeat = quietWave < -1.15;

      for (let i = 0; i < pixels.length; i++) {
        const px = pixels[i];
        const baseAlpha = (px.col === 0 ? outerMax : innerMax) * px.edgeFade;
        let mod = 1;

        if (!reducedMotion && !isQuietBeat) {
          const dir = px.col === 0 ? -1 : 1;
          const pocket =
            Math.sin(px.row * 0.047 + dir * tSide * 0.52 + sideOffset) +
            Math.sin(px.row * 0.113 - dir * tSide * 0.31 + px.col * 2.4) * 0.75;
          if (pocket > 0.92) {
            const pulse = Math.sin(tSide * px.rate + px.phase);
            if (pulse > 0.89) {
              mod = px.dimBias > 0.28 ? 0.24 : 1.18;
            }
          }
        }

        const alpha = Math.min(1, baseAlpha * mod);
        if (alpha <= 0.01) continue;
        ctx.fillStyle = `rgba(${rgb},${alpha.toFixed(3)})`;
        ctx.fillRect(px.x, px.y, TILE, TILE);
      }
    };

    const syncBlendMode = (settled: boolean) => {
      if (settled === isOverlayEngaged) return;
      isOverlayEngaged = settled;
      if (settled) {
        // Snap normal layer to final aligned pixels before crossfading out so there's zero ghosting
        drawNormalRail(leftNormalCtx, leftPixels, 1, motion.matches, OUTWARD_PAD);
        drawNormalRail(rightNormalCtx, rightPixels, 1, motion.matches, INWARD_PAD);
        // Crossfade smoothly into CardDitherGlow-style mix-blend-overlay once fully in place
        drawOverlayRail(leftOverlayCtx, leftPixels, motion.matches, 0);
        drawOverlayRail(rightOverlayCtx, rightPixels, motion.matches, 11);
        overlayLayerEl.style.opacity = "1";
        normalLayerEl.style.opacity = "0";
      } else {
        overlayLayerEl.style.opacity = "0";
        normalLayerEl.style.opacity = "1";
      }
    };

    const applyTransformAndDraw = (progress: number) => {
      const reduced = motion.matches;
      const settled = progress >= 0.999;
      const shift = reduced ? 0 : Math.pow(1 - progress, 2.4) * computeShiftPx();
      const leftTx = `translate3d(${(-shift).toFixed(2)}px, 0, 0)`;
      const rightTx = `translate3d(${shift.toFixed(2)}px, 0, 0)`;

      leftNormalCanvas.style.transform = leftTx;
      rightNormalCanvas.style.transform = rightTx;

      if (settled) {
        leftOverlayCanvas.style.transform = "translate3d(0, 0, 0)";
        rightOverlayCanvas.style.transform = "translate3d(0, 0, 0)";
        syncBlendMode(true);
        drawOverlayRail(leftOverlayCtx, leftPixels, reduced, 0);
        drawOverlayRail(rightOverlayCtx, rightPixels, reduced, 11);
      } else {
        syncBlendMode(false);
        drawNormalRail(leftNormalCtx, leftPixels, progress, reduced, OUTWARD_PAD);
        drawNormalRail(rightNormalCtx, rightPixels, progress, reduced, INWARD_PAD);
      }
    };

    const rebuildSize = () => {
      const nextH = Math.max(1, Math.round(frameEl.getBoundingClientRect().height));
      if (nextH === height) return;
      height = nextH;
      leftNormalCanvas.width = NORMAL_CANVAS_W;
      leftNormalCanvas.height = height;
      rightNormalCanvas.width = NORMAL_CANVAS_W;
      rightNormalCanvas.height = height;
      leftOverlayCanvas.width = RAIL_WIDTH;
      leftOverlayCanvas.height = height;
      rightOverlayCanvas.width = RAIL_WIDTH;
      rightOverlayCanvas.height = height;
      leftPixels = buildRailPixels(height, "left");
      rightPixels = buildRailPixels(height, "right");
      applyTransformAndDraw(current);
    };

    const needsLoop = () => {
      if (document.hidden || motion.matches) return false;
      const moving = Math.abs(props.state.target - current) > 0.001;
      const idleFlicker = current >= 0.999 && props.state.target >= 0.999;
      return moving || idleFlicker;
    };

    const step = (now: number) => {
      if (document.hidden || motion.matches) {
        rafId = 0;
        return;
      }

      const target = props.state.target;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const moving = Math.abs(target - current) > 0.001;
      if (moving) {
        const diff = target - current;
        const maxStep = dt / MATERIALIZE_DURATION_S;
        current = Math.abs(diff) <= maxStep ? target : current + Math.sign(diff) * maxStep;
        flickerClock += dt;
        applyTransformAndDraw(current);
        lastFlickerDraw = now;
      } else if (current >= 0.999) {
        if (now - lastFlickerDraw >= FLICKER_INTERVAL_MS) {
          const drawDt =
            lastFlickerDraw === 0 ? 0.19 : Math.min(0.3, (now - lastFlickerDraw) / 1000);
          lastFlickerDraw = now;
          flickerClock += drawDt;
          applyTransformAndDraw(current);
        }
      }

      if (needsLoop()) {
        rafId = requestAnimationFrame(step);
      } else {
        current = props.state.target;
        applyTransformAndDraw(current);
        rafId = 0;
      }
    };

    const wake = () => {
      if (document.hidden) return;
      if (motion.matches) {
        current = props.state.target;
        applyTransformAndDraw(current);
        return;
      }
      if (!rafId && needsLoop()) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(step);
      }
    };

    props.state._wake = wake;
    rebuildSize();

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(rebuildSize);
      resizeObserver.observe(frameEl);
    } else {
      window.addEventListener("resize", rebuildSize, { passive: true });
    }

    const themeObserver = new MutationObserver(() => {
      const nextDark = document.documentElement.classList.contains("dark");
      if (nextDark === isDark) return;
      isDark = nextDark;
      applyTransformAndDraw(current);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const handleVisibilityOrMotion = () => {
      if (document.hidden || motion.matches) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (motion.matches) {
          current = props.state.target;
          applyTransformAndDraw(current);
        }
      } else {
        wake();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrMotion);
    motion.addEventListener("change", handleVisibilityOrMotion);
    wake();

    onCleanup(() => {
      props.state._wake = undefined;
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener("resize", rebuildSize);
      themeObserver.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityOrMotion);
      motion.removeEventListener("change", handleVisibilityOrMotion);
    });
  });

  return (
    <>
      {/* Materializing & compressing phase (crisp normal blending) */}
      <div
        ref={normalLayerEl}
        aria-hidden="true"
        class="pointer-events-none fixed inset-x-0 top-22 bottom-22 z-0 overflow-hidden transition-opacity duration-500 ease-out"
        style={{ opacity: "1" }}
      >
        <div ref={frameEl} class="relative mx-auto h-full w-full max-w-7xl">
          <canvas
            ref={leftNormalCanvas}
            width={NORMAL_CANVAS_W}
            height={1}
            class="absolute top-0 bottom-0 left-2 -ml-[44px] h-full w-[65px] xl:left-0"
            style={{ "image-rendering": "pixelated" }}
          />
          <canvas
            ref={rightNormalCanvas}
            width={NORMAL_CANVAS_W}
            height={1}
            class="absolute top-0 bottom-0 right-2 -mr-[44px] h-full w-[65px] xl:right-0"
            style={{ "image-rendering": "pixelated" }}
          />
        </div>
      </div>

      {/* Settled phase: mixes directly against live BgGradient via mix-blend-overlay,
          matching CardDitherGlow's color-matched hover glow */}
      <div
        ref={overlayLayerEl}
        aria-hidden="true"
        class="pointer-events-none fixed inset-x-0 top-22 bottom-22 z-0 overflow-hidden mix-blend-overlay transition-opacity duration-500 ease-out"
        style={{ opacity: "0" }}
      >
        <div class="relative mx-auto h-full w-full max-w-7xl">
          <canvas
            ref={leftOverlayCanvas}
            width={RAIL_WIDTH}
            height={1}
            class="absolute top-0 bottom-0 left-2 h-full w-[5px] xl:left-0"
            style={{ "image-rendering": "pixelated" }}
          />
          <canvas
            ref={rightOverlayCanvas}
            width={RAIL_WIDTH}
            height={1}
            class="absolute top-0 bottom-0 right-2 h-full w-[5px] xl:right-0"
            style={{ "image-rendering": "pixelated" }}
          />
        </div>
      </div>
    </>
  );
}
