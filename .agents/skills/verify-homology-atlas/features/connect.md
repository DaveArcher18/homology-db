# Connect an agent

The connect page lets a local agent install the MCP server with one prompt, or
lets a user copy the remote endpoint and configure a client manually.

## Sub-features

- `connect-prompt-first` puts the local one-prompt install before the manual endpoint.
- `connect-prompt-content` includes the server URL, transport, no auth, config safety and verification calls.
- `connect-copy-prompt` copies the local install prompt and reports `Copied`.
- `connect-copy-endpoint` exposes the same endpoint for manual setup.
- `connect-manual-notes` names ChatGPT, Claude, Codex/Cursor/OpenCode/VS Code and the omp harness.

## How to get to it (user POV)

- Open `/connect/` from the footer `MCP` link.
- Choose `Copy prompt` in the first panel for a local agent.
- Choose `Copy endpoint` in the remote endpoint panel for manual setup.
- Read the manual setup notes or the example question.

## Driving it with browser

Preconditions:

- Static server is running and `doctor` passes at the base URL.
- Open a desktop-width tab on `/connect/`.

- **Prompt-first order.** Open the page. Run `await tab.waitForText("Install in one prompt")` and `await tab.evaluate(() => { const install = document.querySelector('.connect-install'); const endpoint = document.querySelector('.connect-endpoint'); return install.compareDocumentPosition(endpoint) & Node.DOCUMENT_POSITION_FOLLOWING; })`. The result is truthy.
- **Prompt content.** Read the prompt. Run `const prompt = await tab.text('.connect-install-prompt'); ({ hasEndpoint: prompt.includes('/mcp'), hasVerify: ['resolve_subject', 'read_groups', 'search_spaces'].every((name) => prompt.includes(name)), preservesConfig: /preserve every other MCP server/i.test(prompt) })`. All three values are true.
- **Copy prompt.** Choose `Copy prompt`. Run `await tab.click('aria/Copy prompt')` and `await tab.waitForText("Copied")`. The button label becomes `Copied`.
- **Remote endpoint.** Find the endpoint row. Run `await tab.text('.connect-url')` and `await tab.click('aria/Copy endpoint')`. The URL is `https://homology-db.homology-db.workers.dev/mcp` and the button reports `Copied`.
- **Manual notes.** Read the manual section. Run `await tab.text('main')` and check it names `ChatGPT`, `Claude`, `Codex, Cursor, OpenCode, VS Code` and `omp harness`.
- **Proof.** Capture the page at the top and the copied state. Run `await tab.screenshot({ path: ".wrangler/verification/<run-id>/connect.png", fullPage: true })` and `await tab.extract()`.

## Gotchas

- `/connect/` is reachable from the footer, not the top navigation. A top-row `MCP` tab is a separate owner-navigation decision.
- Clipboard access may be denied in a headless browser; the visible `Copied` state and selectable prompt text still prove the control path. Do not report a copied clipboard value if it was not readable.
- This page does not run an MCP tool call. Use an authorized MCP client or the omp harness against `/mcp` for server verification.
- The prose says evidence is available on demand; it does not claim citations are inline in every read result.
