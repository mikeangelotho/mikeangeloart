import { query, useLocation } from "@solidjs/router";
import { httpStatus } from "@solidjs/web";
import { createEffect, onSettled } from "solid-js";
import { H1 } from "~/layout/Headings";
import SEO from "./SEO";
import { fetchPortfolio, fetchProject } from "~/utils/portfolio";
import {
  fetchPersonalContent,
  fetchPersonalProjectTeasers,
} from "~/utils/content-database";
import { observeScrollReveals } from "~/utils/scroll-reveal";

export default function PageError(props: { reset: () => void }) {
  httpStatus(503);
  let contentRef!: HTMLDivElement;
  const location = useLocation();

  createEffect(
    () => location.pathname,
    () => {
      props.reset();
    },
    { defer: true },
  );

  onSettled(() => {
    if (!contentRef) return;
    return observeScrollReveals(
      contentRef.querySelectorAll<HTMLElement>("[data-reveal='section']"),
      { staggerMs: 75, animateInView: true },
    );
  });

  const retry = () => {
    query.delete(fetchPortfolio.keyFor());
    query.delete(fetchPersonalProjectTeasers.keyFor());
    const slug = location.pathname.startsWith("/projects/")
      ? location.pathname.slice("/projects/".length)
      : undefined;
    if (slug) query.delete(fetchProject.keyFor(slug));
    query.delete(fetchPersonalContent.keyFor());
    props.reset();
  };

  return (
    <>
      <SEO title="Temporarily unavailable | Mike Angelo" noindex />
      <main
        id="main-content"
        class="min-h-[75vh] px-6 pt-36 pb-18 flex items-center justify-center text-black dark:text-white"
      >
        <div ref={contentRef} class="max-w-2xl flex flex-col gap-6" role="alert">
          <div data-reveal="section">
            <H1>This page couldn’t load.</H1>
          </div>
          <p data-reveal="section">
            Please try again in a moment. You can also return to the homepage.
          </p>
          <div data-reveal="section" class="flex flex-wrap gap-4">
            <button
              type="button"
              onClick={retry}
              class="px-6 py-3 font-semibold bg-black text-white dark:bg-white dark:text-black"
            >
              Try again
            </button>
            <a
              href="/"
              onClick={retry}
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
