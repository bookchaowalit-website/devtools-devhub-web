// The catalog data, the pages it produces, their links and the sitemap of one running build agree.
import assert from "node:assert/strict";
import { test } from "node:test";
import { API_CATALOG } from "../../src/lib/api-catalog.ts";

const BASE = process.env.BASE_URL;
if (!BASE) throw new Error("Run these tests with `npm run test:server`.");
const SITE = "https://devhub.bookchaowalit.com";
const page = async (path) => {
  const response = await fetch(BASE + path);
  return { status: response.status, html: await response.text() };
};
/** Pages of this site that a page links to. */
const links = (html) => [...new Set([...html.matchAll(/<a [^>]*href="(\/[^"#?]*)"/g)].map((match) => match[1]))];
const detail = API_CATALOG.map((api) => `/apis/${api.id}`).sort();

test("the sitemap lists the three fixed pages and one page per catalog entry, and every one answers", async () => {
  const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
  const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].replace(SITE, ""));
  assert.deepEqual([...listed].sort(), ["/", "/docs", "/playground", ...detail].sort());
  const headings = [];
  for (const path of listed) {
    const { status, html } = await page(path);
    assert.equal(status, 200, path);
    headings.push(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]);
  }
  assert.ok(headings.every(Boolean), "every page has a heading");
  assert.equal(new Set(headings).size, listed.length, "and no two share one");
});

test("home and quick start link to every catalog entry, and no page links to a missing one", async () => {
  const seen = new Set();
  for (const path of ["/", "/docs", "/playground", ...detail]) {
    const found = links((await page(path)).html);
    for (const link of found) seen.add(link);
    if (path === "/" || path === "/docs") assert.deepEqual(found.filter((link) => link.startsWith("/apis/")).sort(), detail, path);
  }
  for (const link of seen) assert.equal((await page(link)).status, 200, link);
});

test("each API page shows the endpoint, the tool count and every tool of its catalog entry", async () => {
  for (const api of API_CATALOG) {
    const { html } = await page(`/apis/${api.id}`);
    assert.ok(html.includes(`>${api.name}</h1>`), api.id);
    assert.ok(html.includes(`<code>${api.url}</code>`), `${api.id}: endpoint`);
    for (const tool of api.tools) assert.ok(html.includes(`<td><code>${tool.name}</code></td>`), `${api.id}: ${tool.name}`);
    assert.equal(html.match(/<tbody>([\s\S]*?)<\/tbody>/)[1].split("<tr>").length - 1, api.tools.length, api.id);
  }
});
