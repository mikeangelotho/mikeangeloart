import { createUniqueId, For, Show } from "solid-js";
import ActionIcon from "~/components/ActionIcon";
import type { SystemArchitecture as SystemArchitectureData } from "~/content/content-model";

export function SystemArchitecture(props: {
  architecture: SystemArchitectureData;
  compact?: boolean;
}) {
  const headingId = createUniqueId();
  const decisionsId = createUniqueId();

  const stepGridClass = () => {
    const count = props.architecture.steps.length;
    if (count <= 2) return "grid-cols-1 md:grid-cols-2 md:gap-6";
    if (count === 3) return "grid-cols-1 md:grid-cols-3 md:gap-6";
    if (count === 4) return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6";
    return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 xl:gap-6";
  };

  const connectorVisibilityClass = () => {
    const count = props.architecture.steps.length;
    if (count <= 3) return "hidden md:flex";
    if (count === 4) return "hidden lg:flex";
    return "hidden xl:flex";
  };

  return (
    <section
      aria-labelledby={headingId}
      class={`w-full min-w-0 border border-black/15 bg-black/[0.025] dark:border-white/15 dark:bg-white/[0.03] ${
        props.compact ? "p-4 sm:p-5" : "p-5 md:p-6"
      }`}
    >
      <header class="min-w-0">
        <p class="type-section-label text-black/75 dark:text-white/80">
          System Architecture
        </p>
        <Show
          when={props.compact}
          fallback={
            <h3 id={headingId} class="type-heading mt-1 text-black dark:text-white">
              {props.architecture.title}
            </h3>
          }
        >
          <h4 id={headingId} class="type-card-title mt-1 text-black dark:text-white">
            {props.architecture.title}
          </h4>
        </Show>
      </header>

      <Show when={props.architecture.steps.length > 0}>
        <ol
          aria-label={`${props.architecture.title} architecture steps`}
          class={`mt-4 grid min-w-0 gap-3 ${stepGridClass()}`}
        >
          <For each={props.architecture.steps}>
            {(step, index) => (
              <li class="relative flex min-w-0">
                <div
                  class={`flex h-full w-full min-w-0 flex-col border border-black/15 bg-white dark:border-white/15 dark:bg-black ${
                    props.compact ? "p-3.5" : "p-4"
                  }`}
                >
                  <div class="flex items-center gap-2.5">
                    <span class="inline-flex shrink-0 items-center justify-center border border-black bg-black px-2 py-0.5 font-mono text-[0.875rem] font-semibold leading-none tracking-wider text-white dark:border-white dark:bg-white dark:text-black">
                      {String(index() + 1).padStart(2, "0")}
                    </span>
                    <span
                      aria-hidden="true"
                      class="h-px flex-1 bg-black/15 dark:bg-white/15"
                    />
                  </div>
                  <p
                    class={`mt-3 font-semibold leading-snug text-black dark:text-white break-words ${
                      props.compact ? "text-sm sm:text-base" : "text-base"
                    }`}
                  >
                    {step.label}
                  </p>
                  <p class="mt-1.5 text-sm leading-relaxed text-black/75 dark:text-white/80 break-words">
                    {step.detail}
                  </p>
                </div>
                <Show when={index() < props.architecture.steps.length - 1}>
                  <span
                    aria-hidden="true"
                    class={`${connectorVisibilityClass()} pointer-events-none absolute top-1/2 -right-6 w-6 -translate-y-1/2 items-center justify-center text-black/75 dark:text-white/80`}
                  >
                    <ActionIcon name="arrow-right" size={14} />
                  </span>
                </Show>
              </li>
            )}
          </For>
        </ol>
      </Show>

      <Show
        when={
          props.architecture.decisions &&
          props.architecture.decisions.length > 0
        }
      >
        <details class="group mt-4 border-t border-black/15 pt-3.5 dark:border-white/15">
          <summary
            id={decisionsId}
            class="type-section-label inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-black/75 hover:text-black dark:text-white/80 dark:hover:text-white"
          >
            <span>Technical notes ({props.architecture.decisions!.length})</span>
            <ActionIcon
              name="chevron-down"
              size={16}
              class="transition-transform duration-200 group-open:rotate-180"
            />
          </summary>
          <ul
            aria-labelledby={decisionsId}
            class={`mt-3 grid grid-cols-1 gap-2.5 ${
              !props.compact && (props.architecture.decisions?.length ?? 0) > 2
                ? "md:grid-cols-2 md:gap-x-6"
                : ""
            }`}
          >
            <For each={props.architecture.decisions}>
              {(decision) => (
                <li class="flex min-w-0 items-start gap-2.5 text-sm leading-relaxed text-black/80 dark:text-white/85">
                  <span
                    aria-hidden="true"
                    class="mt-2.5 h-1.5 w-1.5 shrink-0 bg-black dark:bg-white"
                  />
                  <span class="min-w-0 break-words">{decision}</span>
                </li>
              )}
            </For>
          </ul>
        </details>
      </Show>
    </section>
  );
}

export default SystemArchitecture;
