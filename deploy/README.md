# Maintaining the LEAP demo website

These notes are for maintainers of `leaplive.github.io`. Visitors use the demos directly in their browser and do not need these setup or deployment steps. This repository is the public website for the existing LEAP platform, not a separate server product.

Run the commands below from the repository root. The standard publishing target is GitHub Pages, using `.github/workflows/pages.yml`. Its artifact contains the root redirect (`index.html`), `.nojekyll`, and the `site/` directory. Visitors arriving at `/` automatically go to `/site/`. In the repository's **Settings → Pages**, select **GitHub Actions** for this workflow. The root redirect also works when publishing directly from `main / (root)`.

The current demos simulate student activity in the visitor's browser. A shared demo backed by the original LEAP runtime on Google Cloud is a separate, unfinished deployment step. The existing Dockerfile is only an optional way for maintainers to serve these static files elsewhere.

## Preview locally

```sh
python3 -m http.server 8080 --directory site --bind 127.0.0.1
```

Open http://localhost:8080. No package installation or build is needed. Google Fonts is optional; system fonts are used when unavailable.

## Connect the live lab

Set `labUrl` in `site/config.js` to the public HTTPS URL of the LEAP server on Google Cloud. This enables an “Open live experiment” link for the selected preview. The three experiment cards open their browser visualizations. Without JavaScript, the cards fall back to the corresponding source directories.

The browser previews always run locally. Full experiments open on the LEAP host, keeping its login, registration, and same-origin API behavior intact. No cross-origin admin cookies or CORS configuration is needed for these links.

## Hosting and the GitHub address

`https://leaplive.github.io` is an organization GitHub Pages address. GitHub controls its DNS; it cannot be pointed at Google Cloud as if it were a purchased domain. Use:

- **GitHub Pages:** this public website at `https://leaplive.github.io`.
- **Google Cloud:** the running Python LEAP lab at its own HTTPS address, linked through `site/config.js`.

If the entire website must run on Google Cloud, deploy it using the container below and use the Cloud service address or a custom domain you own. A GitHub Pages landing page can still link visitors there.

Reference: [GitHub Pages documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages).

## Publish to GitHub Pages

The local repository uses branch `main` and remote `git@github.com:leaplive/leaplive.github.io.git`.

1. Authenticate Git with an account allowed to push to the repository.
2. Push `main`: `git push -u origin main`.
3. In the repository's **Settings → Pages**, choose **GitHub Actions** as the source.
4. Run the **Deploy website** workflow from the Actions tab if the initial push occurred before Pages was enabled.

The workflow stages only the root redirect, `.nojekyll`, and `site/` in its artifact, excluding deployment instructions and repository metadata. No `CNAME` file is needed for the default `github.io` address.

## Host this static site on Google Cloud instead

`Dockerfile` serves only `site/`, with nginx listening on port 8080. It is compatible with Cloud Run:

```sh
gcloud run deploy leap-demo-site \
  --source . \
  --project YOUR_PROJECT_ID \
  --region YOUR_REGION \
  --port 8080 \
  --allow-unauthenticated
```

Replace the project and region explicitly. The command builds and deploys the static website; it does **not** deploy the LEAP Python backend. Cloud APIs, billing, and deployment permissions must be configured in that project.

## Hosting the LEAP backend

The current LEAP runtime uses per-experiment DuckDB files and process-local state. For a persistent classroom demo, a single Google Compute Engine VM with persistent disk and one LEAP server process fits that model. Install LEAP and the starter lab, configure a strong admin password and a stable session secret, and put the server behind HTTPS. Registration settings must match the intended public-demo experience.

Do not assume a normal Cloud Run container preserves those databases: its writable filesystem is ephemeral, and separate instances have separate local state. A disposable Cloud Run backend needs an explicitly designed reset/storage policy. This repository does not provision cloud resources or change the existing LEAP repositories.

Reference: [Cloud Run container filesystem contract](https://docs.cloud.google.com/run/docs/container-contract#file_system).

## Verification

The playground is the first section and fills the viewport below the compact header. `site/demo-layout.css` overrides the editorial layout for this workspace; `site/demo-layout.js` uses ResizeObserver to fit the actual SVG/canvas dimensions. Keep aspect ratios intact for hover/tap mapping. On screens <=760px wide or <=560px tall, settings become a drawer; class activity appears in an on-demand panel. Check portrait and landscape, opening panels, all demo tabs, and the single/comparison robot views. The remaining editorial content is below the workspace.

```sh
node --check site/app.js
node --check site/config.js
node --check site/robot-search.js
node --check site/robot-demo.js
node --check site/demo-layout.js
node --check site/discussion.js
node --test tests/robot-search.cjs
```

In a browser, check both traversal strategies, the gradient’s local and global basins and all learning rates, reset during a run, switching experiments during a run, per-student Monte Carlo samples and class convergence, keyboard tabs, experiment cards, copying commands, and narrow-screen layout. Configure a real `labUrl` to verify remote dashboards once the backend is available.

The website’s starter-lab quickstart omits `leap init`: the cloned lab already contains its metadata and experiments, and `leap run` prepares dependencies and prompts for missing admin credentials in an interactive terminal. Creating a new lab from an empty directory still requires initialization.

## Simulated classrooms

Every preview uses the shared student-count selector (1, 5, 10, 25, or 50) and a “Simulate N students” button. Each click starts a fresh class simulation. Graph search varies valid neighbor orders and pacing, with colored student markers and aggregate node-visit shading. Gradient descent shows one colored path per student, with fresh random initial positions across [−35, 35]² by default (or within a selected local area); the metric is the class mean objective. Monte Carlo takes the selected number of points per student and displays individual and pooled estimates. Per-student progress appears beneath the plot. These are browser simulations, not real students or backend traffic.

Hover or tap graph markers, GD trajectory points, Monte Carlo samples, or convergence-chart samples to see the simulated student name. Nearby overlapping activity groups names in one tooltip. Monte Carlo points retain their originating student; a spatial index keeps point inspection efficient for large classes. Random GD starts are independent, so the basin counts can vary between simulations.

## Robot path planning

The fourth tab shows a whole class searching one 20 × 15 obstacle grid. The default assigns A*, Dijkstra, and Greedy best-first in rotation. Each student owns an independent search object, frontier, explored set, parent links, and route. Select a student and change their algorithm before starting. Alternatively, choose one algorithm for everyone or let every student compare all three. The latter retains optional side-by-side algorithm grids.

Whole class is the default view. Color and number identify a student; small separate marks within each cell keep overlapping frontiers visible. Faint fills show explored states, outlined marks show frontier states, dashed lines follow the current parent chain, and solid lines show completed routes. Numbered filled markers represent robots, hollow ones their goals. Robots wait at the start while planning, then drive their route; expansion order is never drawn as a driven path. The frontier left at search termination remains visible, dimmed. Colors repeat beyond ten students, with numbers, cell ownership on hover, and Focus student retaining identity.

The persistent student key selects whose statistics and algorithm settings are shown. Focus student isolates that search without restarting the class. In focus view, optional cell labels show g and h at the top and the strategy's priority below. Hover/tap reports owners of a cell plus the selected student's g/h/priority/parent. Pause, single-step, speed, map editing, keyboard inspection, reset, and discussion checkpoints remain available. The metric strip shows the selected student's cost, route length, expanded count, and current frontier size.

The default obstacle course adds several walls and passages. Other presets include the weighted shortcut, open floor, wall with a distant gap, and unreachable goal. Students receive reproducible individual endpoints, or choose **Same start and goal** for a controlled algorithm comparison. Comparing route costs across different endpoint pairs does not isolate algorithm quality. Robots navigate independently without collision avoidance.

The engine still follows [AIMA's best-first framework](https://aima.cs.berkeley.edu/algorithms.pdf): goal testing on removal, best known path costs, stale-entry filtering, and reopening improved states. Four-direction motion pays the destination cell's cost (floor 1, rough terrain 5). Manhattan distance is consistent here. Greedy prioritizes h, Dijkstra g, A* g + h. The weighted Student 1 task yields Greedy cost 57 in 17 steps versus optimal cost 23 in 23 steps. Ties use insertion order; neighbors are right, down, left, up. A* is not claimed to expand fewer states on every map.

Visual research included [Red Blob's frontier and path diagrams](https://www.redblobgames.com/pathfinding/a-star/introduction.html) and actual sampled frames from [Sebastian Lague's A* explanation](https://www.youtube.com/watch?v=-L-WgKMFuhE). The frames were inspected across the video; full playback/audio was not reviewed. The reference's obstacle grid, open/closed states, and cell costs informed an original canvas implementation. No video frames or reference code are shipped with the site.

`tests/robot-search.cjs` checks the engine against an independent oracle on 200 seeded maps. `tests/robot-class.cjs` checks mixed assignment, independent state, focus, pause/step, all class sizes, same-task cost comparison, unreachable goals, hover ownership, discussion, and tab cancellation. Test dependencies can live outside this static site:

```sh
npm install --prefix /tmp/leap-check jsdom @napi-rs/canvas
NODE_PATH=/tmp/leap-check/node_modules node tests/robot-class.cjs
# Optional: run the real canvas drawing and export sample images.
NODE_PATH=/tmp/leap-check/node_modules LEAP_RENDER_OUTPUT=/tmp/leap-grid-previews node tests/robot-class.cjs
```

Native canvas samples of the class and focused views were visually inspected. Browser layout remains unverified because the browser host is unavailable. This experiment is still browser-only, with no starter-lab backend experiment; its live-lab link stays hidden.

## Branding asset

`site/assets/leap-logo.jpg` is an unchanged copy of the image published as the [LEAP GitHub organization](https://github.com/leaplive) avatar, retrieved from `https://avatars.githubusercontent.com/u/270190200?v=4`. It is used in the header, footer, and browser icon. The original file is a 302 × 302 JPEG; no redraw, cropping, or color changes were applied.

## Guided classroom discussion

`site/discussion.js` supplies optional mid-run and end-of-run questions for BFS, DFS, gradient descent, Monte Carlo, and robot planning. The Discussion questions checkbox defaults on. Enabling it during or after a run immediately opens the appropriate question. Ask now allows instructor-controlled timing; each checkpoint presents one focused question with a hidden teaching note. The discussion panel reserves space beside the visualization (below it on narrow screens), so it does not cover the simulation. No answers are collected, scored, or sent to a server. This is a shared classroom discussion, not individual assessment.

Checkpoints use simulation state, not wall-clock delays: graph search after four visits per student on average, gradient descent once a path reaches 30 steps, Monte Carlo after 40% of samples, and robot search when any search has expanded 12 states. A run that finishes before its midpoint goes directly to the reflection question. Each checkpoint fires at most once per run; manual questions can be reopened. Pausing freezes all students. Robot discussion pause is separate from its manual pause state. Reset, mode/option changes, or disabling discussion dismiss the prompt; Escape or Continue also dismisses it. A manually paused robot remains manually paused after discussion.

Temporary jsdom checks covered the enabled default, mid/end prompts in all four modes, DFS-specific questions, state preservation while paused, hidden notes, manual prompting, disabling, reset/tab cancellation, and Escape. Visual rendering remains unverified because the browser host was unavailable.
