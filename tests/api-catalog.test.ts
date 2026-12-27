import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  API_CATALOG,
  EXAMPLE_TOOLS_LIST_RESPONSE,
  allUrlsHttps,
  catalogIds,
  exampleRequest,
} from "../src/lib/api-catalog.ts";

describe("devhub api catalog", () => {
  it("includes the core showcase APIs", () => {
    const ids = catalogIds();
    for (const id of ["portfolio", "techblog", "artblog", "techspace"]) {
      assert.ok(ids.includes(id), `missing ${id}`);
    }
  });

  it("keeps only https MCP endpoints", () => {
    assert.equal(allUrlsHttps(), true);
    assert.ok(API_CATALOG.every((entry) => entry.endpoints > 0));
  });
});

// The tool names each API documents, in catalog order. A change to a catalog entry must change this list too.
const EXPECTED_TOOLS: Record<string, string[]> = {
  portfolio: ["get_projects", "get_skills", "get_blog_posts", "get_blog_post", "get_github_repos", "get_contact_info"],
  techblog: ["get_tech_posts", "search_tech_content", "get_tech_post"],
  artblog: ["get_art_posts", "search_art_content", "get_art_post"],
  techspace: ["roll_dice", "list_stacks", "get_stack", "search_stacks", "site_summary", "page_summary", "render_stack_markdown"],
};

describe("tool names per API", () => {
  it("has an expected tool list for every catalog id, and no others", () => {
    assert.deepEqual(catalogIds().sort(), Object.keys(EXPECTED_TOOLS).sort());
  });

  for (const [id, expected] of Object.entries(EXPECTED_TOOLS)) {
    it(`lists the expected tools for ${id}`, () => {
      const api = API_CATALOG.find(entry => entry.id === id);
      assert.ok(api, `missing ${id}`);
      assert.deepEqual(api.tools.map(tool => tool.name), expected);
    });
  }

  it("matches the Tech Blog example response copied from its handler", () => {
    assert.deepEqual(EXAMPLE_TOOLS_LIST_RESPONSE.result.tools.map(tool => tool.name), EXPECTED_TOOLS.techblog);
  });
});

describe("documented tools", () => {
  it("lists the six portfolio handlers by their actual names", () => {
    const portfolio = API_CATALOG.find(entry => entry.id === "portfolio")!;
    assert.deepEqual(portfolio.tools.map(tool => tool.name), ["get_projects", "get_skills", "get_blog_posts", "get_blog_post", "get_github_repos", "get_contact_info"]);
  });

  it("keeps endpoint counts derived from the shared detail data", () => {
    for (const api of API_CATALOG) {
      assert.equal(api.endpoints, api.tools.length);
      assert.equal(new Set(api.tools.map(tool => tool.name)).size, api.tools.length);
      assert.ok(api.tools.every(tool => tool.description && tool.method));
    }
  });

  it("lists the seven current TechSpace tools", () => {
    assert.deepEqual(API_CATALOG.find(api => api.id === "techspace")!.tools.map(tool => tool.name), ["roll_dice", "list_stacks", "get_stack", "search_stacks", "site_summary", "page_summary", "render_stack_markdown"]);
  });
});


it("uses the catalog method in examples for protocol methods and tool calls", () => {
  assert.deepEqual(exampleRequest(API_CATALOG.find(api => api.id === "portfolio")!), { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_projects", arguments: {} } });
  const listing = { ...API_CATALOG[0], tools: [{ name: "servers/list", description: "List servers", method: "servers/list" }] };
  assert.deepEqual(exampleRequest(listing), { jsonrpc: "2.0", id: 1, method: "servers/list" });
});

it("provides schema-valid arguments for TechSpace's first roll_dice operation", () => {
  const request = exampleRequest(API_CATALOG.find(api => api.id === "techspace")!);
  assert.equal(request.method, "tools/call");
  assert.equal(request.params?.name, "roll_dice");
  assert.deepEqual(request.params?.arguments, { sides: 6 });
  const sides = (request.params?.arguments as { sides?: number })?.sides;
  assert.ok(Number.isInteger(sides) && sides! >= 2, "roll_dice requires integer sides >= 2");
});
