const ENTRY_SWEEP_MS = 420;
const EQ_ACTIVE_HOVER_DELAY_MS = 180;
const LEAVE_COLLAPSE_R1_DELAY_MS = 20;
const LEAVE_COLLAPSE_R1_MS = 190;
const LEAVE_COLLAPSE_R2_MS = 160;
const LEAVE_HOVER_ONLY_MS = 225;
const LEAVE_RESTING_MS = 295;
const LEAVE_ACTIVE_MS = 230;
const ROW1_FOLLOW_TAU_S = 0.085;
const ROW2_FOLLOW_TAU_S = 0.115;
const CONVERGE_EPSILON_PX = 0.4;
const CARD_HEIGHT_THRESHOLD_PX = 88;
const CARD_WIDTH_PAD_PX = 64;

type TrackedTarget = {
  el: HTMLElement;
  eqRect: DOMRect | null;
  rawX: number;
  smoothX1: number;
  smoothX2: number;
  lastLx: number;
  lastLx2: number;
  lastUnit: number;
};

type LeavingTarget = {
  el: HTMLElement;
  width: number;
  startX1: number;
  startX2: number;
  startTime: number;
  durationMs: number;
  sweepBack: boolean;
  needsDoneFrame: boolean;
  lastLx: number;
  lastLx2: number;
};

type TriggerMatch = {
  trigger: HTMLElement;
  els: HTMLElement[];
  delayMs: number;
  sweepFromLeft: boolean;
};

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

/**
 * Smoothstep entry curve from `0px` directly to the live cursor `X`. Stays
 * strictly inside the unfolding CSS `width` (`210ms` Row 1 / `160ms` Row 2)
 * even when the cursor is at the far right edge, and never overshoots past
 * the hovered cursor position.
 */
function easeEntrySweep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function easeLeaveProgress(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/**
 * Rounds an X coordinate to half-pixel precision within the underline bounds
 * for silky 60fps gradient movement while avoiding unnecessary style writes.
 */
export function quantizeEqLightX(rawX: number, width: number): number {
  if (width <= 0) return 0;
  return Math.round(clamp(rawX, 0, width) * 2) / 2;
}

/**
 * Computes a width-proportional gradient unit (`--eq-u`) so compact navbar
 * links, hero CTAs, and wide card headlines all get a clearly legible, smooth
 * fade-out highlight.
 */
export function computeEqBandUnit(width: number): number {
  if (width <= 0) return 7;
  return clamp(Math.round(width * 0.075), 5, 16);
}

/**
 * Maps pointer `clientX` into target-local X along the dot-matrix underline.
 * - Inline links / hero CTAs / nav links track 1:1 directly beneath the cursor.
 * - Tall card triggers (`.group` project/build cards) map normalized cursor X
 *   across the full card width so gliding anywhere over the card sweeps the
 *   lighting smoothly from end to end of the title underline.
 */
export function mapCursorToEqX(
  clientX: number,
  triggerRect: Pick<DOMRect, "left" | "width" | "height">,
  eqRect: Pick<DOMRect, "left" | "width">,
): number {
  if (eqRect.width <= 0) return 0;
  const isTallCard =
    triggerRect.height > CARD_HEIGHT_THRESHOLD_PX &&
    triggerRect.width > eqRect.width + CARD_WIDTH_PAD_PX;
  if (isTallCard) {
    const t = clamp(
      (clientX - triggerRect.left) / Math.max(1, triggerRect.width),
      0,
      1,
    );
    return t * eqRect.width;
  }
  return clamp(clientX - eqRect.left, 0, eqRect.width);
}

function ownEqLinks(group: HTMLElement): HTMLElement[] {
  const candidates = group.querySelectorAll<HTMLElement>(".eq-link");
  const owned: HTMLElement[] = [];
  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    if (candidate.closest(".group") === group) {
      owned.push(candidate);
    }
  }
  return owned;
}

function resolveTrigger(rawTarget: EventTarget | null): TriggerMatch | null {
  const startEl =
    rawTarget instanceof Element
      ? rawTarget
      : rawTarget instanceof Node
        ? rawTarget.parentElement
        : null;
  if (!startEl) return null;

  const directEq = startEl.closest<HTMLElement>(".eq-link");
  if (directEq) {
    const enclosingGroup = directEq.closest<HTMLElement>(".group");
    if (enclosingGroup) {
      const owned = ownEqLinks(enclosingGroup);
      return {
        trigger: enclosingGroup,
        els: owned.length > 0 ? owned : [directEq],
        delayMs: 0,
        sweepFromLeft: true,
      };
    }
    return {
      trigger: directEq,
      els: [directEq],
      delayMs: 0,
      sweepFromLeft: true,
    };
  }

  let group = startEl.closest<HTMLElement>(".group");
  while (group) {
    const owned = ownEqLinks(group);
    if (owned.length > 0) {
      return {
        trigger: group,
        els: owned,
        delayMs: 0,
        sweepFromLeft: true,
      };
    }
    group = group.parentElement?.closest<HTMLElement>(".group") ?? null;
  }

  const anchor = startEl.closest<HTMLElement>("a");
  if (anchor) {
    const activeEls = Array.from(
      anchor.querySelectorAll<HTMLElement>(".eq-active:not(.eq-active--lg)"),
    );
    if (activeEls.length > 0) {
      return {
        trigger: anchor,
        els: activeEls,
        delayMs: EQ_ACTIVE_HOVER_DELAY_MS,
        sweepFromLeft: false,
      };
    }
  }

  return null;
}

/**
 * Delegated site-wide cursor lighting controller for `.eq-link` (and desktop
 * `.eq-active`) dot-matrix underlines.
 *
 * Lifecycle on `.eq-link`:
 * 1. Mouse over: immediately mounts the fading gradient highlight at `0px` and
 *    sweeps smoothly directly to the live cursor `X` over 420ms without
 *    overshooting to the far edge, then tracks horizontal cursor movement
 *    smoothly (stopping rAF at 0% idle CPU once settled).
 * 2. Mouse out: keeps the bright gradient highlight lit (`--eq-peak: 1`) and
 *    sweeps it smoothly back right-to-left inside the collapsing underline,
 *    then hands resting dots off seamlessly into `--eq-rest` with zero snap.
 */
export function attachEqLinkLight(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const leavingMap = new Map<HTMLElement, LeavingTarget>();
  const doneRafs = new Map<HTMLElement, number>();

  let activeTrigger: HTMLElement | null = null;
  let tracked: TrackedTarget[] = [];
  let triggerRect: DOMRect | null = null;
  let rectsDirty = true;
  let lit = false;
  let sweepFromLeft = false;
  let timelineStart = 0;
  let lastClientX = 0;
  let activateTimer: number | undefined;
  let rafId = 0;
  let leaveRafId = 0;
  let lastFrameTime = 0;

  const cancelDoneRaf = (el: HTMLElement) => {
    const id = doneRafs.get(el);
    if (id !== undefined) {
      cancelAnimationFrame(id);
      doneRafs.delete(el);
    }
  };

  const clearElementLight = (el: HTMLElement) => {
    leavingMap.delete(el);
    cancelDoneRaf(el);
    el.removeAttribute("data-eq-light");
    el.style.removeProperty("--eq-lx");
    el.style.removeProperty("--eq-lx2");
    el.style.removeProperty("--eq-u");
  };

  const finishLeavingElement = (item: LeavingTarget) => {
    const { el, needsDoneFrame } = item;
    leavingMap.delete(el);
    if (!el.isConnected || el.getAttribute("data-eq-light") !== "leaving") {
      clearElementLight(el);
      return;
    }

    if (needsDoneFrame) {
      // Snap background-size back to 0% with transition: none for 1 frame so
      // the resting dots match --eq-rest at identical brightness with zero flash.
      el.setAttribute("data-eq-light", "done");
      el.style.removeProperty("--eq-lx");
      el.style.removeProperty("--eq-lx2");
      el.style.removeProperty("--eq-u");
      const id = requestAnimationFrame(() => {
        doneRafs.delete(el);
        if (el.getAttribute("data-eq-light") === "done") {
          el.removeAttribute("data-eq-light");
        }
      });
      doneRafs.set(el, id);
    } else {
      clearElementLight(el);
    }
  };

  const tickLeaving = (now: number) => {
    leaveRafId = 0;
    if (leavingMap.size === 0) return;

    const toFinish: LeavingTarget[] = [];

    for (const item of leavingMap.values()) {
      if (!item.el.isConnected || item.el.getAttribute("data-eq-light") !== "leaving") {
        leavingMap.delete(item.el);
        continue;
      }

      if (item.startTime < 0) {
        item.startTime = now;
      }

      const elapsed = now - item.startTime;
      if (elapsed >= item.durationMs) {
        toFinish.push(item);
        continue;
      }

      if (item.sweepBack && item.width > 0) {
        // Row 1 collapses over [20ms..210ms]; Row 2 collapses over [0ms..160ms].
        // Keep the bright gradient highlight riding visibly inside the retracting
        // right edge as it glides smoothly back to 0px.
        const r1Total = LEAVE_COLLAPSE_R1_DELAY_MS + LEAVE_COLLAPSE_R1_MS;
        const r1RetractFrac = clamp(
          (elapsed - LEAVE_COLLAPSE_R1_DELAY_MS) / LEAVE_COLLAPSE_R1_MS,
          0,
          1,
        );
        const r1VisibleEdge = item.width * (1 - r1RetractFrac);
        const r1Glide = item.startX1 * (1 - easeLeaveProgress(elapsed / r1Total));
        const x1 = Math.min(r1Glide, r1VisibleEdge * 0.88);

        const r2RetractFrac = clamp(elapsed / LEAVE_COLLAPSE_R2_MS, 0, 1);
        const r2VisibleEdge = item.width * (1 - r2RetractFrac);
        const r2Glide =
          item.startX2 * (1 - easeLeaveProgress(elapsed / LEAVE_COLLAPSE_R2_MS));
        const x2 = Math.min(r2Glide, r2VisibleEdge * 0.88);

        const lx = quantizeEqLightX(x1, item.width);
        const lx2 = quantizeEqLightX(x2, item.width);
        if (lx !== item.lastLx) {
          item.lastLx = lx;
          item.el.style.setProperty("--eq-lx", `${lx}px`);
        }
        if (lx2 !== item.lastLx2) {
          item.lastLx2 = lx2;
          item.el.style.setProperty("--eq-lx2", `${lx2}px`);
        }
      }
    }

    for (let i = 0; i < toFinish.length; i++) {
      finishLeavingElement(toFinish[i]);
    }

    if (leavingMap.size > 0) {
      leaveRafId = requestAnimationFrame(tickLeaving);
    }
  };

  const scheduleLeaving = (item: TrackedTarget, isEqLink: boolean) => {
    const el = item.el;
    cancelDoneRaf(el);
    if (el.getAttribute("data-eq-light") !== "active") {
      clearElementLight(el);
      return;
    }

    const isHoverOnly = el.classList.contains("eq-link--hover-only");
    const width = item.eqRect?.width ?? el.getBoundingClientRect().width;
    const durationMs = !isEqLink
      ? LEAVE_ACTIVE_MS
      : isHoverOnly
        ? LEAVE_HOVER_ONLY_MS
        : LEAVE_RESTING_MS;

    el.setAttribute("data-eq-light", "leaving");
    leavingMap.set(el, {
      el,
      width,
      startX1: clamp(item.smoothX1, 0, Math.max(0, width)),
      startX2: clamp(item.smoothX2, 0, Math.max(0, width)),
      startTime: -1,
      durationMs,
      sweepBack: isEqLink,
      needsDoneFrame: isEqLink && !isHoverOnly,
      lastLx: item.lastLx,
      lastLx2: item.lastLx2,
    });

    if (!leaveRafId) {
      leaveRafId = requestAnimationFrame(tickLeaving);
    }
  };

  const invalidateRects = () => {
    rectsDirty = true;
  };

  const ensureRects = () => {
    if (!activeTrigger) return;
    if (!rectsDirty && triggerRect) return;
    triggerRect = activeTrigger.getBoundingClientRect();
    for (let i = 0; i < tracked.length; i++) {
      tracked[i].eqRect = tracked[i].el.getBoundingClientRect();
    }
    rectsDirty = false;
  };

  const writeTargetCss = (item: TrackedTarget, force = false) => {
    const rect = item.eqRect;
    if (!rect || rect.width <= 0) return;

    const unit = computeEqBandUnit(rect.width);
    const lx = quantizeEqLightX(item.smoothX1, rect.width);
    const lx2 = quantizeEqLightX(item.smoothX2, rect.width);

    if (force || unit !== item.lastUnit) {
      item.lastUnit = unit;
      item.el.style.setProperty("--eq-u", `${unit}px`);
    }
    if (force || lx !== item.lastLx) {
      item.lastLx = lx;
      item.el.style.setProperty("--eq-lx", `${lx}px`);
    }
    if (force || lx2 !== item.lastLx2) {
      item.lastLx2 = lx2;
      item.el.style.setProperty("--eq-lx2", `${lx2}px`);
    }
  };

  const stopRaf = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastFrameTime = 0;
  };

  const tick = (now: number) => {
    rafId = 0;
    if (!activeTrigger || !lit || !activeTrigger.isConnected) {
      deactivate(true);
      return;
    }

    ensureRects();
    if (!triggerRect) return;

    const dt =
      lastFrameTime > 0
        ? Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000))
        : 1 / 60;
    lastFrameTime = now;

    if (timelineStart < 0) {
      timelineStart = now;
    }

    const elapsed = timelineStart > 0 ? now - timelineStart : Infinity;
    const inEntrySweep = sweepFromLeft && elapsed < ENTRY_SWEEP_MS;

    const followAlpha1 = 1 - Math.exp(-dt / ROW1_FOLLOW_TAU_S);
    const followAlpha2 = 1 - Math.exp(-dt / ROW2_FOLLOW_TAU_S);
    const entryEased = inEntrySweep
      ? easeEntrySweep(elapsed / ENTRY_SWEEP_MS)
      : 1;

    let needsMoreFrames = inEntrySweep;

    for (let i = 0; i < tracked.length; i++) {
      const item = tracked[i];
      const eqRect = item.eqRect;
      if (!eqRect || eqRect.width <= 0) continue;

      item.rawX = mapCursorToEqX(lastClientX, triggerRect, eqRect);
      const desiredX1 = inEntrySweep ? item.rawX * entryEased : item.rawX;

      const diff1 = desiredX1 - item.smoothX1;
      const row1Settled =
        !inEntrySweep && Math.abs(diff1) <= CONVERGE_EPSILON_PX;
      if (row1Settled) {
        item.smoothX1 = desiredX1;
      } else {
        item.smoothX1 += diff1 * followAlpha1;
        needsMoreFrames = true;
      }

      const diff2 = item.smoothX1 - item.smoothX2;
      if (row1Settled && Math.abs(diff2) <= CONVERGE_EPSILON_PX) {
        item.smoothX2 = item.smoothX1;
      } else {
        item.smoothX2 += diff2 * followAlpha2;
        needsMoreFrames = true;
      }

      writeTargetCss(item);
    }

    if (needsMoreFrames) {
      rafId = requestAnimationFrame(tick);
    } else {
      timelineStart = 0;
      lastFrameTime = 0;
    }
  };

  const scheduleTick = () => {
    if (!lit || rafId) return;
    rafId = requestAnimationFrame(tick);
  };

  const onTriggerPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    lastClientX = e.clientX;
    if (lit) {
      scheduleTick();
    }
  };

  const onTriggerPointerLeave = () => {
    deactivate(false);
  };

  const onWindowBlur = () => {
    deactivate(true);
  };

  const deactivate = (immediate = false) => {
    if (activateTimer !== undefined) {
      window.clearTimeout(activateTimer);
      activateTimer = undefined;
    }
    stopRaf();

    if (activeTrigger) {
      activeTrigger.removeEventListener("pointermove", onTriggerPointerMove);
      activeTrigger.removeEventListener("pointerleave", onTriggerPointerLeave);
      activeTrigger.removeEventListener("pointercancel", onTriggerPointerLeave);
      window.removeEventListener("scroll", invalidateRects, true);
      window.removeEventListener("resize", invalidateRects);
      window.removeEventListener("blur", onWindowBlur);
    }

    const useCollapseSweep = !immediate && !motion.matches;
    const isEqLink = sweepFromLeft;
    for (let i = 0; i < tracked.length; i++) {
      const item = tracked[i];
      if (useCollapseSweep && item.el.isConnected) {
        scheduleLeaving(item, isEqLink);
      } else {
        clearElementLight(item.el);
      }
    }

    activeTrigger = null;
    tracked = [];
    triggerRect = null;
    rectsDirty = true;
    lit = false;
    sweepFromLeft = false;
    timelineStart = 0;
  };

  const engageLighting = () => {
    activateTimer = undefined;
    if (!activeTrigger || !activeTrigger.isConnected || motion.matches) {
      deactivate(true);
      return;
    }

    rectsDirty = true;
    ensureRects();
    if (!triggerRect) return;

    lit = true;

    for (let i = 0; i < tracked.length; i++) {
      const item = tracked[i];
      if (!item.eqRect || item.eqRect.width <= 0) continue;
      leavingMap.delete(item.el);
      cancelDoneRaf(item.el);
      const initialX = mapCursorToEqX(lastClientX, triggerRect, item.eqRect);
      const startX = sweepFromLeft ? 0 : initialX;
      item.rawX = initialX;
      item.smoothX1 = startX;
      item.smoothX2 = startX;
      writeTargetCss(item, true);
      item.el.setAttribute("data-eq-light", "active");
    }

    if (sweepFromLeft) {
      timelineStart = -1;
      scheduleTick();
    } else {
      timelineStart = 0;
    }
  };

  const activate = (match: TriggerMatch, clientX: number) => {
    deactivate(false);
    if (motion.matches) return;

    activeTrigger = match.trigger;
    sweepFromLeft = match.sweepFromLeft;
    timelineStart = 0;
    lastClientX = clientX;
    rectsDirty = true;
    lit = false;
    tracked = match.els.map((el) => {
      leavingMap.delete(el);
      cancelDoneRaf(el);
      return {
        el,
        eqRect: null,
        rawX: 0,
        smoothX1: 0,
        smoothX2: 0,
        lastLx: Number.NaN,
        lastLx2: Number.NaN,
        lastUnit: Number.NaN,
      };
    });

    activeTrigger.addEventListener("pointermove", onTriggerPointerMove, {
      passive: true,
    });
    activeTrigger.addEventListener("pointerleave", onTriggerPointerLeave, {
      passive: true,
    });
    activeTrigger.addEventListener("pointercancel", onTriggerPointerLeave, {
      passive: true,
    });
    window.addEventListener("scroll", invalidateRects, {
      passive: true,
      capture: true,
    });
    window.addEventListener("resize", invalidateRects, { passive: true });
    window.addEventListener("blur", onWindowBlur);

    if (match.delayMs <= 0) {
      engageLighting();
    } else {
      activateTimer = window.setTimeout(engageLighting, match.delayMs);
    }
  };

  const onPointerOver = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    if (motion.matches) return;

    const match = resolveTrigger(e.target);
    if (!match) {
      if (activeTrigger && !activeTrigger.isConnected) {
        deactivate(true);
      }
      return;
    }

    if (match.trigger === activeTrigger) {
      lastClientX = e.clientX;
      if (lit) scheduleTick();
      return;
    }

    activate(match, e.clientX);
  };

  const onMotionChange = () => {
    if (motion.matches) {
      deactivate(true);
      if (leaveRafId) {
        cancelAnimationFrame(leaveRafId);
        leaveRafId = 0;
      }
      for (const el of Array.from(leavingMap.keys())) {
        clearElementLight(el);
      }
      for (const el of Array.from(doneRafs.keys())) {
        clearElementLight(el);
      }
    }
  };

  document.addEventListener("pointerover", onPointerOver, { passive: true });
  motion.addEventListener("change", onMotionChange);

  return () => {
    deactivate(true);
    if (leaveRafId) {
      cancelAnimationFrame(leaveRafId);
      leaveRafId = 0;
    }
    for (const el of Array.from(leavingMap.keys())) {
      clearElementLight(el);
    }
    for (const el of Array.from(doneRafs.keys())) {
      clearElementLight(el);
    }
    document.removeEventListener("pointerover", onPointerOver);
    motion.removeEventListener("change", onMotionChange);
  };
}
