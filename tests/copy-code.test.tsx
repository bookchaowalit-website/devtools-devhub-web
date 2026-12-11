// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CopyCode } from "@/components/copy-code";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;
const SHOWN = "curl -X POST https://example.test/api/mcp";
const button = () => host.querySelector<HTMLButtonElement>(".rs-copy")!;

function mount() {
  act(() => root.render(<CopyCode label="cURL example">{SHOWN}</CopyCode>));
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

describe("CopyCode", () => {
  it("shows the block focusable and labelled, with a Copy button", () => {
    mount();
    const pre = host.querySelector("pre")!;
    expect(pre.getAttribute("tabindex")).toBe("0");
    expect(pre.getAttribute("aria-label")).toBe("cURL example");
    expect(pre.textContent).toBe(SHOWN);
    expect(button().textContent).toBe("Copy");
    expect(button().getAttribute("aria-label")).toBe("Copy cURL example");
  });

  it("copies exactly the text shown and says so", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mount();
    await act(async () => { button().click(); });
    expect(writeText).toHaveBeenCalledWith(SHOWN);
    expect(button().textContent).toBe("Copied");
    expect(host.querySelector('[role="status"]')?.textContent).toBe("cURL example copied");
  });

  it("reports a failed copy", async () => {
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => { throw new Error("denied"); } }, configurable: true });
    mount();
    await act(async () => { button().click(); });
    expect(button().getAttribute("data-state")).toBe("failed");
    expect(host.querySelector('[role="status"]')?.textContent).toBe("Copy failed");
  });
});
