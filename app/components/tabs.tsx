"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Home", match: (path: string) => path === "/" },
  { href: "/spaces/", label: "Spaces", match: (path: string) => path.startsWith("/spaces") },
  { href: "/query/", label: "Query", match: (path: string) => path.startsWith("/query") },
  { href: "/theorems/", label: "Theorems", match: (path: string) => path.startsWith("/theorems") },
  { href: "/connect/", label: "MCP", match: (path: string) => path.startsWith("/connect") },
  { href: "/trust/", label: "Trust", match: (path: string) => path.startsWith("/trust") || path.startsWith("/about") },
];

export function Tabs() {
  const pathname = usePathname() ?? "/";
  return (
    <nav className="tabs" aria-label="Sections">
      <div className="wrap">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.match(pathname) ? "page" : undefined}
          >
            {tab.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
