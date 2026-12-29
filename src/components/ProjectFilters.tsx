import { createSignal, createUniqueId, For, onSettled, Show } from "solid-js";
import { Tag } from "~/layout/Cards";
import ActionIcon from "~/components/ActionIcon";
import { trackEvent } from "~/foundation/metrics";

type Group = "discipline" | "client";

export default function ProjectFilters(props: {
  tags: string[];
  clients: string[];
  allTags: string[];
  allClients: string[];
  resultCount: number;
  totalCount?: number;
  onTagsChange: (values: string[]) => void;
  onClientsChange: (values: string[]) => void;
  onReset: () => void;
}) {
  let container!: HTMLDivElement;
  const buttons: Partial<Record<Group, HTMLButtonElement>> = {};
  const id = createUniqueId();
  const [open, setOpen] = createSignal<Group | null>(null);
  const activeCount = () => props.tags.length + props.clients.length;
  const totalCount = () => props.totalCount ?? props.resultCount;
  const toggle = (values: string[], value: string) =>
    values.includes(value)
      ? values.filter((item) => item !== value)
      : [...values, value];
  const groups = [
    {
      key: "discipline" as const,
      label: "Discipline",
      ariaLabel: "Filter by discipline",
      icon: "tag" as const,
      options: () => props.allTags,
      selected: () => props.tags,
      change: (values: string[]) => props.onTagsChange(values),
    },
    {
      key: "client" as const,
      label: "Client",
      ariaLabel: "Filter by client",
      icon: "user" as const,
      options: () => props.allClients,
      selected: () => props.clients,
      change: (values: string[]) => props.onClientsChange(values),
    },
  ];
  const triggerClass =
    "group inline-flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 px-2 text-xs leading-none font-medium text-black/65 transition-colors duration-150 hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-white/65 dark:hover:text-white";
  const remove = (group: Group, value: string) => {
    setOpen(null);
    if (group === "discipline") props.onTagsChange(props.tags.filter((tag) => tag !== value));
    else props.onClientsChange(props.clients.filter((client) => client !== value));
    buttons[group]?.focus();
  };
  const reset = () => {
    setOpen(null);
    props.onReset();
    buttons.discipline?.focus();
  };

  onSettled(() => {
    const dismissOutside = (event: Event) => {
      if (open() && event.target instanceof Node && !container.contains(event.target)) setOpen(null);
    };
    const escape = (event: KeyboardEvent) => {
      const group = open();
      if (!group || event.key !== "Escape") return;
      event.preventDefault();
      setOpen(null);
      buttons[group]?.focus();
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    container.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      container.removeEventListener("keydown", escape);
    };
  });

  return (
    <div class="hero-enter relative z-30 mx-auto max-w-[90rem] px-6" style={{ "--enter-delay": "140ms" }}>
      <div
        ref={container}
        role="region"
        aria-label="Filter projects"
        class="relative flex flex-col items-center gap-3"
      >
        <div class="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
          <span
            aria-hidden="true"
            class="inline-flex items-center gap-2 pr-1 text-xs leading-none font-medium tracking-[0.08em] uppercase text-black/55 dark:text-white/55"
          >
            <span class="h-1.5 w-1.5 shrink-0 bg-current opacity-75" />
            <span>Filter</span>
          </span>

          <div class="flex shrink-0 items-center gap-1">
            <For each={groups}>{(group) => {
              const isOpen = () => open() === group.key;
              const selectedCount = () => group.selected().length;
              return (
                <button
                  ref={(element) => { buttons[group.key] = element; }}
                  type="button"
                  title={group.label}
                  aria-label={
                    selectedCount()
                      ? `${group.ariaLabel} (${selectedCount()} selected)`
                      : group.ariaLabel
                  }
                  class={[
                    triggerClass,
                    { "text-black dark:text-white": isOpen() || selectedCount() > 0 },
                  ]}
                  aria-expanded={isOpen() ? "true" : "false"}
                  aria-controls={`${id}-${group.key}`}
                  onClick={() => setOpen(isOpen() ? null : group.key)}
                >
                  <ActionIcon name={group.icon} size={17} />
                  <Show when={selectedCount() > 0}>
                    <span class="font-mono text-[0.7rem] leading-none tabular-nums">
                      {selectedCount()}
                    </span>
                  </Show>
                  <ActionIcon
                    name="chevron-down"
                    size={12}
                    class={`opacity-65 transition-transform duration-150 ${isOpen() ? "rotate-180 opacity-100" : ""}`}
                  />
                </button>
              );
            }}</For>
          </div>

          <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {props.resultCount} {props.resultCount === 1 ? "project" : "projects"}
          </p>

          <Show when={activeCount() > 0}>
            <span aria-hidden="true" class="h-4 w-px bg-black/15 dark:bg-white/15" />
            <span class="text-xs text-black/60 tabular-nums dark:text-white/60">
              {props.resultCount} of {totalCount()}
            </span>
            <button
              type="button"
              aria-label="Reset all filters"
              class="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 px-2 text-xs font-medium text-black/65 transition-colors hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-white/65 dark:hover:text-white"
              onClick={reset}
            >
              <ActionIcon name="close" size={13} />
              <span>Clear</span>
            </button>
          </Show>
        </div>

        <Show when={activeCount()}>
          <div
            class="flex max-w-full flex-wrap items-center justify-center gap-1.5"
            aria-label="Active filters"
          >
            <For each={props.clients}>{(client) => (
              <Tag label={`Remove client filter: ${client}`} onClick={() => remove("client", client)}>
                {client}
                <ActionIcon name="close" size={12} class="ml-1.5" />
              </Tag>
            )}</For>
            <For each={props.tags}>{(tag) => (
              <Tag label={`Remove discipline filter: ${tag}`} onClick={() => remove("discipline", tag)}>
                {tag}
                <ActionIcon name="close" size={12} class="ml-1.5" />
              </Tag>
            )}</For>
          </div>
        </Show>

        <For each={groups}>{(group) => (
          <Show when={open() === group.key}>
            <fieldset
              id={`${id}-${group.key}`}
              class="absolute left-1/2 top-full z-40 mt-2 w-[min(calc(100vw-2rem),24rem)] -translate-x-1/2 border border-black/20 bg-white p-2.5 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.35)] dark:border-white/25 dark:bg-[#0a0a0a] dark:shadow-[0_28px_64px_-12px_rgba(0,0,0,0.92)]"
              data-lenis-prevent
            >
              <legend class="sr-only">Filter by {group.key === "discipline" ? "discipline" : "client"}</legend>
              <div class="mb-1.5 flex items-center gap-1.5 border-b border-black/10 px-2 pb-1.5 font-mono text-[0.7rem] tracking-[0.12em] uppercase text-black/55 dark:border-white/10 dark:text-white/55">
                <ActionIcon name={group.icon} size={13} />
                <span>{group.label}</span>
              </div>
              <div class="grid max-h-[min(60dvh,16rem)] grid-cols-2 gap-x-1 overflow-y-auto overscroll-contain">
                <For each={group.options()}>{(value) => (
                  <label class="flex min-h-11 cursor-pointer items-center gap-2 px-2 text-xs text-black/70 hover:bg-black/5 hover:text-black dark:text-white/70 dark:hover:bg-white/10 dark:hover:text-white">
                    <input
                      type="checkbox"
                      checked={group.selected().includes(value)}
                      onChange={() => {
                        const selected = group.selected();
                        if (!selected.includes(value)) {
                          trackEvent("portfolio_filter", {
                            filter_group: group.key,
                            filter_value: value,
                          });
                        }
                        group.change(toggle(selected, value));
                      }}
                      class="h-3.5 w-3.5 shrink-0 accent-black dark:accent-white"
                    />
                    <span>{value}</span>
                  </label>
                )}</For>
              </div>
            </fieldset>
          </Show>
        )}</For>
      </div>
    </div>
  );
}
