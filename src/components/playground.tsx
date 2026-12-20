"use client";

import { useRef, useState } from "react";
import { Prose, ReaderHead } from "@/components/reader-shell";
import { DevhubFrame } from "@/components/devhub-frame";
import { curlFor } from "@/components/devhub-views";
import { METHODS, requestBody, type ApiEntry } from "@/lib/api-catalog";

export { METHODS, requestBody };

type Result = { state: "idle" } | { state: "loading" } | { state: "done"; status: number; body: string; problem: string | null } | { state: "failed"; message: string };

/**
 * Says why no answer came back. fetch rejects with a TypeError when the browser could not reach the
 * service or was not allowed to read its answer (CORS); the browser does not say which of the two.
 */
export function explainFailure(error: unknown, url: string): string {
  const message = error instanceof Error ? error.message : "Unknown error";
  if (error instanceof TypeError) {
    return `The request failed: ${message}. The browser could not reach ${new URL(url).host}, or was not allowed to read its answer. Most likely the service does not allow requests from this site (CORS); it may also be down, or you may be offline. Run the cURL command below: cURL ignores CORS, so if it gets an answer there, the service is up and the block is in the browser: CORS is the likely cause, though a browser extension or network filter can block the request too.`;
  }
  return `The request failed: ${message}. This is not the usual network or CORS failure. Send the request again; if it keeps failing, run the cURL command below to see the raw answer.`;
}

const JSON_RPC_HINTS: Record<number, string> = {
  [-32700]: "The service could not parse the request body as JSON.",
  [-32600]: "The service did not accept the body as a JSON-RPC 2.0 request.",
  [-32601]: "The service does not have this method. Try another method, or check the API's page for what it supports.",
  [-32602]: "The method exists, but the service did not accept its params.",
  [-32603]: "The service failed while handling the request. That is a fault on its side; try again later.",
};

function httpHint(status: number): string {
  if (status === 401) return "The service wants credentials that the Playground does not send.";
  if (status === 403) return "The service refused this request. It may need credentials or permissions that the Playground does not send, or it may block this caller.";
  if (status === 404) return "Nothing answers at this URL. The endpoint may have moved, or the catalog entry is out of date.";
  if (status === 405) return "The URL exists but does not take POST requests.";
  if (status === 429) return "The service is rate limiting requests. Wait a moment, then send again.";
  if (status >= 500) return "The service or its host failed. That is a fault on its side; try again later.";
  return "The service did not accept the request.";
}

/** Says what went wrong in an answer that did come back: a JSON-RPC error in the body, or an HTTP error status. Null when it is fine. */
export function explainResponse(status: number, text: string): string | null {
  let rpcError: unknown;
  try {
    const parsed = JSON.parse(text) as { jsonrpc?: unknown; error?: unknown } | null;
    // Only a JSON-RPC 2.0 envelope carries a JSON-RPC error; other APIs also answer {"error": {"code": 429}}, and those are judged by the HTTP status.
    if (parsed && typeof parsed === "object" && parsed.jsonrpc === "2.0") rpcError = parsed.error;
  } catch { /* not JSON: judge by the HTTP status */ }
  const code = rpcError && typeof rpcError === "object" ? (rpcError as { code?: unknown }).code : undefined;
  if (typeof code === "number" && Number.isInteger(code)) {
    const { message } = rpcError as { message?: unknown };
    const label = typeof message === "string" && message ? `${code}: ${message}` : String(code);
    const hint = JSON_RPC_HINTS[code] ?? "This code is defined by the service; its message says what it means.";
    return `JSON-RPC error ${label}. The request reached the service and it answered with an error. ${hint}`;
  }
  if (status < 200 || status >= 300) return `HTTP error ${status}. The request reached the server, so this is not a CORS or network problem. ${httpHint(status)}`;
  return null;
}

/** Sends a real JSON-RPC request from the browser to the chosen API and shows the raw answer. */
export function Playground({ catalog, send = fetch }: { catalog: ApiEntry[]; send?: typeof fetch }) {
  const [apiId, setApiId] = useState(catalog[0]?.id ?? "");
  const [methodName, setMethodName] = useState(METHODS[0].name);
  const [result, setResult] = useState<Result>({ state: "idle" });
  const [copied, setCopied] = useState<"" | "copied" | "failed">("");
  const api = catalog.find((entry) => entry.id === apiId) ?? catalog[0];
  const method = METHODS.find((entry) => entry.name === methodName) ?? METHODS[0];
  const body = requestBody(method);
  // The prompt line shows the path the request really goes to (the Art Blog route ends in a slash).
  const path = api ? new URL(api.url).pathname : "";
  // Each send, and each change of API or method, takes a new number; only the latest request may set the result.
  const requestSeq = useRef(0);
  const reset = () => { requestSeq.current += 1; setResult({ state: "idle" }); };

  const run = async () => {
    if (!api) return;
    const seq = ++requestSeq.current;
    const current = () => seq === requestSeq.current;
    setResult({ state: "loading" });
    setCopied("");
    let res: Response;
    try {
      res = await send(api.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    } catch (error) {
      if (!current()) return;
      setResult({ state: "failed", message: explainFailure(error, api.url) });
      return;
    }
    let text: string;
    try {
      text = await res.text();
    } catch (error) {
      // The answer had started to arrive, so the browser was allowed to read it: not CORS.
      if (!current()) return;
      setResult({ state: "failed", message: `The request failed: ${error instanceof Error ? error.message : "Unknown error"}. The service answered with HTTP ${res.status}, but the answer could not be read to the end, so this is not a CORS problem; the connection was most likely cut. Send the request again.` });
      return;
    }
    if (!current()) return;
    let pretty = text;
    try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch { /* not JSON: show it as sent */ }
    setResult({ state: "done", status: res.status, body: pretty, problem: explainResponse(res.status, text) });
  };

  const copy = async () => {
    if (result.state !== "done") return;
    try {
      await navigator.clipboard.writeText(result.body);
      setCopied("copied");
    } catch {
      setCopied("failed");
    }
  };

  return (
    <DevhubFrame current="playground">
      <ReaderHead eyebrow="Playground" title="Call an API from your browser" lede="Pick a service and a method, then send. The request goes straight from this page to the service; nothing passes through DevHub." />
      {api ? (
        <>
          <form className="dh-form" onSubmit={(event) => { event.preventDefault(); void run(); }}>
            <p className="dh-palette-bar" aria-hidden="true"><span>POST {path}</span></p>
            <label className="dh-field">
              <span>API</span>
              <select value={api.id} onChange={(event) => { setApiId(event.target.value); reset(); }}>
                {catalog.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
              </select>
            </label>
            <label className="dh-field">
              <span>Method</span>
              <select value={method.name} onChange={(event) => { setMethodName(event.target.value); reset(); }}>
                {METHODS.map((entry) => <option key={entry.name} value={entry.name}>{entry.name}</option>)}
              </select>
            </label>
            <div className="dh-send">
              <button className="rs-button" type="submit" disabled={result.state === "loading"}>{result.state === "loading" ? "Sending…" : "Send request"}</button>
            </div>
          </form>

          <section aria-labelledby="request-title">
            <div className="rs-section-head"><h2 id="request-title">Request</h2></div>
            <Prose>
              <p>POST <code>{api.url}</code></p>
              <pre tabIndex={0} aria-label="Request body"><code>{JSON.stringify(body, null, 2)}</code></pre>
            </Prose>
          </section>

          <section aria-labelledby="response-title">
            <div className="rs-section-head"><h2 id="response-title">Response</h2></div>
            <div role="status">
              <p className="dh-status">
                {result.state === "idle" ? "Nothing sent yet. Press Send request to call the API." : null}
                {result.state === "loading" ? "Waiting for the API…" : null}
                {result.state === "done" ? `HTTP ${result.status}` : null}
                {result.state === "failed" ? result.message : null}
              </p>
              {result.state === "done" && result.problem ? <p className="dh-status dh-problem">{result.problem}</p> : null}
            </div>
            {result.state === "done" ? (
              <Prose>
                <div className="rs-code">
                  <pre tabIndex={0} aria-label="Response body"><code>{result.body}</code></pre>
                  <button type="button" className="rs-copy" onClick={copy} data-state={copied === "failed" ? "failed" : undefined}>{copied === "copied" ? "Copied" : "Copy"}</button>
                  <span role="status" className="rs-sr">{copied === "copied" ? "Response copied" : copied === "failed" ? "Copy failed" : ""}</span>
                </div>
              </Prose>
            ) : null}
          </section>

          <section aria-labelledby="curl-title">
            <div className="rs-section-head"><h2 id="curl-title">Same request with cURL</h2></div>
            <Prose>
              <pre tabIndex={0} aria-label="cURL command"><code>{curlFor(api.url, body)}</code></pre>
            </Prose>
          </section>
        </>
      ) : (
        <div className="rs-empty"><h2>No APIs to call</h2><p>The catalog is empty, so there is nothing to send a request to.</p></div>
      )}
    </DevhubFrame>
  );
}
