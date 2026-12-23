"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { pagePath, thumbAriaLabel, thumbKey } from "@/lib/feedback";
const CLIENT_KEY = "feedback_client_id";
function clientId(): string {
  try {
    let id = localStorage.getItem(CLIENT_KEY);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(CLIENT_KEY, id); }
    return id;
  } catch { return crypto.randomUUID(); }
}
const ICON = <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" /></svg>;
export function Thumbs({ slot, context = "", spaceId, label }: { slot: string; context?: string; spaceId?: string; label: string }) {
  const page = pagePath(usePathname() ?? "/"), key = thumbKey(page, slot, context);
  const [vote, setVote] = useState<"up" | "down" | null>(null);
  useEffect(() => { try { const saved = localStorage.getItem(key); setVote(saved === "up" || saved === "down" ? saved : null); } catch {} }, [key]);
  function choose(next: "up" | "down") {
    const value = vote === next ? null : next;
    setVote(value);
    try { if (value) localStorage.setItem(key, value); else localStorage.removeItem(key); } catch {}
    const body: Record<string, unknown> = { kind: "thumb", client_id: clientId(), page, slot, context, vote: value };
    if (spaceId) body.space_id = spaceId;
    void fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {});
  }
  return (
    <span className="thumbs">
      {(["up", "down"] as const).map((dir) => {
        const ariaLabel = thumbAriaLabel(label, dir);
        return <button key={dir} type="button" className={`thumb-btn ${dir}`} data-active={vote === dir || undefined} aria-label={ariaLabel} title={ariaLabel} aria-pressed={vote === dir} onClick={() => choose(dir)}>{ICON}</button>;
      })}
    </span>
  );
}
