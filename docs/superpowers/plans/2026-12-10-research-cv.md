# Research CV Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish a distinctive, source backed research CV for Naresh Yandrapalli on his GitHub Pages domain.

**Architecture:** A dependency free static site replaces the template's visible pages in the existing `nyandrapalli.github.io` repository. HTML carries semantic content, one stylesheet owns layout and print styles, and a small script enhances navigation only.

**Tech Stack:** HTML, CSS, SVG, JavaScript, GitHub Pages

**Spec:** `docs/superpowers/specs/2026-12-10-research-cv-design.md`

## Global Constraints

- Leave `yandrapallilab.org` untouched.
- Use verified biography, publications, affiliation, and contact details only.
- Do not imply an independent lab already exists.
- Make the CV useful without JavaScript and in print.
- Respect reduced motion and keyboard use.

## Review Focus

- On a narrow viewport, text and navigation remain readable without horizontal scrolling.
- With JavaScript disabled, core navigation and publication links work.
- With reduced motion enabled, decorative animation stops.
- Print output includes the CV substance and excludes decorative controls.
- All external publication, profile, and email links point to the intended destinations.

---

### Task 1: Source backed content

**Files:** Create `content-sources.md`; create `index.html`; create `publications.html`.

**Interfaces:** The pages share section IDs and CSS classes defined in Task 2. External links use absolute HTTPS URLs; the contact link uses the correct `mailto:` address.

- [ ] Record sources for claims and selected publications in `content-sources.md`.
- [ ] Write the semantic CV homepage and a curated publications page, with the scholarly profile as the path to the full bibliography.
- [ ] Check every publication title and DOI against its source and search generated pages for template placeholders.
- [ ] Commit the content and source notes.

### Task 2: Custom visual system

**Files:** Create `assets/site.css`, `assets/site.js`, `assets/membrane.svg`, and `.nojekyll`; modify `index.html` and `publications.html` to connect them.

**Interfaces:** The script enhances only the mobile menu and reading progress; the site remains navigable when it does not run.

- [ ] Implement the approved visual direction with semantic navigation, responsive sections, focus states, and a clearly decorative membrane illustration.
- [ ] Add reduced motion and print styles; keep body text at least 16px.
- [ ] Verify desktop and mobile layouts, keyboard navigation, reduced motion, and print in a browser.
- [ ] Commit the visual system.

### Task 3: Publish and verify

**Files:** Replace template `README.md`; remove unused public template content and assets only after the new site is complete.

**Interfaces:** GitHub Pages serves the root `index.html` from the default branch.

- [ ] Run content and local browser checks, including all Review Focus conditions.
- [ ] Commit and push the verified changes to the existing repository.
- [ ] Enable GitHub Pages from the default branch and verify the live URL and key links.
