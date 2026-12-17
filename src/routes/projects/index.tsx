import { PortfolioCollection } from "~/types";
import { createAsync, useSearchParams } from "@solidjs/router";
import { createMemo, Show } from "solid-js";
import SEO from "~/components/SEO";
import CollectionGrid from "~/components/Collection";
import { siteContent } from "~/content/site-content";
import { fetchPortfolio } from "~/utils/portfolio";
import { H1 } from "~/layout/Headings";

export default function ProjectPage() {
  const portfolioCollection = createAsync(() => fetchPortfolio(), {
    deferStream: true,
  });
  const [searchParams, setSearchParams] = useSearchParams();

  const tags = createMemo(() => {
    if (searchParams.tags) {
      return (
        Array.isArray(searchParams.tags)
          ? searchParams.tags.join(",")
          : searchParams.tags
      )
        .split(",")
        .filter(Boolean);
    }
    return [];
  });

  const clients = createMemo(() => {
    if (!searchParams.client) return [];
    const known = [...new Set((portfolioCollection() ?? []).map((p) => p.clientName))];
    const knownSet = new Set(known);
    const rawEntries = Array.isArray(searchParams.client)
      ? searchParams.client
      : [searchParams.client];
    const parsed: string[] = [];
    for (const raw of rawEntries) {
      if (!raw) continue;
      if (knownSet.has(raw)) {
        parsed.push(raw);
        continue;
      }
      // Preserve comma-containing client names (e.g. "Samantha, The Teaching BCBA") in legacy comma-joined URLs.
      let remaining = raw;
      for (const name of known.filter((n) => n.includes(","))) {
        if (remaining.includes(name)) {
          parsed.push(name);
          remaining = remaining.replaceAll(name, "");
        }
      }
      for (const part of remaining.split(",").map((s) => s.trim()).filter(Boolean)) {
        parsed.push(part);
      }
    }
    return [...new Set(parsed)];
  });

  return (
    <>
      <SEO
        title="Selected Work | Mike Angelo — Creative Technologist & Art Director"
        description="Explore client case studies by Mike Angelo across brand direction, integrated campaigns, web design & development, motion, and interactive media."
        canonical="https://mikeangelo.art/projects"
        ogImage="https://cdn.mikeangelo.art/og-default.png"
        breadcrumbs={[
          { name: "Home", url: "https://mikeangelo.art" },
          { name: "Projects", url: "https://mikeangelo.art/projects" },
        ]}
        organization={true}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Selected Work",
          description:
            "Client case studies spanning brand direction, integrated campaigns, web development, motion, and interactive media by Mike Angelo.",
          url: "https://mikeangelo.art/projects",
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: portfolioCollection()?.length,
            itemListElement: portfolioCollection()?.map((project, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: project.title,
              description: project.projectObjective,
              url: `https://mikeangelo.art/projects/${project.slug}`,
            })),
          },
        }}
      />
      <main id="main-content" class="w-full pt-28 pb-6 text-black dark:text-white sm:pt-32 sm:pb-8">
        <header class="max-w-[90rem] mx-auto px-6 pb-8 text-center sm:pb-10">
          <div class="hero-enter" style={{ "--enter-delay": "0ms" }}>
            <H1>{siteContent.workPage.title}</H1>
          </div>
          <p
            class="type-intro hero-enter mx-auto mt-3 max-w-2xl text-balance text-black/65 dark:text-white/65"
            style={{ "--enter-delay": "90ms" }}
          >
            {siteContent.workPage.intro}
          </p>
        </header>
        <Show when={portfolioCollection()}>
          <CollectionGrid
            onResetFilters={() => setSearchParams({ tags: undefined, client: undefined }, { scroll: false })}
            sortByTags={{
              get: tags,
              set: (newTags) =>
                setSearchParams({
                  tags: newTags.length ? newTags.join(",") : undefined,
                }, { scroll: false }),
            }}
            sortByClients={{
              get: clients,
              set: (newClients) =>
                setSearchParams({
                  client: newClients.length
                    ? (newClients.length === 1 ? newClients[0] : newClients)
                    : undefined,
                }, { scroll: false }),
            }}
            enableFull={true}
            data={portfolioCollection() as PortfolioCollection[]}
            enableSearch={true}
          />
        </Show>
      </main>
    </>
  );
}
