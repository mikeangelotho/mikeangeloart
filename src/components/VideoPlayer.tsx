import { createMemo, createSignal, lazy, Loading, onSettled, Show, Switch, Match } from "solid-js";
import { trackEvent } from "~/foundation/metrics";
import type { Media } from "~/types";
import { getMediaKind, getVideoPoster, getVimeoEmbedUrl } from "~/utils/media";

const VideoJSPlayer = lazy(() => import("./VideoJSPlayer"));

function NativeVideoPlayer(props: {
  video: Media;
  title: string;
  class?: string;
  loop?: boolean;
  autoPlayOnMount?: boolean;
}) {
  let videoEl!: HTMLVideoElement;
  const [playing, setPlaying] = createSignal(false);

  let inView = false;
  let userPaused = false;
  let programmaticPause = false;
  let userInitiated = !!props.autoPlayOnMount;

  onSettled(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const tryAutoPlay = () => {
      if (!videoEl || !inView || document.hidden || userPaused || motionQuery.matches) return;
      if (!userInitiated) {
        videoEl.muted = true;
      }
      const playPromise = videoEl.play();
      if (playPromise) {
        playPromise.catch(() => {
          if (!videoEl.muted) {
            videoEl.muted = true;
            videoEl.play().catch(() => {});
          }
        });
      }
    };

    const pauseProgrammatically = () => {
      if (!videoEl || videoEl.paused) return;
      programmaticPause = true;
      videoEl.pause();
    };

    const onPlay = () => {
      programmaticPause = false;
      userPaused = false;
      setPlaying(true);
    };

    const onPause = () => {
      setPlaying(false);
      if (programmaticPause) {
        programmaticPause = false;
        return;
      }
      if (inView && !document.hidden && !videoEl.ended) {
        userPaused = true;
      }
    };

    const onEnded = () => {
      setPlaying(false);
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        pauseProgrammatically();
      } else {
        tryAutoPlay();
      }
    };

    const onMotionChange = () => {
      if (motionQuery.matches) {
        pauseProgrammatically();
      } else {
        tryAutoPlay();
      }
    };

    videoEl.addEventListener("play", onPlay);
    videoEl.addEventListener("pause", onPause);
    videoEl.addEventListener("ended", onEnded);
    document.addEventListener("visibilitychange", onVisibilityChange);
    motionQuery.addEventListener("change", onMotionChange);

    let observer: IntersectionObserver | undefined;
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(
        (entries) => {
          inView = entries.some((entry) => entry.isIntersecting);
          if (inView) {
            tryAutoPlay();
          } else {
            pauseProgrammatically();
          }
        },
        { threshold: 0.35 },
      );
      observer.observe(videoEl);
    } else {
      inView = true;
      tryAutoPlay();
    }

    return () => {
      observer?.disconnect();
      videoEl.removeEventListener("play", onPlay);
      videoEl.removeEventListener("pause", onPause);
      videoEl.removeEventListener("ended", onEnded);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  });

  const handleManualPlay = () => {
    if (!videoEl) return;
    userInitiated = true;
    userPaused = false;
    if (!props.loop) {
      videoEl.muted = false;
    }
    trackEvent("video_play_manual", {
      video_title: props.title,
      interaction: "manual_play",
    });
    videoEl.play().catch(() => {
      videoEl.muted = true;
      videoEl.play().catch(() => {});
    });
  };

  return (
    <div class="relative w-full">
      <video
        ref={videoEl}
        src={props.video.url}
        poster={getVideoPoster(props.video)}
        controls
        muted={!props.autoPlayOnMount}
        loop={props.loop}
        playsinline
        preload="metadata"
        class={`cursor-pointer ${props.class || "aspect-video w-full object-contain"}`}
        title={props.title}
        aria-label={props.video.altText || props.title}
      >
        <a href={props.video.url}>Open {props.title}</a>
      </video>
      <Show when={!playing()}>
        <button
          type="button"
          onClick={handleManualPlay}
          aria-label={`Play ${props.title}`}
          class="video-play-btn absolute top-1/2 left-1/2 z-10 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <svg class="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8.5 5.5v13l10-6.5z" />
          </svg>
        </button>
      </Show>
    </div>
  );
}

export default function VideoPlayer(props: {
  video: Media;
  class?: string;
  loop?: boolean;
  autoPlayOnMount?: boolean;
}) {
  let container!: HTMLDivElement;
  const [ready, setReady] = createSignal(!!props.autoPlayOnMount);
  const kind = createMemo(() => getMediaKind(props.video.url, props.video.type));
  const title = () => props.video.title || props.video.altText || "Project video";

  onSettled(() => {
    if (!("IntersectionObserver" in window)) {
      setReady(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setReady(true);
        observer.disconnect();
      }
    }, { rootMargin: "250px" });
    observer.observe(container);
    return () => observer.disconnect();
  });

  return (
    <div ref={container} class="w-full">
      <Show
        when={ready()}
        fallback={
          <button
            type="button"
            onClick={() => {
              trackEvent("video_play_manual", {
                video_title: title(),
                interaction: "manual_play",
              });
              setReady(true);
            }}
            aria-label={`Load ${title()}`}
            class="relative flex aspect-video w-full cursor-pointer items-center justify-center bg-black text-white focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            <Show when={getVideoPoster(props.video)}>
              {(poster) => <img src={poster()} alt="" loading="lazy" class="absolute inset-0 h-full w-full object-cover opacity-60" />}
            </Show>
            <span class="video-play-btn relative flex h-14 w-14 items-center justify-center">
              <svg class="h-6 w-6" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8.5 5.5v13l10-6.5z" />
              </svg>
            </span>
          </button>
        }
      >
        <Switch>
          <Match when={kind() === "vimeo"}>
            <iframe
              src={getVimeoEmbedUrl(props.video.url)}
              title={title()}
              class={props.class || "aspect-video w-full"}
              allow="autoplay; fullscreen; picture-in-picture"
              allowfullscreen
              loading="lazy"
            />
          </Match>
          <Match when={kind() === "hls"}>
            <Loading fallback={
              <div class="relative aspect-video w-full bg-black" role="status">
                <Show when={getVideoPoster(props.video)}>
                  {(poster) => <img src={poster()} alt="" class="h-full w-full object-contain" />}
                </Show>
                <span class="sr-only">Loading video…</span>
              </div>
            }>
              <VideoJSPlayer
                video={props.video}
                loop={props.loop}
                autoPlayOnMount={props.autoPlayOnMount}
              />
            </Loading>
          </Match>
          <Match when={kind() !== "vimeo" && kind() !== "hls"}>
            <NativeVideoPlayer
              video={props.video}
              title={title()}
              class={props.class}
              loop={props.loop}
              autoPlayOnMount={props.autoPlayOnMount}
            />
          </Match>
        </Switch>
      </Show>
    </div>
  );
}
