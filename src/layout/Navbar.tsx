import { useLocation } from "@solidjs/router";
import { createEffect, createSignal, For, onSettled, Show } from "solid-js";
import ActionIcon from "~/components/ActionIcon";
import { siteContent } from "~/content/site-content";
import { getHeroIntroScrollProgress } from "~/utils/scroll-navigation";

const links = [
  {
    label: "Work",
    subtitle: "Selected case studies",
    slug: "/projects",
  },
  {
    label: "Builds",
    subtitle: "Software & creative tech",
    slug: "/personal",
  },
  {
    label: "About",
    subtitle: "Profile, experience & stack",
    slug: "/about",
  },
];

/**
 * On-brand crisp pixel-matrix menu/close icon mirroring the site's staggered
 * micro-square equalizer motif (shape-rendering="crispEdges", zero rounding).
 */
function MenuGlyph(props: { open?: boolean }) {
  return (
    <Show
      when={props.open}
      fallback={
        <svg
          aria-hidden="true"
          {...{ focusable: "false" }}
          width="19"
          height="13"
          viewBox="0 0 19 13"
          fill="currentColor"
          shape-rendering="crispEdges"
          class="nav-menu-glyph inline-block shrink-0"
        >
          {/* Row 1: 5 crisp 3x3 pixel tiles (full signal) */}
          <rect x="0" y="0" width="3" height="3" />
          <rect x="4" y="0" width="3" height="3" />
          <rect x="8" y="0" width="3" height="3" />
          <rect x="12" y="0" width="3" height="3" />
          <rect x="16" y="0" width="3" height="3" />
          {/* Row 2: 4 staggered 3x3 tiles (+ 5th hover tile) */}
          <rect x="0" y="5" width="3" height="3" opacity="0.86" />
          <rect x="4" y="5" width="3" height="3" opacity="0.86" />
          <rect x="8" y="5" width="3" height="3" opacity="0.86" />
          <rect x="12" y="5" width="3" height="3" opacity="0.86" />
          <rect x="16" y="5" width="3" height="3" class="nav-menu-glyph__ext-b" />
          {/* Row 3: 3 staggered 3x3 tiles (+ 4th hover tile) */}
          <rect x="0" y="10" width="3" height="3" opacity="0.62" />
          <rect x="4" y="10" width="3" height="3" opacity="0.62" />
          <rect x="8" y="10" width="3" height="3" opacity="0.62" />
          <rect x="12" y="10" width="3" height="3" class="nav-menu-glyph__ext-c" />
        </svg>
      }
    >
      <svg
        aria-hidden="true"
        {...{ focusable: "false" }}
        width="15"
        height="15"
        viewBox="0 0 15 15"
        fill="currentColor"
        shape-rendering="crispEdges"
        class="inline-block shrink-0"
      >
        {/* Symmetrical 3x3 corner-connected pixel close mark */}
        <rect x="0" y="0" width="3" height="3" />
        <rect x="12" y="0" width="3" height="3" />
        <rect x="3" y="3" width="3" height="3" />
        <rect x="9" y="3" width="3" height="3" />
        <rect x="6" y="6" width="3" height="3" />
        <rect x="3" y="9" width="3" height="3" />
        <rect x="9" y="9" width="3" height="3" />
        <rect x="0" y="12" width="3" height="3" />
        <rect x="12" y="12" width="3" height="3" />
      </svg>
    </Show>
  );
}

export default function Navbar() {
  let navCutoffEl!: HTMLDivElement;
  let navBorderLayerEl!: HTMLDivElement;
  let navPillEl!: HTMLDivElement;
  let menuButton!: HTMLButtonElement;
  let menuDialog: HTMLDialogElement | undefined;
  const location = useLocation();
  const [showMobileMenu, setShowMobileMenu] = createSignal(false);

  const isLinkActive = (slug: string) =>
    location.pathname === slug ||
    (slug === "/projects" && location.pathname.startsWith("/projects/"));

  let currentPathname = "/";
  let scrollFrame = 0;
  let routeFrame = 0;
  let lastProgress = -1;
  let lastCutoff = -1;
  let stableWidth = 0;
  let stableVh = 844;
  let mounted = false;

  const updateNav = () => {
    scrollFrame = 0;
    if (!mounted) return;
    const isHome = currentPathname === "/";
    const raw = isHome
      ? getHeroIntroScrollProgress(window.scrollY, stableVh)
      : Math.max(0, Math.min(1, (window.scrollY - 4) / 48));
    // Symmetric smoothstep easing so down-scroll and up-scroll timing match
    const eased = raw * raw * (3 - 2 * raw);
    if (
      Math.abs(eased - lastProgress) >= 0.002 ||
      (eased === 0 && lastProgress !== 0) ||
      (eased === 1 && lastProgress !== 1)
    ) {
      lastProgress = eased;
      const progressValue = eased.toFixed(3);
      navPillEl?.style.setProperty("--nav-progress", progressValue);
      navBorderLayerEl?.style.setProperty("--nav-progress", progressValue);
    }
    const cutoff = isHome
      ? Math.max(0, Math.min(1, window.scrollY / 60))
      : 1;
    if (
      Math.abs(cutoff - lastCutoff) >= 0.005 ||
      (cutoff === 0 && lastCutoff !== 0) ||
      (cutoff === 1 && lastCutoff !== 1)
    ) {
      lastCutoff = cutoff;
      navCutoffEl?.style.setProperty("--nav-cutoff-opacity", cutoff.toFixed(3));
    }
  };

  onSettled(() => {
    mounted = true;
    currentPathname = location.pathname;
    stableWidth = window.innerWidth;
    stableVh = window.innerHeight || 844;
    const handleScroll = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(updateNav);
    };
    const desktop = window.matchMedia("(min-width: 1024px)");
    const handleResize = () => {
      if (desktop.matches) setShowMobileMenu(false);
      if (desktop.matches || Math.abs(window.innerWidth - stableWidth) >= 2) {
        stableWidth = window.innerWidth;
        stableVh = window.innerHeight || 844;
      }
      handleScroll();
    };
    updateNav();
    const restoreFrame = requestAnimationFrame(updateNav);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("pageshow", handleScroll, { passive: true });
    desktop.addEventListener("change", handleResize);
    window.addEventListener("resize", handleResize);

    return () => {
      mounted = false;
      cancelAnimationFrame(scrollFrame);
      cancelAnimationFrame(routeFrame);
      cancelAnimationFrame(restoreFrame);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("pageshow", handleScroll);
      desktop.removeEventListener("change", handleResize);
      window.removeEventListener("resize", handleResize);
    };
  });

  createEffect(
    () => location.pathname,
    (pathname) => {
      currentPathname = pathname;
      setShowMobileMenu(false);
      if (!mounted) return;
      updateNav();
      cancelAnimationFrame(routeFrame);
      routeFrame = requestAnimationFrame(updateNav);
    },
  );

  createEffect(
    () => showMobileMenu(),
    (open) => {
      if (!open) return;
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      let cancelled = false;
      queueMicrotask(() => {
        if (cancelled || !menuDialog?.isConnected) return;
        menuDialog.showModal();
        menuDialog.querySelector<HTMLAnchorElement>("nav ul a")?.focus();
      });
      return () => {
        cancelled = true;
        menuDialog?.close();
        document.body.style.overflow = previousOverflow;
        const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
        if (menuButton?.isConnected && !isDesktop) menuButton.focus();
      };
    },
  );

  return (
    <>
      <div
        ref={navCutoffEl}
        aria-hidden="true"
        class="nav-top-cutoff pointer-events-none fixed inset-x-0 top-0 z-90"
      />
      <div
        ref={navBorderLayerEl}
        aria-hidden="true"
        class="nav-pill-border-layer pointer-events-none fixed inset-x-0 top-0 z-110 mx-auto w-full max-w-[100rem] px-6 pt-3"
      >
        <div class="relative h-[3.25rem] w-full">
          <div class="nav-pill-border absolute -inset-px" />
        </div>
      </div>
      <nav
        aria-label="Main navigation"
        class="pointer-events-none fixed inset-x-0 top-0 z-100 mx-auto w-full max-w-[100rem] px-6 pt-3 text-black dark:text-white"
      >
        <div
          ref={navPillEl}
          class="nav-pill pointer-events-auto relative flex min-h-[3.25rem] w-full items-center justify-between py-1"
        >
          <div
            aria-hidden="true"
            class="nav-pill-surface pointer-events-none absolute inset-0"
          />
          <a
            href="/"
            aria-label="Mike Angelo home"
            class="nav-pill-brand group relative z-10 font-sans flex items-center min-h-11 gap-2.5 sm:gap-3"
          >
            <img
              src="https://cdn.mikeangelo.art/MA_Logo_SharpMA_White.svg"
              loading="eager"
              width="28"
              height="28"
              class="h-7 w-7 shrink-0 not-dark:invert"
              alt=""
            />
            <span
              aria-hidden="true"
              class="font-sans text-base uppercase whitespace-nowrap"
            >
              {siteContent.name}
            </span>
          </a>

          <div class="nav-pill-desktop-actions relative z-10 hidden lg:flex items-center gap-2.5">
            <ul class="flex items-center gap-2.5">
              <For each={links}>
                {(link) => (
                  <li>
                    <a
                      class="inline-flex items-center px-1.5 py-0.5 leading-tight text-base uppercase tracking-wide transition-colors duration-200 hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black"
                      aria-current={
                        location.pathname === link.slug ? "page" : undefined
                      }
                      href={link.slug}
                    >
                      <span
                        class={
                          isLinkActive(link.slug) ? "eq-active" : undefined
                        }
                      >
                        {link.label}
                      </span>
                    </a>
                  </li>
                )}
              </For>
            </ul>
            <span
              aria-hidden="true"
              class="h-4 w-px bg-black/15 dark:bg-white/15"
            />
            <a
              href="/#contact"
              aria-label="Contact"
              title="Contact"
              class="inline-flex h-9 w-9 items-center justify-center text-current transition-colors duration-200 hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <ActionIcon name="mail" size={18} strokeWidth={1.6} />
            </a>
          </div>

          <div class="nav-pill-mobile-actions relative z-10 flex items-center gap-2 lg:hidden">
            <a
              href="/#contact"
              aria-label="Contact"
              title="Contact"
              class="nav-pill-mobile-btn relative flex h-9 w-9 items-center justify-center bg-transparent text-current after:absolute after:-inset-1 after:content-[''] transition-colors duration-200 hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black"
            >
              <ActionIcon name="mail" size={17} strokeWidth={1.6} />
            </a>
            <button
              ref={menuButton}
              type="button"
              class="nav-pill-mobile-btn nav-menu-trigger group relative cursor-pointer bg-transparent text-current h-9 w-9 after:absolute after:-inset-1 after:content-[''] transition-colors duration-200 flex items-center justify-center hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black"
              onClick={() => setShowMobileMenu((open) => !open)}
              aria-label="Open navigation menu"
              aria-expanded={showMobileMenu() ? "true" : "false"}
              aria-controls="mobile-navigation"
            >
              <MenuGlyph />
            </button>
          </div>
        </div>
      </nav>

      <Show when={showMobileMenu()}>
        <dialog
          ref={menuDialog}
          id="mobile-navigation"
          aria-label="Navigation menu"
          onCancel={(event) => {
            event.preventDefault();
            setShowMobileMenu(false);
          }}
          class="mobile-menu-dialog fixed inset-0 m-0 w-screen h-dvh max-w-none max-h-none border-0 p-0 bg-transparent text-black dark:text-white overflow-hidden"
          data-lenis-prevent
        >
          <div class="mobile-menu-surface flex h-full w-full flex-col">
            {/* Top header bar aligned subpixel-for-subpixel with <Navbar /> */}
            <header class="flex w-full shrink-0 items-center justify-between border-b border-b-black/15 px-6 py-3 dark:border-b-white/15">
              <a
                href="/"
                aria-label="Mike Angelo home"
                onClick={() => setShowMobileMenu(false)}
                class="group font-sans flex items-center min-h-11 gap-3"
              >
                <img
                  src="https://cdn.mikeangelo.art/MA_Logo_SharpMA_White.svg"
                  loading="eager"
                  width="28"
                  height="28"
                  class="h-7 w-7 shrink-0 not-dark:invert"
                  alt=""
                />
                <span
                  aria-hidden="true"
                  class="font-sans text-base uppercase"
                >
                  {siteContent.name}
                </span>
              </a>

              <button
                type="button"
                class="relative cursor-pointer h-9 w-9 after:absolute after:-inset-1 after:content-[''] border border-black bg-black text-white dark:border-white dark:bg-white dark:text-black flex items-center justify-center transition-opacity duration-150 hover:opacity-80"
                aria-label="Close navigation menu"
                onClick={() => setShowMobileMenu(false)}
              >
                <MenuGlyph open />
              </button>
            </header>

            {/* Full-width slim pixel-dither horizon seam */}
            <div
              aria-hidden="true"
              class="mobile-menu-dither-seam h-2 w-full shrink-0 border-b border-black/15 dark:border-white/15"
            />

            {/* Main navigation column aligned cleanly to the header grid */}
            <div class="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto pb-[env(safe-area-inset-bottom)]">
              <nav
                aria-label="Mobile pages"
                class="flex flex-1 flex-col justify-center px-4 py-4 sm:px-6"
              >
                <ul class="flex flex-col border-y border-black/15 divide-y divide-black/10 dark:border-white/15 dark:divide-white/10">
                  <For each={links}>
                    {(link, index) => {
                      const active = () => isLinkActive(link.slug);
                      return (
                        <li
                          class="mobile-menu-item"
                          style={{ "--menu-index": `${index()}` }}
                        >
                          <a
                            href={link.slug}
                            aria-current={
                              location.pathname === link.slug
                                ? "page"
                                : undefined
                            }
                            onClick={() => setShowMobileMenu(false)}
                            class={`group flex items-center justify-between gap-3 border-l-2 py-3 pl-3 pr-2 transition-colors duration-150 ${
                              active()
                                ? "border-l-black bg-black/[0.04] dark:border-l-white dark:bg-white/[0.05]"
                                : "border-l-transparent hover:border-l-black/55 hover:bg-black/[0.03] dark:hover:border-l-white/60 dark:hover:bg-white/[0.04]"
                            }`}
                          >
                            <div class="flex min-w-0 flex-col">
                              <span class="type-title leading-none uppercase text-black dark:text-white">
                                <span
                                  class={
                                    active()
                                      ? "eq-active eq-active--lg"
                                      : "eq-link eq-link--lg"
                                  }
                                >
                                  {link.label}
                                </span>
                              </span>
                              <span class="mt-1 text-xs text-black/65 dark:text-white/65">
                                {link.subtitle}
                              </span>
                            </div>

                            <Show when={active()}>
                              <span
                                aria-hidden="true"
                                class="h-2 w-2 shrink-0 bg-black dark:bg-white"
                              />
                            </Show>
                          </a>
                        </li>
                      );
                    }}
                  </For>
                </ul>
              </nav>
            </div>
          </div>
        </dialog>
      </Show>
    </>
  );
}
