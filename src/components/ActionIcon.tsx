export type ActionIconName =
  | "arrow-right"
  | "arrow-up-right"
  | "arrow-down"
  | "chevron-left"
  | "chevron-right"
  | "chevron-down"
  | "close"
  | "menu"
  | "sun"
  | "moon"
  | "send"
  | "play"
  | "pause"
  | "download"
  | "mail"
  | "path"
  | "tag"
  | "user"
  | "layers"
  | "wrench"
  | "expand";

const paths: Record<ActionIconName, string> = {
  "arrow-right": "M4 12h16m-6-6 6 6-6 6",
  "arrow-up-right": "M7 17 17 7M7 7h10v10",
  "arrow-down": "M12 4v16m-6-6 6 6 6-6",
  "chevron-left": "m15 5-7 7 7 7",
  "chevron-right": "m9 5 7 7-7 7",
  "chevron-down": "m5 9 7 7 7-7",
  close: "m6 6 12 12M6 18 18 6",
  menu: "M4 6h16M4 12h16M4 18h16",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  moon: "M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z",
  send: "m3 3 18 9-18 9 4-9-4-9Zm4 9h14",
  play: "m8 5 11 7-11 7V5Z",
  pause: "M8 5v14M16 5v14",
  download: "M12 3v12m0 0-4-4m4 4 4-4M4 17v4h16v-4",
  mail: "M3 5h18v14H3V5Zm0 2 9 6 9-6",
  path: "M4 6h10M6 6v12h4M6 12h4M13 12h7M13 18h7",
  tag: "M12 3H4v8l8.5 8.5L21 11 12 3ZM8 8h.01",
  user: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 20.5a8 8 0 0 1 16 0",
  layers: "M12 3 2 8l10 5 10-5-10-5ZM2 12.5 12 17.5l10-5M2 17 12 22l10-5",
  wrench: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z",
  expand: "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7",
};

/** Decorative, font-independent symbols; the surrounding control supplies its label. */
export default function ActionIcon(props: {
  name: ActionIconName;
  class?: string;
  size?: number;
  strokeWidth?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      {...{ focusable: "false" }}
      width={props.size ?? 18}
      height={props.size ?? 18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={props.strokeWidth ?? 1.5}
      stroke-linecap="round"
      stroke-linejoin="round"
      class={`inline-block shrink-0 align-middle ${props.class || ""}`}
    >
      <path d={paths[props.name]} />
    </svg>
  );
}
