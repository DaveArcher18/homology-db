# Query builder

The query page lets a user seed a structured query from examples, add
conditions across invariants, remove conditions and keep the query in the URL
once it runs.

## Sub-features

- `query-examples-first` places example queries before the editor cards.
- `query-add-example` adds all conditions from an example and enables `Run query`.
- `query-remove-condition` removes one condition from the list.
- `query-clear` clears conditions and returns to the empty state.
- `query-api-boundary` leaves execution to the Worker; the static verifier does not call production.

## How to get to it (user POV)

- Use the `Query` tab or the home-page `Query by invariants` link.
- Choose an example above the editors.
- Add or remove individual conditions and choose `Run query` in a Worker-backed instance.

## Driving it with browser

Preconditions:

- Static server is running and `doctor` passes at the base URL.
- Open `/query/`.

- **Examples first.** Open the page. Run `await tab.evaluate(() => { const examples = document.querySelector('.query-examples'); const editor = document.querySelector('.query-editor'); return examples.compareDocumentPosition(editor) & Node.DOCUMENT_POSITION_FOLLOWING; })`. The result is truthy.
- **Example conditions.** Choose `3- and 2-torsion in homology`. Run `await tab.click('aria/3- and 2-torsion in homology')` then `await tab.waitForText("Every condition must hold.")`. `#query-list li` has 2 items and the `Run query` button is enabled.
- **Remove condition.** Choose the remove control for one condition. Run `await tab.click('#query-list li button')` and count `#query-list li`; it has 1 item.
- **Clear all.** Choose `Clear all`. Run `await tab.click('aria/Clear all')` and `await tab.waitForText("No conditions yet.")`. The list is empty and `Run query` is disabled.
- **Proof.** Capture the empty state and the populated example state. Run `await tab.screenshot({ path: ".wrangler/verification/<run-id>/query.png", fullPage: true })` and `await tab.extract()`.

## Gotchas

- The static export has no `/api/query`; choosing `Run query` can show a connection error. Do not use the static skill for query execution because a Worker run also posts `/api/usage`.
- `Clear all` calls `history.replaceState`; reload the route for a clean page.
- The examples are buttons, not links; click by accessible name, not href.
