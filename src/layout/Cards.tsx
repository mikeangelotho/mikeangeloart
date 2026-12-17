import { Match, Switch } from "solid-js";
import type { JSX } from "@solidjs/web";

const tagClass =
  "inline-flex min-h-11 w-fit shrink-0 cursor-pointer items-center whitespace-nowrap px-1.5 text-sm text-black/65 underline decoration-transparent transition-colors duration-150 hover:text-black hover:decoration-current dark:text-white/65 dark:hover:text-white";

export const Tag = (props: {
  children: JSX.Element;
  href?: string;
  onClick?: () => void;
  label?: string;
}) => {
  return (
    <Switch fallback={<span class={tagClass}>{props.children}</span>}>
      <Match when={props.href}>
        {(href) => (
          <a
            href={href()}
            onClick={() => props.onClick?.()}
            aria-label={props.label}
            class={tagClass}
          >
            {props.children}
          </a>
        )}
      </Match>
      <Match when={props.onClick}>
        <button
          type="button"
          onClick={() => props.onClick?.()}
          aria-label={props.label}
          class={tagClass}
        >
          {props.children}
        </button>
      </Match>
    </Switch>
  );
};
