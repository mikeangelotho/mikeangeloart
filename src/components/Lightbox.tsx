import { Accessor, createMemo, onSettled, Setter, Show } from "solid-js";
import { Portal } from "@solidjs/web";
import ActionIcon from "~/components/ActionIcon";
import { Picture } from "~/components/Picture";
import VideoPlayer from "~/components/VideoPlayer";
import { isVideoUrl } from "~/utils/media";

export interface LightboxItem {
  src: string;
  alt: string;
  caption?: string;
  type?: "image" | "video";
}

const Lightbox = (props: {
  src: { get: Accessor<string | undefined>; set: Setter<string | undefined> };
  altText: Accessor<string | undefined>;
  mediaType?: Accessor<"image" | "video" | undefined>;
  items?: LightboxItem[];
  activeIndex?: Accessor<number>;
  onSelectIndex?: (index: number) => void;
}) => {
  let dialog!: HTMLDialogElement;
  const close = () => props.src.set(undefined);

  const hasGallery = createMemo(
    () =>
      (props.items?.length ?? 0) > 1 &&
      props.activeIndex !== undefined &&
      props.onSelectIndex !== undefined,
  );

  const currentItem = createMemo(() => {
    if (!props.items?.length || !props.activeIndex) return undefined;
    const index = props.activeIndex();
    if (index < 0 || index >= props.items.length) return undefined;
    return props.items[index];
  });

  const currentSrc = () => currentItem()?.src || props.src.get() || "";
  const currentAlt = () => currentItem()?.alt || props.altText() || "Project media";
  const currentCaption = () => {
    const item = currentItem();
    if (!item) return undefined;
    return item.caption || item.alt;
  };
  const currentType = () => currentItem()?.type ?? props.mediaType?.();
  const isVideo = () => currentType() === "video" || isVideoUrl(currentSrc());

  const video = createMemo(() => ({
    url: currentSrc(),
    altText: currentAlt(),
    title: currentCaption() || "Project video",
    thumbnail: "",
    client: "",
    description: currentCaption() || "",
    type: currentType(),
  }));

  const goPrev = () => {
    if (!hasGallery() || !props.items || !props.activeIndex || !props.onSelectIndex) return;
    const total = props.items.length;
    props.onSelectIndex((props.activeIndex() - 1 + total) % total);
  };

  const goNext = () => {
    if (!hasGallery() || !props.items || !props.activeIndex || !props.onSelectIndex) return;
    const total = props.items.length;
    props.onSelectIndex((props.activeIndex() + 1) % total);
  };

  onSettled(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!hasGallery()) return;
      if (event.target instanceof HTMLVideoElement) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goPrev();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goNext();
      }
    };

    dialog.addEventListener("keydown", handleKeyDown);
    return () => {
      dialog.removeEventListener("keydown", handleKeyDown);
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  });

  return (
    <Portal>
      <dialog
        ref={dialog}
        aria-labelledby="media-viewer-title"
        class="fixed inset-0 z-100 m-0 h-dvh w-screen max-h-none max-w-none border-0 bg-canvas/98 p-4 sm:p-6 text-black dark:text-white open:flex items-center justify-center"
        data-lenis-prevent
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <h2 id="media-viewer-title" class="sr-only">Project media viewer</h2>
        <div class="flex w-full max-w-5xl flex-col items-center gap-4">
          <div class="flex w-full items-center justify-center">
            <Show
              when={isVideo()}
              fallback={
                <Picture
                  src={currentSrc()}
                  alt={currentAlt()}
                  class="max-h-[72dvh] max-w-full w-auto object-contain"
                  loading="eager"
                />
              }
            >
              <div class="w-full max-h-[72dvh] overflow-y-auto">
                <Show when={currentSrc()} keyed>
                  {(url) => (
                    <VideoPlayer
                      video={{ ...video(), url }}
                      autoPlayOnMount
                      class="max-h-[72dvh] w-full object-contain"
                    />
                  )}
                </Show>
              </div>
            </Show>
          </div>

          <Show when={currentCaption()}>
            {(caption) => (
              <p class="max-w-2xl text-center text-sm leading-relaxed text-black/75 dark:text-white/75">
                {caption()}
              </p>
            )}
          </Show>

          <div class="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            <Show when={hasGallery()}>
              <button
                type="button"
                aria-label="Previous media"
                onClick={goPrev}
                class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center border border-black/20 dark:border-white/20 bg-white dark:bg-black text-black dark:text-white transition-colors hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <ActionIcon name="chevron-left" size={20} />
              </button>
              <span
                aria-live="polite"
                class="min-w-16 text-center font-mono text-[0.875rem] text-black/70 dark:text-white/70"
              >
                {(props.activeIndex?.() ?? 0) + 1} / {props.items?.length}
              </span>
              <button
                type="button"
                aria-label="Next media"
                onClick={goNext}
                class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center border border-black/20 dark:border-white/20 bg-white dark:bg-black text-black dark:text-white transition-colors hover:bg-black hover:text-white dark:hover:bg-white dark:hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4"
              >
                <ActionIcon name="chevron-right" size={20} />
              </button>
            </Show>

            <button
              type="button"
              autofocus
              onClick={close}
              class="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 bg-black dark:bg-white text-white dark:text-black px-6 py-2.5 text-sm font-semibold transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Close
            </button>
          </div>
        </div>
      </dialog>
    </Portal>
  );
};

export { Lightbox };
