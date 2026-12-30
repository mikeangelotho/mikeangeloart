# Personal project screenshot selection

Use four screenshots for Cruio, three each for RAID and Indigo, and two each for
Solobook and R2D2. Give every image a distinct purpose. Every real image opens
at full size in the lightbox.

The ordered screenshots, captions and alt text are in `content/db.json` under
`personalProjects`. All five projects use WebP files from
`https://cdn.mikeangelo.art/projects-screens/`. Future screenshot records should
include the public URL and actual dimensions; omit `src` until a capture exists.

## Cruio

| Slot | Capture | Purpose |
| --- | --- | --- |
| 1. Project canvas | BB Paid Social July with six deliverables in Carousel and APR groups and visible In review indicators. | Establish the spatial workspace and the relationship between deliverables. |
| 2. Asset review | One Benzel-Busch deliverable at version v1, with Approve and Request revisions controls visible. | Show the review interface without implying feedback has already been posted. |
| 3. Project overview | The Benzel-Busch Projects grid with three campaigns, statuses, asset counts, and search, grouping, and sorting controls. | Show how campaigns are organized within a client workspace. |
| 4. Asset library | The Benzel-Busch Library with 16 asset thumbnails and project/group folders. | Show the shared organizing layer behind the canvases. |

These are real captures from the signed-in Cruio instance on October 5, 2026,
using Benzel-Busch work approved for the portfolio. Each image is 1536 × 645;
the CDN WebP files are `canvas-v1.webp`,
`review-v1.webp`, `projects-v1.webp`, and `library-v1.webp`.

The asset review capture shows version v1 without posted feedback. Existing test
comments are omitted, and this sequence does not present pinned feedback or
side-by-side revisions as captured workflows. Keep those subjects for future
captures when useful examples are available. The tasks board can also be a
future addition without expanding this card beyond four images.

The four CDN WebP files total 243,206 bytes. Original JPEG captures are retained
outside the public website.

## RAID

Three real captures are uploaded to the CDN, showcasing hidden meshes, enemy AI
and the open world.

| Slot | Capture | Purpose |
| --- | --- | --- |
| 1. Hidden meshes | `raid1.webp`, 3837 × 1972 | Show a hidden building wall with the player visible. |
| 2. Enemy AI | `raid3.webp`, 3530 × 1980 | Show the visible Grunt “Unaware” state, enemy health bars and player HUD. |
| 3. Open world | `raid2.webp`, 3525 × 1980 | Show the overhead district and street environment. |

Keep captions tied to the visible prototype. The three CDN WebP files preserve
the full dimensions and total about 2.38 MB, roughly 92% smaller than the PNG
originals. The site uses these verified files without assuming a CDN resizing
endpoint.

The CDN WebP exports prepared on October 7 retain the same dimensions:
`raid1.webp` (468,220 bytes), `raid2.webp` (454,056 bytes), and `raid3.webp`
(1,456,026 bytes). They total 2,378,302 bytes and use quality 85 compression;
the original PNGs remain on the CDN.

## Indigo

Three real screenshots from the public repository are served as CDN WebPs:

| Slot | Capture | Purpose |
| --- | --- | --- |
| 1. Model conversation | History sidebar, formatted response, and composer. | Establish the workspace people interact with. |
| 2. Compute grid | Node initialization and an online model worker. | Show how the system becomes visible in the interface. |
| 3. Conversation setup | Name, model, instructions, and a configured profile. | Explain conversation configuration. |

The captures retain the same images and captions as the repository screenshots.
Label Indigo as a prototype. Its public architecture document contains older
implementation details, so the portfolio describes
observable interactions rather than promising model sharding or performance.
Its premise is spawning small and medium models on devices across a local
network, with basic GPU inference sharing. It supports basic tool calling;
it is not currently an autonomous agent system.

Source: [Indigo repository](https://github.com/mikeangelotho/indigo).

## Solobook

Four desktop captures (`1024 × 640`, Archival light mode) taken from the overhauled multi-tenant Solobook build are stored in `public/projects/solobook/` as WebP exports totaling 143.7 KB:

| Slot | Capture | Purpose |
| --- | --- | --- |
| 1. Archival library | `library.webp`, 1024 × 640 | Show clothbound starter volumes, collections, drag-and-drop Markdown/ZIP ingestion, and workspace switcher. |
| 2. Split-pane typesetter studio | `studio-split.webp`, 1024 × 640 | Show side-by-side Markdown editing with live compiled callouts, wiki-links, Mermaid flowchart SVGs, and KaTeX math. |
| 3. Publishing & export pipeline | `export-pipeline.webp`, 1024 × 640 | Show preset-driven compilation targets (Standalone HTML Book, Print-Ready PDF, EPUB 3, Markdown Archive ZIP) over the monograph reader. |
| 4. Workspaces & remote MCP | `mcp-settings.webp`, 1024 × 640 | Show paper theme switching and workspace-scoped Streamable HTTP MCP Personal Access Token management. |

Source: [Solobook](https://github.com/mikeangelotho/solobook).

## GenJam

Four desktop captures (`1024 × 640`) from the GenJam hardware studio rack and DSP visualizers are stored in `public/projects/genjam/` as WebP exports (quality 86, effort 5) totaling 312,582 bytes (~305.3 KB):

| Slot | Capture | Purpose |
| --- | --- | --- |
| 1. Studio rack & CRT scope | `rack-scope.webp`, 1024 × 640 (59,974 bytes) | Show the 19-inch master meter bridge, dual VU meters, and GenJam CRT with P31 waveform persistence, onset flux spikes, 12-TET chroma, and VFD readout. |
| 2. Magenta RT-3, mixer & patchbay | `magenta-mixer.webp`, 1024 × 640 (57,988 bytes) | Show the Magenta RT-3 quick preset bank, role matrix pads, style tape bay, rotary guidance knobs, 3-channel mixer with reel-to-reel recorder, and expanded SVG patchbay. |
| 3. Fullscreen ASCII Cascade | `ascii-cascade.webp`, 1024 × 640 (127,464 bytes) | Show fullscreen stage mode with the 4×4 Bayer-dithered harmonic ASCII waterfall and docked performance HUD bar. |
| 4. Bitbend Deck | `bitbend.webp`, 1024 × 640 (67,156 bytes) | Show the audio-reactive media glitch deck warping artwork in Harmonic Bits mode inside the CRT hood with live LSB telemetry and VU meters. |

Source: [GenJam](https://github.com/mikeangelotho/genjam).

## Edgar Dashboard

Four desktop captures (`1440 × 900`, tactile dark mode) taken from the isolated synthetic-client Showcase Mode (`bun run dev:showcase`) using purely fictional clients (Meridian Prep Lab, Vespera Audio, Kestrel Ceramics, Solstice Movement) are stored in `public/projects/edgar-dashboard/` as WebP exports:

| Slot | Capture | Purpose |
| --- | --- | --- |
| 1. Studio overview | `overview.webp`, 1440 × 900 | Show the canvas-first segmented billing bar with recessed metallic chips, 10-day billing velocity bars, unbilled client share, invoices ledger, and recent time. |
| 2. Direct-R2 publishing | `publishing.webp`, 1440 × 900 | Show the split-pane schema-validated CMS with `Verified R3` release badge, live/changes/draft segmented status bar, and private draft controls. |
| 3. Site analytics & Web Vitals | `analytics.webp`, 1440 × 900 | Show first-party 30-day Cloudflare RUM telemetry, P75 Core Web Vitals meters (LCP, INP, CLS), organic daily traffic curve, and top pages/referrers. |
| 4. Security, PQC posture & audit trail | `security-settings.webp`, 1440 × 900 | Show studio billing defaults beside the PP-26-4956 post-quantum security posture panel (Hybrid PQ TLS, HMAC-SHA-512 key-ring, algorithm-agile JWKS) and live audit trail. |

## Presentation

- Use consistent desktop captures at least 1600 pixels wide when possible.
- Keep enough surrounding interface to explain the feature, and avoid oversized
  unused margins. The site contains the whole capture rather than cropping it.
- Use the same coherent client workspace throughout Cruio’s sequence.
- Give each frame a different purpose; omit redundant menu or splash-screen shots.
- Keep the gallery below these cards for independent sketches, renders and loops.
