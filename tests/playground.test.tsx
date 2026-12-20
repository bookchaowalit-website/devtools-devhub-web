// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { explainFailure, explainResponse, Playground } from "@/components/playground";
import { API_CATALOG } from "@/lib/api-catalog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
const status = () => host.querySelector(".dh-status")?.textContent;
const problem = () => host.querySelector(".dh-problem")?.textContent;
const submit =async () => { await act(async () => { host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); }); };
function choose(select: HTMLSelectElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
function mount(send: typeof fetch, catalog = API_CATALOG) {
  act(() => root.render(<Playground catalog={catalog} send={send} />));
}

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("playground", () => {
  it("sends the JSON-RPC body to the chosen API and shows the pretty response", async () => {
    const send = vi.fn(async () => new Response('{"jsonrpc":"2.0","id":1,"result":{}}', { status: 200 }));
    mount(send as unknown as typeof fetch);
    const [api, method] = [...host.querySelectorAll("select")];
    choose(api, "techblog");
    choose(method, "Initialize");
    await submit();
    expect(send).toHaveBeenCalledWith("https://techblog.bookchaowalit.com/api/mcp", expect.objectContaining({ method: "POST" }));
    const body = JSON.parse((send.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body.method).toBe("initialize");
    expect(status()).toBe("HTTP 200");
    expect(host.querySelector('[aria-label="Response body"]')?.textContent).toContain('"jsonrpc": "2.0"');
  });

  it("shows a non-JSON body as it came back", async () => {
    mount((async () => new Response("Bad gateway", { status: 502 })) as unknown as typeof fetch);
    await submit();
    expect(status()).toBe("HTTP 502");
    expect(host.querySelector('[aria-label="Response body"]')?.textContent).toBe("Bad gateway");
  });

  it("explains a blocked or failed request instead of failing silently", async () => {
    mount((async () => { throw new TypeError("Failed to fetch"); }) as unknown as typeof fetch);
    await submit();
    expect(status()).toContain("The request failed: Failed to fetch");
    expect(status()).toContain("CORS");
  });

  it("explains a TypeError from fetch as a likely CORS or network block, names the host and points at cURL", async () => {
    mount((async () => { throw new TypeError("Failed to fetch"); }) as unknown as typeof fetch);
    choose(host.querySelectorAll("select")[0], "techblog");
    await submit();
    expect(status()).toContain("could not reach techblog.bookchaowalit.com");
    expect(status()).toContain("does not allow requests from this site (CORS)");
    expect(status()).toContain("cURL ignores CORS");
    expect(status()).toContain("CORS is the likely cause, though a browser extension or network filter can block the request too");
    expect(problem()).toBeUndefined();
  });

  it("does not blame CORS for a failure that is not a TypeError", async () => {
    mount((async () => { throw new DOMException("The operation was aborted.", "AbortError"); }) as unknown as typeof fetch);
    await submit();
    expect(status()).toContain("The request failed: The operation was aborted.");
    expect(status()).toContain("not the usual network or CORS failure");
  });

  it("explains an HTTP error as an answer from the server, not a CORS problem", async () => {
    mount((async () => new Response("Bad gateway", { status: 502 })) as unknown as typeof fetch);
    await submit();
    expect(status()).toBe("HTTP 502");
    expect(problem()).toContain("HTTP error 502");
    expect(problem()).toContain("not a CORS or network problem");
    expect(problem()).toContain("fault on its side");
  });

  it("explains a JSON-RPC error that came back with HTTP 200", async () => {
    mount((async () => new Response('{"jsonrpc":"2.0","id":1,"error":{"code":-32601,"message":"Method not found"}}', { status: 200 })) as unknown as typeof fetch);
    await submit();
    expect(status()).toBe("HTTP 200");
    expect(problem()).toContain("JSON-RPC error -32601: Method not found");
    expect(problem()).toContain("does not have this method");
    expect(host.querySelector('[aria-label="Response body"]')?.textContent).toContain('"code": -32601');
  });

  it("shows no problem text for a successful answer", async () => {
    mount((async () => new Response('{"jsonrpc":"2.0","id":1,"result":{}}', { status: 200 })) as unknown as typeof fetch);
    await submit();
    expect(problem()).toBeUndefined();
  });

  it("copies the response and says so", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mount((async () => new Response("{}", { status: 200 })) as unknown as typeof fetch);
    await submit();
    await act(async () => { host.querySelector<HTMLButtonElement>(".rs-copy")!.click(); });
    expect(writeText).toHaveBeenCalledWith("{}");
    expect(host.querySelector(".rs-copy")?.textContent).toBe("Copied");
  });

  it("reports a failed copy", async () => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => { throw new Error("denied"); } }, configurable: true });
    mount((async () => new Response("{}", { status: 200 })) as unknown as typeof fetch);
    await submit();
    await act(async () => { host.querySelector<HTMLButtonElement>(".rs-copy")!.click(); });
    expect(host.querySelector(".rs-copy")?.getAttribute("data-state")).toBe("failed");
  });

  it("shows an empty state when there is nothing to call", () => {
    mount(vi.fn() as unknown as typeof fetch, []);
    expect(host.textContent).toContain("No APIs to call");
  });
});

describe("playground error explanations", () => {
  it("gives each HTTP error class its own guidance", () => {
    expect(explainResponse(401, "")).toContain("wants credentials");
    expect(explainResponse(403, "")).toContain("refused this request");
    expect(explainResponse(404, "Not found")).toContain("Nothing answers at this URL");
    expect(explainResponse(405, "")).toContain("does not take POST");
    expect(explainResponse(429, "")).toContain("rate limiting");
    expect(explainResponse(400, "{}")).toContain("did not accept the request");
    expect(explainResponse(204, "")).toBeNull();
  });

  it("prefers the JSON-RPC error in the body over the HTTP status, and copes with odd error objects", () => {
    expect(explainResponse(400, '{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}}')).toContain("JSON-RPC error -32700: Parse error");
    expect(explainResponse(200, '{"jsonrpc":"2.0","id":1,"error":{"code":-32001,"message":"Rate limited"}}')).toContain("defined by the service");
    expect(explainResponse(200, '{"jsonrpc":"2.0","id":1,"error":{"code":-32000}}')).toContain("JSON-RPC error -32000. The request reached the service");
    expect(explainResponse(200, '{"error":{}}')).toBeNull();
    expect(explainResponse(200, "null")).toBeNull();
    expect(explainResponse(200, '{"error":"text"}')).toBeNull();
  });

  it("judges an error object that is not JSON-RPC by the HTTP status", () => {
    expect(explainResponse(401, '{"error":{"message":"Unauthorized"}}')).toContain("HTTP error 401");
    expect(explainResponse(429, '{"error":{"code":"rate_limited","message":"Slow down"}}')).toContain("rate limiting");
    // An integer code alone does not make it JSON-RPC: without the 2.0 envelope the HTTP status decides.
    const limited = explainResponse(429, '{"error":{"code":429,"message":"Too many requests"}}');
    expect(limited).toContain("HTTP error 429");
    expect(limited).toContain("rate limiting");
    expect(limited).not.toContain("JSON-RPC");
    expect(explainResponse(200, '{"error":{"code":429,"message":"Too many requests"}}')).toBeNull();
  });

  it("does not blame CORS when the answer arrived but its body could not be read", async () => {
    const broken = { status: 200, text: async () => { throw new TypeError("network error"); } };
    mount((async () => broken) as unknown as typeof fetch);
    await submit();
    expect(status()).toContain("The request failed: network error.");
    expect(status()).toContain("answered with HTTP 200");
    expect(status()).toContain("not a CORS problem");
  });

  it("drops a body-read failure of a request that is no longer the latest", async () => {
    let fail!: (e: unknown) => void;
    const broken = { status: 200, text: () => new Promise<string>((_, reject) => { fail = reject; }) };
    mount((async () => broken) as unknown as typeof fetch);
    await submit();
    choose(host.querySelectorAll("select")[0], "techblog");
    await act(async () => { fail("cut"); });
    expect(status()).toContain("Nothing sent yet");
  });

  it("explains a thrown value that is not an Error", () => {
    expect(explainFailure("boom", "https://example.com/api/mcp")).toContain("The request failed: Unknown error.");
  });
});

describe("playground races", () => {
  it("an older answer that arrives late does not overwrite the latest request", async () => {
    const pending: Array<(r: Response) => void> = [];
    const send = vi.fn(() => new Promise<Response>((resolve) => { pending.push(resolve); }));
    mount(send as unknown as typeof fetch);
    const [api] = [...host.querySelectorAll("select")];
    await submit();
    choose(api, "techblog");
    await submit();
    expect(send).toHaveBeenCalledTimes(2);
    await act(async () => { pending[1](new Response('{"second":true}', { status: 201 })); });
    expect(status()).toBe("HTTP 201");
    await act(async () => { pending[0](new Response('{"first":true}', { status: 500 })); });
    expect(status()).toBe("HTTP 201");
    expect(host.querySelector('[aria-label="Response body"]')?.textContent).toContain('"second": true');
  });

  it("an answer for a request made before the API changed is dropped", async () => {
    let resolve!: (r: Response) => void;
    mount((() => new Promise<Response>((r) => { resolve = r; })) as unknown as typeof fetch);
    await submit();
    choose(host.querySelectorAll("select")[0], "techblog");
    await act(async () => { resolve(new Response("{}", { status: 200 })); });
    expect(status()).toContain("Nothing sent yet");
  });

  it("shows the path of the chosen API in the prompt line, trailing slash included", () => {
    mount(vi.fn() as unknown as typeof fetch);
    const bar = () => host.querySelector(".dh-palette-bar")?.textContent;
    choose(host.querySelectorAll("select")[0], "techblog");
    expect(bar()).toBe("POST /api/mcp");
    choose(host.querySelectorAll("select")[0], "artblog");
    expect(bar()).toBe("POST /api/mcp/");
  });
});
