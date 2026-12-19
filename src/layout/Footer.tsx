import { useLocation } from "@solidjs/router";
import { createEffect, createSignal, onSettled } from "solid-js";
import BackToTop from "~/components/BackToTop";
import Icon from "~/components/Icon";
import ThemeToggle from "~/components/ThemeToggle";
import { siteContent } from "~/content/site-content";

export default function Footer() {
  let footerEl!: HTMLElement;
  const location = useLocation();
  const [nearBottom, setNearBottom] = createSignal(false);

  let rafId = 0;
  let mounted = false;

  const checkProximity = () => {
    rafId = 0;
    if (!mounted) return;
    const scrollHeight = document.documentElement.scrollHeight;
    const distanceFromBottom =
      scrollHeight - (window.scrollY + window.innerHeight);
    setNearBottom(distanceFromBottom <= 160);
  };

  const scheduleCheck = () => {
    if (mounted && !rafId) rafId = requestAnimationFrame(checkProximity);
  };

  onSettled(() => {
    mounted = true;
    window.addEventListener("scroll", scheduleCheck, { passive: true });
    window.addEventListener("resize", scheduleCheck, { passive: true });

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(scheduleCheck);
      resizeObserver.observe(document.body);
    }

    checkProximity();

    return () => {
      mounted = false;
      cancelAnimationFrame(rafId);
      rafId = 0;
      window.removeEventListener("scroll", scheduleCheck);
      window.removeEventListener("resize", scheduleCheck);
      resizeObserver?.disconnect();
    };
  });

  createEffect(
    () => nearBottom(),
    (isNear) => {
      if (footerEl) footerEl.inert = !isNear;
    },
  );

  createEffect(
    () => location.pathname,
    () => {
      scheduleCheck();
    },
  );

  return (
    <footer
      ref={footerEl}
      aria-hidden={!nearBottom() ? "true" : "false"}
      inert={!nearBottom() ? true : undefined}
      class={`fixed inset-x-0 bottom-0 z-40 w-full border-t border-black/15 bg-canvas text-black transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] dark:border-white/15 dark:text-white ${
        nearBottom()
          ? "pointer-events-auto translate-y-0"
          : "pointer-events-none translate-y-full"
      }`}
    >
      <div class="mx-auto flex w-full max-w-[100rem] items-center justify-between gap-2 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-black/75 dark:text-white/75 sm:gap-3 sm:px-6 sm:py-3.5">
        <span class="inline-flex min-h-11 items-center whitespace-nowrap text-xs tracking-wider text-black/65 dark:text-white/65">
          © 2026 {siteContent.name}
        </span>

        <div class="flex shrink-0 items-center justify-end gap-0.5 sm:gap-1.5">
          <div class="flex items-center gap-0.5 text-black dark:text-white sm:gap-1">
            <Icon name="linkedin" width={18} height={18} />
            <Icon name="github" width={18} height={18} />
            <ThemeToggle />
          </div>
          <span
            aria-hidden="true"
            class="mx-0.5 h-5 w-px bg-black/15 dark:bg-white/15 sm:mx-1.5"
          />
          <BackToTop />
        </div>
      </div>
    </footer>
  );
}
