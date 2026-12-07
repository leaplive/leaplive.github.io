# leaplive.github.io

Public demo website for **LEAP — Live Experiments for Active Pedagogy**.

The site is plain HTML, CSS, and JavaScript in `site/`. It includes working browser previews of breadth-first/depth-first graph search, gradient descent on the starter lab’s two-basin objective, and Monte Carlo π estimation with a convergence chart, an experiment gallery, and setup instructions. The previews do not call a LEAP server or record student data.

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

The local repository uses branch `main` and remote `https://github.com/leaplive/leaplive.github.io.git`.

1. Authenticate Git with an account allowed to push to the repository.
2. Push `main`: `git push -u origin main`.
3. In the repository's **Settings → Pages**, choose **GitHub Actions** as the source.
4. Run the **Deploy website** workflow from the Actions tab if the initial push occurred before Pages was enabled.

The workflow uploads only `site/`, not deployment instructions or repository metadata. No `CNAME` file is needed for the default `github.io` address.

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

```sh
node --check site/app.js
node --check site/config.js
```

In a browser, check both traversal strategies, the gradient’s local and global basins and all learning rates, reset during a run, switching experiments during a run, per-student Monte Carlo samples and class convergence, keyboard tabs, experiment cards, copying commands, and narrow-screen layout. Configure a real `labUrl` to verify remote dashboards once the backend is available.

The website’s starter-lab quickstart omits `leap init`: the cloned lab already contains its metadata and experiments, and `leap run` prepares dependencies and prompts for missing admin credentials in an interactive terminal. Creating a new lab from an empty directory still requires initialization.

## Simulated classrooms

Every preview uses the shared student-count selector (1, 5, 10, 25, or 50) and a “Simulate N students” button. Each click starts a fresh class simulation. Graph search varies valid neighbor orders and pacing, with colored student markers and aggregate node-visit shading. Gradient descent shows one colored path per student, with fresh random initial positions across [−35, 35]² by default (or within a selected local area); the metric is the class mean objective. Monte Carlo takes the selected number of points per student and displays individual and pooled estimates. Per-student progress appears beneath the plot. These are browser simulations, not real students or backend traffic.

Hover or tap graph markers, GD trajectory points, Monte Carlo samples, or convergence-chart samples to see the simulated student name. Nearby overlapping activity groups names in one tooltip. Monte Carlo points retain their originating student; a spatial index keeps point inspection efficient for large classes. Random GD starts are independent, so the basin counts can vary between simulations.
