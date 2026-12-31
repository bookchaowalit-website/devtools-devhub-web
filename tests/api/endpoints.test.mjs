// The site's own endpoints: /api/health, /sitemap.xml and /robots.txt.
import assert from "node:assert/strict";
import { test } from "node:test";

const BASE = process.env.BASE_URL;
if (!BASE) throw new Error("Run these tests with `npm run test:server`.");
const send = (path, init) => fetch(BASE + path, { redirect: "manual", ...init });

test("health: 200 JSON with the short commit id, never cached", async () => {
  const response = await send("/api/health?probe=1");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /^application\/json/);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { status: "ok", service: "devtools-devhub-web", commit: "0123456" });
});

test("health: HEAD answers, every writing method is 405", async () => {
  assert.equal((await send("/api/health", { method: "HEAD" })).status, 200);
  for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
    assert.equal((await send("/api/health", { method, body: "{}" })).status, 405, method);
  }
});

test("sitemap and robots: 200 with their content types", async () => {
  const sitemap = await send("/sitemap.xml");
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.headers.get("content-type"), /xml/);
  const robots = await send("/robots.txt");
  assert.equal(robots.status, 200);
  assert.match(robots.headers.get("content-type"), /^text\/plain/);
  assert.match(await robots.text(), /^Sitemap: https:\/\/devhub\.bookchaowalit\.com\/sitemap\.xml$/m);
});

test("an address that no route serves is 404", async () => {
  for (const path of ["/api", "/api/unknown", "/apis/no-such-api", "/apis/portfolio/extra"]) {
    assert.equal((await send(path)).status, 404, path);
  }
});
