import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { Tabs } from "./components/tabs";
import { ThemeToggle } from "./components/theme-toggle";
import { Footer } from "./components/footer";
import { corpusSha256 } from "@/lib/corpus";
import { OG_IMAGE, SITE_DESCRIPTION } from "@/lib/metadata";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  openGraph: { type: "website", url: SITE_URL, siteName: SITE_NAME, title: SITE_NAME, description: SITE_DESCRIPTION, images: [OG_IMAGE] },
  twitter: { card: "summary_large_image", title: SITE_NAME, description: SITE_DESCRIPTION, images: [OG_IMAGE.url] },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/favicon.ico", sizes: "any" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

const themeScript = `try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}catch(e){}`;
const CF_TOKEN = "ffacc4aa490a4384b82b56e03a20cb63";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <header className="site-header">
          <div className="wrap">
            <Link className="brand" href="/">
              <span className="brand-mark">
                H<sup>∗</sup>
              </span>
              <span>
                <span className="brand-title">Homology Atlas</span>
                <span className="brand-sub">Spaces and their invariants</span>
              </span>
            </Link>
            <div className="header-tools">
              <a href="https://github.com/DaveArcher18/homology-db/issues/new" aria-label="Request a space">
                Request<span className="header-request-tail"> a space</span> ↗
              </a>
              <ThemeToggle />
            </div>
          </div>
        </header>

        <Tabs />
        {children}

        <Footer corpusSha256={corpusSha256()} />
        <script
          type="module"
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon={JSON.stringify({ token: CF_TOKEN })}
        />
      </body>
    </html>
  );
}
