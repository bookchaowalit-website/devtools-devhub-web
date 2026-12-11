"use client";

import { useState } from "react";

/** A code block with a Copy button, on the Reader shell's own classes. The copied text is exactly what is shown. */
export function CopyCode({ label, children }: { label: string; children: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(children);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <div className="rs-code">
      <pre tabIndex={0} aria-label={label}><code>{children}</code></pre>
      <button type="button" className="rs-copy" aria-label={`Copy ${label}`} onClick={copy} data-state={state === "failed" ? "failed" : undefined}>
        {state === "copied" ? "Copied" : "Copy"}
      </button>
      <span role="status" className="rs-sr">{state === "copied" ? `${label} copied` : state === "failed" ? "Copy failed" : ""}</span>
    </div>
  );
}
