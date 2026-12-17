const BAYER_4X4_RAW = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

const CELL_PX = 2;
const GRID_DIM = 8;
const TILE_PX = GRID_DIM * CELL_PX; // 16x16px tile of 2x2px micro-squares

/** Total discrete dissolve steps (0 = solid, 32 = fully dissolved). */
export const DITHER_MASK_STEPS = 32;

// Precompute the 64 micro-square rect fragments sorted by 8x8 Bayer dissolve rank (0..63).
const ORDERED_RECTS: string[] = new Array(64);
for (let y = 0; y < GRID_DIM; y++) {
  for (let x = 0; x < GRID_DIM; x++) {
    const base = BAYER_4X4_RAW[((y & 3) << 2) | (x & 3)];
    const qx = x >> 2;
    const qy = y >> 2;
    const quadOffset = qy === 0 ? (qx === 0 ? 0 : 2) : qx === 0 ? 3 : 1;
    const rank = base * 4 + quadOffset;
    ORDERED_RECTS[rank] =
      `%3Crect x='${x * CELL_PX}' y='${y * CELL_PX}' width='${CELL_PX}' height='${CELL_PX}'/%3E`;
  }
}

const maskCache: Array<string | undefined> = new Array(DITHER_MASK_STEPS + 1);

/**
 * Returns a memoized CSS `mask-image` value for an 8x8 Bayer ordered-dither dissolve step:
 * - step 0 returns `"none"` (zero mask overhead when intact)
 * - step 1..31 returns a crisp repeating 16x16px SVG mask of 2x2px squares
 * - step 32 returns an empty mask (fully dissolved)
 */
export function getBayerDitherMask(step: number): string {
  const clamped = Math.max(0, Math.min(DITHER_MASK_STEPS, Math.round(step)));
  const cached = maskCache[clamped];
  if (cached !== undefined) return cached;

  let value: string;
  if (clamped === 0) {
    value = "none";
  } else {
    const remaining = ORDERED_RECTS.slice(clamped * 2).join("");
    value = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='${TILE_PX}' height='${TILE_PX}' shape-rendering='crispEdges'%3E%3Cg fill='%23000'%3E${remaining}%3C/g%3E%3C/svg%3E")`;
  }

  maskCache[clamped] = value;
  return value;
}

/**
 * Applies a scroll-driven 8x8 Bayer fade-dither dissolve directly to an element's
 * CSS mask & opacity (with zero blur). Returns the quantized step applied.
 */
export function applyDitherDissolve(
  el: HTMLElement,
  progress: number,
  lastStep: number,
  reducedMotion: boolean,
): number {
  const clamped = progress <= 0 ? 0 : progress >= 1 ? 1 : progress;

  if (reducedMotion) {
    if (lastStep !== 0) {
      el.style.maskImage = "none";
      el.style.setProperty("-webkit-mask-image", "none");
    }
    el.style.opacity = (1 - clamped).toFixed(3);
    return 0;
  }

  const nextStep =
    clamped <= 0.004
      ? 0
      : clamped >= 0.996
        ? DITHER_MASK_STEPS
        : Math.max(1, Math.min(DITHER_MASK_STEPS - 1, Math.round(clamped * DITHER_MASK_STEPS)));

  if (nextStep !== lastStep) {
    const mask = getBayerDitherMask(nextStep);
    el.style.maskImage = mask;
    el.style.setProperty("-webkit-mask-image", mask);
  }

  // Keep surviving 2x2px squares punchy through the dissolve while tapering softly at the tail
  const alpha = clamped >= 1 ? 0 : Math.pow(1 - clamped, 0.36);
  el.style.opacity = alpha.toFixed(3);
  return nextStep;
}
