import { onCleanup, onMount } from "solid-js";
import type SceneManager from "~/three/SceneManager";

export default function Panel3d(props: { model: string }) {
  let wrapper!: HTMLDivElement;

  onMount(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let sceneManager: SceneManager | undefined;
    let disposed = false;
    let isLoading = false;
    let failed = false;
    let inView = false;
    let lastAllowMotion: boolean | undefined;
    let scrollRaf = 0;

    const updatePlayback = () => {
      if (!sceneManager || disposed) return;
      const maxActiveScroll = Math.max(960, window.innerHeight * 1.35);
      const allowMotion = !motion.matches && !document.hidden && inView && window.scrollY < maxActiveScroll;
      if (allowMotion === lastAllowMotion) return;
      lastAllowMotion = allowMotion;
      sceneManager.setMotionEnabled(allowMotion);
      if (allowMotion) sceneManager.startAnimation();
      else sceneManager.stopAnimation();
    };
    const scheduleScrollPlayback = () => {
      if (!scrollRaf) {
        scrollRaf = requestAnimationFrame(() => {
          scrollRaf = 0;
          updatePlayback();
        });
      }
    };
    const resize = () => {
      sceneManager?.handleResize(wrapper);
      lastAllowMotion = undefined;
      updatePlayback();
    };
    const ensureScene = async () => {
      if (sceneManager || isLoading || failed || disposed) return;
      isLoading = true;
      try {
        const mod = await import("~/three/SceneManager");
        if (disposed) return;
        sceneManager = new mod.default(8);
        sceneManager.init(wrapper, props.model);
        updatePlayback();
      } catch {
        failed = true;
        sceneManager?.dispose();
        sceneManager = undefined;
      } finally {
        isLoading = false;
      }
    };

    const observer = new IntersectionObserver((entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      wrapper.classList.toggle("scrolled", !inView);
      if (inView) void ensureScene();
      updatePlayback();
    }, { threshold: 0.25 });
    observer.observe(wrapper);
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("scroll", scheduleScrollPlayback, { passive: true });
    document.addEventListener("visibilitychange", updatePlayback);
    motion.addEventListener("change", updatePlayback);

    onCleanup(() => {
      disposed = true;
      cancelAnimationFrame(scrollRaf);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", scheduleScrollPlayback);
      document.removeEventListener("visibilitychange", updatePlayback);
      motion.removeEventListener("change", updatePlayback);
      sceneManager?.dispose();
    });
  });

  return (
    <div
      aria-hidden="true"
      class="absolute top-0 left-0 h-full mx-auto w-full z-0 not-dark:invert brightness-125 pointer-events-none"
    >
      <div
        ref={wrapper}
        class="hero-3d-lens absolute inset-0 h-full w-full pointer-events-none"
      />
    </div>
  );
}
