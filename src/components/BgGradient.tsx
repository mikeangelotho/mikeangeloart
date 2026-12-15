import { onMount, onCleanup } from "solid-js";

const BAYER_4X4_RAW = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

// Centered 4x4 and 8x8 Bayer ordered dither matrices in [-0.5, +0.5)
const BAYER_4X4 = new Float32Array(
  BAYER_4X4_RAW.map((v) => (v + 0.5) / 16 - 0.5),
);

const BAYER_8X8 = new Float32Array(64);
for (let y = 0; y < 8; y++) {
  for (let x = 0; x < 8; x++) {
    const base = BAYER_4X4_RAW[((y & 3) << 2) | (x & 3)];
    const qx = x >> 2;
    const qy = y >> 2;
    const quadOffset = qy === 0 ? (qx === 0 ? 0 : 2) : qx === 0 ? 3 : 1;
    BAYER_8X8[(y << 3) | x] = (base * 4 + quadOffset + 0.5) / 64 - 0.5;
  }
}

// Precomputed 8x8 combined Bayer bias for hero dithering (eliminates per-pixel mix math)
const HERO_LEVELS = 6;
const HERO_STEP = 255 / HERO_LEVELS;
const HERO_INV_STEP = 1 / HERO_STEP;
const HERO_BAYER_WEIGHT = HERO_STEP * 0.42;
const HERO_BAYER_BIAS = new Float32Array(64);
for (let y = 0; y < 8; y++) {
  const row8 = y << 3;
  const row4 = (y & 3) << 2;
  for (let x = 0; x < 8; x++) {
    HERO_BAYER_BIAS[row8 | x] =
      (BAYER_8X8[row8 | x] * 0.72 + BAYER_4X4[row4 | (x & 3)] * 0.28) *
      HERO_BAYER_WEIGHT;
  }
}

export type BgGradientProps = {
  variant?: "hero" | "compact";
  keepAlive?: boolean;
  class?: string;
};

export default function BgGradient(props: BgGradientProps) {
  let container!: HTMLDivElement;
  let canvas!: HTMLCanvasElement;
  const isCompact = () => props.variant === "compact";

  onMount(() => {
    const compact = isCompact();
    const ctx = canvas.getContext(
      "2d",
      compact ? { willReadFrequently: true } : undefined,
    );
    if (!ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // Dedicated offscreen canvas for hero so the actual interactive gradient can be
    // dynamically error-diffusion + ordered dithered at fine 2px dot scale and feathered
    // cleanly over the smooth full-res gradient via "source-atop" (0% -> 75% corner ramp)
    const ditherCanvas = compact ? null : document.createElement("canvas");
    const ditherCtx = ditherCanvas
      ? ditherCanvas.getContext("2d", { willReadFrequently: true })
      : null;
    let ditherW = 0;
    let ditherH = 0;

    let width = 0;
    let height = 0;
    let cssWidth = 0;
    let cssHeight = 0;
    let time = compact ? 36 : 0;
    let animationFrameId = 0;
    let mouseFrameId = 0;
    let isInView = !compact;

    // Precomputed 1D tables & reusable serpentine error-diffusion row buffers
    let sinAx = new Float32Array(0);
    let cosAx = new Float32Array(0);
    let sinBx = new Float32Array(0);
    let cosBx = new Float32Array(0);
    let uTable = new Float32Array(0);
    let sinAy = new Float32Array(0);
    let cosAy = new Float32Array(0);
    let sinBy = new Float32Array(0);
    let cosBy = new Float32Array(0);
    let errCurr = new Float32Array(0);
    let errNext = new Float32Array(0);
    // Precomputed static hero dither alpha mask (eliminates Math.sqrt per pixel per frame)
    let heroAlphaBytes = new Uint8Array(0);
    let heroFirstDitherRow = 0;

    // Mouse tracking in CSS pixels
    let mouseX = 0;
    let mouseY = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;

    const TARGET_FPS = 24;
    const FRAME_INTERVAL = 1000 / TARGET_FPS;
    let lastFrameTime = 0;

    const allocateCompactTables = (w: number, h: number) => {
      sinAx = new Float32Array(w);
      cosAx = new Float32Array(w);
      sinBx = new Float32Array(w);
      cosBx = new Float32Array(w);
      uTable = new Float32Array(w);
      const invW = w > 1 ? 1 / (w - 1) : 1;
      for (let x = 0; x < w; x++) uTable[x] = x * invW;

      sinAy = new Float32Array(h);
      cosAy = new Float32Array(h);
      sinBy = new Float32Array(h);
      cosBy = new Float32Array(h);
    };

    const allocateHeroTables = (dw: number, dh: number) => {
      uTable = new Float32Array(dw);
      const invW = dw > 1 ? 1 / (dw - 1) : 1;
      for (let x = 0; x < dw; x++) uTable[x] = x * invW;
      errCurr = new Float32Array(dw);
      errNext = new Float32Array(dw);

      heroAlphaBytes = new Uint8Array(dw * dh);
      const invH = dh > 1 ? 1 / (dh - 1) : 1;
      let firstRow = dh;
      for (let y = 0; y < dh; y++) {
        const v = y * invH;
        const topBand = v <= 0.12 ? 0 : Math.min(1, (v - 0.12) / 0.56);
        const topEase = topBand * topBand * (3 - 2 * topBand);
        if (topEase <= 0.005) continue;
        if (firstRow === dh) firstRow = y;
        const vWeight = v * 0.46;
        const rowBase = y * dw;
        for (let x = 0; x < dw; x++) {
          const corner = uTable[x] * 0.54 + vWeight;
          const alphaFactor = corner * Math.sqrt(corner) * topEase * 0.75;
          heroAlphaBytes[rowBase + x] =
            alphaFactor <= 0.008 ? 0 : Math.round(alphaFactor * 255);
        }
      }
      heroFirstDitherRow = firstRow;
    };

    const paintInteractiveGradient = (
      targetCtx: CanvasRenderingContext2D,
      w: number,
      h: number,
      f1x: number,
      f1y: number,
      f2x: number,
      f2y: number,
      rScale: number,
      compactMode: boolean,
    ) => {
      targetCtx.clearRect(0, 0, w, h);

      // First gradient — primary monochrome silver/graphite atmospheric field
      const gradient1 = targetCtx.createRadialGradient(
        f1x,
        f1y,
        0,
        f1x,
        f1y,
        rScale,
      );
      gradient1.addColorStop(0, "rgba(212, 212, 212, 0.8)");
      gradient1.addColorStop(0.3, "rgba(148, 148, 148, 0.46)");
      gradient1.addColorStop(0.55, "rgba(82, 82, 82, 0.24)");
      gradient1.addColorStop(0.88, "rgba(36, 36, 36, 0.08)");
      gradient1.addColorStop(1, "rgba(18, 18, 18, 0)");

      targetCtx.globalCompositeOperation = "source-over";
      targetCtx.fillStyle = gradient1;
      targetCtx.fillRect(0, 0, w, h);

      // Second gradient — secondary luminous white/pewter depth layer
      const gradient2 = targetCtx.createRadialGradient(
        f2x,
        f2y,
        0,
        f2x,
        f2y,
        rScale,
      );
      gradient2.addColorStop(0, "rgba(255, 255, 255, 0.58)");
      gradient2.addColorStop(0.38, "rgba(155, 155, 155, 0.3)");
      gradient2.addColorStop(0.88, "rgba(70, 70, 70, 0.1)");
      gradient2.addColorStop(1, "rgba(24, 24, 24, 0)");

      targetCtx.globalCompositeOperation = "screen";
      targetCtx.fillStyle = gradient2;
      targetCtx.fillRect(0, 0, w, h);

      // Top atmospheric shadow veil (keeps hero headline & navbar crisp)
      targetCtx.globalCompositeOperation = "source-over";
      const topGradient = targetCtx.createLinearGradient(
        0,
        0,
        0,
        h * (compactMode ? 0.48 : 0.6),
      );
      topGradient.addColorStop(
        0,
        compactMode ? "rgba(18, 18, 18, 0.86)" : "rgba(14, 14, 14, 0.96)",
      );
      topGradient.addColorStop(
        0.5,
        compactMode ? "rgba(18, 18, 18, 0.42)" : "rgba(18, 18, 18, 0.76)",
      );
      topGradient.addColorStop(1, "rgba(18, 18, 18, 0)");

      targetCtx.fillStyle = topGradient;
      targetCtx.fillRect(0, 0, w, h);
    };

    // Compact contact-strip dither (fine 1px mixed-pattern gradient)
    const applyCompactDither = () => {
      if (width <= 0 || height <= 0) return;
      const img = ctx.getImageData(0, 0, width, height);
      const data = img.data;

      const levels = 8;
      const step = 255 / levels;
      const spread = step * 1.12;
      const maxOpacity = 0.75;

      const phaseA = time * 0.065;
      const phaseB = time * 0.048;
      const drift = Math.floor(time * 0.25);

      for (let x = 0; x < width; x++) {
        const ax = x * 0.095 - phaseA;
        const bx = x * 0.06 + phaseB;
        sinAx[x] = Math.sin(ax);
        cosAx[x] = Math.cos(ax);
        sinBx[x] = Math.sin(bx);
        cosBx[x] = Math.cos(bx);
      }

      for (let y = 0; y < height; y++) {
        const ay = y * 0.075;
        const by = y * 0.09;
        sinAy[y] = Math.sin(ay);
        cosAy[y] = Math.cos(ay);
        sinBy[y] = Math.sin(by);
        cosBy[y] = Math.cos(by);
      }

      const invH = height > 1 ? 1 / (height - 1) : 1;
      const driftX = drift * 0.06711056;
      const driftY = (drift >> 1) * 0.00583715;
      const hatchShift = drift & 3;

      for (let y = 0; y < height; y++) {
        const vWeight = y * invH * 0.46;
        const row4 = (y & 3) << 2;
        const row8 = (y & 7) << 3;
        const sAy = sinAy[y];
        const cAy = cosAy[y];
        const sBy = sinBy[y];
        const cBy = cosBy[y];
        const ignY = y * 0.00583715 + driftY;
        const yHatch = y + hatchShift;
        let idx = y * width * 4;

        for (let x = 0; x < width; x++, idx += 4) {
          const a = data[idx + 3];
          if (a <= 4) {
            data[idx + 3] = 0;
            continue;
          }

          const corner = uTable[x] * 0.54 + vWeight;
          if (corner <= 0.02) continue;
          const ditherOpacity = corner * Math.sqrt(corner) * maxOpacity;

          const b8 = BAYER_8X8[row8 | (x & 7)];
          const b4 = BAYER_4X4[row4 | (x & 3)];

          const ignDot = x * 0.06711056 + driftX + ignY;
          const ignFrac = ignDot - Math.floor(ignDot);
          const ignProd = 52.9829189 * ignFrac;
          const ign = ignProd - Math.floor(ignProd) - 0.5;

          const diag = (((x + yHatch) & 3) + 0.5) * 0.25 - 0.5;

          const zone1 = 0.5 + 0.5 * (sinAx[x] * cAy + cosAx[x] * sAy);
          const zone2 = 0.5 + 0.5 * (cosBx[x] * cBy + sinBx[x] * sBy);

          const ordered = b8 * (1 - zone1 * 0.55) + b4 * (zone1 * 0.55);
          const organic = ign * 0.72 + diag * 0.28;
          const pattern =
            ordered * (0.68 - zone2 * 0.28) + organic * (0.32 + zone2 * 0.28);

          const offset = pattern * spread;
          const lum0 = data[idx];

          let lumD = Math.round((lum0 + offset) / step) * step;
          if (lumD < 0) lumD = 0;
          else if (lumD > 255) lumD = 255;

          const out = lum0 + (lumD - lum0) * ditherOpacity;
          data[idx] = out;
          data[idx + 1] = out;
          data[idx + 2] = out;

          if (a < 248) {
            let ad = Math.round((a + offset) / step) * step;
            if (ad < 0) ad = 0;
            else if (ad > 255) ad = 255;
            data[idx + 3] = a + (ad - a) * ditherOpacity;
          }
        }
      }

      ctx.putImageData(img, 0, 0);
    };

    // Hero dynamic dithering: renders the actual interactive gradient at fine 2px scale,
    // transforms its real pixels with serpentine Atkinson-damped error diffusion mixed
    // with 8x8 Bayer halftone (zero static, zero tiled wallpaper), and blends cleanly
    // over the smooth full-res canvas via "source-atop" from 0% (top-left) -> 75% (bottom-right)
    const compositeHeroDynamicDither = (
      focal1X: number,
      focal1Y: number,
      focal2X: number,
      focal2Y: number,
      radiusScale: number,
    ) => {
      if (!ditherCanvas || !ditherCtx || ditherW <= 0 || ditherH <= 0) return;

      const scaleX = ditherW / width;
      const scaleY = ditherH / height;

      paintInteractiveGradient(
        ditherCtx,
        ditherW,
        ditherH,
        focal1X * scaleX,
        focal1Y * scaleY,
        focal2X * scaleX,
        focal2Y * scaleY,
        radiusScale * ((scaleX + scaleY) * 0.5),
        false,
      );

      const startY = heroFirstDitherRow;
      if (startY >= ditherH) return;
      const activeH = ditherH - startY;

      // Read/write only the active dither band (skips the fully transparent top 12% band).
      const img = ditherCtx.getImageData(0, startY, ditherW, activeH);
      const data = img.data;

      errCurr.fill(0);
      errNext.fill(0);

      for (let ry = 0; ry < activeH; ry++) {
        const y = startY + ry;
        const row8 = (y & 7) << 3;
        // Serpentine scan eliminates directional streaking and keeps stippling organic
        const reverse = (y & 1) === 1;
        const startX = reverse ? ditherW - 1 : 0;
        const endX = reverse ? -1 : ditherW;
        const dir = reverse ? -1 : 1;
        const imgRowBase = ry * ditherW;
        const alphaRowBase = y * ditherW;
        const hasNextRow = ry + 1 < activeH;

        for (let x = startX; x !== endX; x += dir) {
          const idx = (imgRowBase + x) * 4;
          if (data[idx + 3] <= 4) {
            data[idx + 3] = 0;
            continue;
          }

          const alphaByte = heroAlphaBytes[alphaRowBase + x];
          if (alphaByte === 0) {
            data[idx + 3] = 0;
            continue;
          }

          // Single-channel monochrome error diffusion (pure achromatic grayscale + 3x faster)
          const acc = data[idx] + errCurr[x];
          const bias = HERO_BAYER_BIAS[row8 | (x & 7)];

          let lvl = ((acc + bias) * HERO_INV_STEP + 0.5) | 0;
          if (lvl < 0) lvl = 0;
          else if (lvl > HERO_LEVELS) lvl = HERO_LEVELS;

          const q = lvl * HERO_STEP;
          const err = acc - q;

          // Atkinson-damped Sierra-Lite diffusion (75% total propagation keeps motion calm & crisp)
          const nx = x + dir;
          if (nx >= 0 && nx < ditherW) {
            errCurr[nx] += err * 0.375;
          }

          if (hasNextRow) {
            errNext[x] += err * 0.1875;

            const bx = x - dir;
            if (bx >= 0 && bx < ditherW) {
              errNext[bx] += err * 0.1875;
            }
          }

          data[idx] = q;
          data[idx + 1] = q;
          data[idx + 2] = q;
          data[idx + 3] = alphaByte;
        }

        // Swap error row buffers for the next scanline
        const swap = errCurr;
        errCurr = errNext;
        errNext = swap;
        errNext.fill(0);
      }

      if (startY > 0) {
        ditherCtx.clearRect(0, 0, ditherW, startY);
      }
      ditherCtx.putImageData(img, 0, startY);

      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        ditherCanvas,
        0,
        startY,
        ditherW,
        activeH,
        0,
        (startY / ditherH) * height,
        width,
        (activeH / ditherH) * height,
      );
      ctx.restore();
    };

    const drawGradient = () => {
      if (width <= 0 || height <= 0) return;

      // Smooth mouse interpolation
      mouseX += (targetMouseX - mouseX) * 0.05;
      mouseY += (targetMouseY - mouseY) * 0.05;

      const moveSpeed = compact ? 0.022 : 0.015;
      const scaleSpeed = compact ? 0.012 : 0.0005;
      const t = time * moveSpeed;

      const normMouseX = cssWidth > 0 ? mouseX / cssWidth - 0.5 : 0;
      const normMouseY = cssHeight > 0 ? mouseY / cssHeight - 0.5 : 0;

      let focal1X: number;
      let focal1Y: number;
      let focal2X: number;
      let focal2Y: number;
      let radiusScale: number;

      if (compact) {
        const span = Math.max(width, height);
        focal1X =
          width * 0.72 +
          Math.sin(t * 1.2) * width * 0.55 +
          normMouseX * width * 0.5;
        focal1Y =
          height * 0.88 +
          Math.cos(t) * height * 0.32 +
          normMouseY * height * 0.35;
        focal2X = width * 0.25 + Math.cos(t * 0.9) * width * 0.5;
        focal2Y = height * 0.52 + Math.sin(t * 1.15) * height * 0.36;
        radiusScale = span * (1.35 + Math.sin(time * scaleSpeed) * 0.14);
      } else {
        const mouseInfluenceX = normMouseX * width;
        const mouseInfluenceY = normMouseY * height;
        focal1X = width + Math.sin(t) * width * -0.25 + mouseInfluenceX;
        focal1Y = height * 1.5 + Math.cos(t) * height * 0.15 + mouseInfluenceY;
        focal2X = width * 0.1 + Math.sin(t) * width * 0.25;
        focal2Y = height * 1.5 + Math.cos(t) * height * 0.15;
        radiusScale = height * 0.75 * (3 + Math.sin(time * scaleSpeed) * 0.1);
      }

      paintInteractiveGradient(
        ctx,
        width,
        height,
        focal1X,
        focal1Y,
        focal2X,
        focal2Y,
        radiusScale,
        compact,
      );

      if (compact) {
        applyCompactDither();
      } else {
        compositeHeroDynamicDither(
          focal1X,
          focal1Y,
          focal2X,
          focal2Y,
          radiusScale,
        );
      }
    };

    const shouldPause = () =>
      motion.matches ||
      document.hidden ||
      (compact ? !isInView : !props.keepAlive && window.scrollY >= 1000);

    const animate = (currentTime: number) => {
      if (shouldPause()) {
        animationFrameId = 0;
        return;
      }
      const elapsed = currentTime - lastFrameTime;

      if (elapsed >= FRAME_INTERVAL) {
        lastFrameTime = currentTime - (elapsed % FRAME_INTERVAL);
        time++;
        drawGradient();
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    const startLoop = () => {
      if (animationFrameId) return;
      lastFrameTime = performance.now();
      animationFrameId = requestAnimationFrame(animate);
    };

    const stopLoop = () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = 0;
      }
    };

    const updatePlayback = () => {
      if (shouldPause()) {
        stopLoop();
      } else {
        startLoop();
      }
    };

    const resize = () => {
      if (compact) {
        const rect = container.getBoundingClientRect();
        cssWidth = Math.max(1, Math.round(rect.width));
        cssHeight = Math.max(1, Math.round(rect.height));

        const maxPixels = 90_000;
        const estimatedPixels = cssWidth * cssHeight;
        const scale =
          estimatedPixels > maxPixels
            ? Math.sqrt(estimatedPixels / maxPixels)
            : 1;

        const nextW = Math.max(1, Math.ceil(cssWidth / scale));
        const nextH = Math.max(1, Math.ceil(cssHeight / scale));
        if (nextW !== width || nextH !== height) {
          width = canvas.width = nextW;
          height = canvas.height = nextH;
          allocateCompactTables(nextW, nextH);
        }
      } else {
        cssWidth = window.innerWidth;
        cssHeight = window.innerHeight;
        if (cssWidth !== width || cssHeight !== height) {
          width = canvas.width = cssWidth;
          height = canvas.height = cssHeight;
        }

        // Fine 2px dither buffer, capped cleanly on 4K viewports
        const baseDot = 2;
        const maxDitherPixels = 320_000;
        const estimated = (cssWidth / baseDot) * (cssHeight / baseDot);
        const dotScale =
          estimated > maxDitherPixels
            ? baseDot * Math.sqrt(estimated / maxDitherPixels)
            : baseDot;

        const nextDW = Math.max(1, Math.ceil(cssWidth / dotScale));
        const nextDH = Math.max(1, Math.ceil(cssHeight / dotScale));
        if (ditherCanvas && (nextDW !== ditherW || nextDH !== ditherH)) {
          ditherW = ditherCanvas.width = nextDW;
          ditherH = ditherCanvas.height = nextDH;
          allocateHeroTables(ditherW, ditherH);
        }
      }

      if (mouseX === 0 && mouseY === 0) {
        mouseX = targetMouseX = cssWidth / 2;
        mouseY = targetMouseY = cssHeight / 2;
      }
      drawGradient();
    };

    // Pointer handler — non-touch only, skipped when paused, throttled via rAF
    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || shouldPause() || mouseFrameId) return;
      const { clientX, clientY } = e;
      mouseFrameId = requestAnimationFrame(() => {
        if (compact) {
          const rect = container.getBoundingClientRect();
          targetMouseX = clientX - rect.left;
          targetMouseY = clientY - rect.top;
        } else {
          targetMouseX = clientX;
          targetMouseY = clientY;
        }
        mouseFrameId = 0;
      });
    };

    resize();

    let resizeObserver: ResizeObserver | undefined;
    let intersectionObserver: IntersectionObserver | undefined;

    if (compact) {
      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(container);
      } else {
        window.addEventListener("resize", resize, { passive: true });
      }
      if (typeof IntersectionObserver !== "undefined") {
        intersectionObserver = new IntersectionObserver(
          (entries) => {
            isInView = entries.some((entry) => entry.isIntersecting);
            updatePlayback();
          },
          { threshold: 0.01 },
        );
        intersectionObserver.observe(container);
      }
    } else {
      window.addEventListener("resize", resize, { passive: true });
      if (!props.keepAlive) {
        document.addEventListener("scroll", updatePlayback, { passive: true });
      }
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("visibilitychange", updatePlayback);
    motion.addEventListener("change", updatePlayback);
    canvas.classList.add("opacity-100");
    updatePlayback();

    onCleanup(() => {
      stopLoop();
      cancelAnimationFrame(mouseFrameId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handlePointerMove);
      if (!compact && !props.keepAlive) {
        document.removeEventListener("scroll", updatePlayback);
      }
      document.removeEventListener("visibilitychange", updatePlayback);
      motion.removeEventListener("change", updatePlayback);
    });
  });

  return (
    <div
      ref={container}
      aria-hidden="true"
      class={`${
        isCompact()
          ? "pointer-events-none absolute inset-0 w-full h-full"
          : "pointer-events-none fixed top-0 left-0 inset-0 z-0 w-full h-full"
      } bg-linear-to-t from-neutral-700/80 via-neutral-900/35 not-dark:from-neutral-300/85 not-dark:via-neutral-200/35 to-transparent ${props.class ?? ""}`}
    >
      <canvas
        ref={canvas}
        class="block w-full h-full def__animate not-dark:invert contrast-125 brightness-110 opacity-0"
        style={
          isCompact()
            ? "image-rendering: pixelated; transform-origin: center;"
            : "image-rendering: auto; transform-origin: center;"
        }
      />
    </div>
  );
}
