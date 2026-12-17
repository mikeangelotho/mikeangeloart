import { Accessor, createEffect, createMemo, createSignal, For, Show } from "solid-js";
import { CollectionCell } from "./CollectionCell";
import ProjectFilters from "./ProjectFilters";
import type { PortfolioCollection } from "~/types";
import { disciplineTags, filterPortfolio } from "~/utils/portfolio-filters";
import { observeScrollReveals } from "~/utils/scroll-reveal";

type FilterState = { get: Accessor<string[]>; set: (values: string[]) => void };

export default function CollectionGrid(props: {
  data: PortfolioCollection[];
  sortByTags?: FilterState;
  sortByClients?: FilterState;
  onResetFilters?: () => void;
  enableSearch?: boolean;
  enableFull?: boolean;
}) {
  const [listContainerEl, setListContainerEl] = createSignal<HTMLDivElement>();
  const [localTags, setLocalTags] = createSignal<string[]>([]);
  const [localClients, setLocalClients] = createSignal<string[]>([]);
  const tags = createMemo(() => disciplineTags(props.sortByTags?.get() ?? localTags()));
  const clients = createMemo(() => [...new Set(props.sortByClients?.get() ?? localClients())]);
  const allTags = createMemo(() => disciplineTags(props.data.flatMap((project) => project.tags)));
  const allClients = createMemo(() => [...new Set(props.data.map((project) => project.clientName))]);
  const filteredData = createMemo(() => filterPortfolio(props.data, tags(), clients()));
  const updateTags = (values: string[]) => { setLocalTags(values); props.sortByTags?.set(values); };
  const updateClients = (values: string[]) => { setLocalClients(values); props.sortByClients?.set(values); };
  const clear = () => {
    setLocalTags([]);
    setLocalClients([]);
    if (props.onResetFilters) props.onResetFilters();
    else { props.sortByTags?.set([]); props.sortByClients?.set([]); }
  };
  const textButton = "inline-flex min-h-11 items-center gap-2 cursor-pointer text-sm font-medium text-black/65 hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 dark:text-white/65 dark:hover:text-white";

  createEffect(
    () => ({
      container: listContainerEl(),
      ids: filteredData().map((item) => item.id).join(","),
    }),
    ({ container, ids }) => {
      if (ids && container) {
        return observeScrollReveals(
          container.querySelectorAll<HTMLElement>(".cell-container"),
          { staggerMs: 75, animateInView: true },
        );
      }
    },
  );

  return (
    <section class="w-full pb-18">
      <Show when={props.enableSearch}>
        <ProjectFilters
          tags={tags()}
          clients={clients()}
          allTags={allTags()}
          allClients={allClients()}
          resultCount={filteredData().length}
          totalCount={props.data.length}
          onTagsChange={updateTags}
          onClientsChange={updateClients}
          onReset={clear}
        />
      </Show>
      <Show when={filteredData().length} fallback={<div class="px-6 py-18 text-center text-black/65 dark:text-white/65"><p>No projects match these filters.</p><button type="button" class={textButton + " underline underline-offset-4 mt-3"} onClick={clear}>Reset filters</button></div>}>
        <div ref={setListContainerEl} class="pt-12 sm:pt-14">
          <Show when={props.enableFull} fallback={<div class="md:px-12 w-full overflow-x-auto scroll-smooth" data-lenis-prevent-horizontal><div class="gap-x-6 flex justify-start w-full"><For each={filteredData()}>{(item, index) => <CollectionCell galleryCover={true} index={index()} data={item} />}</For></div></div>}>
            <div class="mx-auto max-w-[90rem] grid grid-cols-1 gap-x-6 gap-y-16 px-6 md:grid-cols-2 lg:gap-y-20"><For each={filteredData()}>{(item, index) => <CollectionCell galleryCover={true} enableFull={true} index={index()} data={item} />}</For></div>
          </Show>
        </div>
      </Show>
    </section>
  );
}
