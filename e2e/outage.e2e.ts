import { expect, open, test } from "./fixtures";

// A 500 answer and an unreachable service make the browser log its own error: these tests excuse those, nothing else.
test.use({ outage: true });

const answer = (body: unknown, status = 200) => ({
  status,
  contentType: "application/json",
  headers: { "access-control-allow-origin": "*" },
  body: JSON.stringify(body),
});
const SEND = { name: "Send request" } as const;

// A 500 answer and an unreachable service make the browser log its own error, so these two skip the "no console error" check.
test("Playground: a JSON-RPC error and an HTTP error each get a plain explanation", async ({
  page,
}) => {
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
});

test("Playground: when the service cannot be reached the visitor is told why and what to try", async ({
  page,
}) => {
  await page.route("https://artblog.bookchaowalit.com/api/mcp/", (route) => route.abort("failed"));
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
});
