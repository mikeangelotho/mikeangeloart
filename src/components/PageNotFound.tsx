import { httpStatus } from "@solidjs/web";
import { onSettled } from "solid-js";
import SEO from "~/components/SEO";
import { H1 } from "~/layout/Headings";
import { observeScrollReveals } from "~/utils/scroll-reveal";

export default function PageNotFound() {
  httpStatus(404);
  let contentRef!: HTMLDivElement;

  onSettled(() => {
    if (!contentRef) return;
    return observeScrollReveals(
      contentRef.querySelectorAll<HTMLElement>("[data-reveal='section']"),
      { staggerMs: 75, animateInView: true },
    );
  });

  return (
    <>
      <SEO
        title="Page not found | Mike Angelo"
        description="Find Mike Angelo's selected work and portfolio."
        noindex
      />
      <main
        id="main-content"
        class="min-h-[80vh] px-6 pt-36 pb-18 flex items-center justify-center text-black dark:text-white"
      >
        <div ref={contentRef} class="max-w-2xl flex flex-col gap-6">
          <p data-reveal="section" class="text-sm uppercase tracking-widest">
            404
          </p>
          <div data-reveal="section">
            <H1>Page not found.</H1>
          </div>
          <p data-reveal="section">
            This address may have changed. Explore the project library or return
            to the homepage.
          </p>
          <div data-reveal="section" class="flex flex-wrap gap-4">
            <a
              href="/projects"
              class="px-6 py-3 font-semibold bg-black text-white dark:bg-white dark:text-black"
            >
              View projects
            </a>
            <a
              href="/"
              class="px-6 py-3 font-semibold border border-black/20 dark:border-white/20"
            >
              Go home
            </a>
          </div>
        </div>
      </main>
    </>
  );
}
