import { For, Match, Switch } from "solid-js";

function StackGlyph(props: { tech: string }) {
  const key = () => props.tech.trim().toLowerCase();

  return (
    <svg
      aria-hidden="true"
      {...{ focusable: "false" }}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="square"
      stroke-linejoin="miter"
      class="inline-block shrink-0"
    >
      <Switch
        fallback={
          <path d="M8 7 3 12l5 5M16 7l5 5-5 5M13.5 5l-3 14" />
        }
      >
        <Match when={key().includes("solid")}>
          {/* SolidJS ribbon silhouette */}
          <path
            fill="currentColor"
            stroke="none"
            d="M21 7.2 15.6 3.5c-1.5-.8-3.4-.5-4.5.7L8.4 7l9.5 3.1L21 7.2ZM7.2 8.2 3.8 11.7c-1.2 1.2-.9 3.2.6 4.1l9.8 3.2 4.3-4.4-11.3-6.4Zm12.4 6.9-4.5 4.5c-1.1 1.1-2.9 1.4-4.4.7L5 17.5l10.2 1.8 4.4-4.2Z"
          />
        </Match>
        <Match when={key() === "typescript"}>
          <rect x="3" y="3" width="18" height="18" />
          <path d="M7 10h6M10 10v7M15.5 11.5c0-.9.7-1.5 1.7-1.5s1.6.5 1.8 1.2M19 15.2c0 1-.8 1.8-2 1.8-1 0-1.8-.5-2-1.3M15.5 11.5c0 2 3.5 1.4 3.5 3.7" />
        </Match>
        <Match when={key() === "vite"}>
          <path d="M12 21 3.5 5.5 12 8.5l8.5-3L12 21Z" />
          <path d="m13 4-4 7h4l-1.5 5.5L16.5 9h-4L13 4Z" fill="currentColor" stroke="none" />
        </Match>
        <Match when={key().includes("cloudflare") || key().includes("s3")}>
          <path d="M6.5 18h11a4 4 0 0 0 .8-7.9A5.5 5.5 0 0 0 7.6 8.3 4.5 4.5 0 0 0 6.5 18Z" />
        </Match>
        <Match when={key() === "d1"}>
          <ellipse cx="12" cy="6" rx="7" ry="2.5" />
          <path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5" />
        </Match>
        <Match when={key() === "r2"}>
          <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5v-9Z" />
          <path d="M4 7.5 12 12l8-4.5M12 12v9" />
        </Match>
        <Match when={key().includes("durable")}>
          <rect x="3.5" y="3.5" width="7" height="7" />
          <rect x="13.5" y="13.5" width="7" height="7" />
          <path d="M10.5 7H17v6.5M13.5 17H7v-6.5" />
        </Match>
        <Match when={key() === "rust"}>
          <circle cx="12" cy="12" r="5.5" />
          <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
        </Match>
        <Match when={key().includes("llm") || key().includes("ai")}>
          <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
          <path d="m12 7 2.5 2.5L17 12l-2.5 2.5L12 17l-2.5-2.5L7 12l2.5-2.5L12 7Z" />
        </Match>
        <Match when={key().includes("spatial") || key().includes("canvas")}>
          <rect x="3" y="3" width="18" height="18" />
          <rect x="6.5" y="6.5" width="5" height="4.5" />
          <rect x="12.5" y="12" width="5" height="5.5" />
        </Match>
        <Match when={key().includes("godot")}>
          <path d="M5 10.5A7 7 0 0 1 19 10.5V16a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-5.5Z" />
          <circle cx="9.5" cy="13" r="1.2" fill="currentColor" stroke="none" />
          <circle cx="14.5" cy="13" r="1.2" fill="currentColor" stroke="none" />
          <path d="M9 17h6M8 4.5 9.5 7M16 4.5 14.5 7" />
        </Match>
        <Match when={key().includes("3d") || key().includes("shader")}>
          <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" />
          <path d="M12 12 4 7.5M12 12l8-4.5M12 12v9" />
        </Match>
        <Match when={key().includes("markdown")}>
          <rect x="3" y="5" width="18" height="14" />
          <path d="M6.5 15V9l2.5 3 2.5-3v6M16 9v6m0 0-2-2m2 2 2-2" />
        </Match>
      </Switch>
    </svg>
  );
}

export default function StackIcons(props: {
  items: readonly string[];
  label?: string;
  class?: string;
}) {
  return (
    <ul
      aria-label={props.label || "Technology stack"}
      class={`flex flex-wrap items-center gap-3 ${props.class || ""}`}
    >
      <For each={props.items}>
        {(tech) => (
          <li
            title={tech}
            class="inline-flex items-center text-black/65 transition-colors hover:text-black dark:text-white/65 dark:hover:text-white"
          >
            <StackGlyph tech={tech} />
            <span class="sr-only">{tech}</span>
          </li>
        )}
      </For>
    </ul>
  );
}
