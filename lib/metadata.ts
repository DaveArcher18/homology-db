import type { Metadata } from "next";
import { manifest } from "./corpus.ts";
import { SITE_NAME, SITE_URL } from "./site.ts";

const counts = manifest().counts;
export const SITE_DESCRIPTION = `A read-only reference for ${counts.spaces} spaces: homotopy groups, homology, cohomology, cup products and Steenrod operations.`;
export const OG_IMAGE = {
  url: `${SITE_URL}/og-image.png`,
  width: 1200,
  height: 630,
  alt: `${SITE_NAME} — spaces and their invariants`,
};

export function pageMetadata({ title, path, description = SITE_DESCRIPTION }: { title: string; path: string; description?: string }): Metadata {
  const url = `${SITE_URL}${path}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, siteName: SITE_NAME, title, description, images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE.url] },
  };
}
