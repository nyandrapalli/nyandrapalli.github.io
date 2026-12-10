# Naresh Yandrapalli · Research CV

A custom research CV for group leader opportunities and collaborations in synthetic biology, microfluidics, and membrane biophysics.

## Edit the site

- `index.html` contains the research overview, selected work, experience, and contact details.
- `publications.html` contains the curated publication list.
- `assets/site.css` contains the visual system and print styles.
- `content-sources.md` records where factual claims and paper metadata came from.

This is a static site hosted with GitHub Pages through `.github/workflows/pages.yml`. No build step or external dependency is required. For a local preview, run `python -m http.server 8765` and visit `http://localhost:8765/`.

Run the site checks with `node --test tests/site.test.mjs` and check `assets/site.js` with `node --check assets/site.js`.

The [previous personal site](https://www.yandrapallilab.org/) is separate and has not been changed.
