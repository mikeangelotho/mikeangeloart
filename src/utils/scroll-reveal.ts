export interface ScrollRevealOptions {
  /** Base stagger delay in ms when multiple elements enter together. Default: 85 */
  staggerMs?: number;
  /** Cap stagger delay so large grids stay responsive. Default: 340 */
  maxStaggerMs?: number;
  /** Default reveal style when element doesn't specify data-reveal-variant. Default: "lift" */
  variant?: "lift" | "fade";
  /** Smoothly animate elements already inside the viewport on mount / async load. Default: false */
  animateInView?: boolean;
  /** IntersectionObserver rootMargin. Default: "0px 0px -48px 0px" */
  rootMargin?: string;
  /** IntersectionObserver threshold. Default: 0.06 */
  threshold?: number;
}

const REVEAL_SETTLE_MS = 860;

/**
 * Reveal content smoothly on scroll (and optionally on async in-view mount) with
 * reading-order batch staggering, automatic compositor cleanup on settle, zero SSR
 * hiding, instant focus accessibility, and strict prefers-reduced-motion compliance.
 */
export function observeScrollReveals(
  elements: Iterable<HTMLElement>,
  options: ScrollRevealOptions = {},
): () => void {
  const targets = Array.from(elements).filter(
    (el): el is HTMLElement => !!el && el.dataset.scrollReveal !== "settled" && el.dataset.scrollReveal !== "visible",
  );
  if (targets.length === 0 || typeof window === "undefined") return () => {};

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (motion.matches || !("IntersectionObserver" in window)) return () => {};

  const staggerMs = options.staggerMs ?? 85;
  const maxStaggerMs = options.maxStaggerMs ?? 340;
  const defaultVariant = options.variant ?? "lift";
  const animateInView = options.animateInView ?? false;
  const rootMargin = options.rootMargin ?? "0px 0px -48px 0px";
  const threshold = options.threshold ?? 0.06;

  const orderIndex = new Map<HTMLElement, number>();
  targets.forEach((el, idx) => orderIndex.set(el, idx));

  const settleTimers = new Map<HTMLElement, number>();
  const transitionHandlers = new Map<HTMLElement, (event: TransitionEvent) => void>();
  let inViewRaf1 = 0;
  let inViewRaf2 = 0;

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
    if (target.dataset.scrollReveal === "visible" || target.dataset.scrollReveal === "settled") {
      return;
    }
    observer.unobserve(target);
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

  const revealBatch = (batch: HTMLElement[]) => {
    batch.sort((a, b) => (orderIndex.get(a) ?? 0) - (orderIndex.get(b) ?? 0));
    batch.forEach((target, idx) => {
      const explicitDelay = target.dataset.revealDelay
        ? Number.parseInt(target.dataset.revealDelay, 10)
        : NaN;
      const delay = Number.isFinite(explicitDelay)
        ? explicitDelay
        : Math.min(maxStaggerMs, idx * staggerMs);
      reveal(target, delay);
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const incoming: HTMLElement[] = [];
      for (const entry of entries) {
        if (entry.isIntersecting) {
          incoming.push(entry.target as HTMLElement);
        }
      }
      if (incoming.length > 0) revealBatch(incoming);
    },
    { threshold, rootMargin },
  );

  const revealFocused = (event: FocusEvent) => {
    const target = event.currentTarget as HTMLElement;
    observer.unobserve(target);
    settle(target);
  };

  const updateMotion = () => {
    if (motion.matches) {
      targets.forEach((target) => {
        observer.unobserve(target);
        settle(target);
      });
      observer.disconnect();
    }
  };

  const inViewQueue: HTMLElement[] = [];

  for (const target of targets) {
    const rect = target.getBoundingClientRect();
    const inView =
      rect.top < window.innerHeight &&
      rect.bottom > 0 &&
      rect.left < window.innerWidth &&
      rect.right > 0;
    const aboveViewport = rect.bottom <= 0;

    if (aboveViewport || target.contains(document.activeElement)) continue;

    if (!target.dataset.revealVariant && defaultVariant === "fade") {
      target.dataset.revealVariant = "fade";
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
    observer.observe(target);
  }

  if (inViewQueue.length > 0) {
    // Double-rAF ensures the pending opacity/transform state paints before transitioning in.
    inViewRaf1 = requestAnimationFrame(() => {
      inViewRaf1 = 0;
      inViewRaf2 = requestAnimationFrame(() => {
        inViewRaf2 = 0;
        revealBatch(inViewQueue);
      });
    });
  }

  motion.addEventListener("change", updateMotion);

  return () => {
    if (inViewRaf1) cancelAnimationFrame(inViewRaf1);
    if (inViewRaf2) cancelAnimationFrame(inViewRaf2);
    observer.disconnect();
    motion.removeEventListener("change", updateMotion);
    for (const target of targets) {
      clearSettle(target);
      target.removeEventListener("focusin", revealFocused);
      if (target.dataset.scrollReveal === "pending") {
        delete target.dataset.scrollReveal;
      }
      target.style.removeProperty("--reveal-delay");
    }
  };
}
