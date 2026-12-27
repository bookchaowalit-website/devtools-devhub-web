import { test as bare, type Page } from "@playwright/test";
import { expect, open, ready, test } from "./fixtures";

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

const clip = (page: Page) => page.evaluate(() => navigator.clipboard.readText());
const answer = (body: unknown, status = 200) => ({
  status,
  contentType: "application/json",
  headers: { "access-control-allow-origin": "*" },
  body: JSON.stringify(body),
});
// Right after a client-side navigation on a phone the code blocks are briefly wider than the screen; wait for that to settle.
const settled = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(1);
const SEND = { name: "Send request" } as const;

test("the catalog lists four services, and each API page shows its tools and requests to copy", async ({
  page,
}) => {
  await open(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("MCP APIs");
  // 6 + 3 + 3 + 7 documented tools
  await expect(page.getByText("4 services with 19 documented tools")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(4);

  await page.getByRole("link", { name: "Portfolio API" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Portfolio API");
  await ready(page);
  await expect(
    page.getByRole("region", { name: "Portfolio API tools" }).locator("tbody tr"),
  ).toHaveCount(6);
  await expect(page.getByRole("cell", { name: "get_contact_info" })).toBeVisible();

  await page.getByRole("button", { name: "Copy List tools request" }).click();
  await expect(page.getByText("List tools request copied")).toBeAttached();
  const curl = await clip(page);
  expect(curl).toContain("curl -X POST https://bookchaowalit.com/api/mcp");
  expect(curl).toContain('"method": "tools/list"');

  await page
    .getByRole("navigation", { name: "More APIs" })
    .getByRole("link", { name: /Tech Blog API/ })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tech Blog API");
  await expect(
    page
      .getByRole("navigation", { name: "More APIs" })
      .getByRole("link", { name: /Portfolio API/ }),
  ).toBeVisible();
  await settled(page);
});

test("the quick start and the home page show copyable examples that match what is sent", async ({
  page,
}) => {
  await open(page, "/docs");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Quick start");
  await expect(page.getByRole("link", { name: "Tech Space API" })).toHaveAttribute(
    "href",
    "/apis/techspace",
  );
  await expect(page.getByRole("region", { name: "MCP methods" })).toContainText("tools/call");
  await page.getByRole("button", { name: "Copy JavaScript example" }).click();
  await expect(page.getByText("JavaScript example copied")).toBeAttached();
  expect(await clip(page)).toContain('fetch("https://techblog.bookchaowalit.com/api/mcp"');

  await page.getByRole("link", { name: "Catalog", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("MCP APIs");
  await ready(page);
  await page.getByRole("button", { name: "Copy Example response" }).click();
  await expect(page.getByText("Example response copied")).toBeAttached();
  expect(
    JSON.parse(await clip(page)).result.tools.map((tool: { name: string }) => tool.name),
  ).toEqual(["get_tech_posts", "search_tech_content", "get_tech_post"]);
  await settled(page);
});

test("Playground: sends the chosen method to the chosen service and shows the answer, with a copy", async ({
  page,
}) => {
  const sent: { url: string; body: { method: string; params: unknown } }[] = [];
  await page.route("https://techspace.bookchaowalit.com/api/mcp", (route) => {
    sent.push({ url: route.request().url(), body: route.request().postDataJSON() });
    return route.fulfill(
      answer({
        jsonrpc: "2.0",
        id: 1,
        result: { serverInfo: { name: "techspace", version: "9.9" } },
      }),
    );
  });
  await open(page, "/playground");
  await expect(page.getByText("Nothing sent yet.")).toBeVisible();

  await page.getByLabel("API").selectOption({ label: "Tech Space API" });
  await page.getByLabel("Method").selectOption({ label: "Initialize" });
  await expect(
    page.getByRole("code").filter({ hasText: '"method": "initialize"' }).first(),
  ).toBeVisible();
  await expect(page.getByLabel("cURL command")).toContainText(
    "curl -X POST https://techspace.bookchaowalit.com/api/mcp",
  );

  // keyboard only: focus the button and press Enter
  await page.getByRole("button", SEND).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "HTTP 200" })).toBeVisible();
  await expect(page.getByLabel("Response body")).toContainText('"version": "9.9"');
  expect(sent).toHaveLength(1);
  expect(sent[0].body.method).toBe("initialize");
  expect(sent[0].body.params).toMatchObject({ protocolVersion: "2024-11-05" });

  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(page.getByText("Response copied")).toBeAttached();
  expect(JSON.parse(await clip(page)).result.serverInfo.name).toBe("techspace");

  await page.getByLabel("Method").selectOption({ label: "List tools" });
  await expect(page.getByText("Nothing sent yet.")).toBeVisible();
  await expect(page.getByLabel("Response body")).toHaveCount(0);
});

test("Playground: a slow answer for an old choice never replaces the page for the new choice", async ({
  page,
}) => {
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("https://bookchaowalit.com/api/mcp", async (route) => {
    await held;
    await route.fulfill(answer({ jsonrpc: "2.0", id: 1, result: { late: true } }));
  });
  await open(page, "/playground");
  await page.getByLabel("API").selectOption({ label: "Portfolio API" });
  await page.getByRole("button", SEND).click();
  await expect(page.getByRole("button", { name: "Sending…" })).toBeDisabled();
  await page.getByLabel("Method").selectOption({ label: "Initialize" });
  release();
  await expect(page.getByText("Nothing sent yet.")).toBeVisible();
  await expect(page.getByLabel("Response body")).toHaveCount(0);
});

// A 500 answer and an unreachable service make the browser log its own error, so these two skip the "no console error" check.
bare(
  "Playground: a JSON-RPC error and an HTTP error each get a plain explanation",
  async ({ page }) => {
    let reply = answer({
      jsonrpc: "2.0",
      id: 1,
      error: { code: -32601, message: "Method not found" },
    });
    await page.route("https://bookchaowalit.com/api/mcp", (route) => route.fulfill(reply));
    await open(page, "/playground");
    await page.getByRole("button", SEND).click();
    await expect(page.getByText("JSON-RPC error -32601: Method not found.")).toBeVisible();
    await expect(page.getByText("does not have this method")).toBeVisible();

    reply = answer("<html>bad gateway</html>", 502);
    await page.getByRole("button", SEND).click();
    await expect(page.getByText("HTTP error 502.")).toBeVisible();
    await expect(page.getByText("not a CORS or network problem")).toBeVisible();
    await expect(page.getByLabel("Response body")).toContainText("bad gateway");
  },
);

bare(
  "Playground: when the service cannot be reached the visitor is told why and what to try",
  async ({ page }) => {
    await page.route("https://artblog.bookchaowalit.com/api/mcp/", (route) =>
      route.abort("failed"),
    );
    await open(page, "/playground");
    await page.getByLabel("API").selectOption({ label: "Art Blog API" });
    await page.getByRole("button", SEND).click();
    await expect(page.getByRole("status").filter({ hasText: "The request failed" })).toContainText(
      "artblog.bookchaowalit.com",
    );
    await expect(page.getByRole("status").filter({ hasText: "The request failed" })).toContainText(
      "CORS",
    );
    await expect(page.getByRole("button", SEND)).toBeEnabled();
    await expect(page.getByLabel("cURL command")).toContainText(
      "curl -X POST https://artblog.bookchaowalit.com/api/mcp/",
    );
  },
);

test("security headers, a real 404 page for pages and APIs, health, sitemap and robots", async ({
  request,
}) => {
  const home = await request.get("/");
  expect(home.headers()).toMatchObject({
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
  });
  expect(home.headers()["content-security-policy"]).toContain("frame-ancestors 'self'");

  expect((await request.get("/api/health")).headers()["cache-control"]).toBe("no-store");
  expect((await (await request.get("/api/health")).json()).status).toBe("ok");
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const path of ["/docs", "/playground", "/apis/portfolio", "/apis/techspace"])
    expect(sitemap).toContain(path);
  expect((await request.get("/robots.txt")).status()).toBe(200);

  const missing = await request.get("/apis/no-such-api");
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain("Page not found");
  expect(await missing.text()).toContain('href="/"');
});
