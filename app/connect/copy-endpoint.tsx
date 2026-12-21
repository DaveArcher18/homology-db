"use client";

import { useState } from "react";

export function CopyEndpoint({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard access can be blocked; the endpoint stays selectable.
    }
  }

  return (
    <div className="connect-endpoint-row">
      <code className="connect-url">{value}</code>
      <button type="button" className="btn-small" onClick={copy}>
        {copied ? "Copied" : "Copy endpoint"}
      </button>
    </div>
  );
}
