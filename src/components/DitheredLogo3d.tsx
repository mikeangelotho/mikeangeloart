import { createSignal, onSettled } from "solid-js";
import type DitherLogoScene from "~/three/DitherLogoScene";

export interface DitherLogoDissolveState {
  /** Scroll-driven dissolve progress in [0..1] (0 = intact, 1 = fully dithered away). */
  value: number;
  /** @internal sync callback attached while the scene is mounted. */
  _sync?: () => void;
}

export function setDitherLogoDissolve(
  state: DitherLogoDissolveState,
  value: number,
) {
  const clamped = value <= 0 ? 0 : value >= 1 ? 1 : value;
  if (Math.abs(state.value - clamped) < 0.001) return;
  state.value = clamped;
  state._sync?.();
}

export interface DitheredLogo3dProps {
  model: string;
  dissolveState?: DitherLogoDissolveState;
  class?: string;
}

/**
 * Hero 3D logo with a live animated dithering pass masked strictly to the
 * spinning Three.js geometry. Lazy-loads WebGL in view, pauses offscreen or
 * when tab-hidden, and freezes to a single crisp frame under reduced motion.
 */
export default function DitheredLogo3d(props: DitheredLogo3dProps) {
  let wrapper!: HTMLDivElement;
  const [ready, setReady] = createSignal(false);

  onSettled(() => {
    if (import.meta.env.SSR) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let scene: DitherLogoScene | undefined;
    let disposed = false;
    let isLoading = false;
    let failed = false;
    let inView = false;
    let lastAllowMotion: boolean | undefined;
    let scrollRaf = 0;

    const updatePlayback = () => {
      if (!scene || disposed) return;
      const dissolved = (props.dissolveState?.value ?? 0) >= 0.999;
      const maxActiveScroll = Math.max(960, window.innerHeight * 1.35);
      const allowMotion =
        !motion.matches &&
        !document.hidden &&
        !dissolved &&
        inView &&
        window.scrollY < maxActiveScroll;
      if (allowMotion === lastAllowMotion) return;
      lastAllowMotion = allowMotion;
      scene.setMotionEnabled(allowMotion);
      if (allowMotion) scene.startAnimation();
      else scene.stopAnimation();
    };

    const scheduleScrollPlayback = () => {
      if (!scrollRaf) {
        scrollRaf = requestAnimationFrame(() => {
          scrollRaf = 0;
          updatePlayback();
        });
      }
    };

    const handleResize = () => {
      scene?.handleResize(wrapper);
      lastAllowMotion = undefined;
      updatePlayback();
    };

    const ensureScene = async () => {
      if (scene || isLoading || failed || disposed) return;
      isLoading = true;
      try {
        const mod = await import("~/three/DitherLogoScene");
        if (disposed) return;
        scene = new mod.default({
          onReady: () => {
            if (!disposed) setReady(true);
          },
        });
        scene.init(wrapper, props.model);
        if (props.dissolveState) {
          const state = props.dissolveState;
          const syncDissolve = () => {
            scene?.setDissolve(state.value);
            updatePlayback();
          };
          state._sync = syncDissolve;
          syncDissolve();
        }
        scene.setDarkMode(document.documentElement.classList.contains("dark"));
        updatePlayback();
      } catch {
        failed = true;
        scene?.dispose();
        scene = undefined;
      } finally {
        isLoading = false;
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting);
        if (inView) void ensureScene();
        updatePlayback();
      },
      { threshold: 0.15 },
    );
    observer.observe(wrapper);

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(wrapper);
    } else {
      window.addEventListener("resize", handleResize, { passive: true });
    }

    const themeObserver = new MutationObserver(() => {
      scene?.setDarkMode(document.documentElement.classList.contains("dark"));
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    window.addEventListener("scroll", scheduleScrollPlayback, { passive: true });
    document.addEventListener("visibilitychange", updatePlayback);
    motion.addEventListener("change", updatePlayback);

    return () => {
      disposed = true;
      if (props.dissolveState) props.dissolveState._sync = undefined;
      cancelAnimationFrame(scrollRaf);
      observer.disconnect();
      themeObserver.disconnect();
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", scheduleScrollPlayback);
      document.removeEventListener("visibilitychange", updatePlayback);
      motion.removeEventListener("change", updatePlayback);
      scene?.dispose();
    };
  });

  return (
    <div
      aria-hidden="true"
      class={`pointer-events-none absolute inset-0 z-0 h-full w-full transition-opacity duration-500 ease-out ${
        ready() ? "opacity-[0.28] dark:opacity-[0.17]" : "opacity-0"
      } ${props.class ?? ""}`}
    >
      <div
        ref={wrapper}
        class="pointer-events-none absolute inset-0 h-full w-full"
      />
    </div>
  );
}
