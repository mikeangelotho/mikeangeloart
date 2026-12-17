import { createSignal, onSettled, Show } from "solid-js";
import type videojs from "video.js";
import "video.js/dist/video-js.css";
import type { Media } from "~/types";
import { getVideoMimeType, getVideoPoster } from "~/utils/media";

export default function VideoJSPlayer(props: {
  video: Media;
  loop?: boolean;
  autoPlayOnMount?: boolean;
}) {
  let playerRef!: HTMLDivElement;
  let player: ReturnType<typeof videojs> | undefined;
  let disposed = false;
  const [failed, setFailed] = createSignal(false);

  onSettled(() => {
    if (import.meta.env.SSR) return;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;
    let userPaused = false;
    let programmaticPause = false;
    let userInitiated = !!props.autoPlayOnMount;

    const tryAutoPlay = () => {
      if (!player || disposed || !inView || document.hidden || userPaused || motionQuery.matches) return;
      if (!userInitiated) {
        player.muted(true);
      }
      const playPromise = player.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          if (player && !disposed && !player.muted()) {
            player.muted(true);
            player.play()?.catch?.(() => {});
          }
        });
      }
    };

    const pauseProgrammatically = () => {
      if (!player || disposed || player.paused()) return;
      programmaticPause = true;
      player.pause();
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
      observer.observe(playerRef);
    } else {
      inView = true;
    }

    void (async () => {
      try {
        // HLS support is only downloaded in the browser when a player is needed.
        const { default: createPlayer } = await import("video.js");
        if (disposed) return;
        const videoElement = document.createElement("video-js");
        videoElement.classList.add("vjs-big-play-centered");
        videoElement.setAttribute("playsinline", "");
        videoElement.setAttribute(
          "aria-label",
          props.video.altText || props.video.title || "Project video",
        );
        playerRef.appendChild(videoElement);
        player = createPlayer(videoElement, {
          autoplay: false,
          muted: !props.autoPlayOnMount,
          loop: !!props.loop,
          controls: true,
          responsive: true,
          fluid: true,
          preload: "metadata",
          playsinline: true,
          poster: getVideoPoster(props.video),
          sources: [
            { src: props.video.url, type: getVideoMimeType(props.video.url) },
          ],
        });
        player.on("error", () => setFailed(true));
        player.on("play", () => {
          programmaticPause = false;
          userPaused = false;
        });
        player.on("pause", () => {
          if (programmaticPause) {
            programmaticPause = false;
            return;
          }
          if (inView && !document.hidden && player && !player.ended()) {
            userPaused = true;
          }
        });
        player.ready(() => {
          if (!disposed) tryAutoPlay();
        });
      } catch {
        if (!disposed) setFailed(true);
      }
    })();

    return () => {
      disposed = true;
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionQuery.removeEventListener("change", onMotionChange);
      player?.dispose();
      player = undefined;
    };
  });

  return (
    <div class="w-full overflow-hidden">
      <div class="w-full min-h-24 cursor-pointer bg-black" data-vjs-player ref={playerRef} />
      <Show when={failed()}>
        <p role="status" class="p-4 text-sm text-white bg-black">
          This video could not load. <a class="underline" href={props.video.url} target="_blank" rel="noopener noreferrer">Open the video</a>.
        </p>
      </Show>
    </div>
  );
}
