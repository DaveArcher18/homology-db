"use client";

import { useState } from "react";

export function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard access can be blocked; the value stays selectable.
    }
  }

  return (
    <button type="button" className="btn-small connect-copy" onClick={copy}>
      {copied ? "Copied" : label}
    </button>
  );
}
