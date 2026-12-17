import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createContentLoader, parseContentDatabase } from "../src/utils/content-data.ts";

const database = JSON.parse(await readFile(new URL("../content/db.json", import.meta.url), "utf8"));
const freshDatabase = () => structuredClone(database);
const cdnSource = { kind: "cdn", url: "https://cdn.mikeangelo.art/db.json" };

function invalidEdit(edit, expected) {
  const source = freshDatabase();
  edit(source);
  assert.throws(() => parseContentDatabase(source), expected);
}

test("validates the complete local database without mutating it and freezes cached content", () => {
  const source = freshDatabase();
  const parsed = parseContentDatabase(source);
  assert.deepEqual(parsed, source);
  assert.notEqual(parsed, source);
  assert.ok(Object.isFrozen(parsed));
  assert.ok(Object.isFrozen(parsed.caseStudies[0].sections[0].media));
  assert.throws(() => { parsed.caseStudies[0].title = "Accidental cached mutation"; }, TypeError);
  assert.deepEqual(source, database);
});

test("rejects legacy databases and unsupported versions with an actionable field path", () => {
  assert.throws(() => parseContentDatabase([]), /db must be an object/);
  assert.throws(() => parseContentDatabase({ projects: [] }), /db\.schemaVersion is required/);
  invalidEdit((source) => { source.schemaVersion = 1; }, /db\.schemaVersion must be 3; publish/);
});

test("rejects duplicate project IDs and URL slugs", () => {
  invalidEdit((source) => { source.caseStudies[1].id = source.caseStudies[0].id; }, /caseStudies\[1\]\.id duplicates/);
  invalidEdit((source) => { source.caseStudies[1].slug = source.caseStudies[0].slug; }, /caseStudies\[1\]\.slug duplicates/);
  invalidEdit((source) => { source.personalProjects[1].id = source.personalProjects[0].id; }, /personalProjects\[1\]\.id duplicates/);
});

test("rejects missing and repeated featured artwork references rather than silently changing selections", () => {
  invalidEdit((source) => { source.caseStudies[0].featuredMediaIds.push("missing-artwork"); }, /featuredMediaIds\[\d+\] references missing section media 'missing-artwork'/);
  invalidEdit((source) => { source.caseStudies[0].featuredMediaIds.push(source.caseStudies[0].featuredMediaIds[0]); }, /featuredMediaIds\[\d+\] duplicates/);
  invalidEdit((source) => { source.caseStudies[0].sections[1].id = source.caseStudies[0].sections[0].id; }, /sections\[1\]\.id duplicates/);
  invalidEdit((source) => {
    source.caseStudies[0].sections[1].media[0].id = source.caseStudies[0].sections[0].media[0].id;
  }, /media\[0\]\.id duplicates another section media ID/);
});

test("rejects duplicate standalone film URLs and screenshot IDs", () => {
  invalidEdit((source) => {
    const withVideos = source.caseStudies.find((study) => study.videos.length > 0);
    assert.ok(withVideos);
    const film = structuredClone(withVideos.videos[0]);
    film.id = "duplicate-film";
    withVideos.videos.push(film);
  }, /videos\[\d+\]\.src duplicates another video URL/);
  invalidEdit((source) => {
    source.personalProjects[0].screenshots[1].id = source.personalProjects[0].screenshots[0].id;
  }, /screenshots\[1\]\.id duplicates/);
});

test("validates dimensions, real dates and publication chronology", () => {
  for (const width of [0, -2, 1.5, "1600"]) {
    invalidEdit((source) => { source.caseStudies[0].cover.width = width; }, /cover\.width must be a positive integer/);
  }
  invalidEdit((source) => { source.caseStudies[0].updatedAt = "2026-02-30"; }, /updatedAt must be a real YYYY-MM-DD date/);
  invalidEdit((source) => { source.caseStudies[0].publishedAt = "2026-10-05T00:00:00Z"; }, /publishedAt must be a real YYYY-MM-DD date/);
  invalidEdit((source) => { source.caseStudies[0].updatedAt = "1900-01-01"; }, /updatedAt cannot precede publishedAt/);
});

test("rejects unsafe media URLs, whitespace paths and relative canonical URLs", () => {
  for (const src of ["javascript:alert(1)", "data:image/png;base64,abc", "//external.example/image.png", "https://user:password@example.com/image.png"]) {
    invalidEdit((source) => { source.caseStudies[0].cover.src = src; }, /cover\.src must be an HTTP\(S\) URL or a root-relative path/);
  }
  invalidEdit((source) => { source.caseStudies[0].cover.src = "/image with spaces.png"; }, /cover\.src must encode spaces in URLs/);
  const local = freshDatabase();
  local.caseStudies[0].cover.src = "/personal/example.png";
  assert.equal(parseContentDatabase(local).caseStudies[0].cover.src, "/personal/example.png");
});

test("rejects unknown and incorrectly typed fields instead of hiding editor mistakes", () => {
  invalidEdit((source) => { source.extraCollection = []; }, /db\.extraCollection is not a supported field/);
  invalidEdit((source) => { source.caseStudies[0].sections[0].paragraph = "Misspelled field"; }, /sections\[0\]\.paragraph is not a supported field/);
  invalidEdit((source) => { source.caseStudies[0].cover.type = "video"; }, /cover\.type must be image/);
  invalidEdit((source) => { source.personalProjects[0].screenshots[0].src = ""; }, /screenshots\[0\]\.src must be a nonblank string/);
  const planned = freshDatabase();
  planned.personalProjects[0].screenshots = [{
    id: "planned-screenshot", type: "image", title: "Planned screenshot", alt: "A screenshot awaiting capture",
  }];
  const plannedScreenshots = parseContentDatabase(planned).personalProjects[0].screenshots;
  assert.ok(plannedScreenshots.every((screenshot) => screenshot.src === undefined));
});

test("keypoint images and videos require an explicit boolean homepage selection", async () => {
  const findKeypointMedia = (source, type) =>
    source.caseStudies.flatMap((study) => study.sections.flatMap((section) => section.media)).find((item) => item.type === type);
  invalidEdit((source) => { delete findKeypointMedia(source, "image").showOnHomepage; }, /showOnHomepage is required for keypoint media/);
  invalidEdit((source) => { delete findKeypointMedia(source, "video").showOnHomepage; }, /showOnHomepage is required for keypoint media/);
  for (const value of ["true", "false", 1, null]) {
    invalidEdit((source) => { source.caseStudies[0].sections[0].media[0].showOnHomepage = value; }, /showOnHomepage must be a boolean/);
  }
  const source = freshDatabase();
  source.caseStudies[0].sections[0].media[0].showOnHomepage = false;
  assert.equal(parseContentDatabase(source).caseStudies[0].sections[0].media[0].showOnHomepage, false);
  const schema = JSON.parse(await readFile(new URL("../content/db.schema.json", import.meta.url), "utf8"));
  assert.equal(schema.$defs.media.properties.showOnHomepage.type, "boolean");
  assert.equal(schema.$defs.section.properties.media.items.$ref, "#/$defs/keypointMedia");
});

test("validates optional stack and highlights arrays on personal projects", async () => {
  const parsed = parseContentDatabase(freshDatabase());
  const edgar = parsed.personalProjects.find((project) => project.id === "edgar-dashboard");
  assert.ok(edgar);
  assert.ok(Array.isArray(edgar.stack) && edgar.stack.includes("SolidJS"));
  assert.ok(Array.isArray(edgar.highlights) && edgar.highlights.length === 3);

  const withoutOptional = freshDatabase();
  delete withoutOptional.personalProjects[0].stack;
  delete withoutOptional.personalProjects[0].highlights;
  const parsedWithout = parseContentDatabase(withoutOptional);
  assert.equal(parsedWithout.personalProjects[0].stack, undefined);
  assert.equal(parsedWithout.personalProjects[0].highlights, undefined);

  for (const field of ["stack", "highlights"]) {
    for (const badCollection of ["SolidJS", 42, null, {}]) {
      invalidEdit((source) => {
        source.personalProjects[0][field] = badCollection;
      }, new RegExp(`personalProjects\\[0\\]\\.${field} must be an array`));
    }
    for (const badEntry of ["", "   ", 123, null]) {
      invalidEdit((source) => {
        source.personalProjects[0][field] = ["Valid entry", badEntry];
      }, new RegExp(`personalProjects\\[0\\]\\.${field}\\[1\\] must be a nonblank string`));
    }
  }

  const schema = JSON.parse(await readFile(new URL("../content/db.schema.json", import.meta.url), "utf8"));
  assert.equal(schema.$defs.personalProject.properties.stack.$ref, "#/$defs/texts");
  assert.equal(schema.$defs.personalProject.properties.highlights.$ref, "#/$defs/texts");
});

test("validates optional system architecture on case studies and personal projects", async () => {
  const parsed = parseContentDatabase(freshDatabase());
  const stbc = parsed.caseStudies.find((study) => study.id === "samantha-the-teaching-bcba");
  const edgar = parsed.personalProjects.find((project) => project.id === "edgar-dashboard");
  const cruio = parsed.personalProjects.find((project) => project.id === "cruio");
  const indigo = parsed.personalProjects.find((project) => project.id === "indigo");
  assert.ok(stbc?.architecture && stbc.architecture.steps.length === 5 && stbc.architecture.decisions?.length === 3);
  assert.ok(edgar?.architecture && edgar.architecture.steps.length === 4 && edgar.architecture.decisions?.length === 2);
  assert.ok(cruio?.architecture && cruio.architecture.steps.length === 4 && cruio.architecture.decisions === undefined);
  assert.ok(indigo?.architecture && indigo.architecture.steps.length === 3 && indigo.architecture.decisions === undefined);

  const withoutArch = freshDatabase();
  delete withoutArch.caseStudies[0].architecture;
  delete withoutArch.personalProjects[0].architecture;
  const parsedWithout = parseContentDatabase(withoutArch);
  assert.equal(parsedWithout.caseStudies[0].architecture, undefined);
  assert.equal(parsedWithout.personalProjects[0].architecture, undefined);

  for (const [label, assign] of [
    ["caseStudies[0]", (source, value) => { source.caseStudies[0].architecture = value; }],
    ["personalProjects[0]", (source, value) => { source.personalProjects[0].architecture = value; }],
  ]) {
    invalidEdit((source) => assign(source, null), new RegExp(`${label.replace("[", "\\[").replace("]", "\\]")}\\.architecture must be an object`));
    invalidEdit((source) => assign(source, { title: "   ", steps: [{ label: "A", detail: "B" }] }), /architecture\.title must be a nonblank string/);
    invalidEdit((source) => assign(source, { title: "Flow", steps: [] }), /architecture\.steps must contain at least one step/);
    invalidEdit((source) => assign(source, { title: "Flow", steps: [{ label: "A" }] }), /architecture\.steps\[0\]\.detail is required/);
    invalidEdit((source) => assign(source, { title: "Flow", steps: [{ label: "A", detail: "B", extra: "nope" }] }), /architecture\.steps\[0\]\.extra is not a supported field/);
    invalidEdit((source) => assign(source, { title: "Flow", steps: [{ label: "A", detail: "B" }], decisions: ["Good", ""] }), /architecture\.decisions\[1\] must be a nonblank string/);
    invalidEdit((source) => assign(source, { title: "Flow", steps: [{ label: "A", detail: "B" }], extra: true }), /architecture\.extra is not a supported field/);
  }

  const schema = JSON.parse(await readFile(new URL("../content/db.schema.json", import.meta.url), "utf8"));
  assert.equal(schema.$defs.architectureStep.additionalProperties, false);
  assert.equal(schema.$defs.architecture.additionalProperties, false);
  assert.equal(schema.$defs.architecture.properties.steps.minItems, 1);
  assert.equal(schema.$defs.caseStudy.properties.architecture.$ref, "#/$defs/architecture");
  assert.equal(schema.$defs.personalProject.properties.architecture.$ref, "#/$defs/architecture");
});

test("validates optional liveUrl on case studies", async () => {
  const withLiveUrl = freshDatabase();
  withLiveUrl.caseStudies[0].liveUrl = { label: "Visit live site", href: "https://example.com" };
  assert.deepEqual(parseContentDatabase(withLiveUrl).caseStudies[0].liveUrl, { label: "Visit live site", href: "https://example.com" });

  invalidEdit((source) => { source.caseStudies[0].liveUrl = { label: "Visit" }; }, /caseStudies\[0\]\.liveUrl\.href is required/);
  invalidEdit((source) => { source.caseStudies[0].liveUrl = { label: " ", href: "https://example.com" }; }, /caseStudies\[0\]\.liveUrl\.label must be a nonblank string/);
  invalidEdit((source) => { source.caseStudies[0].liveUrl = { label: "Visit", href: "javascript:alert(1)" }; }, /caseStudies\[0\]\.liveUrl\.href must be an HTTP\(S\) URL or a root-relative path/);
  invalidEdit((source) => { source.caseStudies[0].liveUrl = { label: "Visit", href: "https://example.com", target: "_blank" }; }, /caseStudies\[0\]\.liveUrl\.target is not a supported field/);

  const schema = JSON.parse(await readFile(new URL("../content/db.schema.json", import.meta.url), "utf8"));
  assert.equal(schema.$defs.caseStudy.properties.liveUrl.$ref, "#/$defs/link");
});

test("validates optional demoVideo on personal projects", async () => {
  const parsed = parseContentDatabase(freshDatabase());
  const edgar = parsed.personalProjects.find((project) => project.id === "edgar-dashboard");
  assert.ok(edgar);
  assert.equal(edgar?.demoVideo, undefined);
  assert.equal(edgar?.screenshots.length, 4);

  const withFullVideo = freshDatabase();
  withFullVideo.personalProjects[0].demoVideo = {
    src: "/projects/edgar-dashboard/walkthrough.webm",
    poster: "/projects/edgar-dashboard/walkthrough-poster.webp",
    width: 1280,
    height: 720,
    alt: "Edgar Dashboard walkthrough",
    caption: "Walkthrough capture",
  };
  const parsedFull = parseContentDatabase(withFullVideo);
  assert.equal(parsedFull.personalProjects[0].demoVideo?.src, "/projects/edgar-dashboard/walkthrough.webm");
  assert.equal(parsedFull.personalProjects[0].demoVideo?.poster, "/projects/edgar-dashboard/walkthrough-poster.webp");
  assert.equal(parsedFull.personalProjects[0].demoVideo?.width, 1280);
  assert.equal(parsedFull.personalProjects[0].demoVideo?.height, 720);

  const minimal = freshDatabase();
  minimal.personalProjects[0].demoVideo = { src: "/projects/edgar-dashboard/walkthrough.webm", alt: "Edgar Dashboard walkthrough" };
  const parsedMinimal = parseContentDatabase(minimal);
  assert.equal(parsedMinimal.personalProjects[0].demoVideo.poster, undefined);
  assert.equal(parsedMinimal.personalProjects[0].demoVideo.caption, undefined);

  delete minimal.personalProjects[0].demoVideo;
  assert.equal(parseContentDatabase(minimal).personalProjects[0].demoVideo, undefined);

  invalidEdit((source) => { source.personalProjects[0].demoVideo = { alt: "Missing src" }; }, /demoVideo\.src is required/);
  invalidEdit((source) => { source.personalProjects[0].demoVideo = { src: "/demo.webm" }; }, /demoVideo\.alt is required/);
  invalidEdit((source) => { source.personalProjects[0].demoVideo = { src: "javascript:alert(1)", alt: "Bad URL" }; }, /demoVideo\.src must be an HTTP\(S\) URL or a root-relative path/);
  invalidEdit((source) => { source.personalProjects[0].demoVideo = { src: "/demo.webm", poster: "/bad poster.webp", alt: "Spaces in poster" }; }, /demoVideo\.poster must encode spaces in URLs/);
  invalidEdit((source) => { source.personalProjects[0].demoVideo = { src: "/demo.webm", alt: "Bad width", width: 0 }; }, /demoVideo\.width must be a positive integer/);
  invalidEdit((source) => { source.personalProjects[0].demoVideo = { src: "/demo.webm", alt: "Bad height", height: 720.5 }; }, /demoVideo\.height must be a positive integer/);
  invalidEdit((source) => { source.personalProjects[0].demoVideo = { src: "/demo.webm", alt: "Extra", autoplay: true }; }, /demoVideo\.autoplay is not a supported field/);

  const schema = JSON.parse(await readFile(new URL("../content/db.schema.json", import.meta.url), "utf8"));
  assert.equal(schema.$defs.demoVideo.additionalProperties, false);
  assert.equal(schema.$defs.personalProject.properties.demoVideo.$ref, "#/$defs/demoVideo");
});

test("validates project emphasis and mixed mosaic sizes while keeping both optional", () => {
  const source = freshDatabase();
  source.creativePieces = ["small", "wide", "tall", "large"].map((size) => ({
    id: `piece-${size}`, title: `Artwork ${size}`, medium: "3D study", type: "image",
    src: `/art/${size}.png`, alt: "An original environment study", visibility: "public", size,
  }));
  const parsed = parseContentDatabase(source);
  assert.equal(parsed.personalProjects.find((project) => project.id === "indigo").presentation, "featured");
  source.personalProjects[source.personalProjects.length - 1].presentation = "compact";
  assert.equal(parseContentDatabase(source).personalProjects.at(-1).presentation, "compact");
  assert.deepEqual(parsed.creativePieces.map((piece) => piece.size), ["small", "wide", "tall", "large"]);
  delete source.personalProjects[0].presentation;
  delete source.creativePieces[0].size;
  assert.doesNotThrow(() => parseContentDatabase(source));
  source.personalProjects[0].presentation = "featuredd";
  assert.throws(() => parseContentDatabase(source), /presentation must be featured or compact/);
  delete source.personalProjects[0].presentation;
  source.creativePieces[0].size = "huge";
  assert.throws(() => parseContentDatabase(source), /size must be small, wide, tall, or large/);
});

test("the database contract contains project collections only", async () => {
  assert.deepEqual(Object.keys(database).sort(), ["$schema", "schemaVersion", "caseStudies", "personalProjects", "creativePieces"].sort());
  invalidEdit((source) => { source.site = { homePage: { intro: "Page copy" } }; }, /db\.site is not a supported field/);
  invalidEdit((source) => { source.writing = []; }, /db\.writing is not a supported field/);
  const schema = JSON.parse(await readFile(new URL("../content/db.schema.json", import.meta.url), "utf8"));
  assert.equal(schema.properties.schemaVersion.const, database.schemaVersion);
  assert.deepEqual(schema.required.sort(), ["schemaVersion", "caseStudies", "personalProjects", "creativePieces"].sort());
  assert.deepEqual(Object.keys(schema.properties).sort(), Object.keys(database).sort());
});

test("local content never makes a network request and shares the validated result", async () => {
  const load = createContentLoader({ kind: "local", data: freshDatabase() }, async () => {
    assert.fail("Local content attempted a network request");
  });
  const first = await load();
  assert.equal(await load(), first);
  assert.equal(first.schemaVersion, 3);
});

test("CDN content requests JSON with a timeout and shares cached data", async () => {
  let calls = 0;
  const load = createContentLoader(cdnSource, async (url, options) => {
    calls++;
    assert.equal(url, cdnSource.url);
    assert.equal(options.headers.Accept, "application/json");
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(options.signal.aborted, false);
    return Response.json(freshDatabase());
  });
  const first = await load();
  assert.equal(await load(), first);
  assert.equal(calls, 1);
  assert.deepEqual(first, parseContentDatabase(freshDatabase()), "standalone CDN JSON preserves all project copy, project tiers, and media records");
});

test("concurrent content loads share one in-flight request", async () => {
  let release;
  let calls = 0;
  const load = createContentLoader(cdnSource, () => {
    calls++;
    return new Promise((resolve) => { release = resolve; });
  });
  const first = load();
  const second = load();
  assert.equal(calls, 1);
  release(Response.json(freshDatabase()));
  const [a, b] = await Promise.all([first, second]);
  assert.equal(a, b);
  assert.equal(calls, 1);
});

test("CDN content expires at the configured interval and picks up edited content", async () => {
  let time = 0;
  let calls = 0;
  const load = createContentLoader(cdnSource, async () => {
    calls++;
    const source = freshDatabase();
    source.caseStudies[0].title = `Content revision ${calls}`;
    return Response.json(source);
  }, { ttlMs: 60, now: () => time });
  const first = await load();
  time = 59;
  assert.equal(await load(), first);
  time = 60;
  const refreshed = await load();
  assert.notEqual(refreshed, first);
  assert.equal(refreshed.caseStudies[0].title, "Content revision 2");
  assert.equal(calls, 2);
});

test("HTTP, JSON, shape and network failures are reported and are never cached", async () => {
  const failures = [
    [() => new Response("Unavailable", { status: 503 }), /Content request failed \(503\)/],
    [() => new Response("<html>Not JSON</html>"), /Content endpoint returned invalid JSON/],
    [() => Response.json({ error: "No content" }), /db\.schemaVersion is required/],
    [() => { throw new Error("Network unavailable"); }, /Network unavailable/],
  ];
  for (const [failure, expected] of failures) {
    let calls = 0;
    const load = createContentLoader(cdnSource, async () => {
      calls++;
      return calls === 1 ? failure() : Response.json(freshDatabase());
    });
    await assert.rejects(load(), expected);
    assert.equal((await load()).schemaVersion, 3);
    assert.equal(calls, 2);
  }
});

test("a failed refresh does not reset the cache expiry or prevent a subsequent retry", async () => {
  let time = 0;
  let calls = 0;
  const load = createContentLoader(cdnSource, async () => {
    calls++;
    if (calls === 2) return Response.json({ schemaVersion: 999 });
    const source = freshDatabase();
    source.caseStudies[0].title = `Content revision ${calls}`;
    return Response.json(source);
  }, { ttlMs: 60, now: () => time });
  const original = await load();
  time = 60;
  await assert.rejects(load(), /Invalid content database/);
  const retry = await load();
  assert.equal(calls, 3);
  assert.equal(original.caseStudies[0].title, "Content revision 1");
  assert.equal(retry.caseStudies[0].title, "Content revision 3");
  assert.equal(await load(), retry);
});
