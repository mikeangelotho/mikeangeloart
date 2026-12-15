import { Show } from "solid-js";
import ActionIcon from "~/components/ActionIcon";
import type { CaseStudyProfile } from "~/types";

export default function ProjectResponsibilities(props: {
  profile: CaseStudyProfile;
}) {
  const scopeItems = () =>
    (props.profile.deliverables.length > 0
      ? props.profile.deliverables
      : props.profile.responsibilities
    ).slice(0, 3);

  const iconCellClass =
    "flex items-center justify-center bg-neutral-700 text-white border-r border-b border-white group-last:border-b-0 dark:bg-neutral-300 dark:text-black dark:border-black";

  const valueCellClass =
    "min-w-0 border-l border-b border-black/15 group-last:border-b-0 px-3.5 py-2.5 dark:border-white/15 sm:px-4";

  return (
    <section
      aria-labelledby="contribution-heading"
      class="w-full border border-black/15 bg-white dark:border-white/15 dark:bg-black"
    >
      <h2 id="contribution-heading" class="sr-only">
        Project Details
      </h2>
      <dl>
        <div class="group grid grid-cols-[2.75rem_minmax(0,1fr)] sm:grid-cols-[3rem_minmax(0,1fr)]">
          <dt title="Role" class={iconCellClass}>
            <ActionIcon name="user" size={17} strokeWidth={1.75} />
            <span class="sr-only">Role</span>
          </dt>
          <dd
            class={`${valueCellClass} flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1`}
          >
            <span class="text-base font-medium leading-snug text-black dark:text-white">
              {props.profile.role}
            </span>
            <Show when={props.profile.duration}>
              {(duration) => (
                <span class="text-sm font-normal text-black/65 dark:text-white/65">
                  {duration()}
                </span>
              )}
            </Show>
          </dd>
        </div>

        <Show when={scopeItems().length > 0}>
          <div class="group grid grid-cols-[2.75rem_minmax(0,1fr)] sm:grid-cols-[3rem_minmax(0,1fr)]">
            <dt title="Scope" class={iconCellClass}>
              <ActionIcon name="layers" size={17} strokeWidth={1.75} />
              <span class="sr-only">Scope</span>
            </dt>
            <dd
              class={`${valueCellClass} text-sm leading-relaxed text-black/80 dark:text-white/85`}
            >
              {scopeItems().join(" · ")}
            </dd>
          </div>
        </Show>

        <Show when={props.profile.tools && props.profile.tools.length > 0}>
          <div class="group grid grid-cols-[2.75rem_minmax(0,1fr)] sm:grid-cols-[3rem_minmax(0,1fr)]">
            <dt title="Tools & Stack" class={iconCellClass}>
              <ActionIcon name="wrench" size={17} strokeWidth={1.75} />
              <span class="sr-only">Tools &amp; Stack</span>
            </dt>
            <dd
              class={`${valueCellClass} text-sm leading-relaxed text-black/80 dark:text-white/85`}
            >
              {props.profile.tools!.join(" · ")}
            </dd>
          </div>
        </Show>
      </dl>
    </section>
  );
}
