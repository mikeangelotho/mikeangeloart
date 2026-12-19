import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { parseContentDatabase } from "../src/utils/content-data.ts";
import { summarizePortfolio, toPortfolio } from "../src/utils/portfolio-data.ts";
import { portfolioMosaicMedia } from "../src/utils/portfolio-mosaic.ts";
import { buildLlmsTxt, buildSitemap } from "../scripts/generate-sitemap.js";

const database = JSON.parse(await readFile(new URL("../content/db.json", import.meta.url), "utf8"));
const freshDatabase = () => structuredClone(database);

test("published portfolio preserves the authored database order, copy and existing URLs", () => {
  const original = freshDatabase();
  const portfolio = toPortfolio(parseContentDatabase(original));
  assert.deepEqual(portfolio.map((project) => project.slug), [
    "loopwell-the-space-for-well-being",
    "benzel-busch-mercedes-benz-marketing",
    "chubb-risk-engineering-center",
    "edgar-studio",
    "bahlsen-drone-drop-pop-up",
    "samantha-the-teaching-bcba",
    "andrewjay",
    "louka",
    "hudson-valley-credit-union",
    "in-good-company",
    "liberty-mutual-ironshore",
    "gym-source-your-home-your-gym",
    "woahkat",
    "bahlsen-secret-stash",
    "benzel-busch-seasonal-road-trip-series",
    "blauner-fitness-fuel-your-fitness-fire",
  ]);
  const publicSource = original.caseStudies.filter((project) => project.visibility === "public");
  assert.deepEqual(portfolio.map((project) => project.slug), publicSource.map((project) => project.slug));
  for (const [index, project] of portfolio.entries()) {
    const source = publicSource[index];
    assert.equal(project.projectObjective, source.objective);
    assert.deepEqual(project.introParagraphs, source.intro);
    assert.deepEqual(project.caseStudy, source.contribution);
    assert.equal(project.cover, source.cover.src);
    assert.deepEqual(project.projectVideos.map((video) => video.url), source.videos.map((video) => video.src));
    assert.deepEqual(project.architecture, source.architecture);
    assert.deepEqual(project.liveUrl, source.liveUrl);
  }
  assert.match(portfolio[0].caseStudy.summary, /booking calendar and dynamic events/);
  assert.ok(portfolio[1].projectKeypoints.some((section) => section.title === "Commercial editing and motion"));
  assert.ok(portfolio[2].projectKeypoints.some((section) => section.title === "Brand film editing & kinetic motion graphics"));
  assert.equal(portfolio[3].slug, "edgar-studio");
  assert.ok(portfolio[4].projectKeypoints.some((section) => section.title === "Digital and promotional design"));
  assert.equal(portfolio[5].slug, "samantha-the-teaching-bcba");
  assert.match(portfolio[6].caseStudy.summary, /Stripe print shop/);
  assert.equal(portfolio[7].liveUrl?.href, "https://eyeamlouka.com/");
  assert.match(portfolio[7].caseStudy.summary, /album-launch website/);
  assert.deepEqual(original, database, "validation and presentation leave the editable database untouched");
});

test("featured artwork stays selected when sections and media are reordered", () => {
  const original = freshDatabase();
  const before = toPortfolio(parseContentDatabase(original))[0].featuredMedia;
  original.caseStudies[0].sections.reverse();
  for (const section of original.caseStudies[0].sections) section.media.reverse();
  const after = toPortfolio(parseContentDatabase(original))[0].featuredMedia;
  assert.deepEqual(after, before);
  assert.deepEqual(after.map((media) => media.id), original.caseStudies[0].featuredMediaIds);
});

test("card summaries retain featured artwork without sending every project's walkthrough", () => {
  const source = freshDatabase();
  source.caseStudies[0].liveUrl = { label: "Visit site", href: "https://example.com" };
  const full = toPortfolio(parseContentDatabase(source));
  const summaries = summarizePortfolio(full);
  assert.deepEqual(summaries.map((project) => project.slug), full.map((project) => project.slug));
  for (const [index, summary] of summaries.entries()) {
    assert.deepEqual(summary.featuredMedia, full[index].featuredMedia);
    assert.equal(summary.caseStudy.summary, full[index].caseStudy.summary);
    assert.deepEqual(summary.projectKeypoints, []);
    assert.deepEqual(summary.projectVideos, []);
    assert.equal(summary.mainKeypointMedia, undefined);
    assert.equal(summary.mainKeypointDescription, "");
    assert.equal(summary.architecture, undefined);
    assert.deepEqual(summary.liveUrl, full[index].liveUrl);
  }
  assert.ok(full[0].projectKeypoints.length > 0, "summary projection preserves the full detail data");
  assert.ok(
    full.some((project) => project.architecture && project.architecture.steps.length > 0),
    "full portfolio retains system architecture",
  );
});

test("hidden client projects are excluded from portfolio routes and sitemap entries", () => {
  const source = freshDatabase();
  const initialPublicCount = source.caseStudies.filter((project) => project.visibility === "public").length;
  const hiddenSlug = source.caseStudies[0].slug;
  source.caseStudies[0].visibility = "hidden";
  const projects = toPortfolio(parseContentDatabase(source));
  assert.equal(projects.length, initialPublicCount - 1);
  assert.ok(projects.every((project) => project.slug !== hiddenSlug));
  const xml = buildSitemap(projects);
  assert.doesNotMatch(xml, new RegExp(hiddenSlug));
  assert.equal((xml.match(/<url>/g) ?? []).length, 4 + projects.length);
});

test("case studies support multiple paragraphs and more than two contextual results", () => {
  const source = freshDatabase();
  const project = source.caseStudies[0];
  project.intro = ["First introductory paragraph.", "Second introductory paragraph."];
  project.sections[0].paragraphs = ["The design problem.", "The resulting work."];
  project.results = [
    { value: "28%", label: "Reported sales increase", context: "Campaign-wide result; individual causation was not measured." },
    { value: "12", label: "Deliverables" },
    { value: "3", label: "Channels", source: "Client campaign report" },
  ];
  const rendered = toPortfolio(parseContentDatabase(source))[0];
  assert.deepEqual(rendered.introParagraphs, project.intro);
  assert.equal(rendered.mainKeypointDescription, project.intro.join("\n\n"));
  assert.deepEqual(rendered.projectKeypoints[0].paragraphs, project.sections[0].paragraphs);
  assert.equal(rendered.projectKeypoints[0].description, project.sections[0].paragraphs.join("\n\n"));
  assert.deepEqual(rendered.results, project.results);
  assert.equal(rendered.results.length, 3);
});

test("a case study without a hero or standalone films still retains its artwork", () => {
  const source = freshDatabase();
  delete source.caseStudies[0].hero;
  source.caseStudies[0].videos = [];
  const rendered = toPortfolio(parseContentDatabase(source))[0];
  assert.equal(rendered.mainKeypointMedia, undefined);
  assert.deepEqual(rendered.projectVideos, []);
  assert.ok(rendered.featuredMedia.length > 0);
  assert.ok(rendered.projectKeypoints.length > 0);
});

test("sitemap uses actual content dates and includes the Projects page", () => {
  const projects = toPortfolio(parseContentDatabase(freshDatabase()));
  const xml = buildSitemap(projects);
  assert.match(xml, /https:\/\/mikeangelo\.art\/personal<\/loc>/);
  assert.doesNotMatch(xml, /\/development<\/loc>/);
  assert.equal((xml.match(/<lastmod>/g) ?? []).length, projects.length);
  for (const project of projects) {
    assert.ok(xml.includes(`${project.slug}</loc>\n    <lastmod>${project.lastModified}</lastmod>`));
  }
  const withoutDate = buildSitemap([{ slug: "undated-example", lastModified: undefined }]);
  assert.doesNotMatch(withoutDate, /<lastmod>/);
});

test("llms.txt links only public projects at their canonical site pages and anchors", () => {
  const source = freshDatabase();
  source.caseStudies = source.caseStudies.slice(0, 2);
  source.personalProjects = source.personalProjects.slice(0, 2);
  source.caseStudies[0].visibility = "hidden";
  source.personalProjects[0].visibility = "hidden";
  source.personalProjects[1].link = { label: "External project", href: "https://example.com/private-link" };
  const manifest = buildLlmsTxt(parseContentDatabase(source));
  assert.ok(manifest.includes(`(${"https://mikeangelo.art/projects/"}${source.caseStudies[1].slug}): ${source.caseStudies[1].contribution.summary}`));
  assert.ok(manifest.includes(`(https://mikeangelo.art/personal#${source.personalProjects[1].id}): ${source.personalProjects[1].summary}`));
  assert.ok(!manifest.includes(`/projects/${source.caseStudies[0].slug})`));
  assert.ok(!manifest.includes(`/personal#${source.personalProjects[0].id})`));
  assert.doesNotMatch(manifest, /example\.com|cdn\.mikeangelo\.art/);
  const links = [...manifest.matchAll(/\]\(([^)]+)\): /g)].map((match) => match[1]);
  assert.equal(links.length, 6, "four pages, one public case study, and one public personal project");
  assert.ok(links.every((link) => new URL(link).origin === "https://mikeangelo.art"));
});

test("llms.txt keeps Markdown structure when authored summaries contain line breaks or special characters", () => {
  const source = freshDatabase();
  source.caseStudies = source.caseStudies.slice(0, 1);
  source.caseStudies[0].title = "Design [study]";
  source.caseStudies[0].contribution.summary = "Interface work.\n\n## Extra heading\nA *visual* prototype.";
  source.personalProjects = [];
  const manifest = buildLlmsTxt(parseContentDatabase(source));
  assert.match(manifest, /^# Mike Angelo\n\n> [^\n]+\n\n## Pages\n\n- \[Home\]/);
  assert.ok(manifest.includes("- [Design \\[study\\]](https://mikeangelo.art/projects/"));
  assert.ok(manifest.includes(": Interface work. ## Extra heading A \\*visual\\* prototype.\n"));
  assert.equal((manifest.match(/^## /gm) ?? []).length, 2);
  assert.doesNotMatch(manifest, /^## Personal projects$/m);
  assert.ok(manifest.endsWith("\n"));
});

test("homepage mosaic includes curated media across all public case studies and interleaves projects", () => {
  const source = freshDatabase();
  const parsed = parseContentDatabase(source);
  const mosaic = portfolioMosaicMedia(parsed);
  const publicSlugs = new Set(parsed.caseStudies.filter((p) => p.visibility === "public").map((p) => p.slug));
  const mosaicSlugs = new Set(mosaic.map((item) => item.projectSlug));
  assert.deepEqual(mosaicSlugs, publicSlugs, "every public case study contributes curated artwork to the mosaic");
  assert.ok(mosaic.length >= 60, "mosaic retains a rich archive of work");
  const firstRound = mosaic.slice(0, publicSlugs.size).map((item) => item.projectSlug);
  assert.equal(new Set(firstRound).size, publicSlugs.size, "first round interleaves one item from each public project");

  source.caseStudies[0].visibility = "hidden";
  const withoutHidden = portfolioMosaicMedia(parseContentDatabase(source));
  assert.ok(withoutHidden.every((item) => item.projectSlug !== source.caseStudies[0].slug));
});
