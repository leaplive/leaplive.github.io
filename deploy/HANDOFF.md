# LEAP demo website — session handoff

Saved 2026-12-07. Read this before continuing work on the website. Check the current files and deployment state rather than assuming the observations below are still current.

## Purpose and user expectations

Build LEAP's public interactive demo website at https://leaplive.github.io/. Visitors should immediately use the demos without installing anything, creating an account, or running a server. This is the website for the existing LEAP platform, not another LEAP product. The main README is visitor-facing; deployment and implementation notes belong under `deploy/`.

The user initially intended to use Google Cloud for hosting with the GitHub address. The agreed implementation currently serves the static website through GitHub Pages. A real shared LEAP backend on Google Cloud remains unfinished. Current visualizations simulate student activity in the browser; do not describe them as connected to a live Python LEAP server.

The user explicitly requested an immediate redirect from the root URL into `site/`, without an explanatory landing page. That change is committed and pushed.

## Repository and current publishing layout

- Working repository: `leaplive.github.io/` inside the `LEAPALL` workspace.
- Branch: `main`, tracking `origin/main`.
- Remote: `git@github.com:leaplive/leaplive.github.io.git`.
- SSH pushes succeeded; HTTPS pushes failed because credentials were unavailable. Keep the SSH remote.
- Latest website commit at handoff: `7214936` — Redirect root directly to the demo site. It was pushed successfully.
- Root `index.html`: immediate HTML refresh plus JavaScript replacement to `site/`, preserving query/hash through JavaScript. Minimal fallback link only.
- Root `.nojekyll` supports direct branch publishing.
- `.github/workflows/pages.yml`: stages root `index.html`, `.nojekyll`, and the full `site/` directory in `_pages`, then publishes that artifact. It excludes maintainer documentation.
- GitHub Actions is the intended Pages source. Root redirect also supports `main / (root)` branch publishing.
- `Dockerfile` still serves the contents of `site/` directly through nginx on port 8080; that is an optional static hosting alternative.

## Implemented demos and requested changes

1. Graph search: BFS/DFS, colored student markers, aggregate exploration shading.
2. Gradient descent: starterlab's two-basin objective, random independent starts across [-35,35]² by default, selectable local initialization areas and learning rates. Independent starts can converge to different minima; do not force basin outcomes.
3. Monte Carlo π: samples per student, individual and whole-class convergence plots, up to 50 × 2,000 samples.
4. Robot path planning: Greedy best-first, Dijkstra, and A*, individually or compared on identical tasks. Editable 20 × 15 grid, four-direction motion, floor cost 1, rough terrain cost 5, walls, four presets, student focus, class heatmap, pause/resume, single step, speed, cell g/h/f/parent inspection, and planning followed by route replay. No inter-robot collision avoidance.

Every demo uses a selectable student count (1, 5, 10, 25, 50) and a “Simulate N students” button. Student names are synthetic (“Student 1”, etc.). Hover/tap identifies students; overlapping activity can show multiple names. Reset and switching tabs cancel active work.

The website's starter-lab quickstart omits `leap init`. For the cloned starterlab, metadata/experiments already exist and `leap run` prepares dependencies/prompts for missing admin credentials. The runtime was not changed to delegate to `init`; avoid claiming it does.

## Important files and research

- `site/index.html`, `site/styles.css`, `site/app.js`: main website and original three demos.
- `site/robot-search.js`: independent heap-based search engine with best-known costs, cheaper-path updates, stale-entry handling, and goal test on removal.
- `site/robot-demo.js`: robot UI/controller.
- `site/config.js`: optional `labUrl`, currently empty. Do not invent a backend URL. Robot has no starterlab backend experiment, so its live link stays hidden.
- `tests/robot-search.cjs`: dependency-free algorithm tests.
- `deploy/README.md`: implementation and maintainer details, including research sources.

Robot research and a plan preceded implementation, as requested. Sources: AIMA fourth-edition contents and official Figure 3.7 best-first pseudocode at https://aima.cs.berkeley.edu/algorithms.pdf, plus Red Blob Games' A* introduction. Video descriptions for Computerphile and Sebastian Lague were considered; full videos were not watched. Manhattan distance is consistent for the current movement/cost model. Dijkstra and A* find minimum-cost routes. Greedy need not. Default Student 1: Greedy cost 57; Dijkstra/A* cost 23.

## Verification and limitations

- `node --test tests/robot-search.cjs` passed, including 200 seeded weighted maps checked against an independent shortest-path reference.
- JavaScript syntax and whitespace checks passed.
- Temporary jsdom checks under `/tmp/leap-site-check/` covered random GD starts, both minima with a fixed seed, attribution, all class sizes, large Monte Carlo batches, robot algorithms, editing, pause/step, cancellation, and live-link isolation. Canvas rendering was mocked. These temporary files may not survive another environment.
- Browser automation repeatedly failed because the browser access host was unavailable. Visual layout has not been verified through that browser.
- Most recent public HTTP checks, BEFORE redirect commit `7214936`, returned 404 “Site not found · GitHub Pages” for both `/` and `/site/`. Do not assume the redirect has fixed publishing without checking again.
- Unauthenticated GitHub repository/Pages/workflow API requests returned 404, while the organization request succeeded. Repository may be private; that was not confirmed. SSH push access does not provide authenticated API/Settings access. No `gh` executable was available.
- No authenticated Pages settings or Actions failure logs were obtained. Do not assert a particular deployment failure cause without evidence.

## Latest visual refinement

The robot grid now defaults to one large grid (A* initially), with buttons to inspect the other strategies without resetting searches and an optional side-by-side comparison. Setup controls are more compact. Added a wheeled robot glyph, goal flag, dashed start ring, terrain patterns, a visual legend, a contrasting route, 2× canvas resolution, and separate metric tiles. Browser visual verification is still blocked by unavailable browser access.

## Deployment check after visual update

Public HTTP checks after commit `57be255` returned 200 for `/`, `/site/`, `/site/robot-demo.js`, and `/site/styles.css`. The root contains the redirect, and the deployed HTML, JavaScript, and CSS contain the new strategy-view controls. The earlier 404 is resolved. Browser access is still unavailable, so this verifies publication and asset availability, not rendered appearance or browser interaction.

## Outstanding work

Added optional guided discovery via `site/discussion.js`: Discussion questions (enabled by default) provides a mid-run question that freezes simulation, followed by a reflection question at completion. Ask now gives the instructor manual timing. Teaching notes are hidden behind a disclosure. Questions cover BFS/DFS traversal invariants, GD initialization/basins, Monte Carlo variability/convergence, and robot priorities/cost versus steps. No grading or backend calls. All modes were tested with mocked timers/DOM for pause/resume, reset, opt-out, manual prompting, and notes. Future refinements should make students predict/explain observed behavior before showing an answer, as explicitly requested by the user.

Latest user direction: land directly in the interactive demo and fit it to the device viewport; explanatory content comes later. The playground is now the first main section, followed by the former hero/about section and other information. `site/demo-layout.css` supplies the viewport workspace; `site/demo-layout.js` fits actual SVG/canvas rectangles while preserving aspect ratios and pointer-coordinate accuracy. A compact header plus workspace fills 100dvh. Student count/run/reset stay in a bottom command bar; robot pause/step stay next to strategy views. Desktop settings scroll within a sidebar; small/short screens use a settings drawer. Student activity is an on-demand panel. Temporary `layout.cjs` checks validate fitting arithmetic and interactions with mocked geometry at six dimensions, not actual rendered CSS. Include this file when doing future visual verification.

1. Public deployment is verified by HTTP checks; visually verify the redirect and robot demo when browser access becomes available. Do not repeat the earlier claim that the site still returns 404 without fresh evidence.
2. Logo resolved: use `site/assets/leap-logo.jpg`, copied unchanged from the LEAP GitHub organization's avatar (`https://avatars.githubusercontent.com/u/270190200?v=4`, discovered via the public `leaplive` organization API). It matches the repository's LEAP architecture artwork. Header, footer, and favicon use this asset; the invented L/arrow mark and old favicon were removed. The user has not supplied a separate vector logo. Do not reintroduce a fabricated mark.
3. Deploy/connect the original LEAP backend on Google Cloud if continuing the full live-demo objective. No project, region, or live lab URL has been supplied. No cloud deployment has occurred.
4. Visually verify desktop/mobile layouts when browser access becomes available.

Sibling repositories (`LEAP2`, `LEAP`, `starterlab`, etc.) had preexisting changes. Website work has not modified those repositories. Inspect their state before any future backend work and preserve unrelated changes.

## Resume prompt

“Read `leaplive.github.io/deploy/HANDOFF.md` and continue the LEAP demo website. First check whether the pushed root redirect and GitHub Pages deployment are live; preserve the outstanding official-logo and Cloud-backend tasks.”

This file preserves project decisions and status, not the entire chat transcript. Update it as work progresses.

Follow-up: the user did not see prompts because the original checkbox defaulted off. Corrected it to default on, made Ask now visible from the start (disabled until a simulation begins), and made enabling questions during/after a run immediately show the appropriate prompt. The published pre-fix files were verified to match local files, so this was a discoverability/default problem, not a missing deployment.

Follow-up: simplified every checkpoint to one focused question (two total per normal run: mid-run, then end after continuing). Removed the unclear “synchronized speed” question. Discussion now occupies a separate flex panel beside the visualization on wide screens and short landscape screens, or below it on narrower screens. It no longer overlays the simulation; the existing resize observer fits charts into the remaining space, and long teaching notes scroll inside the panel. DOM/timer checks confirm sequencing, pause preservation, and the sibling panel structure. Browser host still unavailable, so actual rendering is not verified.

Robot visibility fix (December 8): obsolete `.demo-body:has(#robot:not([hidden]))` layout rules in styles.css had greater specificity than the viewport rules in demo-layout.css. They switched the robot body to block flow and overrode the sidebar layout, clipping the visualization. Removed all obsolete robot body layout overrides; retained component appearance, moved robot legend hiding into the current layout stylesheet, explicitly constrained the workspace grid row, and made the robot fill its available flex space. A CSS cascade check reproduced the old block-vs-grid failure and then passed 72 checks across four modes and six screen sizes. Existing DOM, discussion, and robot interaction checks also pass. Browser host remains unavailable, so rendered geometry is still not verified. Both changed stylesheets have new cache versions.

Robot classroom redesign (December 8): default now shows all students on one obstacle grid with mixed A*/Dijkstra/Greedy assignments, adjustable per student before simulation. Separate subcell marks show independent frontiers/explored sets, dashed parent-chain candidate trails and solid found routes show each search. Numbered filled robots and hollow goals replace the old wheeled glyph. Persistent roster selects a student; Whole class / Focus student switches visibility without resetting. Focus view optionally labels g/h/priority on cells. Same-start-and-goal setting enables controlled comparisons; individual endpoints remain default. Prior all-three-per-student mode and side-by-side grids remain options. Discussion prompts explain independent frontiers and endpoint confounds. Current frontier size replaces peak size in the metric strip.

Research honesty: initially only video descriptions/source had been reviewed. When asked, explicitly admitted that. Then downloaded Sebastian Lague's E01 video and inspected sampled frames across it; did not watch full playback/audio. Saw bold walls, filled open/closed nodes, cost labels, and parent arrows. Original native canvas drawing was rendered and visually inspected separately; browser layout still unavailable. Temporary files may disappear across turns; durable class tests now live at tests/robot-class.cjs, with dependency instructions in deploy/README.md. Keep all scripts/styles cache versions in site/index.html current when shipping.
