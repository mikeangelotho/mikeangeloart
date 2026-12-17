import { JSX, JSXElement } from "solid-js";

export const SectionHeading = (props: { children: JSXElement }) => {
  return (
    <div class="w-full border-t border-black/10 px-6 pt-14 pb-2 dark:border-white/10 sm:pt-16 sm:pb-4">
      <h2 class="type-heading mx-auto max-w-[96rem] text-center text-black dark:text-white">
        {props.children}
      </h2>
    </div>
  );
};

export const H1 = (props: { children: JSX.Element }) => {
  return (
    <h1 class="type-display text-black dark:text-white">{props.children}</h1>
  );
};

export const H2 = (props: {
  class?: string;
  compact?: boolean;
  children: JSX.Element;
}) => {
  return (
    <h2
      class={`${props.compact ? "type-heading" : "type-title"} text-black dark:text-white ${props.class || ""}`}
    >
      {props.children}
    </h2>
  );
};
