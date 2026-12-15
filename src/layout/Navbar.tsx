import { A, useLocation } from "@solidjs/router";
import {
  createEffect,
  createSignal,
  For,
  onCleanup,
  onMount,
  Show,
} from "solid-js";
import BgGradient from "~/components/BgGradient";
import Icon from "~/components/Icon";
import ThemeToggle from "~/components/ThemeToggle";
import { siteContent } from "~/content/site-content";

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
  let menuButton!: HTMLButtonElement;
  let menuDialog: HTMLDialogElement | undefined;
  const location = useLocation();
  const [scrolled, setScrolled] = createSignal(false);
  const [showMobileMenu, setShowMobileMenu] = createSignal(false);

  const isLinkActive = (slug: string) =>
    location.pathname === slug ||
    (slug === "/projects" && location.pathname.startsWith("/projects/"));

  onMount(() => {
    let scrollFrame = 0;
    const updateNav = () => {
      scrollFrame = 0;
      setScrolled(window.scrollY > 200);
    };
    const handleScroll = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(updateNav);
    };
    const desktop = window.matchMedia("(min-width: 1024px)");
    const handleResize = () => {
      if (desktop.matches) setShowMobileMenu(false);
    };
    updateNav();
    window.addEventListener("scroll", handleScroll, { passive: true });
    desktop.addEventListener("change", handleResize);
    window.addEventListener("resize", handleResize);

    createEffect(() => {
      location.pathname;
      setShowMobileMenu(false);
    });

    createEffect(() => {
      if (!showMobileMenu()) return;
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      queueMicrotask(() => {
        if (!showMobileMenu() || !menuDialog?.isConnected) return;
        menuDialog.showModal();
        menuDialog.querySelector<HTMLAnchorElement>("nav ul a")?.focus();
      });
      onCleanup(() => {
        menuDialog?.close();
        document.body.style.overflow = previousOverflow;
        if (menuButton?.isConnected && !desktop.matches) menuButton.focus();
      });
    });

    onCleanup(() => {
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener("scroll", handleScroll);
      desktop.removeEventListener("change", handleResize);
      window.removeEventListener("resize", handleResize);
    });
  });

  return (
    <>
      <nav
        aria-label="Main navigation"
        class={`z-100 top-0 inset-x-0 mx-auto fixed bg-transparent text-black dark:text-white transition-all duration-1000 ease-out ${
          scrolled()
            ? "lg:mt-2 lg:max-w-3xl"
            : "max-w-7xl"
        }`}
      >
        <div
          aria-hidden="true"
          class={`nav-feather-backdrop transition-opacity duration-1000 ease-out ${
            scrolled() ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          class={`relative z-10 flex justify-between items-center py-2 w-full transition-all duration-1000 ease-out ${
            scrolled() ? "px-4" : "my-4 not-xl:px-4"
          }`}
        >
          <A
            href="/"
            aria-label="Mike Angelo home"
            class="group font-sans flex items-center min-h-11 gap-3"
          >
            <img
              src="https://cdn.mikeangelo.art/MA_Logo_SharpMA_White.svg"
              loading="eager"
              width="36"
              height="36"
              class="w-9 h-9 shrink-0 not-dark:invert transition-all duration-500 ease-out"
              alt=""
            />
            <span
              aria-hidden="true"
              class={`font-sans text-base tracking-[0.14em] uppercase transition-opacity duration-500 ease-out ${
                scrolled()
                  ? "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
                  : "opacity-100"
              }`}
            >
              {siteContent.name}
            </span>
          </A>

          <div class="hidden lg:flex items-center gap-4">
            <ul class="flex items-center gap-2.5">
              <For each={links}>
                {(link) => (
                  <li>
                    <A
                      class="inline-flex items-center px-1.5 py-0.5 leading-tight text-base tracking-wide transition-colors duration-200 hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black"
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
                    </A>
                  </li>
                )}
              </For>
            </ul>

            <div class="flex items-center gap-2">
              <span
                aria-hidden="true"
                class={`w-px bg-current/20 transition-[height] duration-700 ease-in-out ${
                  scrolled() ? "h-4" : "h-9"
                }`}
              />
              <div class="flex items-center">
                <Icon name="linkedin" width={18} height={18} />
                <Icon name="github" width={18} height={18} />
                <ThemeToggle />
              </div>
            </div>
          </div>

          <button
            ref={menuButton}
            type="button"
            class={`nav-menu-trigger group relative cursor-pointer border text-current h-9 w-9 after:absolute after:-inset-1 after:content-[''] transition-colors duration-200 lg:hidden flex items-center justify-center hover:bg-black hover:text-white hover:border-black dark:hover:bg-white dark:hover:text-black dark:hover:border-white ${
              scrolled()
                ? "border-black/15 dark:border-white/15 bg-transparent"
                : "border-black/20 dark:border-white/20 bg-white/40 dark:bg-black/30 backdrop-blur-md"
            }`}
            onClick={() => setShowMobileMenu((open) => !open)}
            aria-label="Open navigation menu"
            aria-expanded={showMobileMenu()}
            aria-controls="mobile-navigation"
          >
            <MenuGlyph />
          </button>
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
            <header
              class={`flex w-full shrink-0 items-center justify-between border-x border-transparent border-b border-b-black/15 px-4 dark:border-b-white/15 ${
                scrolled()
                  ? "pt-[calc(0.5rem+1px)] pb-2"
                  : "pt-[calc(1.5rem+1px)] pb-6"
              }`}
            >
              <A
                href="/"
                aria-label="Mike Angelo home"
                onClick={() => setShowMobileMenu(false)}
                class="group font-sans flex items-center min-h-11 gap-3"
              >
                <img
                  src="https://cdn.mikeangelo.art/MA_Logo_SharpMA_White.svg"
                  loading="eager"
                  width="36"
                  height="36"
                  class="w-9 h-9 shrink-0 not-dark:invert"
                  alt=""
                />
                <span
                  aria-hidden="true"
                  class="font-sans text-base tracking-[0.14em] uppercase"
                >
                  {siteContent.name}
                </span>
              </A>

              <button
                type="button"
                class="relative cursor-pointer h-9 w-9 after:absolute after:-inset-1 after:content-[''] border border-black bg-black text-white dark:border-white dark:bg-white dark:text-black flex items-center justify-center transition-opacity duration-150 hover:opacity-80"
                aria-label="Close navigation menu"
                onClick={() => setShowMobileMenu(false)}
              >
                <MenuGlyph open />
              </button>
            </header>

            {/* Full-width slim living dither horizon seam echoing the hero & contact composer */}
            <div
              aria-hidden="true"
              class="relative h-2 w-full shrink-0 overflow-hidden border-b border-black/15 dark:border-white/15"
            >
              <BgGradient variant="compact" />
            </div>

            {/* Main navigation column aligned cleanly to the header grid */}
            <div class="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto">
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
                          <A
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
                              <span class="type-title leading-none text-black dark:text-white">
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
                          </A>
                        </li>
                      );
                    }}
                  </For>
                </ul>
              </nav>

              {/* Bottom utility bar: borderless icon controls matching desktop navbar */}
              <div class="flex shrink-0 items-center justify-between gap-4 border-t border-black/15 px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] dark:border-white/15 sm:px-6">
                <div class="-ml-3 inline-flex items-center">
                  <Icon
                    name="linkedin"
                    width={18}
                    height={18}
                    class="hover:translate-y-0 hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors duration-150"
                  />
                  <Icon
                    name="github"
                    width={18}
                    height={18}
                    class="hover:translate-y-0 hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors duration-150"
                  />
                </div>

                <ThemeToggle
                  class="-mr-3 border-none hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black transition-colors duration-150"
                />
              </div>
            </div>
          </div>
        </dialog>
      </Show>
    </>
  );
}
