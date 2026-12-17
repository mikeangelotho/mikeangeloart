import { onCleanup, onMount } from "solid-js";

const BAYER_4X4_RAW = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

// 8x8 Bayer ordered dither matrix in (0, 1) for crisp fine-grain monochrome stippling
const BAYER_8X8 = new Float32Array(64);
for (let y = 0; y < 8; y++) {
  for (let x = 0; x < 8; x++) {
    const base = BAYER_4X4_RAW[((y & 3) << 2) | (x & 3)];
    const qx = x >> 2;
    const qy = y >> 2;
    const quadOffset = qy === 0 ? (qx === 0 ? 0 : 2) : qx === 0 ? 3 : 1;
    BAYER_8X8[(y << 3) | x] = (base * 4 + quadOffset + 0.5) / 64;
  }
}

// 256-entry sin lookup table for zero-trig per-pixel flicker modulation
const SIN_LUT_SIZE = 256;
const SIN_LUT_MASK = SIN_LUT_SIZE - 1;
const SIN_LUT_SCALE = SIN_LUT_SIZE / (Math.PI * 2);
const SIN_LUT = new Float32Array(SIN_LUT_SIZE);
for (let i = 0; i < SIN_LUT_SIZE; i++) {
  SIN_LUT[i] = Math.sin((i / SIN_LUT_SIZE) * Math.PI * 2);
}

// Endianness check for direct 32-bit RGBA pixel writes into ImageData
const IS_LITTLE_ENDIAN = new Uint8Array(new Uint32Array([0x11223344]).buffer)[0] === 0x44;
const packRgba = (tone: number, alpha: number) =>
  IS_LITTLE_ENDIAN
    ? ((alpha & 255) << 24) | ((tone & 255) << 16) | ((tone & 255) << 8) | (tone & 255)
    : ((tone & 255) << 24) | ((tone & 255) << 16) | ((tone & 255) << 8) | (alpha & 255);

// Single shared dark-mode observer across all mounted dither cards (1 MutationObserver vs N)
const darkThemeStore = (() => {
  const listeners = new Set<() => void>();
  let isDark = false;
  let observer: MutationObserver | undefined;

  const sync = () => {
    const next = document.documentElement.classList.contains("dark");
    if (next === isDark) return;
    isDark = next;
    for (const fn of listeners) fn();
  };

  return {
    get: () => isDark,
    subscribe: (fn: () => void) => {
      if (listeners.size === 0) {
        isDark = document.documentElement.classList.contains("dark");
        observer = new MutationObserver(sync);
        observer.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["class"],
        });
      }
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
        if (listeners.size === 0) {
          observer?.disconnect();
          observer = undefined;
        }
      };
    },
  };
})();

export type CardDitherGlowProps = {
  compact?: boolean;
  /** "overlay" blends against BgGradient (homepage); "normal" renders crisp white/ink monochrome directly on solid page surfaces. */
  blend?: "overlay" | "normal";
};

type FocalCardEntry = {
  el: HTMLElement;
  setScrollFocus: (focused: boolean) => void;
};

/**
 * Coordinates mobile scroll-focus across all mounted dither cards so only the
 * single card currently in the viewport's focal zone illuminates as the user
 * scrolls past it — even while previous and next cards remain visible above
 * and below it. Driven by a single shared IntersectionObserver (zero scroll
 * listeners while no cards are onscreen) and torn down cleanly on unmount.
 */
const mobileFocalCoordinator = (() => {
  const entries = new Map<HTMLElement, FocalCardEntry>();
  const visible = new Set<FocalCardEntry>();
  let observer: IntersectionObserver | undefined;
  let mediaQuery: MediaQueryList | undefined;
  let currentWinner: FocalCardEntry | null = null;
  let scrollListening = false;
  let evalRaf = 0;

  const setWinner = (next: FocalCardEntry | null) => {
    if (next === currentWinner) return;
    currentWinner?.setScrollFocus(false);
    currentWinner = next;
    currentWinner?.setScrollFocus(true);
  };

  const evaluate = () => {
    evalRaf = 0;
    if (!mediaQuery?.matches || visible.size === 0) {
      setWinner(null);
      return;
    }

    const vh = window.innerHeight;
    if (vh <= 0) return;

    const navOffset = 62;
    const usableH = Math.max(1, vh - navOffset);
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
    const distFromBottom = maxScroll - window.scrollY;
    // Shift focal point smoothly downward near page bottom so the final card can focus.
    const bottomProgress =
      maxScroll > 0 && distFromBottom < 140 ? 1 - Math.max(0, distFromBottom) / 140 : 0;
    const focalY = navOffset + usableH * (0.44 + bottomProgress * 0.24);
    const bandTop = navOffset + usableH * 0.12;
    const bandBottom = vh - usableH * 0.12;

    let best: FocalCardEntry | null = null;
    let bestScore = Infinity;

    for (const entry of visible) {
      const rect = entry.el.getBoundingClientRect();
      if (rect.height <= 0) continue;

      const visTop = Math.max(rect.top, navOffset);
      const visBottom = Math.min(rect.bottom, vh);
      const visHeight = Math.max(0, visBottom - visTop);
      const minVisible = Math.min(rect.height * 0.52, 130);
      if (visHeight < minVisible) continue;

      const center = (rect.top + rect.bottom) * 0.5;
      const spansFocal = rect.top <= focalY && rect.bottom >= focalY;
      const centerInBand = center >= bandTop && center <= bandBottom;
      if (!spansFocal && !centerInBand) continue;

      let score = Math.abs(center - focalY);
      // Small deadband prevents flicker when adjacent cards straddle the midpoint.
      if (entry === currentWinner) score -= 24;

      if (score < bestScore) {
        bestScore = score;
        best = entry;
      }
    }

    setWinner(best);
  };

  const scheduleEvaluate = () => {
    if (!evalRaf) evalRaf = requestAnimationFrame(evaluate);
  };

  const syncScrollListener = () => {
    const shouldListen = !!mediaQuery?.matches && visible.size > 0;
    if (shouldListen && !scrollListening) {
      window.addEventListener("scroll", scheduleEvaluate, { passive: true });
      window.addEventListener("resize", scheduleEvaluate, { passive: true });
      scrollListening = true;
    } else if (!shouldListen && scrollListening) {
      window.removeEventListener("scroll", scheduleEvaluate);
      window.removeEventListener("resize", scheduleEvaluate);
      scrollListening = false;
    }
  };

  const syncObserver = () => {
    if (!mediaQuery) return;
    if (mediaQuery.matches && entries.size > 0) {
      if (!observer && typeof IntersectionObserver !== "undefined") {
        observer = new IntersectionObserver(
          (records) => {
            for (const record of records) {
              const entry = entries.get(record.target as HTMLElement);
              if (!entry) continue;
              if (record.isIntersecting) {
                visible.add(entry);
              } else {
                visible.delete(entry);
              }
            }
            syncScrollListener();
            scheduleEvaluate();
          },
          {
            threshold: [0, 0.25, 0.5, 0.75, 1],
          },
        );
        for (const el of entries.keys()) observer.observe(el);
      }
    } else {
      observer?.disconnect();
      observer = undefined;
      visible.clear();
      syncScrollListener();
      setWinner(null);
    }
  };

  const register = (entry: FocalCardEntry) => {
    if (!mediaQuery) {
      mediaQuery = window.matchMedia(
        "(hover: none), (pointer: coarse), (max-width: 767px)",
      );
      mediaQuery.addEventListener("change", syncObserver);
    }
    entries.set(entry.el, entry);
    if (observer) {
      observer.observe(entry.el);
    } else {
      syncObserver();
    }

    return () => {
      entries.delete(entry.el);
      visible.delete(entry);
      observer?.unobserve(entry.el);
      if (currentWinner === entry) {
        currentWinner = null;
      }
      if (entries.size === 0) {
        if (evalRaf) {
          cancelAnimationFrame(evalRaf);
          evalRaf = 0;
        }
        observer?.disconnect();
        observer = undefined;
        visible.clear();
        syncScrollListener();
        mediaQuery?.removeEventListener("change", syncObserver);
        mediaQuery = undefined;
      } else {
        syncScrollListener();
        scheduleEvaluate();
      }
    };
  };

  return { register };
})();

/**
 * Subtle monochrome (black/white) digital dither shadow rendered behind a card.
 * Activates on pointer hover or keyboard :focus-visible on desktop, and via a
 * shared IntersectionObserver focal coordinator on touch/mobile so only the
 * single card in focus illuminates as you scroll past it (0% CPU offscreen).
 * Uses crisp 2x2px square pixels with 8x8 Bayer ordered dithering, irregular
 * organic wave falloff, and gentle live pixel flickering.
 */
export default function CardDitherGlow(props: CardDitherGlowProps) {
  let canvas!: HTMLCanvasElement;

  onMount(() => {
    const parent = canvas.parentElement;
    if (!parent) return;
    const triggerEl = parent.closest<HTMLElement>("[data-dither-trigger]") ?? parent;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const compact = !!props.compact;
    const pixelSize = 2;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobileSpread = window.matchMedia("(max-width: 767px)");

    const getPadCss = () =>
      mobileSpread.matches ? (compact ? 12 : 14) : compact ? 16 : 22;

    let padCss = getPadCss();
    let padPx = Math.max(5, Math.round(padCss / pixelSize));

    const applyCanvasBounds = () => {
      padCss = getPadCss();
      padPx = Math.max(5, Math.round(padCss / pixelSize));
      canvas.style.top = `-${padCss}px`;
      canvas.style.left = `-${padCss}px`;
      canvas.style.width = `calc(100% + ${padCss * 2}px)`;
      canvas.style.height = `calc(100% + ${padCss * 2}px)`;
    };
    applyCanvasBounds();

    let w = 0;
    let h = 0;
    let lastPadPx = -1;
    let gridDirty = true;
    let img: ImageData | null = null;
    let pixels32: Uint32Array | null = null;
    // Precomputed border-only pixel geometry & trig factors (skips interior hidden
    // behind the opaque card and eliminates all Math.sin/Math.cos calls per pixel)
    let borderIdx = new Uint32Array(0);
    let borderDist = new Float32Array(0);
    let borderAsym = new Float32Array(0);
    let borderSin3 = new Float32Array(0);
    let borderCos3 = new Float32Array(0);
    let borderSin5 = new Float32Array(0);
    let borderCos5 = new Float32Array(0);
    let borderSinXY = new Float32Array(0);
    let borderCosXY = new Float32Array(0);
    let borderBayer = new Float32Array(0);
    let borderScatter = new Float32Array(0);
    let borderFlickBase = new Float32Array(0);
    let borderFlickRate = new Float32Array(0);
    let borderCount = 0;

    let active = false;
    let isPointerHover = false;
    let isFocusWithin = false;
    let isScrollFocused = false;
    let rafId = 0;
    let fadeTimeout: number | undefined;
    let frame = 0;
    let lastTime = 0;
    const getFrameInterval = () => (isScrollFocused && !isPointerHover ? 1000 / 12 : 1000 / 18);

    const rebuildGrid = () => {
      gridDirty = false;
      const rect = parent.getBoundingClientRect();
      const totalW = Math.max(1, Math.round(rect.width + padCss * 2));
      const totalH = Math.max(1, Math.round(rect.height + padCss * 2));
      const nextW = Math.max(padPx * 2 + 2, Math.ceil(totalW / pixelSize));
      const nextH = Math.max(padPx * 2 + 2, Math.ceil(totalH / pixelSize));

      if (nextW === w && nextH === h && lastPadPx === padPx) return;
      lastPadPx = padPx;
      w = canvas.width = nextW;
      h = canvas.height = nextH;
      img = ctx.createImageData(w, h);
      pixels32 = new Uint32Array(img.data.buffer);

      const innerLeft = padPx;
      const innerRight = w - padPx;
      const innerTop = padPx;
      const innerBottom = h - padPx;
      const cx = w * 0.5;
      const cy = h * 0.5;

      let count = 0;
      for (let y = 0; y < h; y++) {
        const insideY = y >= innerTop && y < innerBottom;
        for (let x = 0; x < w; x++) {
          if (insideY && x >= innerLeft && x < innerRight) continue;
          count++;
        }
      }

      borderCount = count;
      borderIdx = new Uint32Array(count);
      borderDist = new Float32Array(count);
      borderAsym = new Float32Array(count);
      borderSin3 = new Float32Array(count);
      borderCos3 = new Float32Array(count);
      borderSin5 = new Float32Array(count);
      borderCos5 = new Float32Array(count);
      borderSinXY = new Float32Array(count);
      borderCosXY = new Float32Array(count);
      borderBayer = new Float32Array(count);
      borderScatter = new Float32Array(count);
      borderFlickBase = new Float32Array(count);
      borderFlickRate = new Float32Array(count);

      let k = 0;
      for (let y = 0; y < h; y++) {
        const insideY = y >= innerTop && y < innerBottom;
        const dy = y < innerTop ? innerTop - y : y >= innerBottom ? y - (innerBottom - 1) : 0;
        const rowOffset = y * w;
        const bayerRow = (y & 7) << 3;
        for (let x = 0; x < w; x++) {
          if (insideY && x >= innerLeft && x < innerRight) continue;
          const dx = x < innerLeft ? innerLeft - x : x >= innerRight ? x - (innerRight - 1) : 0;
          const ang = Math.atan2(y - cy, x - cx);
          const ang3 = ang * 3;
          const ang5 = ang * 5;
          const xy = x * 0.18 - y * 0.16;
          const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
          const hSeed = s - Math.floor(s);

          borderIdx[k] = rowOffset + x;
          borderDist[k] = Math.sqrt(dx * dx + dy * dy);
          borderAsym[k] = Math.cos(ang - 0.78);
          borderSin3[k] = Math.sin(ang3);
          borderCos3[k] = Math.cos(ang3);
          borderSin5[k] = Math.sin(ang5);
          borderCos5[k] = Math.cos(ang5);
          borderSinXY[k] = Math.sin(xy);
          borderCosXY[k] = Math.cos(xy);
          borderBayer[k] = BAYER_8X8[bayerRow | (x & 7)];
          borderScatter[k] = (hSeed - 0.5) * 0.34;
          borderFlickBase[k] = hSeed * 19 * SIN_LUT_SCALE;
          borderFlickRate[k] = (0.36 + hSeed * 0.82) * SIN_LUT_SCALE;
          k++;
        }
      }
    };

    const drawFrame = () => {
      if (!img || !pixels32 || w <= 0 || h <= 0) return;
      const isDark = darkThemeStore.get();
      const isNormal = props.blend === "normal";
      // Pure white / black source pixels maximize luminous color-matched blending
      // under mix-blend-overlay against the live gradient canvas; normal mode tunes
      // peak opacity for a crisp monochrome white (dark) / ink (light) dither shadow
      // directly on solid page surfaces.
      const tone = isDark ? 255 : 17;
      const maxAlpha = isNormal ? (isDark ? 96 : 84) : (isDark ? 255 : 220);
      const pxHi = packRgba(tone, maxAlpha);
      const pxMid = packRgba(tone, Math.round(maxAlpha * (isNormal ? 0.66 : 0.76)));
      const pxLo = packRgba(tone, Math.round(maxAlpha * (isNormal ? 0.38 : 0.5)));

      const t = frame * 0.12;
      const sinT3 = Math.sin(t * 0.8);
      const cosT3 = Math.cos(t * 0.8);
      const sinT5 = Math.sin(t * 0.6);
      const cosT5 = Math.cos(t * 0.6);
      const sinTXY = Math.sin(t * 1.1);
      const cosTXY = Math.cos(t * 1.1);
      const flickTick = Math.floor(frame * 0.52);
      const asymStrength = mobileSpread.matches ? 0.14 : 0.24;

      for (let k = 0; k < borderCount; k++) {
        const pIdx = borderIdx[k];
        const wave =
          0.66 +
          asymStrength * borderAsym[k] +
          0.18 * (borderSin3[k] * cosT3 + borderCos3[k] * sinT3) +
          0.14 * (borderCos5[k] * cosT5 + borderSin5[k] * sinT5) +
          0.12 * (borderSinXY[k] * cosTXY + borderCosXY[k] * sinTXY);

        const clampedWave = wave < 0.24 ? 0.24 : wave > 1.02 ? 1.02 : wave;
        const norm = 1 - borderDist[k] / (padPx * clampedWave);

        if (norm <= 0.02) {
          pixels32[pIdx] = 0;
          continue;
        }

        // Subtle per-pixel scatter & live digital flicker via 256-entry sin LUT
        const flickVal =
          SIN_LUT[((borderFlickBase[k] + flickTick * borderFlickRate[k]) | 0) & SIN_LUT_MASK];
        const flicker = flickVal > 0.48 ? 0.18 : flickVal < -0.35 ? -0.14 : -0.02;

        const edgeFactor = 1 - norm * 0.35;
        const density = norm * norm * 0.84 + (borderScatter[k] + flicker) * edgeFactor;

        if (density < borderBayer[k]) {
          pixels32[pIdx] = 0;
          continue;
        }

        pixels32[pIdx] = norm > 0.6 ? pxHi : norm > 0.3 ? pxMid : pxLo;
      }

      ctx.putImageData(img, 0, 0);
    };

    const tick = (now: number) => {
      if (!active || motion.matches || document.hidden) {
        rafId = 0;
        return;
      }
      if (now - lastTime >= getFrameInterval()) {
        lastTime = now;
        frame++;
        drawFrame();
      }
      rafId = requestAnimationFrame(tick);
    };

    let revealRaf = 0;

    const startLoop = () => {
      if (!active || motion.matches || document.hidden || rafId) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    };

    const activate = () => {
      if (fadeTimeout !== undefined) {
        window.clearTimeout(fadeTimeout);
        fadeTimeout = undefined;
      }
      if (revealRaf) {
        cancelAnimationFrame(revealRaf);
        revealRaf = 0;
      }
      active = true;
      if (gridDirty || w === 0) rebuildGrid();
      drawFrame();
      canvas.style.transitionDuration = "320ms";
      revealRaf = requestAnimationFrame(() => {
        revealRaf = 0;
        if (active) canvas.style.opacity = "1";
      });
      startLoop();
    };

    const deactivate = () => {
      active = false;
      if (revealRaf) {
        cancelAnimationFrame(revealRaf);
        revealRaf = 0;
      }
      canvas.style.transitionDuration = "420ms";
      canvas.style.opacity = "0";
      if (fadeTimeout !== undefined) window.clearTimeout(fadeTimeout);
      fadeTimeout = window.setTimeout(() => {
        if (!active && rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      }, 460);
    };

    const syncActive = () => {
      const shouldBeActive = isPointerHover || isFocusWithin || isScrollFocused;
      if (shouldBeActive && !active) {
        activate();
      } else if (!shouldBeActive && active) {
        deactivate();
      }
    };

    const hasFocusVisible = () =>
      triggerEl.matches(":focus-visible") || triggerEl.querySelector(":focus-visible") !== null;

    const handlePointerEnter = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      isPointerHover = true;
      syncActive();
    };

    const handlePointerLeave = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      isPointerHover = false;
      isFocusWithin = hasFocusVisible();
      syncActive();
    };

    const handleFocusIn = () => {
      isFocusWithin = hasFocusVisible();
      syncActive();
    };

    const handleFocusOut = (e: FocusEvent) => {
      if (e.relatedTarget instanceof Node && triggerEl.contains(e.relatedTarget)) return;
      isFocusWithin = false;
      syncActive();
    };

    const handlePageShow = () => {
      isPointerHover = false;
      isFocusWithin = hasFocusVisible();
      syncActive();
    };

    const unregisterScrollFocus = mobileFocalCoordinator.register({
      el: triggerEl,
      setScrollFocus: (focused) => {
        isScrollFocused = focused;
        syncActive();
      },
    });

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => {
        gridDirty = true;
        if (!active) return;
        rebuildGrid();
        drawFrame();
      });
      resizeObserver.observe(parent);
    }

    const unsubscribeTheme = darkThemeStore.subscribe(() => {
      if (active) drawFrame();
    });

    const handleVisibilityOrMotion = () => {
      if (document.hidden || motion.matches) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (active) {
        startLoop();
      }
    };

    const handleSpreadChange = () => {
      applyCanvasBounds();
      gridDirty = true;
      if (active) {
        rebuildGrid();
        drawFrame();
      }
    };

    triggerEl.addEventListener("pointerenter", handlePointerEnter);
    triggerEl.addEventListener("pointerleave", handlePointerLeave);
    triggerEl.addEventListener("focusin", handleFocusIn);
    triggerEl.addEventListener("focusout", handleFocusOut);
    window.addEventListener("pageshow", handlePageShow);
    mobileSpread.addEventListener("change", handleSpreadChange);
    motion.addEventListener("change", handleVisibilityOrMotion);
    document.addEventListener("visibilitychange", handleVisibilityOrMotion);

    onCleanup(() => {
      active = false;
      unregisterScrollFocus();
      if (rafId) cancelAnimationFrame(rafId);
      if (revealRaf) cancelAnimationFrame(revealRaf);
      if (fadeTimeout !== undefined) window.clearTimeout(fadeTimeout);
      resizeObserver?.disconnect();
      unsubscribeTheme();
      triggerEl.removeEventListener("pointerenter", handlePointerEnter);
      triggerEl.removeEventListener("pointerleave", handlePointerLeave);
      triggerEl.removeEventListener("focusin", handleFocusIn);
      triggerEl.removeEventListener("focusout", handleFocusOut);
      window.removeEventListener("pageshow", handlePageShow);
      mobileSpread.removeEventListener("change", handleSpreadChange);
      motion.removeEventListener("change", handleVisibilityOrMotion);
      document.removeEventListener("visibilitychange", handleVisibilityOrMotion);
    });
  });

  const pad = () => (props.compact ? 16 : 22);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      class={`pointer-events-none absolute z-1 transition-opacity duration-500 ease-out${
        props.blend === "normal" ? "" : " mix-blend-overlay"
      }`}
      style={{
        opacity: 0,
        "image-rendering": "pixelated",
        top: `-${pad()}px`,
        left: `-${pad()}px`,
        width: `calc(100% + ${pad() * 2}px)`,
        height: `calc(100% + ${pad() * 2}px)`,
      }}
    />
  );
}
