import Link from "next/link";
import { corpusSha256 } from "@/lib/corpus";
import { pageMetadata } from "@/lib/metadata";
import { FeedbackForm } from "./feedback-form";

export const metadata = pageMetadata({
  title: "Feedback · Homology Atlas",
  path: "/feedback/",
  description: "Send a correction, request, review offer or general question about the Homology Atlas.",
});

export default function FeedbackPage() {
  return (
    <main className="wrap page">
      <p className="tag">Feedback</p>
      <h1>Send feedback</h1>
      <p className="lede">
        Use this form to correct a value or provenance, request a space or
        feature, offer to review or contribute, or ask a general question.
        Submissions are stored separately from the canonical atlas and do not
        change published data automatically.
      </p>
      <p className="small muted">
        Leave an email only if you want a reply. See{" "}
        <Link href="/privacy/">what the atlas records</Link> for storage and
        privacy.
      </p>
      <FeedbackForm corpusSha256={corpusSha256()} />
    </main>
  );
}
