import { A } from "@solidjs/router";
import type { JSX } from "solid-js";

const tagClass =
  "inline-flex min-h-11 w-fit shrink-0 cursor-pointer items-center whitespace-nowrap px-1.5 text-sm text-black/65 underline decoration-transparent transition-colors duration-150 hover:text-black hover:decoration-current dark:text-white/65 dark:hover:text-white";

export const Tag = ({
  children,
  href,
  onClick,
  label,
}: {
  children: JSX.Element;
  href?: string;
  onClick?: () => void;
  label?: string;
}) => {
  if (href) {
    return (
      <A href={href} onClick={onClick} aria-label={label} class={tagClass}>
        {children}
      </A>
    );
  } else if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        class={tagClass}
      >
        {children}
      </button>
    );
  }
  return <span class={tagClass}>{children}</span>;
};
