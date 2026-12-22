# Home and discovery

The home page lets a newcomer understand what the atlas contains, choose a
space entry point, or discover the structured query without using the top tabs.

## Sub-features

- `home-query-entry` exposes `/query/` from the home content.
- `home-browse-entry` exposes `/spaces/` from the home content.
- `home-examples` opens a listed example space.
- `home-footer-mcp` keeps the MCP link in the footer, not the top navigation.

## How to get to it (user POV)

- Open `/` in a browser.
- Choose `Browse spaces` or `Query by invariants` in the main content.
- Choose one of the example chips.
- Use the footer `MCP` link or the top navigation tabs.

## Driving it with browser

Preconditions:

- Static server is running and `doctor` passes at the base URL.
- Open a desktop-width tab on `/`.

- **Home content.** Open the page. Run `const tab = await browser.open({ name: "verify-home", url: "http://127.0.0.1:8793/", app: "own", viewport: { width: 1280, height: 900 } })`. The heading reads `Homology Atlas` and the main content contains links named `Browse spaces` and `Query by invariants`.
- **Query entrance.** Choose `Query by invariants`. Run `await tab.click('a[href="/query/"]')` then `await tab.waitForText("Find spaces")`. The browser URL ends in `/query/` and the query page heading is visible.
- **Browse entrance.** Open `/` again and choose `Browse spaces`. Run `await tab.goto("http://127.0.0.1:8793/")`, `await tab.click('a[href="/spaces/"]')`, and `await tab.waitForText("Browse groups")`. The browser URL ends in `/spaces/`.
- **Examples.** Return home and choose `T²`. Run `await tab.goto("http://127.0.0.1:8793/")`, `await tab.click('a[href="/spaces/torus-2/"]')`, and `await tab.waitForText("Invariants")`. The space page opens.
- **Footer-only MCP.** On `/`, inspect the top and footer. Run `await tab.evaluate(() => ({ tabs: [...document.querySelectorAll('.tabs a')].map((a) => a.textContent.trim()), footer: [...document.querySelectorAll('footer a')].map((a) => a.getAttribute('href')) }))`. `MCP` is absent from the tabs and `/connect/` is present in the footer.
- **Proof.** Capture the home page after the query and browse links are visible. Run `await tab.screenshot({ path: ".wrangler/verification/<run-id>/home.png", fullPage: true })` and `await tab.extract()`. Both identify the query entry and the atlas.

## Gotchas

- The home page deliberately keeps MCP in the footer only; do not expect an MCP tab or a home MCP card without an owner navigation decision.
- The example chips are spaces, not query examples. The query entry is the explicit `Query by invariants` button.
- `tab.goto` is allowed only on the local verification URL, not on a borrowed user tab.
