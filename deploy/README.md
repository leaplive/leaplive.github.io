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

The fourth tab compares Greedy best-first (`f = h`), Dijkstra / uniform-cost search (`f = g`), and A* (`f = g + h`). Its 20 × 15 grid uses four-direction movement, floor cost 1, rough-terrain cost 5, and impassable walls. Movement pays the cost of the destination cell; the start costs zero. Manhattan distance is consistent for this model. The search operates on a fully known static map with a point robot, without collision avoidance between students.

Each student receives a reproducible start/goal pair, shared by all three strategies. Select one student to inspect their three searches, or toggle the class exploration heatmap. The default view shows one large grid with strategy buttons that switch views without restarting the simulation. An optional side-by-side view shows all three grids on wide screens and stacks them on small screens. The robot has a wheeled glyph, the start a dashed ring, and the goal a flag. Terrain patterns, a color key, a high-contrast route, and separate metric tiles clarify the visualization. Hover or tap a cell for the student name, `g`, `h`, priority, and predecessor. The heatmap also lists students who expanded that cell. Arrow keys select cells and Enter applies the selected tool; details appear in the text readout.

Choose open floor, a wall with a distant gap, an expensive shortcut, or an unreachable goal. Before simulating, edit walls/terrain or move the focused student's endpoints. Endpoints are kept walkable. Reset clears searches while retaining map edits; choosing a preset restores the map and endpoints. Changing the count preserves reproducible student tasks. Pause/resume, single-step, speed, and focus controls support inspecting the search. Each robot stays at its start during planning, then follows its completed route. Cost, route length, expansion operations, and peak distinct frontier size appear separately; animation time is not a runtime benchmark.

The default Student 1 task illustrates the difference: Greedy follows a 17-step route costing 57, while Dijkstra and A* find a 23-step detour costing 23. No general claim is made that A* expands fewer states on every map. Equal-priority entries use insertion order; neighbors are considered right, down, left, up. The engine tracks best-known path costs, accepts cheaper paths, reopens improved states, ignores stale heap entries, and tests the goal on removal from the frontier. Search and rendering are separate files.

Research and design were completed before implementation, using [AIMA's fourth-edition chapter outline](https://aima.cs.berkeley.edu/contents.html), [official best-first pseudocode (Figure 3.7)](https://aima.cs.berkeley.edu/algorithms.pdf), and [Red Blob Games' grid-search explanation](https://www.redblobgames.com/pathfinding/a-star/introduction.html). The scope deliberately distinguishes Greedy best-first from the general best-first framework that also includes Dijkstra and A*. Video inspiration considered included [Computerphile's A* explanation](https://www.youtube.com/watch?v=ySN5Wnu88nE) and [Sebastian Lague's A* introduction](https://www.youtube.com/watch?v=-L-WgKMFuhE); only indexed descriptions were reviewed, not full playback.

The robot demo is currently browser-only. It has no corresponding starter-lab backend experiment, so the live experiment link stays hidden on this tab even when `labUrl` is configured.

The dependency-free Node tests check weighted detours, route validity, unreachable and coincident endpoints, goal-test timing, and 200 seeded weighted maps against an independent shortest-path implementation. DOM integration checks also covered all class sizes, all algorithms, pause/step, map editing, cell attribution, and cancellation on reset/tab changes with canvas drawing mocked. Browser rendering remains to be visually verified because the browser host was unavailable during implementation.

## Branding asset

`site/assets/leap-logo.jpg` is an unchanged copy of the image published as the [LEAP GitHub organization](https://github.com/leaplive) avatar, retrieved from `https://avatars.githubusercontent.com/u/270190200?v=4`. It is used in the header, footer, and browser icon. The original file is a 302 × 302 JPEG; no redraw, cropping, or color changes were applied.

## Guided classroom discussion

`site/discussion.js` supplies optional mid-run and end-of-run questions for BFS, DFS, gradient descent, Monte Carlo, and robot planning. The Discussion questions checkbox defaults on. Enabling it during or after a run immediately opens the appropriate question. Ask now allows instructor-controlled timing; each checkpoint presents one focused question with a hidden teaching note. The discussion panel reserves space beside the visualization (below it on narrow screens), so it does not cover the simulation. No answers are collected, scored, or sent to a server. This is a shared classroom discussion, not individual assessment.

Checkpoints use simulation state, not wall-clock delays: graph search after four visits per student on average, gradient descent once a path reaches 30 steps, Monte Carlo after 40% of samples, and robot search when any search has expanded 12 states. A run that finishes before its midpoint goes directly to the reflection question. Each checkpoint fires at most once per run; manual questions can be reopened. Pausing freezes all students. Robot discussion pause is separate from its manual pause state. Reset, mode/option changes, or disabling discussion dismiss the prompt; Escape or Continue also dismisses it. A manually paused robot remains manually paused after discussion.

Temporary jsdom checks covered the enabled default, mid/end prompts in all four modes, DFS-specific questions, state preservation while paused, hidden notes, manual prompting, disabling, reset/tab cancellation, and Escape. Visual rendering remains unverified because the browser host was unavailable.
