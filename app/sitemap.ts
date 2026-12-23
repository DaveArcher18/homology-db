import type { MetadataRoute } from "next";
import { manifest, spaceSlugs } from "@/lib/corpus";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPaths = ["/", "/spaces/", "/query/", "/theorems/", "/trust/", "/connect/", "/privacy/", "/feedback/"];
  return [
    ...staticPaths.map((path) => ({ url: `${SITE_URL}${path}` })),
    ...manifest().families.map((family) => ({ url: `${SITE_URL}/spaces/family/${family.id}/` })),
    ...spaceSlugs().map((slug) => ({ url: `${SITE_URL}/spaces/${slug}/` })),
  ];
}
