import { lazy } from "solid-js";
import { createRouter, defineRoutes, intentPreload } from "@solidjs/router";
import { fetchPortfolio, fetchProject } from "~/utils/portfolio";
import {
  fetchPersonalContent,
  fetchPersonalProjectTeasers,
} from "~/utils/content-database";

export const routes = defineRoutes([
  {
    path: "/",
    component: lazy(() => import("./routes/index")),
    preload: () => {
      void fetchPortfolio().catch(() => {});
      void fetchPersonalProjectTeasers().catch(() => {});
    },
  },
  {
    path: "/about",
    component: lazy(() => import("./routes/about")),
  },
  {
    path: "/personal",
    component: lazy(() => import("./routes/personal")),
    preload: () => {
      void fetchPersonalContent().catch(() => {});
    },
  },
  {
    path: "/projects",
    component: lazy(() => import("./routes/projects/index")),
    preload: () => {
      void fetchPortfolio().catch(() => {});
    },
  },
  {
    path: "/projects/:slug",
    component: lazy(() => import("./routes/projects/[slug]")),
    preload: ({ params }) => {
      if (params.slug) void fetchProject(params.slug).catch(() => {});
    },
  },
  {
    path: "*404",
    component: lazy(() => import("./routes/[...404]")),
  },
]);

export const Router = createRouter({
  routes,
  preloadLinks: intentPreload(),
});

export const { paths } = Router;
