# LEAP — interactive demos

The public demo website for **LEAP (Live Experiments for Active Pedagogy)**.

**Website address: [leaplive.github.io](https://leaplive.github.io/)**

Open the website, choose an experiment, select a class size, and click **Simulate N students**. The demos run in your browser—no installation, account, or server setup is required.

The page opens directly into the demo workspace, sized to the device's viewport. Settings collapse into a drawer on small or short displays; student activity opens on demand. Information about LEAP and classroom setup follows below the demos.

- **Graph search:** compare breadth-first and depth-first exploration.
- **Gradient descent:** follow students from different starting points into local and global minima.
- **Monte Carlo:** estimate π with individual and whole-class convergence plots.
- **Robot path planning:** watch students use a mix of A*, Dijkstra, and Greedy, each with a visible frontier and trail. Inspect one student or compare the whole class on editable grids.

Hover or tap the visualizations to identify simulated students.

For instructor-led discovery, **Discussion questions** are enabled by default. A question pauses the run at a useful checkpoint, and a second question invites reflection when it finishes. Use **Ask now** to bring up a question yourself. Teaching notes stay hidden until revealed; **Continue simulation** resumes the activity. Uncheck Discussion questions for an uninterrupted run.

## How this relates to LEAP

This repository contains LEAP's public website and interactive demonstrations. The demos currently simulate classroom activity in the browser.

The [original LEAP platform](https://github.com/leaplive/LEAP2) runs real classroom experiments: instructors provide Python functions, students call them from their own code, and LEAP records their activity for shared dashboards. Instructors who want to use LEAP in their teaching can follow its [getting-started guide](https://github.com/leaplive/LEAP2#readme) and explore the [starter experiments](https://github.com/leaplive/starterlab).

Installing LEAP is optional for website visitors. A shared public demo connected to a LEAP server on Google Cloud has not yet been deployed.

## Website maintenance

Site source lives in `site/`. The root `index.html` automatically redirects visitors to `site/`. GitHub Actions publishes the redirect and website together. See the [maintainer notes](deploy/README.md) for publishing, local development, and implementation details.
