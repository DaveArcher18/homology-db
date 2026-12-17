"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { feedbackHref, pagePath, sectionOf, spaceFromPath } from "@/lib/feedback";
export function Footer({ corpusSha256 }: { corpusSha256: string }) {
  const pathname = usePathname() ?? "/";
  const href = feedbackHref({ page: pagePath(pathname), space: spaceFromPath(pathname), section: sectionOf(pathname), corpusSha256 });
  return (
    <footer className="site-footer"><div className="wrap">
      <span><Link href={href}>Send feedback</Link> · <a href="mailto:davidmb2018@gmail.com">davidmb2018@gmail.com</a> · <a href="https://github.com/DaveArcher18/homology-db">GitHub repository ↗</a></span>
      <span><Link href="/trust/">Trust</Link> · <Link href="/privacy/">Privacy</Link></span>
      <span>Data from Gabriel Ong’s <a href="https://github.com/wgabrielong/cohomology-tables">cohomology-tables ↗</a> (CC0-1.0); code MIT.</span>
    </div></footer>
  );
}
