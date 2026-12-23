# Rendered mathematics

The atlas must render mathematical text as Unicode and HTML superscripts or
subscripts. Raw TeX commands, backslashes, braces, source strings and notation
leaking through a client-selected theory panel are failures.

## Sub-features

- `math-static-pages` renders space names, groups, rings and labels across the static pages without raw TeX.
- `math-hydrated-theories` re-renders every coefficient theory on space pages without raw TeX.
- `math-bockstein-label` renders the `𝔽₃` Steenrod Bockstein label as `β`, never `\β`, `\\beta` or another raw form.
- `math-code-exemption` excludes intentional `code` text such as the zero image `0` from the visible-text scan.

## How to get to it (user POV)

- Open any space from `/spaces/`, then choose a coefficient theory from the `Coefficient theory` picker.
- Open `/`, `/trust/`, `/theorems/` or `/query/` for server-rendered mathematical labels.
- On `ℂP²#ℂP²`, choose `𝔽₃` to see the Bockstein disclosure.

## Driving it with browser

Preconditions:

- The static server is running and `doctor` passes at the base URL.
- Open a tab at `1280×1000` on the target route.

- **Bockstein regression.** Open `four-manifold-cp2-sum-cp2`, select `HF_3`, and inspect the visible panel:

  ```js
  const tab = await browser.open({
    name: "verify-math-beta",
    url: "http://127.0.0.1:8793/spaces/four-manifold-cp2-sum-cp2/",
    app: "own",
    viewport: { width: 1280, height: 1000 },
  });
  await tab.waitForText("Coefficient theory");
  await tab.select("#theory", "HF_3");
  await tab.waitForText("Steenrod operations");
  const result = await tab.evaluate(() => {
    const raw = /\\|[{}]|\$|\^|\bpi_\d|\bb_\d|\bZ\/\d|\bF\d\b|\b(?:mathbb|mathrm)\b|\/beta\b/;
    const matches = [];
    const walker = document.createTreeWalker(
      document.querySelector("main"),
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          return node.parentElement?.closest("script,style,code,pre")
            ? NodeFilter.FILTER_REJECT
            : NodeFilter.FILTER_ACCEPT;
        },
      },
    );
    while (walker.nextNode()) {
      const value = walker.currentNode.nodeValue ?? "";
      const match = value.match(raw);
      if (match) matches.push({ match: match[0], text: value.trim().slice(0, 120) });
    }
    const labels = [...document.querySelectorAll("details summary")]
      .map((node) => node.innerText.trim());
    const beta = labels.find((label) => label.startsWith("β ")) ?? null;
    return { beta, rawMatches: matches };
  });
  if (result.beta !== "β (3 classes)" || result.rawMatches.length > 0) {
    throw new Error(JSON.stringify(result));
  }
  ```

  This proves that the Steenrod Bockstein label is `β (3 classes)` and no
  raw TeX token appears in the visible panel.

- **Full rendered sweep.** Before shipping a math or typesetting change, or any
  change that can alter a client-selected theory panel, scan every sitemap route
  and every `#theory` choice:

  ```js
  const base = "http://127.0.0.1:8793";
  const xml = await (await fetch(`${base}/sitemap.xml`)).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((match) => new URL(match[1]).pathname)
    .sort();
  const tab = await browser.open({
    name: "verify-math-sweep",
    url: base + paths[0],
    app: "own",
    viewport: { width: 1280, height: 900 },
  });
  const failures = [];
  for (const path of paths) {
    await tab.goto(base + path);
    await tab.waitForSelector("main");
    const theories = await tab.evaluate(() => {
      const select = document.querySelector("#theory");
      return select ? [...select.options].map((option) => option.value) : [];
    });
    for (const theory of theories.length ? theories : [null]) {
      if (theory) {
        await tab.select("#theory", theory);
        await tab.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve())));
      }
      const matches = await tab.evaluate(() => {
        const raw = /\\|[{}]|\$|\^|\bpi_\d|\bb_\d|\bZ\/\d|\bF\d\b|\b(?:mathbb|mathrm)\b|\/beta\b/;
        const found = [];
        const root = document.querySelector("main");
        if (!root) return [{ match: "missing main", text: "" }];
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
          acceptNode(node) {
            return node.parentElement?.closest("script,style,code,pre")
              ? NodeFilter.FILTER_REJECT
              : NodeFilter.FILTER_ACCEPT;
          },
        });
        while (walker.nextNode()) {
          const value = walker.currentNode.nodeValue ?? "";
          const match = value.match(raw);
          if (match) found.push({ match: match[0], text: value.trim().slice(0, 120) });
        }
        return found;
      });
      if (matches.length) failures.push({ path, theory, matches });
    }
  }
  if (failures.length) {
    throw new Error(JSON.stringify(failures.slice(0, 20), null, 2));
  }
  ```

  The sweep reports the path, selected theory and offending text. A failure on
  `four-manifold-cp2-sum-cp2` with `HF_3` and a `\\` or `\\β` match is the
  Bockstein regression; fix the renderer or source rather than relaxing the
  regex. Restart the helper after rebuilding when the fix changes `out/`.

- **Proof.** Capture the `HF_3` panel and the final sweep result under
  `.wrangler/verification/<run-id>/`.

## Gotchas

- Static HTML smoke checks miss client-selected theory panels because
  `SpaceView` only renders the selected theory in the browser. Run the browser
  Bockstein check and the full sweep after every rebuild.
- Exclude `script`, `style`, `code` and `pre` when scanning; code deliberately
  shows source values such as `0`.
- Changing a theory with `tab.select` may need one animation frame before React
  commits the panel; wait for `Steenrod operations` or the expected label rather
  than reading immediately.
- A raw backslash before Greek text (for example `\β`) is a failure even when
  the Greek letter itself renders; the regex rejects every backslash.
