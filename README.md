# Zixing Lei — Personal Research Website

A static research website hosted with GitHub Pages. The homepage focuses on robot use agents, foundation models, and reinforcement learning (RL).

## Local preview

Run a static server from the repository root:

```bash
python3 -m http.server 8000
```

Then open `http://127.0.0.1:8000/`.

## Structure

- `index.html` — homepage content and publication metadata
- `assets/site.css` — responsive visual design
- `assets/site.js` — publication tag filtering, section counts, archive expansion, and detail dialogs
- `.github/workflows/pages.yml` — GitHub Pages deployment
- Legacy `publication/`, `post/`, and `talk/` pages are retained for backward-compatible links.

## Updating publications

Add or edit an `<article class="agentic-paper">` block in the appropriate section of `index.html`: **Papers** (`#agentic-publications`) for research papers, including preprints, or **Technical Reports** (`#agentic-technical-reports`) for the Qwen model suite and Bohrium + SciMaster system reports. Use a comma-separated `data-agentic-tags` value containing the applicable research directions:

- `Robot Use Agents`
- `Foundation Models`
- `RL`

The publication filters also include `Autonomous Driving`, `General Digital Agents`, and `Other work`. Keep the visible tag elements in sync with `data-agentic-tags` so filtering and labels agree.

Keep entries in newest-first order, with the six latest papers in `.agentic-latest-grid` and older papers in the archive. Update the initial section and archive counts when adding entries; filters calculate their own counts within each section.

Last checked against [Google Scholar](https://scholar.google.com/citations?user=4r3VI9EAAAAJ&hl=en&sortby=pubdate&pagesize=100) on **2026-10-20**: 18 papers and 5 technical reports. The latest additions are NavGPT-3 ([2610.10787](https://arxiv.org/abs/2610.10787)), IronMan ([2610.07961](https://arxiv.org/abs/2610.07961)), and RSI-Master ([2609.35561](https://arxiv.org/abs/2609.35561)); their metadata and summaries were checked against arXiv. Duplicate Scholar entries for EmboCoach-Bench / From Digital to Physical (same arXiv ID) and Qwen-VLA are represented once each.

## Deployment

Pushing to `main` triggers the GitHub Pages workflow. The repository’s Pages source must be set to **GitHub Actions** in GitHub settings.
