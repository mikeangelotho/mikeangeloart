import { For, Match, Show, Switch, createEffect, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import type {
  PersonalProject,
  ProjectDemoVideo,
  ProjectScreenshot,
  SystemArchitecture as SystemArchitectureData,
} from "~/content/content-model";
import { Lightbox, type LightboxItem } from "~/components/Lightbox";
import { Picture } from "~/components/Picture";
import ActionIcon from "~/components/ActionIcon";
import StackIcons from "~/components/StackIcons";

type StageMediaItem =
  | { kind: "video"; video: ProjectDemoVideo; label: string }
  | { kind: "screenshot"; screenshot: ProjectScreenshot; label: string };

function shouldCoverScreenshot(screenshot: ProjectScreenshot): boolean {
  if (!screenshot.width || !screenshot.height) return true;
  const ratio = screenshot.width / screenshot.height;
  return ratio >= 1.25 && ratio <= 1.98;
}

function ArchitectureStepGlyph(props: { label: string }) {
  const key = () => props.label.trim().toLowerCase();

  return (
    <svg
      aria-hidden="true"
      {...{ focusable: "false" }}
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.65"
      stroke-linecap="square"
      stroke-linejoin="miter"
      class="inline-block shrink-0 text-black/70 dark:text-white/70"
    >
      <Switch fallback={<rect x="4" y="4" width="16" height="16" />}>
        <Match when={key().includes("rbac") || key().includes("boundary") || key().includes("auth")}>
          {/* Shield boundary */}
          <path d="M12 3 4 6.5v5.5c0 4.6 3.4 7.7 8 9 4.6-1.3 8-4.4 8-9V6.5L12 3Z" />
          <path d="M9.5 12h5M12 9.5v5" />
        </Match>
        <Match when={key().includes("d1") || key().includes("database") || key().includes("sql")}>
          {/* Database cylinder */}
          <ellipse cx="12" cy="6" rx="7" ry="2.5" />
          <path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" />
        </Match>
        <Match when={key().includes("durable") || key().includes("lock")}>
          {/* Atomic lock / coordinator */}
          <rect x="3.5" y="3.5" width="7" height="7" />
          <rect x="13.5" y="13.5" width="7" height="7" />
          <path d="M10.5 7H17v6.5M13.5 17H7v-6.5" />
        </Match>
        <Match when={key().includes("r2") || key().includes("publish") || key().includes("storage")}>
          {/* Object storage cube */}
          <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Z" />
          <path d="M4 7.5 12 12l8-4.5M12 12v9" />
        </Match>
        <Match when={key().includes("workspace") || key().includes("ui")}>
          {/* App window */}
          <rect x="3" y="4" width="18" height="16" />
          <path d="M3 9h18M8 9v11" />
        </Match>
        <Match when={key().includes("rust") || key().includes("coordinator")}>
          {/* Engine / coordinator hub */}
          <circle cx="12" cy="12" r="5" />
          <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
        </Match>
        <Match when={key().includes("gpu") || key().includes("worker") || key().includes("llm")}>
          {/* Compute chip / GPU node */}
          <rect x="7" y="7" width="10" height="10" />
          <path d="M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4" />
        </Match>
        <Match when={key().includes("spatial") || key().includes("canvas")}>
          {/* Spatial canvas frames */}
          <rect x="3" y="3" width="18" height="18" />
          <rect x="6.5" y="6.5" width="5" height="4.5" />
          <rect x="12.5" y="12" width="5" height="5.5" />
        </Match>
        <Match when={key().includes("reactivity") || key().includes("signal")}>
          {/* Fine-grained signal pulse */}
          <path d="M3 12h4l2.5-6 4 12 2.5-6H21" />
        </Match>
        <Match when={key().includes("review") || key().includes("library") || key().includes("asset")}>
          {/* Review & asset library grid */}
          <rect x="3" y="3" width="7.5" height="7.5" />
          <rect x="13.5" y="3" width="7.5" height="7.5" />
          <rect x="3" y="13.5" width="7.5" height="7.5" />
          <path d="m14 17 2.2 2.2 4.3-4.7" />
        </Match>
      </Switch>
    </svg>
  );
}

function ArchitectureIconList(props: { architecture: SystemArchitectureData }) {
  return (
    <div class="mt-3.5 border-t border-black/10 pt-3 dark:border-white/10">
      <p class="type-label mb-2 text-black/55 dark:text-white/55">
        System architecture
      </p>
      <ol
        aria-label={props.architecture.title}
        class="flex flex-wrap items-center gap-x-2 gap-y-2"
      >
        <For each={props.architecture.steps}>
          {(step, index) => (
            <li class="inline-flex items-center gap-2">
              <span
                title={step.detail}
                class="inline-flex items-center gap-1.5 text-xs font-medium text-black/80 dark:text-white/85"
              >
                <ArchitectureStepGlyph label={step.label} />
                <span>{step.label}</span>
              </span>
              <Show when={index() < props.architecture.steps.length - 1}>
                <ActionIcon
                  name="arrow-right"
                  size={12}
                  class="text-black/35 dark:text-white/35"
                />
              </Show>
            </li>
          )}
        </For>
      </ol>
    </div>
  );
}

function DemoVideoStage(props: {
  video: ProjectDemoVideo;
  open: () => void;
}) {
  let videoEl!: HTMLVideoElement;

  onMount(() => {
    videoEl.muted = true;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    let isVisible = false;
    let userPaused = false;

    const onPause = () => {
      if (isVisible && !motionQuery.matches) userPaused = true;
    };
    const onPlay = () => {
      userPaused = false;
    };
    const handleMotionChange = () => {
      if (motionQuery.matches) {
        videoEl.pause();
      } else if (isVisible && !userPaused) {
        videoEl.play().catch(() => {});
      }
    };

    videoEl.addEventListener("pause", onPause);
    videoEl.addEventListener("play", onPlay);
    motionQuery.addEventListener("change", handleMotionChange);

    if (!("IntersectionObserver" in window)) {
      isVisible = true;
      if (!motionQuery.matches) videoEl.play().catch(() => {});
      onCleanup(() => {
        videoEl.removeEventListener("pause", onPause);
        videoEl.removeEventListener("play", onPlay);
        motionQuery.removeEventListener("change", handleMotionChange);
      });
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const intersecting = entries.some((entry) => entry.isIntersecting);
        isVisible = intersecting;
        if (intersecting && !motionQuery.matches && !userPaused) {
          videoEl.play().catch(() => {});
        } else if (!intersecting && !videoEl.paused) {
          videoEl.pause();
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(videoEl);

    onCleanup(() => {
      observer.disconnect();
      videoEl.removeEventListener("pause", onPause);
      videoEl.removeEventListener("play", onPlay);
      motionQuery.removeEventListener("change", handleMotionChange);
    });
  });

  return (
    <div class="relative h-full w-full overflow-hidden border border-black/15 bg-black dark:border-white/15">
      <video
        ref={videoEl}
        src={props.video.src}
        poster={props.video.poster}
        width={props.video.width}
        height={props.video.height}
        controls
        muted
        playsinline
        loop
        preload="metadata"
        aria-label={props.video.alt}
        class="block h-full w-full object-contain"
      >
        <a href={props.video.src}>Open walkthrough video</a>
      </video>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label="Open walkthrough video in lightbox"
        title="Open in lightbox"
        onClick={props.open}
        class="absolute top-2.5 right-2.5 z-10 inline-flex min-h-8 cursor-pointer items-center gap-1.5 border border-white/25 bg-black/70 px-2 py-1 font-mono text-[0.6875rem] leading-none tracking-[0.06em] uppercase text-white/90 backdrop-blur-xs transition-[background-color,border-color,color] duration-150 hover:border-white/75 hover:bg-black/90 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <ActionIcon name="expand" size={12} strokeWidth={1.8} />
        <span>Expand</span>
      </button>
    </div>
  );
}

function ScreenshotStage(props: {
  screenshot: ProjectScreenshot;
  open: (src: string, alt: string) => void;
}) {
  let button!: HTMLButtonElement;
  let displayedUrl = props.screenshot.src || "";
  const [failed, setFailed] = createSignal(false);

  createEffect(() => {
    displayedUrl = props.screenshot.src || "";
    setFailed(false);
  });

  const canEnlarge = () => !!props.screenshot.src && !failed();
  const fitClass = () =>
    shouldCoverScreenshot(props.screenshot) ? "object-cover" : "object-contain";

  onMount(() => {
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
      onClick={() => props.open(displayedUrl, props.screenshot.alt)}
      class="group/media relative grid h-full w-full cursor-zoom-in place-items-center overflow-hidden border border-black/15 bg-neutral-100 transition-colors enabled:hover:border-black/55 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default dark:border-white/15 dark:bg-neutral-950 dark:enabled:hover:border-white/55 [&>picture]:absolute [&>picture]:inset-0 [&>picture]:block [&>picture]:h-full [&>picture]:w-full"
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
          loading="lazy"
          class={`block h-full w-full ${fitClass()}`}
          onDisplayUrlChange={(url) => {
            displayedUrl = url;
          }}
          onError={() => setFailed(true)}
        />
        <span
          aria-hidden="true"
          class="pointer-events-none absolute right-2.5 bottom-2.5 z-10 inline-flex items-center gap-1.5 border border-white/25 bg-black/70 px-2 py-1 font-mono text-[0.6875rem] leading-none tracking-[0.06em] uppercase text-white/90 opacity-75 backdrop-blur-xs transition-[background-color,border-color,color,opacity] duration-150 group-hover/media:border-white/75 group-hover/media:bg-black/90 group-hover/media:text-white group-hover/media:opacity-100 group-focus-visible/media:border-white/75 group-focus-visible/media:opacity-100"
        >
          <ActionIcon name="expand" size={12} strokeWidth={1.8} />
          <span>Expand</span>
        </span>
      </Show>
    </button>
  );
}

export function PersonalProjectCard(props: { project: PersonalProject }) {
  const [activeIndex, setActiveIndex] = createSignal(0);
  const [lightboxSrc, setLightboxSrc] = createSignal<string>();
  const [lightboxAlt, setLightboxAlt] = createSignal<string>();
  const [lightboxType, setLightboxType] = createSignal<"image" | "video">();
  const [lightboxIndex, setLightboxIndex] = createSignal(0);

  const headingId = () => `personal-project-${props.project.id}`;
  const compact = () => props.project.presentation === "compact";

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

  const activeItem = createMemo(() => stageItems()[activeIndex()] ?? stageItems()[0]);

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
      {/* 16:10 hero media stage with crisp lightbox expand affordance */}
      <div class="relative aspect-16/10 w-full">
        <Show
          when={activeItem()}
          keyed
          fallback={
            <div class="flex h-full w-full items-center justify-center border border-black/15 bg-neutral-100 p-4 text-xs text-black/60 dark:border-white/15 dark:bg-neutral-950 dark:text-white/60">
              Screenshots coming soon.
            </div>
          }
        >
          {(item) =>
            item.kind === "video" ? (
              <DemoVideoStage video={item.video} open={openDemoVideo} />
            ) : (
              <ScreenshotStage
                screenshot={item.screenshot}
                open={(src, alt) => openScreenshot(item.screenshot, src, alt)}
              />
            )
          }
        </Show>
      </div>

      {/* Compact thumbnail switcher strip when multiple previews are available */}
      <Show when={stageItems().length > 1}>
        <div class="mt-2.5 flex flex-wrap items-center gap-2">
          <div class="flex items-center gap-1.5" role="tablist" aria-label={`${props.project.title} media previews`}>
            <For each={stageItems()}>
              {(item, index) => {
                const isSelected = () => activeIndex() === index();
                return (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isSelected()}
                    aria-label={`Show ${item.label}`}
                    title={item.label}
                    onClick={() => setActiveIndex(index())}
                    class={`relative h-9 w-14 shrink-0 cursor-pointer overflow-hidden border bg-neutral-100 transition-[border-color,opacity] focus-visible:outline-2 focus-visible:outline-offset-2 dark:bg-neutral-950 [&>picture]:absolute [&>picture]:inset-0 [&>picture]:block [&>picture]:h-full [&>picture]:w-full ${
                      isSelected()
                        ? "border-black/75 opacity-100 dark:border-white/80"
                        : "border-black/15 opacity-55 hover:border-black/45 hover:opacity-100 dark:border-white/15 dark:hover:border-white/45"
                    }`}
                  >
                    {item.kind === "video" ? (
                      <>
                        <Show when={item.video.poster}>
                          {(poster) => (
                            <img
                              src={poster()}
                              alt=""
                              loading="lazy"
                              class="block h-full w-full object-cover opacity-80"
                            />
                          )}
                        </Show>
                        <span class="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
                          <ActionIcon name="play" size={13} strokeWidth={2} />
                        </span>
                      </>
                    ) : (
                      <Show when={item.screenshot.src}>
                        {(src) => (
                          <Picture
                            src={src()}
                            alt=""
                            loading="lazy"
                            width={item.screenshot.width}
                            height={item.screenshot.height}
                            class="block h-full w-full object-cover"
                          />
                        )}
                      </Show>
                    )}
                  </button>
                );
              }}
            </For>
          </div>
          <Show when={activeItem()?.label}>
            {(label) => (
              <p class="min-w-0 truncate text-xs text-black/55 dark:text-white/55">
                {label()}
              </p>
            )}
          </Show>
        </div>
      </Show>

      {/* Clean unboxed editorial metadata */}
      <header class="mt-4 flex flex-col gap-1">
        <p class="type-label text-black/65 dark:text-white/65">
          {props.project.category}
          <Show when={props.project.status}>
            <span aria-hidden="true"> · </span>
            {props.project.status}
          </Show>
        </p>
        <h3 id={headingId()} class="type-card-title text-black dark:text-white">
          {props.project.title}
        </h3>
        <Show when={props.project.stack && props.project.stack.length > 0}>
          <div class="mt-1.5">
            <StackIcons
              items={props.project.stack!}
              label={`${props.project.title} tech stack`}
            />
          </div>
        </Show>
      </header>

      <div class="mt-2.5 flex flex-1 flex-col">
        <p class="text-sm leading-relaxed text-black/75 dark:text-white/80">
          {props.project.summary}
        </p>

        <Show when={props.project.highlights && props.project.highlights.length > 0}>
          <ul class="mt-3.5 space-y-1.5 border-t border-black/10 pt-3 text-sm leading-relaxed text-black/75 dark:border-white/10 dark:text-white/75">
            <For each={props.project.highlights}>
              {(highlight) => (
                <li class="flex items-start gap-2">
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

        <Show when={props.project.architecture} keyed>
          {(arch) => <ArchitectureIconList architecture={arch} />}
        </Show>

        <Show when={props.project.link}>
          {(link) => (
            <div class="mt-3">
              <a
                href={link().href}
                target="_blank"
                rel="noopener noreferrer"
                class="group inline-flex min-h-11 items-center text-sm font-medium text-black dark:text-white focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <span class="eq-link">{link().label}</span>
              </a>
            </div>
          )}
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
