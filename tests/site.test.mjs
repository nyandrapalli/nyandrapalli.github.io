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
  assert.match(html, /id="research"/i);
  assert.match(html, /id="experience"/i);
  assert.doesNotMatch(html, /Your Name|GitHub University|Red Brick University|email@email\.com/i);
});

test('selected publications have real DOI destinations', async () => {
  const html = await file('publications.html');
  const dois = [...html.matchAll(/href="https:\/\/doi\.org\/([^"]+)"/g)];
  assert.ok(dois.length >= 6, `Expected at least six DOI links, found ${dois.length}`);
  assert.ok(dois.some(([, doi]) => doi === '10.1038/s41467-026-68997-x'));
  assert.ok(dois.some(([, doi]) => doi === '10.1016/j.tibtech.2025.03.009'));
  assert.doesNotMatch(html, /Paper Title Number|Journal 1|academicpages\.github\.io/i);
});

test('visual treatment has accessible motion and print fallbacks', async () => {
  const css = await file('assets/site.css');
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /@media print/);
  assert.match(css, /:focus-visible/);
});
