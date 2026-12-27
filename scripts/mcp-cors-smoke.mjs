#!/usr/bin/env node
/**
 * Cross-origin smoke test of the live MCP endpoints in src/lib/api-catalog.ts, as the Playground calls them:
 * the preflight must allow a JSON POST from this origin, and a real tools/list POST must answer 2xx, readable, with tools.
 * Read-only. Usage: node scripts/mcp-cors-smoke.mjs
 */
import { readFileSync } from "node:fs";

const ORIGIN = process.env.SMOKE_ORIGIN ?? "https://devhub.bookchaowalit.com";
const EXPECTED = 4;
const TIMEOUT_MS = 15_000;

const source = readFileSync(new URL("../src/lib/api-catalog.ts", import.meta.url), "utf8");
const urls = [...source.matchAll(/^\s*url: "(https:\/\/[^"]+)",$/gm)].map((match) => match[1]);
if (urls.length !== EXPECTED) {
  console.error(`expected ${EXPECTED} endpoints in the catalog, found ${urls.length}`);
  process.exit(1);
}

const readable = (response) => ["*", ORIGIN].includes(response.headers.get("access-control-allow-origin"));

function allowsJson(response) {
  const headers = (response.headers.get("access-control-allow-headers") ?? "").toLowerCase().split(/\s*,\s*/);
  return headers.includes("content-type") || headers.includes("*");
}

/** The JSON-RPC answer, sent as JSON or as one server-sent event. */
function toolCount(text) {
  const data = text.match(/^data:\s*(.+)$/m)?.[1] ?? text;
  const answer = JSON.parse(data);
  const tools = answer.result?.tools ?? answer.tools;
  return !answer.error && Array.isArray(tools) ? tools.length : 0;
}

async function check(url) {
  const call = (init) => fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(TIMEOUT_MS) });
  try {
    const preflight = await call({
      method: "OPTIONS",
      headers: {
        Origin: ORIGIN,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
      },
    });
    const post = await call({
      method: "POST",
      headers: {
        Origin: ORIGIN,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    const tools = post.ok ? toolCount(await post.text()) : 0;
    const ok = preflight.ok && readable(preflight) && allowsJson(preflight) && post.ok && readable(post) && tools > 0;
    const allow = post.headers.get("access-control-allow-origin") ?? "none";
    return { ok, line: `OPTIONS ${preflight.status}, POST ${post.status}, allow-origin ${allow}, ${tools} tools` };
  } catch (error) {
    return { ok: false, line: String(error?.cause?.code ?? error?.name ?? error) };
  }
}

const results = await Promise.all(urls.map(async (url) => ({ url, ...(await check(url)) })));
for (const { ok, url, line } of results) console.log(`${ok ? "ok  " : "FAIL"} ${url}: ${line}`);
process.exit(results.every((result) => result.ok) ? 0 : 1);
