#!/usr/bin/env node
/**
 * Generates definitive single-page ATS-friendly PDF resumes from one master HTML template
 * via headless Chrome/Edge. Never hardcode personal phone numbers in this script—pass
 * `--phone` (or `RESUME_PHONE`) when generating the direct-apply PDF.
 *
 * Usage:
 *   node scripts/generate-resume.mjs                          # -> public/resume.pdf (no phone)
 *   node scripts/generate-resume.mjs --out path.pdf           # -> custom output (no phone)
 *   node scripts/generate-resume.mjs --phone "+1 ..." --out path.pdf
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

function parseArgs(argv) {
  let outPath = path.join(repoRoot, "public", "resume.pdf");
  let phone = process.env.RESUME_PHONE?.trim() || "";
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--out" && argv[i + 1]) {
      outPath = path.resolve(argv[++i]);
    } else if (arg === "--phone" && argv[i + 1]) {
      phone = argv[++i].trim();
    }
  }
  return { outPath, phone };
}

function findBrowser() {
  const candidates = [
    process.env.CHROME_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    "Could not find Chrome or Edge. Set CHROME_PATH to a Chromium-based browser executable.",
  );
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderDitherBarSvg() {
  const rects = [];
  const step = 3.0;
  const cols = 22;
  for (let i = 0; i < cols; i += 1) {
    const x = (i * step).toFixed(1);
    const fade = Math.max(0.14, 1 - i / (cols + 1));
    rects.push(
      `<rect x="${x}" y="0" width="1.5" height="1.5" fill="#111111" opacity="${(fade * 0.85).toFixed(2)}" />`,
    );
    if (i < cols - 6 && i % 2 === 0) {
      rects.push(
        `<rect x="${(i * step + 1.5).toFixed(1)}" y="2.4" width="1.3" height="1.3" fill="#111111" opacity="${(fade * 0.45).toFixed(2)}" />`,
      );
    }
  }
  return `<svg class="dither-rule" width="${(cols * step).toFixed(0)}" height="4.5" viewBox="0 0 ${(cols * step).toFixed(1)} 4.5" aria-hidden="true">${rects.join("")}</svg>`;
}

function buildHtml({ phone }) {
  const contactItems = [
    `<span>New Jersey / New York (Hybrid &amp; Remote)</span>`,
    `<a href="mailto:ditomasso.m@gmail.com">ditomasso.m@gmail.com</a>`,
  ];
  if (phone) {
    const telHref = phone.replace(/[^\d+]/g, "");
    contactItems.push(
      `<a href="tel:${escapeHtml(telHref)}">${escapeHtml(phone)}</a>`,
    );
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Mike Angelo (Michael DiTomasso) — Creative Technologist &amp; Art Director</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link
    href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap"
    rel="stylesheet"
  />
  <style>
    @page {
      size: letter;
      margin: 0.36in 0.44in 0.34in 0.44in;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    html, body {
      background: #ffffff;
      color: #161616;
      font-family: "IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 7.9pt;
      line-height: 1.33;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    a {
      color: inherit;
      text-decoration: none;
    }

    .page {
      width: 100%;
    }

    /* Header */
    .header {
      padding-bottom: 5.5pt;
      border-bottom: 0.75pt solid #d4d4d4;
      margin-bottom: 7pt;
    }

    .brand-row {
      display: flex;
      align-items: center;
      gap: 8pt;
      margin-bottom: 4pt;
    }

    .monogram {
      width: 22pt;
      height: 22pt;
      flex: 0 0 auto;
      display: block;
    }

    .name-line {
      font-size: 15.5pt;
      font-weight: 700;
      line-height: 1.08;
      letter-spacing: -0.02em;
      color: #0a0a0a;
    }

    .legal-name {
      font-size: 9pt;
      font-weight: 400;
      letter-spacing: 0;
      color: #5a5a5a;
      margin-left: 3pt;
    }

    .role-line {
      font-size: 8.8pt;
      font-weight: 600;
      color: #262626;
      margin-top: 1pt;
    }

    .contact-line {
      font-size: 7.7pt;
      color: #4a4a4a;
      margin-bottom: 2pt;
    }

    .contact-line .sep {
      color: #b0b0b0;
      margin: 0 4.5pt;
    }

    .links-line {
      font-family: "IBM Plex Mono", ui-monospace, monospace;
      font-size: 7.5pt;
      color: #161616;
    }

    .links-line a {
      border-bottom: 0.6pt solid #8f8f8f;
      padding-bottom: 0.4pt;
    }

    .links-line .sep {
      color: #b8b8b8;
      margin: 0 5.5pt;
    }

    .dither-rule {
      display: block;
      margin-top: 3.5pt;
    }

    /* Sections */
    .section {
      margin-bottom: 7.5pt;
    }

    .section:last-child {
      margin-bottom: 0;
    }

    .section-title {
      font-family: "IBM Plex Mono", ui-monospace, monospace;
      font-size: 7.4pt;
      font-weight: 600;
      letter-spacing: 0.09em;
      text-transform: uppercase;
      color: #111111;
      padding-bottom: 2pt;
      border-bottom: 0.6pt solid #dcdcdc;
      margin-bottom: 4.5pt;
    }

    .section-title::before {
      content: "";
      display: inline-block;
      width: 3.8pt;
      height: 3.8pt;
      background: #111111;
      margin-right: 4.5pt;
      vertical-align: 1pt;
    }

    .summary-text {
      color: #1f1f1f;
      font-size: 8pt;
      line-height: 1.38;
    }

    /* Experience */
    .job {
      margin-bottom: 6.5pt;
    }

    .job:last-child {
      margin-bottom: 0;
    }

    .job-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 10pt;
    }

    .company {
      font-size: 8.65pt;
      font-weight: 700;
      color: #0a0a0a;
    }

    .company-context {
      font-size: 7.7pt;
      font-weight: 400;
      font-style: italic;
      color: #5a5a5a;
      margin-left: 2pt;
    }

    .meta {
      font-family: "IBM Plex Mono", ui-monospace, monospace;
      font-size: 7.25pt;
      color: #555555;
      white-space: nowrap;
    }

    .job-role {
      font-size: 7.95pt;
      font-weight: 600;
      color: #1f1f1f;
      margin-top: 0.5pt;
    }

    .job-progression {
      font-size: 7.3pt;
      font-style: italic;
      color: #5a5a5a;
      margin-top: 0.5pt;
    }

    /*
     * Pure normal-flow bullets (NO position: relative / absolute).
     * Blink paints positioned elements in a separate pass, which scrambles PDF text
     * extraction order for ATS parsers. Normal-flow flex keeps 100% linear DOM order.
     */
    .bullets,
    .projects-list {
      list-style: none;
      margin-top: 2.5pt;
    }

    .projects-list {
      margin-top: 0;
    }

    .bullets li,
    .projects-list li {
      display: flex;
      align-items: flex-start;
      gap: 5.5pt;
      margin-bottom: 2.2pt;
      color: #1f1f1f;
    }

    .projects-list li {
      margin-bottom: 2.8pt;
    }

    .bullets li:last-child,
    .projects-list li:last-child {
      margin-bottom: 0;
    }

    .dot {
      flex: 0 0 auto;
      width: 2.6pt;
      height: 2.6pt;
      background: #444444;
      margin-top: 4.1pt;
    }

    .dot--solid {
      width: 2.8pt;
      height: 2.8pt;
      background: #111111;
    }

    .item-body {
      flex: 1 1 auto;
      min-width: 0;
    }

    .bullets strong {
      font-weight: 600;
      color: #0a0a0a;
    }

    .inline-link {
      border-bottom: 0.5pt solid #9a9a9a;
    }

    .project-name {
      font-weight: 700;
      color: #0a0a0a;
    }

    .project-meta {
      font-size: 7.55pt;
      font-style: italic;
      color: #525252;
    }

    .project-link {
      font-family: "IBM Plex Mono", ui-monospace, monospace;
      font-style: normal;
      font-size: 7.05pt;
      color: #3a3a3a;
      border-bottom: 0.5pt solid #9a9a9a;
    }

    /* Skills */
    .skills-row {
      margin-bottom: 2.6pt;
      color: #1f1f1f;
      line-height: 1.35;
    }

    .skills-row:last-child {
      margin-bottom: 0;
    }

    .skills-label {
      font-weight: 700;
      color: #0a0a0a;
    }

    /* Education */
    .edu-top {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 10pt;
    }

    .edu-school {
      font-size: 8.3pt;
      font-weight: 700;
      color: #0a0a0a;
    }

    .edu-detail {
      font-size: 7.85pt;
      color: #2b2b2b;
      margin-top: 0.8pt;
    }

    .edu-honors {
      font-style: italic;
      color: #4f4f4f;
    }
  </style>
</head>
<body>
  <main class="page">
    <header class="header">
      <div class="brand-row">
        <svg class="monogram" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" aria-hidden="true">
          <g transform="translate(43.87 51.97) scale(0.69324)" fill="#0a0a0a">
            <path d="M582.96,40.68v284.95l-96.33-55.63v-62.7c0-6.98-5.74-12-12-12-1.97,0-4.01.52-5.94,1.65l-54.31,31.35-96.33-55.63L564.81,30.21c1.93-1.12,4.01-1.65,6.02-1.65,6.34,0,12.12,5.06,12.12,12.12Z" />
            <path d="M558.87,478.56l-72.25,41.7-12.04,6.98-12.04,6.94-41.98,24.24c-1.93,1.08-4.05,1.65-6.18,1.65s-4.25-.56-6.18-1.65l-72.13-41.66c-7.99-4.62-7.99-16.18,0-20.79l126.48-73.05,12.04,6.94,12.04,6.98,72.25,41.7Z" />
            <path d="M582.96,353.4v111.26l-96.33-55.63-12.04-6.94-12.04-6.94-144.5-83.45-12.04-6.94-12.04-6.94-96.33-55.63-24.08-13.89-30.43-17.58c-1.93-1.12-3.93-1.61-5.9-1.61-6.18,0-11.84,4.94-11.84,11.84v292.41c0,7.02-5.74,12.04-12.04,12.04-1.97,0-4.05-.52-5.98-1.61l-72.49-41.86c-3.61-2.09-5.82-5.94-5.82-10.07V54.61c0-7.06,5.82-12.12,12.16-12.12,2.01,0,4.05.48,6.02,1.65l222.65,128.52,12.04,6.94,12.04,6.98,96.33,55.59,11.96,6.9,12.12,7.02,48.17,27.78,12.04,6.94,12.04,6.98,96.33,55.59Z" />
          </g>
        </svg>
        <div>
          <h1 class="name-line">Mike Angelo <span class="legal-name">(Michael DiTomasso)</span></h1>
          <div class="role-line">Creative Technologist &amp; Art Director</div>
        </div>
      </div>
      <div class="contact-line">${contactItems.join('<span class="sep">|</span>')}</div>
      <div class="links-line"><a href="https://mikeangelo.art">mikeangelo.art</a><span class="sep">|</span><a href="https://www.linkedin.com/in/mikeangelotho">linkedin.com/in/mikeangelotho</a><span class="sep">|</span><a href="https://github.com/mikeangelotho">github.com/mikeangelotho</a></div>
      ${renderDitherBarSvg()}
    </header>

    <section class="section">
      <h2 class="section-title">Summary</h2>
      <p class="summary-text">Creative Technologist and Art Director with 7+ years across agencies, startups, and independent work. Unites brand creative, motion, and interactive design with hands-on web development and AI workflows, carrying ideas from early concept to finished work without losing the feel.</p>
    </section>

    <section class="section">
      <h2 class="section-title">Experience</h2>

      <article class="job">
        <div class="job-top">
          <div><span class="company">Edgar</span> <span class="company-context">(Independent Practice)</span></div>
          <div class="meta">Feb 2024 – Present · New Jersey / Remote</div>
        </div>
        <div class="job-role">Principal Creative Technologist &amp; Web Developer</div>
        <ul class="bullets">
          <li><span class="dot" aria-hidden="true"></span><span class="item-body">Work directly with small businesses, artists, and founders on scope, brand creative, UI/UX, and custom websites, carrying projects from early visual direction into finished builds without separate handoffs.</span></li>
          <li><span class="dot" aria-hidden="true"></span><span class="item-body">Designed and built the Edgar studio site (<a class="inline-link" href="https://200edgar.com">200edgar.com</a>) alongside custom client sites for Louka (<a class="inline-link" href="https://eyeamlouka.com">eyeamlouka.com</a>), Andrew Jay, Samantha (The Teaching BCBA), In Good Company, and WoahKat, pairing distinctive visual direction with fast, accessible performance.</span></li>
          <li><span class="dot" aria-hidden="true"></span><span class="item-body">Built Edgar Dashboard, a custom studio operations hub and multi-tenant client portal on SolidJS and Cloudflare (Workers, D1, R2, Durable Objects) bringing deliverables, invoicing, site analytics, and self-serve publishing into one workspace.</span></li>
        </ul>
      </article>

      <article class="job">
        <div class="job-top">
          <div><span class="company">Looney Advertising</span></div>
          <div class="meta">Sep 2019 – Present · Montclair, NJ</div>
        </div>
        <div class="job-role">Lead / Senior Art Director (Jan 2021 – Feb 2024) · Art Director &amp; Web Developer, Hourly Contract (Feb 2024 – Present)</div>
        <div class="job-progression">Earlier: Art Director (Jan 2020 – Jan 2021) · Creative Intern (Sep 2019 – Jan 2020)</div>
        <ul class="bullets">
          <li><span class="dot" aria-hidden="true"></span><span class="item-body">Promoted within two years on award-winning campaigns; produced <strong>50+ weekly digital assets</strong> across HTML5 rich-media banners, motion cutdowns, landing pages, print, and social for automotive, CPG, fitness, insurance (Chubb), and financial (HVCU) clients.</span></li>
          <li><span class="dot" aria-hidden="true"></span><span class="item-body">Directed campaign creative, commercial edits, motion, and landing pages for Benzel-Busch (Mercedes-Benz &amp; Genesis), contributing to a <strong>178% engagement lift</strong>, <strong>59% video completion rate</strong>, and <strong>200k seasonal guide downloads</strong> (2022 Communicator Award of Excellence).</span></li>
          <li><span class="dot" aria-hidden="true"></span><span class="item-body">Co-produced Bahlsen USA’s <em>Drone Drop</em> activation across pre-production, event edits, interactive HTML5 ads, and landing pages (<strong>28% sales lift</strong>, <strong>223% follower growth</strong>); also designed web and campaign creative for Gym Source (<strong>+40% visits</strong>, <strong>+30% online sales</strong>).</span></li>
          <li><span class="dot" aria-hidden="true"></span><span class="item-body">Collaborated with photographers, videographers, developers, and account teams on commercial shoots to bring video editing and interactive web work in-house; continue supporting campaign landing pages, HTML5 rich media, and motion updates on hourly contract.</span></li>
        </ul>
      </article>

      <article class="job">
        <div class="job-top">
          <div><span class="company">Loopwell</span> <span class="company-context">(Sister venture launched by Looney founders)</span></div>
          <div class="meta">Jan 2021 – Feb 2024 · Montclair, NJ</div>
        </div>
        <div class="job-role">Founding Art Director &amp; Creative Technologist</div>
        <ul class="bullets">
          <li><span class="dot" aria-hidden="true"></span><span class="item-body">Worked with the founders from launch to shape Loopwell’s brand creative, signage, and Squarespace website for events, memberships, payments, and reservations, extending the platform with custom JavaScript modules.</span></li>
          <li><span class="dot" aria-hidden="true"></span><span class="item-body">Led a small design team producing <strong>100+ creative assets per month</strong> across video, email, social, and event marketing while supporting <strong>10+ weekly events and classes</strong>.</span></li>
          <li><span class="dot" aria-hidden="true"></span><span class="item-body">Built photography, multi-camera A/V, and live-streaming workflows for <strong>40+ brand and partner events</strong> including Volvo, YPO, and Montclair Film Festival, turning live programming into reusable web and social content.</span></li>
        </ul>
      </article>
    </section>

    <section class="section">
      <h2 class="section-title">Selected Projects</h2>
      <ul class="projects-list">
        <li><span class="dot dot--solid" aria-hidden="true"></span><span class="item-body"><span class="project-name">Cruio</span> <span class="project-meta">(Visual Workspace · <a class="project-link" href="https://mikeangelo.art/personal#cruio">mikeangelo.art/personal#cruio</a>)</span> — Spatial canvas and visual review tool where creative teams and AI coding agents work from the same brief, combining spec cards, diagrams, sketches, MCP tooling, and pin-annotated design threads.</span></li>
        <li><span class="dot dot--solid" aria-hidden="true"></span><span class="item-body"><span class="project-name">Solobook</span> <span class="project-meta">(Publishing &amp; Book Studio · <a class="project-link" href="https://mikeangelo.art/personal#solobook">mikeangelo.art/personal#solobook</a>)</span> — Markdown writing and typesetting studio on SolidJS and Cloudflare turning manuscripts into designed web editions, print-ready PDFs, and EPUB 3 books with live preview and AI editing support.</span></li>
        <li><span class="dot dot--solid" aria-hidden="true"></span><span class="item-body"><span class="project-name">GenJam</span> <span class="project-meta">(AI Jam Rig &amp; Visualizer · <a class="project-link" href="https://github.com/mikeangelotho/genjam">github.com/mikeangelotho/genjam</a>)</span> — Desktop guitar jam rack styled like 19-inch studio hardware, generating a live AI backing band as you play alongside a phosphor oscilloscope, Bayer-dithered ASCII cascade, and glitch-art deck.</span></li>
        <li><span class="dot dot--solid" aria-hidden="true"></span><span class="item-body"><span class="project-name">Client Web Highlights</span> <span class="project-meta">(Samantha, The Teaching BCBA &amp; Andrew Jay · <a class="project-link" href="https://mikeangelo.art/projects">mikeangelo.art/projects</a>)</span> — Tactile study-note exam-prep platform organizing 64+ study guides and self-serve updates alongside a gallery-grade tattoo portfolio, film archive, and 3D print viewing room with Stripe checkout.</span></li>
      </ul>
    </section>

    <section class="section">
      <h2 class="section-title">Skills</h2>
      <p class="skills-row"><span class="skills-label">Design &amp; Motion:</span> Art Direction, Creative Direction, Brand Creative, Integrated Campaigns, Design Systems, UI/UX &amp; Interaction Design, Motion Design, Video Editing, HTML5 Rich Media, Figma, Adobe Creative Cloud (Photoshop, Illustrator, InDesign, After Effects, Premiere Pro), Blender, Godot</p>
      <p class="skills-row"><span class="skills-label">Web &amp; Creative Tech:</span> TypeScript, JavaScript, SolidJS / SolidStart, React, HTML5 / CSS3, Tailwind CSS, Node.js, Cloudflare Workers / D1 / R2, REST APIs, Three.js / WebGL, GSAP, Responsive Design, Web Performance, Accessibility (Playwright, axe-core), Squarespace (Custom JS), WordPress, Git / GitHub</p>
      <p class="skills-row"><span class="skills-label">AI &amp; Production:</span> Model Context Protocol (MCP), AI-Assisted Workflows, AI Agent Tooling, LLM APIs, Claude / ChatGPT / Gemini, Local LLMs (Ollama), Rapid Prototyping, Multi-Camera Live Streaming, A/V Event Production</p>
    </section>

    <section class="section">
      <h2 class="section-title">Education</h2>
      <div class="edu-top">
        <div class="edu-school">Kean University — Robert Busch School of Design, Michael Graves College</div>
        <div class="meta">2020</div>
      </div>
      <div class="edu-detail">BFA, Interactive Graphic Design · <span class="edu-honors">Magna Cum Laude · 2019 Research Days Marketing Campaign Presenter</span></div>
    </section>
  </main>
</body>
</html>`;
}

function main() {
  const { outPath, phone } = parseArgs(process.argv.slice(2));
  const browser = findBrowser();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mikeangelo-resume-"));
  const htmlPath = path.join(tmpDir, "resume.html");

  try {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(htmlPath, buildHtml({ phone }), "utf8");
    const fileUrl = pathToFileURL(htmlPath).href;

    execFileSync(
      browser,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-pdf-header-footer",
        "--virtual-time-budget=5000",
        `--print-to-pdf=${outPath}`,
        fileUrl,
      ],
      { stdio: "pipe" },
    );

    const sizeKb = (fs.statSync(outPath).size / 1024).toFixed(1);
    console.log(
      `Generated ${outPath} (${sizeKb} KB, phone: ${phone ? "included" : "omitted"})`,
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
