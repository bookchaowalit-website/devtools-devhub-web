import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HomePage from "@/app/page";
import DocsPage from "@/app/docs/page";
import { API_CATALOG, EXAMPLE_API_ID, EXAMPLE_TOOLS_LIST_RESPONSE } from "@/lib/api-catalog";

describe("example response", () => {
  it("lists the same tools as the Tech Blog catalog entry, in the same order", () => {
    const api = API_CATALOG.find((entry) => entry.id === EXAMPLE_API_ID);
    expect(api).toBeDefined();
    expect(EXAMPLE_TOOLS_LIST_RESPONSE.result.tools.map((tool) => tool.name)).toEqual(api!.tools.map((tool) => tool.name));
  });
  it("answers the example request id with a JSON-RPC 2.0 envelope", () => {
    const printed = JSON.parse(JSON.stringify(EXAMPLE_TOOLS_LIST_RESPONSE));
    expect(printed.jsonrpc).toBe("2.0");
    expect(printed.id).toBe(1);
    expect(printed.result.tools.length).toBeGreaterThan(0);
  });
});

describe("home examples and cards", () => {
  const html = renderToString(<HomePage />).replace(/&quot;/g, '"');
  it("shows the example response under the request, each with a Copy button", () => {
    expect(html).toContain("Example response");
    expect(html).toContain('"name": "get_tech_posts"');
    expect(html.match(/class="rs-copy"/g)).toHaveLength(2);
  });
  it("gives every card a visible link text", () => {
    expect(html.match(/View tools/g)).toHaveLength(API_CATALOG.length);
  });
  it("shows no live status dot, because DevHub has no service health source", () => {
    expect(html).not.toMatch(/status-dot|dh-status|aria-label="[^"]*status/i);
  });
});

describe("docs examples", () => {
  it("copies the example response after the cURL example, not a portfolio tool", () => {
    const html = renderToString(<DocsPage />).replace(/&quot;/g, '"');
    expect(html).toContain('"name": "search_tech_content"');
    expect(html).not.toContain("get_projects");
    expect(html.match(/class="rs-copy"/g)!.length).toBeGreaterThanOrEqual(4);
  });
});
