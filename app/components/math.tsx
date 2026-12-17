import { displayTex, presentationToHtml, texToHtml } from "@/lib/tex";

/** Renders TeX the way the old atlas did: unicode and <sup>/<sub>, no library. */
export function Math({
  tex,
  plain,
  className = "math",
}: {
  tex: string | null | undefined;
  plain?: string | null;
  className?: string;
}) {
  tex = displayTex(tex, plain);
  if (!tex) return <span className={className}>{plain ?? ""}</span>;
  return (
    <span
      className={className}
      role="math"
      aria-label={plain ?? undefined}
      dangerouslySetInnerHTML={{ __html: texToHtml(tex) }}
    />
  );
}

/** Typesets a plain corpus math string (class label, relation, ring presentation). */
export function MathHtml({
  text,
  plain,
  className = "math",
}: {
  text: string;
  plain?: string;
  className?: string;
}) {
  return (
    <span
      className={className}
      role="math"
      aria-label={plain ?? text}
      dangerouslySetInnerHTML={{ __html: presentationToHtml(text) }}
    />
  );
}
