import { texToHtml } from "@/lib/tex";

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
