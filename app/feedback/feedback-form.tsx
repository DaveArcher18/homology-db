"use client";
import { useEffect, useState, type FormEvent } from "react";
import { INTENTS, validIntent, type Intent } from "@/lib/feedback";

type Ctx = { page: string; space: string; section: string; slot: string; context: string; corpus: string };
type Status = "idle" | "sending" | "success" | "error";

export function FeedbackForm({ corpusSha256 }: { corpusSha256: string }) {
  const [ctx, setCtx] = useState<Ctx>({ page: "/feedback/", space: "", section: "", slot: "", context: "", corpus: corpusSha256 });
  const [intent, setIntent] = useState<Intent>("correction");
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<Status>("idle");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const get = (key: string, max = 300) => (params.get(key) ?? "").slice(0, max);
    setCtx({
      page: get("page") || "/feedback/",
      space: get("space", 200),
      section: get("section", 100),
      slot: get("slot", 200),
      context: get("context", 100),
      corpus: get("corpus_sha256", 64) || corpusSha256,
    });
    const chosen = validIntent(params.get("intent"));
    if (chosen) setIntent(chosen);
  }, [corpusSha256]);

  const hasPageContext = ctx.page !== "/feedback/" || Boolean(ctx.space || ctx.section || ctx.slot || ctx.context);
  const contextLine = [
    ...(ctx.page !== "/feedback/" ? [`Page: ${ctx.page}`] : []),
    ...(ctx.space ? [`Space: ${ctx.space}`] : []),
    ...(ctx.section ? [`Section: ${ctx.section}`] : []),
    ...(ctx.slot ? [`Slot: ${ctx.slot}`] : []),
    ...(ctx.context ? [`Context: ${ctx.context}`] : []),
    ...(ctx.corpus ? [`Corpus hash: ${ctx.corpus.slice(0, 12)}…`] : []),
  ].join(" · ");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    const payload: Record<string, unknown> = { kind: "structured", intent, message, page: ctx.page, website };
    if (name.trim()) payload.name = name.trim();
    if (email.trim()) payload.email = email.trim();
    if (ctx.space) payload.space_id = ctx.space;
    if (ctx.slot) payload.slot = ctx.slot;
    if (ctx.context) payload.context = ctx.context;
    try {
      const response = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!response.ok) throw new Error("send failed");
      setStatus("success");
      setMessage("");
    } catch {
      setStatus("error");
    }
  }

  return (
    <>
      <form className="feedback-form" onSubmit={submit}>
        <label htmlFor="intent">Intent <select id="intent" name="intent" value={intent} onChange={(e) => setIntent(e.target.value as Intent)}>{INTENTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label htmlFor="message">Message <textarea id="message" name="message" required maxLength={4000} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
        <label htmlFor="name">Name (optional) <input id="name" name="name" maxLength={200} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label htmlFor="email">Email (optional, for a reply) <input id="email" name="email" type="email" maxLength={254} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <input className="honeypot" id="website" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} />
        <div><button className="button" type="submit" disabled={status === "sending"}>{status === "sending" ? "Sending…" : "Send feedback"}</button></div>
        {status === "success" ? <p className="feedback-status feedback-ok" role="status">Sent. Thank you.</p> : null}
        {status === "error" ? <p className="feedback-status feedback-error" role="alert">The feedback could not be sent. Try again.</p> : null}
      </form>
      {hasPageContext ? (
        <details className="feedback-context">
          <summary>Attached context</summary>
          <p className="small muted">{contextLine}</p>
        </details>
      ) : null}
    </>
  );
}
