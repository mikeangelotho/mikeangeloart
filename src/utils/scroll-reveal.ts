export interface ScrollRevealOptions {
  /** Base stagger delay in ms when multiple elements enter together. Default: 80 */
  staggerMs?: number;
  /** Cap stagger delay so large grids stay responsive. Default: 320 */
  maxStaggerMs?: number;
  /** Default reveal style when element doesn't specify data-reveal-variant. Default: "lift" */
  variant?: "lift" | "subtle" | "fade";
  /** Smoothly animate elements already inside the viewport on mount / async load. Default: false */
  animateInView?: boolean;
  /** IntersectionObserver root element for inner scroll containers. Default: null (viewport) */
  root?: Element | null;
  /** IntersectionObserver rootMargin. Default: "0px 0px -48px 0px" */
  rootMargin?: string;
  /** IntersectionObserver threshold. Default: 0.06 */
  threshold?: number;
}

interface ObservedEntry {
  target: HTMLElement;
  staggerMs: number;
  maxStaggerMs: number;
  onReveal: (delayMs: number) => void;
}

interface ObserverPoolEntry {
  observer: IntersectionObserver;
  entries: Map<HTMLElement, ObservedEntry>;
}

const REVEAL_SETTLE_MS = 860;
const observerPool = new Map<string, ObserverPoolEntry>();

function compareDomOrder(a: HTMLElement, b: HTMLElement): number {
  if (a === b) return 0;
  const pos = a.compareDocumentPosition(b);
  if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
  if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
  return 0;
}

function createObserverPoolEntry(
  root: Element | null,
  rootMargin: string,
  threshold: number,
): ObserverPoolEntry {
  const entries = new Map<HTMLElement, ObservedEntry>();
  const observer = new IntersectionObserver(
    (records) => {
      const incoming: ObservedEntry[] = [];
      for (const record of records) {
        if (!record.isIntersecting) continue;
        const item = entries.get(record.target as HTMLElement);
        if (item) incoming.push(item);
      }
      if (incoming.length === 0) return;

      incoming.sort((a, b) => compareDomOrder(a.target, b.target));
      incoming.forEach((item, idx) => {
        const explicitDelay = item.target.dataset.revealDelay
          ? Number.parseInt(item.target.dataset.revealDelay, 10)
          : Number.NaN;
        const delay = Number.isFinite(explicitDelay)
          ? explicitDelay
          : Math.min(item.maxStaggerMs, idx * item.staggerMs);
        item.onReveal(delay);
      });
    },
    { root, rootMargin, threshold },
  );

  return { observer, entries };
}

function getPooledObserver(rootMargin: string, threshold: number): ObserverPoolEntry {
  const key = `${rootMargin}|${threshold}`;
  const existing = observerPool.get(key);
  if (existing) return existing;

  const poolEntry = createObserverPoolEntry(null, rootMargin, threshold);
  observerPool.set(key, poolEntry);
  return poolEntry;
}

function releasePooledObserver(
  poolEntry: ObserverPoolEntry,
  target: HTMLElement,
) {
  poolEntry.observer.unobserve(target);
  poolEntry.entries.delete(target);
}

/**
 * Reveal content smoothly on scroll (and optionally on async in-view mount) using
 * pooled IntersectionObservers, reading-order batch staggering, automatic compositor
 * cleanup on settle, zero SSR hiding, instant focus accessibility, and strict
 * prefers-reduced-motion compliance.
 */
export function observeScrollReveals(
  elements: Iterable<HTMLElement>,
  options: ScrollRevealOptions = {},
): () => void {
  const targets = Array.from(elements).filter(
    (el): el is HTMLElement =>
      !!el &&
      el.dataset.scrollReveal !== "settled" &&
      el.dataset.scrollReveal !== "visible",
  );
  if (targets.length === 0 || typeof window === "undefined") return () => {};

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (motion.matches || !("IntersectionObserver" in window)) return () => {};

  const staggerMs = options.staggerMs ?? 80;
  const maxStaggerMs = options.maxStaggerMs ?? 320;
  const defaultVariant = options.variant ?? "lift";
  const animateInView = options.animateInView ?? false;
  const customRoot = options.root ?? null;
  const rootMargin = options.rootMargin ?? "0px 0px -48px 0px";
  const threshold = options.threshold ?? 0.06;
  const pool = customRoot
    ? createObserverPoolEntry(customRoot, rootMargin, threshold)
    : getPooledObserver(rootMargin, threshold);

  const settleTimers = new Map<HTMLElement, number>();
  const transitionHandlers = new Map<
    HTMLElement,
    (event: TransitionEvent) => void
  >();
  let setupRaf = 0;
  let inViewRaf1 = 0;
  let inViewRaf2 = 0;
  let disposed = false;

  const clearSettle = (target: HTMLElement) => {
    const timer = settleTimers.get(target);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      settleTimers.delete(target);
    }
    const handler = transitionHandlers.get(target);
    if (handler) {
      target.removeEventListener("transitionend", handler);
      transitionHandlers.delete(target);
    }
  };

  const settle = (target: HTMLElement) => {
    clearSettle(target);
    target.dataset.scrollReveal = "settled";
    target.style.removeProperty("--reveal-delay");
  };

  const reveal = (target: HTMLElement, delayMs = 0) => {
    if (
      target.dataset.scrollReveal === "visible" ||
      target.dataset.scrollReveal === "settled"
    ) {
      return;
    }
    releasePooledObserver(pool, target);
    target.removeEventListener("focusin", revealFocused);
    if (delayMs > 0) {
      target.style.setProperty("--reveal-delay", `${delayMs}ms`);
    } else {
      target.style.removeProperty("--reveal-delay");
    }
    target.dataset.scrollReveal = "visible";

    const onEnd = (event: TransitionEvent) => {
      if (event.target !== target || event.propertyName !== "opacity") return;
      settle(target);
    };
    transitionHandlers.set(target, onEnd);
    target.addEventListener("transitionend", onEnd);
    settleTimers.set(
      target,
      window.setTimeout(() => settle(target), REVEAL_SETTLE_MS + delayMs),
    );
  };

  const revealFocused = (event: FocusEvent) => {
    const target = event.currentTarget as HTMLElement;
    releasePooledObserver(pool, target);
    settle(target);
  };

  const updateMotion = () => {
    if (motion.matches) {
      targets.forEach((target) => {
        releasePooledObserver(pool, target);
        settle(target);
      });
    }
  };

  const setup = () => {
    setupRaf = 0;
    if (disposed || motion.matches) return;

    const inViewQueue: HTMLElement[] = [];

    for (const target of targets) {
      if (
        !target.isConnected ||
        target.dataset.scrollReveal === "settled" ||
        target.dataset.scrollReveal === "visible"
      ) {
        continue;
      }
      const rect = target.getBoundingClientRect();
      const rootBounds = customRoot ? customRoot.getBoundingClientRect() : null;
      const topBound = rootBounds ? rootBounds.top : 0;
      const bottomBound = rootBounds ? rootBounds.bottom : window.innerHeight;
      const leftBound = rootBounds ? rootBounds.left : 0;
      const rightBound = rootBounds ? rootBounds.right : window.innerWidth;
      const inView =
        rect.top < bottomBound &&
        rect.bottom > topBound &&
        rect.left < rightBound &&
        rect.right > leftBound;
      const aboveViewport = rect.bottom <= topBound;

      if (aboveViewport || target.contains(document.activeElement)) continue;

      if (!target.dataset.revealVariant && defaultVariant !== "lift") {
        target.dataset.revealVariant = defaultVariant;
      }

      if (inView) {
        if (!animateInView) continue;
        target.dataset.scrollReveal = "pending";
        target.addEventListener("focusin", revealFocused);
        inViewQueue.push(target);
        continue;
      }

      target.dataset.scrollReveal = "pending";
      target.addEventListener("focusin", revealFocused);
      pool.entries.set(target, {
        target,
        staggerMs,
        maxStaggerMs,
        onReveal: (delay) => reveal(target, delay),
      });
      pool.observer.observe(target);
    }

    if (inViewQueue.length > 0) {
      inViewQueue.sort(compareDomOrder);
      // Double-rAF ensures the pending opacity/transform state paints before transitioning in.
      inViewRaf1 = requestAnimationFrame(() => {
        inViewRaf1 = 0;
        inViewRaf2 = requestAnimationFrame(() => {
          inViewRaf2 = 0;
          inViewQueue.forEach((target, idx) => {
            const explicitDelay = target.dataset.revealDelay
              ? Number.parseInt(target.dataset.revealDelay, 10)
              : Number.NaN;
            const delay = Number.isFinite(explicitDelay)
              ? explicitDelay
              : Math.min(maxStaggerMs, idx * staggerMs);
            reveal(target, delay);
          });
        });
      });
    }
  };

  // Defer one frame so route-change scroll-to-top completes before measuring viewport bounds.
  setupRaf = requestAnimationFrame(setup);

  motion.addEventListener("change", updateMotion);

  return () => {
    disposed = true;
    if (setupRaf) cancelAnimationFrame(setupRaf);
    if (inViewRaf1) cancelAnimationFrame(inViewRaf1);
    if (inViewRaf2) cancelAnimationFrame(inViewRaf2);
    motion.removeEventListener("change", updateMotion);
    for (const target of targets) {
      releasePooledObserver(pool, target);
      clearSettle(target);
      target.removeEventListener("focusin", revealFocused);
      if (target.dataset.scrollReveal === "pending") {
        delete target.dataset.scrollReveal;
      }
      target.style.removeProperty("--reveal-delay");
    }
    if (customRoot) {
      pool.observer.disconnect();
      pool.entries.clear();
    }
  };
}

/**
 * Convenience helper to attach an observer-based fade-up to a single element.
 */
export function observeFadeUp(
  element: HTMLElement | undefined | null,
  options: ScrollRevealOptions = {},
): () => void {
  if (!element) return () => {};
  return observeScrollReveals([element], options);
}
