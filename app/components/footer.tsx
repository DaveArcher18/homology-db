"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { feedbackHref, pagePath, sectionOf, spaceFromPath } from "@/lib/feedback";

export function ContactEmail() {
  const [address, setAddress] = useState("");
  useEffect(() => { setAddress(["davidmb2018", "gmail.com"].join("@")); }, []);
  const label = "davidmb2018 at gmail dot com";
  return address ? <a href={`mailto:${address}`}>{label}</a> : <span>{label}</span>;
}

export function Footer({ corpusSha256 }: { corpusSha256: string }) {
  const pathname = usePathname() ?? "/";
  const href = feedbackHref({ page: pagePath(pathname), space: spaceFromPath(pathname), section: sectionOf(pathname), corpusSha256 });
  return (
    <footer className="site-footer"><div className="wrap">
      <span><Link href={href}>Send feedback</Link> · <ContactEmail /> · <a href="https://github.com/DaveArcher18/homology-db">GitHub repository ↗</a></span>
      <span><Link href="/connect/">MCP</Link> · <Link href="/trust/">Trust</Link> · <Link href="/privacy/">Privacy</Link></span>
      <span>Data from <a href="https://github.com/wgabrielong/cohomology-tables">cohomology-tables ↗</a> (CC0-1.0); code MIT.</span>
    </div></footer>
  );
}
