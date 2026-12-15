import { Show, createSignal, onCleanup, onMount } from "solid-js";

const FILTER_ID = "viewport-edge-bend";
const DISPLACEMENT_SCALE = 78;
const FADE_RAMP_PX = 260;

/**
 * Generates an 8-bit sRGB displacement map PNG encoding a smooth 2.5D curved-bevel
 * optical bend with subtle architectural glass micro-distortion along the top edge:
 * - Red channel (X): flares left/right sides outward as content nears y = 0,
 *   creating a pronounced convex outward bow layered with glass refraction ripples.
 * - Green channel (Y): monotonic positive curvature (y' = y + k * u^2.15) with a
 *   subtle organic wave distortion that tapers cleanly to 0 at the bottom seam.
 */
function createBevelDisplacementMap(width = 512, height = 128): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let y = 0; y < height; y++) {
    // u = 1 at top edge (y = 0), u = 0 at bottom of lens (y = height - 1)
    const u = 1 - y / (height - 1);
    const bendY = Math.pow(u, 2.15);
    const bendX = Math.pow(u, 1.45);
    const distortY = Math.pow(u, 1.55);
    // Keep vertical magnification balanced while DISPLACEMENT_SCALE boosts outward X flare
    const baseG = 128 + bendY * 82;

    for (let x = 0; x < width; x++) {
      const nx = (x / (width - 1)) * 2 - 1; // [-1, 1]
      // Smooth edge rolloff so extreme left/right viewport margins never clamp
      const edgeWindow = 1 - Math.pow(Math.abs(nx), 5);
      const env = distortY * edgeWindow;

      // Subtle multi-harmonic optical glass ripple (organic cast-glass distortion)
      const rippleX =
        Math.sin(nx * 21.0 + u * 4.4) * 0.52 +
        Math.sin(nx * 53.0 - u * 7.8) * 0.3 +
        Math.cos(nx * 97.0 + u * 11.2) * 0.18;
      const rippleY =
        Math.cos(nx * 17.0 - u * 5.6) * 0.5 +
        Math.sin(nx * 43.0 + u * 9.2) * 0.32 +
        Math.sin(nx * 83.0 - u * 6.4) * 0.18;

      const rVal = Math.max(
        0,
        Math.min(255, Math.round(128 - nx * edgeWindow * bendX * 114 + rippleX * env * 11)),
      );
      const gVal = Math.max(
        0,
        Math.min(255, Math.round(baseG + rippleY * env * 8)),
      );
      const idx = (y * width + x) * 4;
      data[idx] = rVal;
      data[idx + 1] = gVal;
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL("image/png");
}

/**
 * Top-only curved glass optical bend & progressive blur edge (z-30: above scrolling
 * content at z-2, directly below fixed Navbar at z-100). Hidden cleanly at scrollY = 0
 * and ramps smoothly to full strength over the first 48px of scrolling so it is always
 * pre-warmed and engaged before content reaches the navbar (zero delayed pop-in).
 * Uses a real SVG feDisplacementMap refractive bend in Chromium paired with 5
 * progressive optical blur strata across all browsers — no milky white overlay.
 */
export default function ViewportEdgeBlur() {
  let lensEl!: HTMLDivElement;
  const [mapUrl, setMapUrl] = createSignal("");
  const [lensSize, setLensSize] = createSignal({ w: 1440, h: 84 });

  onMount(() => {
    const syncSize = () => {
      if (!lensEl) return;
      const rect = lensEl.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width || window.innerWidth));
      const h = Math.max(1, Math.round(rect.height || 84));
      setLensSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    let scrollFrame = 0;
    let lastOpacity = -1;
    const updateScroll = () => {
      scrollFrame = 0;
      const y = Math.max(0, window.scrollY);
      const t = Math.min(1, y / FADE_RAMP_PX);
      // Smoothstep easing so the lens emerges subtly at first and reaches full
      // strength gradually by the time scrolled content approaches the navbar.
      const eased = t * t * (3 - 2 * t);
      const next = Math.round(eased * 1000) / 1000;
      if (next === lastOpacity) return;
      lastOpacity = next;
      lensEl.style.setProperty("--lens-opacity", `${next}`);
    };
    const scheduleScroll = () => {
      // Fast-path skip once fully engaged and still past the fade ramp zone.
      if (lastOpacity === 1 && window.scrollY >= FADE_RAMP_PX) return;
      if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
    };

    syncSize();
    const dataUrl = createBevelDisplacementMap();
    if (dataUrl) {
      // Pre-decode the displacement PNG immediately so Chromium never stalls on first scroll.
      const preloader = new Image();
      preloader.src = dataUrl;
      void preloader.decode?.().catch(() => {});
      setMapUrl(dataUrl);
    }
    updateScroll();

    window.addEventListener("scroll", scheduleScroll, { passive: true });

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined" && lensEl) {
      resizeObserver = new ResizeObserver(syncSize);
      resizeObserver.observe(lensEl);
    } else {
      window.addEventListener("resize", syncSize, { passive: true });
    }

    onCleanup(() => {
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener("scroll", scheduleScroll);
      if (!resizeObserver) window.removeEventListener("resize", syncSize);
      resizeObserver?.disconnect();
    });
  });

  return (
    <>
      <Show when={mapUrl()}>
        {(url) => (
          <svg
            aria-hidden="true"
            {...{ focusable: "false" }}
            class="pointer-events-none fixed left-0 top-0 h-0 w-0 overflow-hidden"
          >
            <defs>
              <filter
                id={FILTER_ID}
                x="0"
                y="0"
                width={lensSize().w}
                height={lensSize().h}
                filterUnits="userSpaceOnUse"
                primitiveUnits="userSpaceOnUse"
                color-interpolation-filters="sRGB"
              >
                <feImage
                  href={url()}
                  x="0"
                  y="0"
                  width={lensSize().w}
                  height={lensSize().h}
                  preserveAspectRatio="none"
                  result="bendMap"
                />
                <feDisplacementMap
                  in="SourceGraphic"
                  in2="bendMap"
                  scale={DISPLACEMENT_SCALE}
                  xChannelSelector="R"
                  yChannelSelector="G"
                />
              </filter>
            </defs>
          </svg>
        )}
      </Show>

      <div
        ref={lensEl}
        aria-hidden="true"
        class="viewport-edge-lens viewport-edge-lens--top pointer-events-none fixed inset-x-0 top-0 z-30"
        style={{ "--lens-opacity": "0" }}
      >
        {/* Real optical curved-bevel displacement layer (Chromium; safely ignored elsewhere) */}
        <Show when={mapUrl()}>
          <span class="viewport-edge-lens__refract" />
        </Show>
        {/* 5 progressive Gaussian blur strata ramping into the curved top edge */}
        <span class="viewport-edge-lens__layer viewport-edge-lens__layer--l1" />
        <span class="viewport-edge-lens__layer viewport-edge-lens__layer--l2" />
        <span class="viewport-edge-lens__layer viewport-edge-lens__layer--l3" />
        <span class="viewport-edge-lens__layer viewport-edge-lens__layer--l4" />
        <span class="viewport-edge-lens__layer viewport-edge-lens__layer--l5" />
        {/* Delicate curved-bevel specular rim & subtle receding-tangent depth */}
        <span class="viewport-edge-lens__bevel" />
      </div>
    </>
  );
}
