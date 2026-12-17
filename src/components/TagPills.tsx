import { A } from "@solidjs/router";
import { createMemo, For } from "solid-js";
import { PortfolioCollection } from "~/types";
import { disciplineTags } from "~/utils/portfolio-filters";

export default function TagPills(props: {
  collections?: PortfolioCollection[];
  tags?: string[];
  class?: string;
}) {
  const tags = createMemo(() =>
    disciplineTags(
      props.collections
        ? props.collections.flatMap((entry) => entry.tags)
        : props.tags || [],
    ),
  );

  return (
    <ul
      aria-label="Project tags"
      class={`flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-black/65 dark:text-white/65 ${props.class || ""}`}
    >
      <For each={tags()}>
        {(tag, index) => (
          <li class="inline-flex min-w-0 items-center gap-2">
            {index() > 0 && (
              <span aria-hidden="true" class="opacity-50">
                ·
              </span>
            )}
            <A
              href={`/projects?tags=${encodeURIComponent(tag)}`}
              class="inline-flex min-h-11 items-center underline decoration-transparent hover:text-black hover:decoration-current dark:hover:text-white"
            >
              {tag}
            </A>
          </li>
        )}
      </For>
    </ul>
  );
}
