import {
  createContext,
  useContext,
  createSignal,
  createEffect,
  onSettled,
} from "solid-js";
import type { JSX } from "@solidjs/web";
import { useIsRouting, useLocation, useNavigate } from "@solidjs/router";
import Lenis from "lenis";
import {
  anchorDestination,
  findAnchor,
  focusScrollTarget,
  synchronizeScroll,
} from "~/utils/scroll-navigation";

type RafCallback = (time: number, delta: number) => void;

interface LenisContextValue {
  lenis: () => Lenis | null;
  registerCallback: (cb: RafCallback) => () => void;
  scrollToTop: () => void;
}

const LenisContext = createContext<LenisContextValue | null>(null);

export function useLenis() {
  return useContext(LenisContext);
}

export default function LenisProvider(props: { children: JSX.Element }) {
  const [lenisInstance, setLenisInstance] = createSignal<Lenis | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const isRouting = useIsRouting();
  const callbacks = new Set<RafCallback>();
  let rafId = 0;
  let lastTime = 0;
  let activeUntil = 0;
  let reducedMotion = false;
  let tabHidden = false;
  let mounted = false;
  let rafStep: ((time: number) => void) | undefined;
  let lastPath: string | undefined;
  let pendingRouteAnchor: URL | undefined;
  let historyNavigation = false;
  let historyFrame = 0;
  let cancelAnchorWait = () => {};

  const IDLE_GRACE_MS = 280;

  const isScrollActive = (now: number) => {
    const scrolling = lenisInstance();
    if (!scrolling || reducedMotion) return false;
    return (
      scrolling.isScrolling !== false ||
      Math.abs(scrolling.velocity) > 0.001 ||
      now < activeUntil
    );
  };

  const shouldRunRaf = (now = performance.now()) =>
    mounted && !tabHidden && (callbacks.size > 0 || isScrollActive(now));

  const stopRafLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTime = 0;
  };

  const syncRafLoop = () => {
    if (shouldRunRaf()) {
      if (!rafId && rafStep) {
        lastTime = 0;
        rafId = requestAnimationFrame(rafStep);
      }
    } else {
      stopRafLoop();
    }
  };

  const wakeRaf = (graceMs = IDLE_GRACE_MS) => {
    activeUntil = Math.max(activeUntil, performance.now() + graceMs);
    syncRafLoop();
  };

  const scrollTo = (
    target: HTMLElement | number,
    immediate = false,
    focus = true,
  ) => {
    const scrolling = lenisInstance();
    if (!scrolling) return;
    synchronizeScroll(scrolling);
    const shouldSnap = immediate || reducedMotion;
    if (shouldSnap && typeof target === "number") {
      window.scrollTo(0, target);
    }
    wakeRaf(shouldSnap ? IDLE_GRACE_MS : 1300);
    scrolling.scrollTo(target, {
      immediate: shouldSnap,
      duration: 1.1,
      onComplete: focus ? () => focusScrollTarget(target) : undefined,
    });
  };

  const scrollToAnchor = (hash: string, immediate = false) => {
    cancelAnchorWait();
    let frame = 0;
    let timer = 0;
    let observer: MutationObserver | undefined;
    const cleanup = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      observer?.disconnect();
      cancelAnchorWait = () => {};
    };
    cancelAnchorWait = cleanup;
    const find = () => {
      const target = findAnchor(hash);
      if (target === undefined) return false;
      observer?.disconnect();
      clearTimeout(timer);
      frame = requestAnimationFrame(() => {
        cleanup();
        scrollTo(target, immediate, !immediate);
      });
      return true;
    };
    if (find()) return;
    // A route's server-loaded content can arrive after its URL changes.
    observer = new MutationObserver(find);
    observer.observe(document.body, { childList: true, subtree: true });
    timer = window.setTimeout(cleanup, 2500);
  };

  const publishAnchorUrl = (destination: URL, replace = false) => {
    if (destination.href === window.location.href) return;
    if (replace)
      window.history.replaceState(window.history.state, "", destination);
    else window.history.pushState(undefined, "", destination);
    // Notify the router without its unconditional native scrollIntoView for hashes.
    window.dispatchEvent(
      new PopStateEvent("popstate", { state: window.history.state }),
    );
  };

  const scrollToTop = () => {
    cancelAnchorWait();
    pendingRouteAnchor = undefined;
    const destination = new URL(window.location.href);
    destination.hash = "";
    publishAnchorUrl(destination, true);
    scrollTo(0);
  };

  onSettled(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotion = motion.matches;
    const lenis = new Lenis({
      duration: 1.25,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: !reducedMotion,
      wheelMultiplier: 1,
      touchMultiplier: 2,
      autoRaf: false,
    });
    setLenisInstance(lenis);

    const removeScrollHandoff = lenis.on(
      "virtual-scroll",
      ({ deltaX, deltaY, event }) => {
        if (deltaX || deltaY) {
          cancelAnchorWait();
          if (event.type === "wheel" || lenis.isScrolling === "smooth") {
            wakeRaf();
          }
        }
        if (
          event.ctrlKey ||
          lenis.isScrolling !== "smooth" ||
          deltaX === 0 ||
          Math.abs(deltaX) < Math.abs(deltaY)
        )
          return;
        const isHorizontalScroller = event
          .composedPath()
          .some(
            (node) =>
              node instanceof HTMLElement &&
              node.hasAttribute("data-lenis-prevent-horizontal"),
          );
        // End vertical inertia before a native horizontal or diagonal gesture takes over.
        if (isHorizontalScroller)
          lenis.scrollTo(lenis.actualScroll, { immediate: true });
      },
    );

    const handleNativeScrollWake = () => {
      if (lenis.isScrolling === "smooth" || callbacks.size > 0) {
        wakeRaf(160);
      }
    };

    const handleMotionChange = () => {
      reducedMotion = motion.matches;
      lenis.options.smoothWheel = !reducedMotion;
      lenis.scrollTo(window.scrollY, { immediate: true });
      syncRafLoop();
    };
    motion.addEventListener("change", handleMotionChange);

    const handleAnchorClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor = event
        .composedPath()
        .find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement);
      if (
        !anchor ||
        anchor.hasAttribute("download") ||
        anchor.hasAttribute("data-native-scroll") ||
        (anchor.target && anchor.target !== "_self") ||
        anchor.rel.split(/\s+/).includes("external")
      )
        return;
      const destination = anchorDestination(
        anchor.getAttribute("href") || "",
        window.location.href,
      );
      if (!destination) return;
      event.preventDefault();
      cancelAnchorWait();
      synchronizeScroll(lenis);
      if (
        destination.pathname === window.location.pathname &&
        destination.search === window.location.search
      ) {
        pendingRouteAnchor = undefined;
        publishAnchorUrl(destination, anchor.hasAttribute("replace"));
        scrollToAnchor(destination.hash);
      } else {
        pendingRouteAnchor = destination;
        // Navigate without a hash so the router cannot jump before Lenis takes over.
        navigate(destination.pathname + destination.search, {
          resolve: false,
          scroll: false,
          replace: anchor.hasAttribute("replace"),
        });
      }
    };
    const handleHistory = (event: Event) => {
      if (!event.isTrusted) return;
      historyNavigation = true;
      pendingRouteAnchor = undefined;
      cancelAnchorWait();
      synchronizeScroll(lenis);
      cancelAnimationFrame(historyFrame);
      historyFrame = requestAnimationFrame(() => {
        historyFrame = requestAnimationFrame(() => {
          synchronizeScroll(lenis);
          if (!isRouting()) historyNavigation = false;
        });
      });
    };
    const handleScrollKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        ![
          "ArrowUp",
          "ArrowDown",
          "PageUp",
          "PageDown",
          "Home",
          "End",
          " ",
        ].includes(event.key)
      )
        return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        target?.closest("input, textarea, select, [contenteditable='true']") ||
        (event.key === " " && target?.closest("button, a"))
      )
        return;
      cancelAnchorWait();
      if (lenis.isScrolling === "smooth") synchronizeScroll(lenis);
    };
    const handleVisibilityChange = () => {
      tabHidden = document.hidden;
      syncRafLoop();
    };
    tabHidden = document.hidden;
    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("click", handleAnchorClick, true);
    window.addEventListener("scroll", handleNativeScrollWake, { passive: true });
    window.addEventListener("popstate", handleHistory, true);
    window.addEventListener("hashchange", handleHistory);
    window.addEventListener("keydown", handleScrollKey);

    rafStep = (time: number) => {
      if (!shouldRunRaf(time)) {
        rafId = 0;
        lastTime = 0;
        return;
      }
      const delta = lastTime ? Math.max(time - lastTime, 4) : 16;
      lastTime = time;
      if (!reducedMotion) lenis.raf(time);
      callbacks.forEach((callback) => callback(time, delta));
      if (shouldRunRaf(time)) {
        rafId = requestAnimationFrame(rafStep!);
      } else {
        rafId = 0;
        lastTime = 0;
      }
    };
    mounted = true;
    syncRafLoop();

    return () => {
      mounted = false;
      rafStep = undefined;
      stopRafLoop();
      removeScrollHandoff();
      cancelAnchorWait();
      cancelAnimationFrame(historyFrame);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.removeEventListener("click", handleAnchorClick, true);
      window.removeEventListener("scroll", handleNativeScrollWake);
      window.removeEventListener("popstate", handleHistory, true);
      window.removeEventListener("hashchange", handleHistory);
      window.removeEventListener("keydown", handleScrollKey);
      motion.removeEventListener("change", handleMotionChange);
      lenis.destroy();
      callbacks.clear();
    };
  });

  createEffect(
    () => ({
      pathname: location.pathname,
      search: location.search,
      scrolling: lenisInstance(),
      routing: isRouting(),
    }),
    ({ pathname, search, scrolling, routing }) => {
      if (!scrolling || routing) return;
      const initial = lastPath === undefined;
      const changed = lastPath !== pathname;
      lastPath = pathname;
      if (historyNavigation) {
        synchronizeScroll(scrolling);
        historyNavigation = false;
      } else if (
        pendingRouteAnchor?.pathname === pathname &&
        pendingRouteAnchor.search === search
      ) {
        const destination = pendingRouteAnchor;
        pendingRouteAnchor = undefined;
        publishAnchorUrl(destination, true);
        scrollToAnchor(destination.hash);
      } else if (changed) {
        cancelAnchorWait();
        pendingRouteAnchor = undefined;
        if (window.location.hash) scrollToAnchor(window.location.hash, initial);
        else if (initial) synchronizeScroll(scrolling);
        else scrollTo(0, true, false);
      }
    },
  );

  return (
    <LenisContext
      value={{
        lenis: lenisInstance,
        scrollToTop,
        registerCallback: (callback) => {
          callbacks.add(callback);
          syncRafLoop();
          return () => {
            callbacks.delete(callback);
            syncRafLoop();
          };
        },
      }}
    >
      {props.children}
    </LenisContext>
  );
}
