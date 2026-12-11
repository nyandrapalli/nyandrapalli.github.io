import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const file = async (name) => {
  try {
    return await readFile(new URL(name, root), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return '';
    throw error;
  }
};

test('homepage offers a usable research CV and correct contact route', async () => {
  const html = await file('index.html');
  assert.match(html, /<h1[\s>]/i);
  assert.match(html, /href="mailto:naresh\.yandrapalli@uni-saarland\.de"/i);
  assert.match(html, /href="https:\/\/orcid\.org\/0000-0002-1516-6674"/i);
  assert.match(html, /href="publications\.html"/i);
  assert.match(html, /href="cv\.html"/i);
  assert.match(html, /id="research"/i);
  assert.match(html, /id="experience"/i);
  assert.match(html, /id="art-science"/i);
  assert.match(html, /Real-world application possibilities/i);
  assert.match(html, /10\.3390\/pharmaceutics18050527/i);
  assert.match(html, /10\.3390\/pharmaceutics16060707/i);
  assert.match(html, /player\.vimeo\.com\/video\/386217586/i);
  assert.match(html, /youtube\.com\/embed\/dX0aPW22ZoQ/i);
  assert.doesNotMatch(html, /Your Name|GitHub University|Red Brick University|email@email\.com/i);
  assert.doesNotMatch(html, /\u2014/);
});

test('selected publications have real DOI destinations', async () => {
  const html = await file('publications.html');
  const dois = [...html.matchAll(/href="https:\/\/doi\.org\/([^"]+)"/g)];
  assert.ok(dois.length >= 13, `Expected at least thirteen DOI links, found ${dois.length}`);
  assert.ok(dois.some(([, doi]) => doi === '10.1038/s41467-026-68997-x'));
  assert.ok(dois.some(([, doi]) => doi === '10.1016/j.tibtech.2025.03.009'));
  assert.ok(dois.some(([, doi]) => doi === '10.3390/pharmaceutics18050527'));
  assert.ok(dois.some(([, doi]) => doi === '10.3390/pharmaceutics16060707'));
  assert.ok(dois.some(([, doi]) => doi === '10.1039/C8LC01275J'));
  assert.doesNotMatch(html, /Paper Title Number|Journal 1|academicpages\.github\.io/i);
  assert.doesNotMatch(html, /\u2014/);
});

test('dedicated CV page includes core sections and print support', async () => {
  const html = await file('cv.html');
  assert.match(html, /<h1[\s>]/i);
  assert.match(html, /id="positions"/i);
  assert.match(html, /id="competencies"/i);
  assert.match(html, /id="education"/i);
  assert.match(html, /id="distinctions"/i);
  assert.match(html, /id="talks"/i);
  assert.match(html, /data-print-cv/i);
  assert.doesNotMatch(html, /\u2014/);
});

test('visual treatment has accessible motion and print fallbacks', async () => {
  const css = await file('assets/site.css');
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /@media print/);
  assert.match(css, /:focus-visible/);
});

test('SEO crawler files and custom domain CNAME exist', async () => {
  const cname = (await file('CNAME')).trim();
  const robots = await file('robots.txt');
  const sitemap = await file('sitemap.xml');
  const artRedirect = await file('art-science/index.html');
  assert.equal(cname, 'www.yandrapallilab.org');
  assert.match(robots, /Sitemap:\s*https:\/\/www\.yandrapallilab\.org\/sitemap\.xml/i);
  assert.match(sitemap, /https:\/\/www\.yandrapallilab\.org\/cv\.html/i);
  assert.match(artRedirect, /#art-science/);
});
