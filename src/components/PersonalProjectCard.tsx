import { For, Show, createEffect, createMemo, createSignal, onSettled } from "solid-js";
import type {
  PersonalProject,
  ProjectDemoVideo,
  ProjectScreenshot,
} from "~/content/content-model";
import { Lightbox, type LightboxItem } from "~/components/Lightbox";
import { Picture } from "~/components/Picture";
import ActionIcon from "~/components/ActionIcon";
import ArchitectureFlowCanvas from "~/components/ArchitectureFlowCanvas";
import StackIcons from "~/components/StackIcons";

const SLIDE_INTERVAL_MS = 4500;

type StageMediaItem =
  | { kind: "video"; video: ProjectDemoVideo; label: string }
  | { kind: "screenshot"; screenshot: ProjectScreenshot; label: string };

function shouldCoverScreenshot(screenshot: ProjectScreenshot): boolean {
  if (!screenshot.width || !screenshot.height) return true;
  const ratio = screenshot.width / screenshot.height;
  return ratio >= 1.25 && ratio <= 1.98;
}

function DemoVideoStage(props: {
  video: ProjectDemoVideo;
  active: boolean;
  loop: boolean;
  onEnded?: () => void;
  open: () => void;
}) {
  let videoEl!: HTMLVideoElement;
  let isVisible = false;
  let userPaused = false;
  let motionQuery: MediaQueryList | undefined;

  const syncPlayback = (active: boolean, reducedMotion: boolean) => {
    if (!videoEl) return;
    if (active && isVisible && !reducedMotion && !userPaused) {
      videoEl.play().catch(() => {});
    } else if (!videoEl.paused) {
      videoEl.pause();
    }
  };

  onSettled(() => {
    videoEl.muted = true;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    motionQuery = query;

    const onPause = () => {
      if (props.active && isVisible && !query.matches && !videoEl.ended) {
        userPaused = true;
      }
    };
    const onPlay = () => {
      userPaused = false;
    };
    const onEnded = () => {
      if (!props.loop && props.active && !userPaused) {
        props.onEnded?.();
      }
    };
    const handleMotionChange = () => syncPlayback(props.active, query.matches);

    videoEl.addEventListener("pause", onPause);
    videoEl.addEventListener("play", onPlay);
    videoEl.addEventListener("ended", onEnded);
    query.addEventListener("change", handleMotionChange);

    if (!("IntersectionObserver" in window)) {
      isVisible = true;
      syncPlayback(props.active, query.matches);
      return () => {
        motionQuery = undefined;
        videoEl.removeEventListener("pause", onPause);
        videoEl.removeEventListener("play", onPlay);
        videoEl.removeEventListener("ended", onEnded);
        query.removeEventListener("change", handleMotionChange);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        syncPlayback(props.active, query.matches);
      },
      { threshold: 0.25 },
    );

    observer.observe(videoEl);

    return () => {
      motionQuery = undefined;
      observer.disconnect();
      videoEl.removeEventListener("pause", onPause);
      videoEl.removeEventListener("play", onPlay);
      videoEl.removeEventListener("ended", onEnded);
      query.removeEventListener("change", handleMotionChange);
    };
  });

  createEffect(
    () => props.active,
    (active) => {
      if (!videoEl) return;
      if (active) {
        userPaused = false;
        if (videoEl.ended) {
          videoEl.currentTime = 0;
        }
      }
      syncPlayback(active, motionQuery?.matches ?? false);
    },
  );

  return (
    <div class="relative h-full w-full overflow-hidden bg-black">
      <video
        ref={videoEl}
        src={props.video.src}
        poster={props.video.poster}
        width={props.video.width}
        height={props.video.height}
        controls
        muted
        playsinline
        loop={props.loop}
        preload="metadata"
        aria-label={props.video.alt}
        class="block h-full w-full cursor-pointer object-contain"
      >
        <a href={props.video.src}>Open walkthrough video</a>
      </video>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label="Open walkthrough video in lightbox"
        title="Expand in lightbox"
        onClick={() => props.open()}
        class="absolute top-2.5 right-2.5 z-10 inline-flex h-7 w-7 cursor-pointer items-center justify-center border border-white/25 bg-black/70 text-white/90 backdrop-blur-xs transition-[background-color,border-color,color] duration-150 hover:border-white/75 hover:bg-black/90 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <ActionIcon name="expand" size={13} strokeWidth={1.8} />
      </button>
    </div>
  );
}

function ScreenshotStage(props: {
  screenshot: ProjectScreenshot;
  eager?: boolean;
  priority?: boolean;
  open: (src: string, alt: string) => void;
}) {
  let button!: HTMLButtonElement;
  let displayedUrl = "";
  const [failed, setFailed] = createSignal(false);

  createEffect(
    () => props.screenshot.src || "",
    (src) => {
      displayedUrl = src;
      setFailed(false);
    },
  );

  const canEnlarge = () => !!props.screenshot.src && !failed();
  const fitClass = () =>
    shouldCoverScreenshot(props.screenshot) ? "object-cover" : "object-contain";

  onSettled(() => {
    const image = button.querySelector("img");
    if (image?.complete && image.naturalWidth === 0) {
      const hasAlternativeSource = !!image.closest("picture")?.querySelector("source[srcset]");
      const displayedSource = image.currentSrc || image.src;
      const originalSource = new URL(props.screenshot.src || "", document.baseURI).href;
      if (!hasAlternativeSource || displayedSource === originalSource) setFailed(true);
    }
  });

  return (
    <button
      ref={button}
      type="button"
      disabled={!canEnlarge()}
      aria-label={
        !props.screenshot.src
          ? `${props.screenshot.title}: screenshot coming soon`
          : failed()
            ? `${props.screenshot.title}: preview unavailable`
            : `Open ${props.screenshot.title} in lightbox`
      }
      aria-haspopup={canEnlarge() ? "dialog" : undefined}
      onClick={() => props.open(displayedUrl || props.screenshot.src || "", props.screenshot.alt)}
      class="group/media relative grid h-full w-full cursor-zoom-in place-items-center overflow-hidden bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default dark:bg-neutral-950 [&>picture]:absolute [&>picture]:inset-0 [&>picture]:block [&>picture]:h-full [&>picture]:w-full"
    >
      <Show
        when={canEnlarge()}
        fallback={
          <span class="p-3 text-center text-xs text-black/65 dark:text-white/65">
            {props.screenshot.src ? "Preview unavailable" : "Preview coming soon"}
          </span>
        }
      >
        <Picture
          src={props.screenshot.src || ""}
          alt={props.screenshot.alt}
          width={props.screenshot.width}
          height={props.screenshot.height}
          loading={props.eager ? "eager" : "lazy"}
          fetchPriority={props.priority ? "high" : undefined}
          class={`block h-full w-full ${fitClass()}`}
          onDisplayUrlChange={(url) => {
            displayedUrl = url;
          }}
          onError={() => setFailed(true)}
        />
        <span
          aria-hidden="true"
          class="pointer-events-none absolute top-2.5 right-2.5 z-10 inline-flex h-7 w-7 items-center justify-center border border-white/25 bg-black/70 text-white/90 opacity-80 backdrop-blur-xs transition-[background-color,border-color,color,opacity] duration-150 group-hover/media:border-white/75 group-hover/media:bg-black/90 group-hover/media:text-white group-hover/media:opacity-100 group-focus-visible/media:border-white/75 group-focus-visible/media:opacity-100"
        >
          <ActionIcon name="expand" size={13} strokeWidth={1.8} />
        </span>
      </Show>
    </button>
  );
}

export function PersonalProjectCard(props: {
  project: PersonalProject;
  eager?: boolean;
  priority?: boolean;
}) {
  let stageRef!: HTMLDivElement;
  const [activeIndex, setActiveIndex] = createSignal(0);
  const [stageVisible, setStageVisible] = createSignal(false);
  const [stagePaused, setStagePaused] = createSignal(false);
  const [lightboxSrc, setLightboxSrc] = createSignal<string>();
  const [lightboxAlt, setLightboxAlt] = createSignal<string>();
  const [lightboxType, setLightboxType] = createSignal<"image" | "video">();
  const [lightboxIndex, setLightboxIndex] = createSignal(0);
  const [detailsOpen, setDetailsOpen] = createSignal(false);
  const [reducedMotion, setReducedMotion] = createSignal(false);
  const [docHidden, setDocHidden] = createSignal(false);

  const headingId = () => `personal-project-${props.project.id}`;
  const detailsId = () => `personal-project-details-${props.project.id}`;
  const compact = () => props.project.presentation === "compact";
  const isGitHubLink = (href: string) => {
    try {
      return new URL(href).hostname.endsWith("github.com");
    } catch {
      return false;
    }
  };

  const hasCollapsibleDetails = () =>
    !!props.project.architecture ||
    (props.project.stack && props.project.stack.length > 0) ||
    (props.project.highlights && props.project.highlights.length > 0);

  const screenshots = createMemo(() =>
    props.project.screenshots
      .filter((screenshot) => !!screenshot.src || props.project.showScreenshotPlaceholders)
      .slice(0, compact() ? 2 : 4),
  );

  const stageItems = createMemo<StageMediaItem[]>(() => {
    const items: StageMediaItem[] = [];
    if (props.project.demoVideo?.src) {
      items.push({
        kind: "video",
        video: props.project.demoVideo,
        label: props.project.demoVideo.caption || "Walkthrough video",
      });
    }
    for (const screenshot of screenshots()) {
      items.push({
        kind: "screenshot",
        screenshot,
        label: screenshot.title,
      });
    }
    return items;
  });

  const goPrev = () => {
    const total = stageItems().length;
    if (total <= 1) return;
    setActiveIndex((current) => (current - 1 + total) % total);
  };

  const goNext = () => {
    const total = stageItems().length;
    if (total <= 1) return;
    setActiveIndex((current) => (current + 1) % total);
  };

  onSettled(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(motionQuery.matches);
    setDocHidden(document.hidden);

    const onMotionChange = () => setReducedMotion(motionQuery.matches);
    const onVisibilityChange = () => setDocHidden(document.hidden);

    motionQuery.addEventListener("change", onMotionChange);
    document.addEventListener("visibilitychange", onVisibilityChange);

    let touchStartX = 0;
    let touchStartY = 0;
    let touchTracking = false;
    let lastWheelNavTime = 0;

    const onWheel = (event: WheelEvent) => {
      if (stageItems().length <= 1) return;
      const absX = Math.abs(event.deltaX);
      const absY = Math.abs(event.deltaY);
      if (absX < 20 || absX <= absY * 1.15) return;
      event.preventDefault();
      const now = performance.now();
      if (now - lastWheelNavTime < 450) return;
      lastWheelNavTime = now;
      if (event.deltaX > 0) goNext();
      else goPrev();
    };

    const onTouchStart = (event: TouchEvent) => {
      if (stageItems().length <= 1 || event.touches.length !== 1) return;
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
      touchTracking = true;
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (!touchTracking || stageItems().length <= 1) return;
      touchTracking = false;
      const touch = event.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0) goNext();
        else goPrev();
      }
    };

    const onTouchCancel = () => {
      touchTracking = false;
    };

    stageRef?.addEventListener("wheel", onWheel, { passive: false });
    stageRef?.addEventListener("touchstart", onTouchStart, { passive: true });
    stageRef?.addEventListener("touchend", onTouchEnd, { passive: true });
    stageRef?.addEventListener("touchcancel", onTouchCancel, { passive: true });

    let observer: IntersectionObserver | undefined;
    if ("IntersectionObserver" in window && stageRef) {
      observer = new IntersectionObserver(
        (entries) => {
          setStageVisible(entries.some((entry) => entry.isIntersecting));
        },
        { threshold: 0.25 },
      );
      observer.observe(stageRef);
    } else {
      setStageVisible(true);
    }

    return () => {
      observer?.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      stageRef?.removeEventListener("wheel", onWheel);
      stageRef?.removeEventListener("touchstart", onTouchStart);
      stageRef?.removeEventListener("touchend", onTouchEnd);
      stageRef?.removeEventListener("touchcancel", onTouchCancel);
    };
  });

  createEffect(
    () => {
      const items = stageItems();
      const idx = activeIndex();
      return {
        total: items.length,
        currentKind: items[idx]?.kind,
        visible: stageVisible(),
        paused: stagePaused(),
        lightboxOpen: !!lightboxSrc(),
        reduced: reducedMotion(),
        hidden: docHidden(),
        idx,
      };
    },
    ({ total, currentKind, visible, paused, lightboxOpen, reduced, hidden }) => {
      if (
        total <= 1 ||
        !currentKind ||
        currentKind === "video" ||
        !visible ||
        paused ||
        lightboxOpen ||
        reduced ||
        hidden
      ) {
        return;
      }

      const timer = window.setTimeout(goNext, SLIDE_INTERVAL_MS);
      return () => window.clearTimeout(timer);
    },
  );

  const galleryItems = createMemo<LightboxItem[]>(() => {
    const items: LightboxItem[] = [];
    if (props.project.demoVideo?.src) {
      items.push({
        src: props.project.demoVideo.src,
        alt: props.project.demoVideo.alt,
        caption: props.project.demoVideo.caption ?? props.project.demoVideo.alt,
        type: "video",
      });
    }
    for (const screenshot of screenshots()) {
      if (!screenshot.src) continue;
      items.push({
        src: screenshot.src,
        alt: screenshot.alt,
        caption: screenshot.caption
          ? `${screenshot.title} — ${screenshot.caption}`
          : screenshot.title,
        type: "image",
      });
    }
    return items;
  });

  const selectGalleryIndex = (index: number) => {
    const item = galleryItems()[index];
    if (!item) return;
    setLightboxIndex(index);
    setLightboxAlt(item.alt);
    setLightboxType(item.type ?? "image");
    setLightboxSrc(item.src);
  };

  const openDemoVideo = () => {
    const video = props.project.demoVideo;
    if (!video?.src) return;
    const items = galleryItems();
    const index = items.findIndex((item) => item.src === video.src);
    if (index >= 0) {
      selectGalleryIndex(index);
    } else {
      setLightboxIndex(0);
      setLightboxAlt(video.alt);
      setLightboxType("video");
      setLightboxSrc(video.src);
    }
  };

  const openScreenshot = (screenshot: ProjectScreenshot, displayedUrl: string, alt: string) => {
    const items = galleryItems();
    const index = screenshot.src ? items.findIndex((item) => item.src === screenshot.src) : -1;
    if (index >= 0) {
      setLightboxIndex(index);
      setLightboxAlt(items[index].alt);
      setLightboxType("image");
      setLightboxSrc(displayedUrl || items[index].src);
    } else {
      setLightboxIndex(0);
      setLightboxAlt(alt);
      setLightboxType("image");
      setLightboxSrc(displayedUrl);
    }
  };

  return (
    <article
      id={props.project.id}
      aria-labelledby={headingId()}
      class="build-card flex min-w-0 scroll-mt-28 flex-col"
    >
      {/* 16:10 slideshow stage matching Work cards so widescreen captures aren't clipped */}
      <div
        ref={stageRef}
        data-lenis-prevent-horizontal
        role={stageItems().length > 1 ? "region" : undefined}
        aria-roledescription={stageItems().length > 1 ? "carousel" : undefined}
        aria-label={stageItems().length > 1 ? `${props.project.title} slideshow` : undefined}
        onMouseEnter={() => setStagePaused(true)}
        onMouseLeave={() => setStagePaused(false)}
        onFocusIn={() => setStagePaused(true)}
        onFocusOut={(e) => {
          if (!stageRef.contains(e.relatedTarget as Node | null)) {
            setStagePaused(false);
          }
        }}
        class="group/stage relative aspect-16/10 w-full overflow-hidden border border-black/15 bg-neutral-100 touch-pan-y transition-colors hover:border-black/55 dark:border-white/15 dark:bg-neutral-950 dark:hover:border-white/55"
      >
        <Show
          when={stageItems().length > 0}
          fallback={
            <div class="flex h-full w-full items-center justify-center p-4 text-xs text-black/60 dark:text-white/60">
              Screenshots coming soon.
            </div>
          }
        >
          <div
            class="flex h-full w-full will-change-transform transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{ transform: `translate3d(-${activeIndex() * 100}%, 0, 0)` }}
          >
            <For each={stageItems()}>
              {(item, index) => {
                const isActive = () => activeIndex() === index();
                return (
                  <div
                    aria-hidden={!isActive() ? "true" : "false"}
                    inert={!isActive() ? true : undefined}
                    class="relative h-full w-full shrink-0"
                  >
                    {item.kind === "video" ? (
                      <DemoVideoStage
                        video={item.video}
                        active={isActive()}
                        loop={stageItems().length <= 1}
                        onEnded={goNext}
                        open={openDemoVideo}
                      />
                    ) : (
                      <ScreenshotStage
                        screenshot={item.screenshot}
                        eager={props.eager && index() === 0}
                        priority={props.priority && index() === 0}
                        open={(src, alt) => openScreenshot(item.screenshot, src, alt)}
                      />
                    )}
                  </div>
                );
              }}
            </For>
          </div>
        </Show>

        {/* Minimal slideshow controls: prev/next arrows + compact bottom-right slide indicators */}
        <Show when={stageItems().length > 1}>
          <div
            class={`absolute right-2.5 z-20 inline-flex items-center gap-0.5 border border-white/20 bg-black/65 px-1.5 py-1 backdrop-blur-xs transition-[bottom] duration-200 ${
              stageItems()[activeIndex()]?.kind === "video"
                ? "bottom-12"
                : "bottom-2.5"
            }`}
            role="tablist"
            aria-label={`${props.project.title} slides`}
          >
            <For each={stageItems()}>
              {(item, index) => {
                const isSelected = () => activeIndex() === index();
                return (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isSelected() ? "true" : "false"}
                    aria-label={`Slide ${index() + 1}: ${item.label}`}
                    title={item.label}
                    onClick={() => setActiveIndex(index())}
                    class="group/tab relative inline-flex h-2.5 cursor-pointer items-center justify-center px-0.5 before:absolute before:-inset-y-2 before:-inset-x-0.5 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    <span
                      aria-hidden="true"
                      class={`h-[3px] transition-[width,background-color] duration-200 ${
                        isSelected()
                          ? "w-3 bg-white"
                          : "w-1 bg-white/45 group-hover/tab:bg-white/80"
                      }`}
                    />
                  </button>
                );
              }}
            </For>
          </div>

          <button
            type="button"
            aria-label={`Previous ${props.project.title} slide`}
            onClick={goPrev}
            class="absolute top-1/2 left-2.5 z-20 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center border border-white/25 bg-black/65 text-white/90 opacity-0 [@media(hover:none)]:opacity-90 backdrop-blur-xs transition-[opacity,background-color,border-color] duration-150 group-hover/stage:opacity-100 group-focus-within/stage:opacity-100 hover:border-white/75 hover:bg-black/90 hover:text-white focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ActionIcon name="chevron-left" size={16} strokeWidth={1.8} />
          </button>

          <button
            type="button"
            aria-label={`Next ${props.project.title} slide`}
            onClick={goNext}
            class="absolute top-1/2 right-2.5 z-20 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center border border-white/25 bg-black/65 text-white/90 opacity-0 [@media(hover:none)]:opacity-90 backdrop-blur-xs transition-[opacity,background-color,border-color] duration-150 group-hover/stage:opacity-100 group-focus-within/stage:opacity-100 hover:border-white/75 hover:bg-black/90 hover:text-white focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ActionIcon name="chevron-right" size={16} strokeWidth={1.8} />
          </button>
        </Show>
      </div>

      {/* Editorial header: title + category chip underneath (matches Work cards) */}
      <header class="mt-5 flex flex-col gap-2.5">
        <h3 id={headingId()} class="type-card-title text-black dark:text-white">
          {props.project.title}
        </h3>
        <p class="inline-flex w-fit items-center gap-2 border border-black/15 bg-black/[0.03] px-2.5 py-1 text-xs leading-snug font-medium text-black/75 dark:border-white/15 dark:bg-white/[0.04] dark:text-white/80">
          <span
            aria-hidden="true"
            class="h-1.5 w-1.5 shrink-0 bg-current opacity-70"
          />
          <span>{props.project.category}</span>
        </p>
      </header>

      <div class="mt-4 flex flex-1 flex-col">
        <p class="text-base leading-relaxed text-black/75 dark:text-white/80">
          {props.project.summary}
        </p>

        {/* Visible primary action bar: architecture toggle + external link / internal status */}
        <Show
          when={
            hasCollapsibleDetails() ||
            props.project.link ||
            props.project.status === "Internal only" ||
            props.project.status === "Live demo coming soon"
          }
        >
          <div class="mt-4">
            <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 sm:gap-x-5">
              <Show when={hasCollapsibleDetails()}>
                <button
                  type="button"
                  aria-expanded={detailsOpen() ? "true" : "false"}
                  aria-controls={detailsId()}
                  onClick={() => setDetailsOpen((open) => !open)}
                  class="group inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-left text-[0.8125rem] font-medium text-black/80 transition-colors duration-150 hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 dark:text-white/80 dark:hover:text-white sm:gap-2 sm:text-base"
                >
                  <span class="eq-link">
                    {detailsOpen() ? "Hide details" : "Features & how it works"}
                  </span>
                  <ActionIcon
                    name="chevron-down"
                    size={15}
                    strokeWidth={1.8}
                    class={`mb-1.5 opacity-65 transition-transform duration-200 motion-reduce:transition-none group-hover:opacity-100 ${
                      detailsOpen() ? "rotate-180 opacity-100" : ""
                    }`}
                  />
                </button>
              </Show>

              <Show
                when={props.project.link}
                fallback={
                  <Show
                    when={
                      props.project.status === "Internal only" ||
                      props.project.status === "Live demo coming soon"
                    }
                  >
                    <span class="inline-flex min-h-11 items-center text-[0.8125rem] font-medium text-black/55 dark:text-white/55 sm:text-sm">
                      {props.project.status === "Live demo coming soon"
                        ? "Live demo soon"
                        : "Internal only"}
                    </span>
                  </Show>
                }
              >
                {(link) => {
                  const external = () => /^https?:\/\//i.test(link().href);
                  return (
                    <div class="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Show when={props.project.status === "Live demo coming soon"}>
                        <span class="text-xs font-medium text-black/55 dark:text-white/55">
                          Live demo soon
                        </span>
                      </Show>
                      <a
                        href={link().href}
                        target={external() ? "_blank" : undefined}
                        rel={external() ? "noopener noreferrer" : undefined}
                        class="group inline-flex min-h-11 items-center gap-1.5 text-[0.8125rem] font-medium text-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 dark:text-white sm:gap-2 sm:text-base"
                      >
                        <Show when={isGitHubLink(link().href)}>
                          <svg
                            aria-hidden="true"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                            class="mb-1.5 shrink-0 opacity-80 transition-opacity group-hover:opacity-100"
                          >
                            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12Z" />
                          </svg>
                        </Show>
                        <span class="eq-link">{link().label}</span>
                      </a>
                    </div>
                  );
                }}
              </Show>
            </div>

            <Show when={hasCollapsibleDetails()}>
              <div
                id={detailsId()}
                aria-hidden={!detailsOpen() ? "true" : "false"}
                inert={!detailsOpen() ? true : undefined}
                class={`relative grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                  detailsOpen()
                    ? "grid-rows-[1fr] opacity-100"
                    : "grid-rows-[0fr] opacity-0"
                }`}
              >
                <div class="relative min-h-0 overflow-hidden">
                  <div class="flex flex-col pt-4">
                    <Show when={props.project.highlights && props.project.highlights.length > 0}>
                      <ul class="space-y-2 px-3 text-sm leading-relaxed text-black/75 dark:text-white/75 sm:px-4">
                        <For each={props.project.highlights}>
                          {(highlight) => (
                            <li class="flex items-start gap-2.5">
                              <span
                                aria-hidden="true"
                                class="mt-2 h-1.5 w-1.5 shrink-0 bg-black/55 dark:bg-white/55"
                              />
                              <span>{highlight}</span>
                            </li>
                          )}
                        </For>
                      </ul>
                    </Show>

                    <Show
                      when={
                        props.project.architecture ||
                        (props.project.stack && props.project.stack.length > 0)
                      }
                    >
                      <div
                        class={`flex flex-col gap-3.5 ${
                          props.project.highlights && props.project.highlights.length > 0
                            ? "mt-4 border-t border-black/10 pt-4 dark:border-white/10"
                            : ""
                        }`}
                      >
                        <Show when={props.project.architecture} keyed>
                          {(arch) => (
                            <ArchitectureFlowCanvas
                              architecture={arch}
                              active={detailsOpen()}
                            />
                          )}
                        </Show>
                        <Show when={props.project.stack && props.project.stack.length > 0}>
                          <div class="px-3 sm:px-4">
                            <StackIcons
                              items={props.project.stack!}
                              label={`${props.project.title} tech stack`}
                            />
                          </div>
                        </Show>
                      </div>
                    </Show>
                  </div>
                </div>
              </div>
            </Show>
          </div>
        </Show>
      </div>

      <Show when={lightboxSrc()}>
        <Lightbox
          src={{ get: lightboxSrc, set: setLightboxSrc }}
          altText={lightboxAlt}
          mediaType={lightboxType}
          items={galleryItems()}
          activeIndex={lightboxIndex}
          onSelectIndex={selectGalleryIndex}
        />
      </Show>
    </article>
  );
}
