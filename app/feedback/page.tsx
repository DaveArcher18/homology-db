import { corpusSha256 } from "@/lib/corpus";
import { FeedbackForm } from "./feedback-form";
export const metadata = { title: "Feedback · Homology Atlas" };
export default function FeedbackPage() {
  return (
    <main className="wrap page">
      <p className="tag">Feedback</p>
      <h1>Send feedback</h1>
      <FeedbackForm corpusSha256={corpusSha256()} />
    </main>
  );
}
