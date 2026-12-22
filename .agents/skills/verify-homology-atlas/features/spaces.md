# Spaces search

The spaces page lets a user search 212 spaces by name, id or alias and browse
the catalogue by group.

## Sub-features

- `spaces-search` filters spaces by name, id or alias.
- `spaces-result-link` opens a matching space page.
- `spaces-empty` distinguishes an unmatched search from no data.
- `spaces-groups` opens a family page from the browse-group cards.

## How to get to it (user POV)

- Use the `Spaces` tab or the home-page `Browse spaces` link.
- Type in the `Search spaces` field.
- Choose a result or a browse-group card.

## Driving it with browser

Preconditions:

- Static server is running and `doctor` passes at the base URL.
- Open `/spaces/`.

- **Search by id.** Type `torus` into the search field. Run `await tab.fill('input[aria-label="Search spaces"]', 'torus')` and `await tab.waitForSelector('a[href="/spaces/torus-2/"]')`. The result list includes `torus-2`.
- **Open result.** Choose the torus result. Run `await tab.click('a[href="/spaces/torus-2/"]')` and `await tab.waitForText("Invariants")`. The space page opens.
- **Empty state.** Return to `/spaces/`, search for `zzzz-no-such-space`, and check the result. Run `await tab.goto("http://127.0.0.1:8793/spaces/")`, `await tab.fill('input[aria-label="Search spaces"]', 'zzzz-no-such-space')`, and `await tab.waitForText("Nothing matches that search.")`.
- **Browse group.** Reload `/spaces/` and choose the first browse-group card. Run `await tab.goto("http://127.0.0.1:8793/spaces/")`, `await tab.click('.card-grid a')`, and `await tab.waitForText("All spaces")`. The family page lists its spaces.
- **Proof.** Capture the populated search result. Run `await tab.goto("http://127.0.0.1:8793/spaces/")`, fill `torus`, and capture `await tab.screenshot({ path: ".wrangler/verification/<run-id>/spaces.png", fullPage: true })`.

## Gotchas

- The default `/spaces/` view shows browse groups until you search; it does not render the full 212-row table.
- Search is client-side and case-insensitive over name, id and aliases; it does not search invariant values.
- A result click changes the route; re-open `/spaces/` before testing another query.
