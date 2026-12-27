# Spectral sequence preview

The local Adams spectral sequence preview in `prototype/ext-rs/preview/`
renders bounded E2 charts in group-label and paper-style symbol modes,
supports range and differential controls, and exports paper-ready LaTeX or
SeqSee JSON.

## Sub-features

- `preview-labels` shows every filled bidegree as its `F_p^d` group label.
- `preview-symbols` switches to hollow circles and squares with a legend; one circle is one `F_p` summand, while squares are reserved for `Z_(p)`.
- `preview-responsive` fits the full chart grid in the card at 320, 390 and 1280 CSS-pixel viewports with no page-level horizontal overflow.
- `preview-differentials` draws the recorded RP^2 p=2 d2 arrow when enabled and includes it in copied LaTeX when the toggle is on.
- `preview-exports` copies the displayed chart as a `spectralsequences` LaTeX block or SeqSee JSON and downloads the JSON.
- `preview-tex-compile` compiles every generated LaTeX block with a minimal `\usepackage{spectralsequences}` preamble.

## How to get to it (user POV)

Start the local preview from the repository root:

```sh
python3 -m http.server 8787 --directory prototype/ext-rs
```

Open `http://127.0.0.1:8787/preview/?record=real-projective-space-2:2`.
Use the `Space and prime` picker, `Cell display` radio group, range inputs,
`Show differentials`, and the chart action buttons.

## Driving it with browser

Preconditions:

- The preview server is running at `http://127.0.0.1:8787/`.
- Run `npm run build` only for site changes; this preview reads `results/selected-spaces.json` directly.
- Run `npm run preview:check` before claiming exported LaTeX works.

- **Legend and responsive labels.** Check the label legend uses one readable formula
  (`.legend-formula`, no fixed-height `.legend-cell` mini boxes), then check the
  same record at 390 px and 1280 px in both display modes:

  ```js
  const tab = await browser.open({
    name: "verify-preview-mobile",
    url: "http://127.0.0.1:8787/preview/?record=real-projective-space-2:2",
    app: "own",
    viewport: { width: 390, height: 844 },
  });
  await tab.waitForText("Adams E2 charts");
  const labels = await tab.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    chartScrollWidth: document.querySelector("#stable-card .chart-scroll").scrollWidth,
    chartClientWidth: document.querySelector("#stable-card .chart-scroll").clientWidth,
    labelCells: document.querySelectorAll("#stable-chart .grp").length,
  }));
  await tab.click("label:has(input[value='symbols'])");
  await tab.waitForSelector("#stable-chart .symbol-dot");
  const symbols = await tab.evaluate(() => ({
    dots: document.querySelectorAll("#stable-chart .symbol-dot").length,
    squareLegend: Boolean(document.querySelector("#stable-card .legend-square")),
    lastAxisRight: Math.round([...document.querySelectorAll("#stable-chart .ss-axis-n")].at(-1).getBoundingClientRect().right),
    cardRight: Math.round(document.querySelector("#stable-card").getBoundingClientRect().right),
  }));
  await tab.screenshot({ path: ".wrangler/verification/<run-id>/preview-mobile-symbols.png", fullPage: true });
  ```

  Require `scrollWidth === clientWidth`, `chartScrollWidth === chartClientWidth`,
  and the last stem axis inside the card in both modes. Repeat at 320 px and
  1280 px.

- **Copy LaTeX and SeqSee JSON.** Capture clipboard text by overriding
  `navigator.clipboard.writeText` in the test tab, then click each button and
  check the visible `Copied` state. The LaTeX block must contain
  `\begin{sseqdata}`, `\printpage`, and no `\mathbb` or extra package command.

- **Compile exported LaTeX.** Run `npm run preview:check`; it generates every
  record/mode/view block and compiles one document with only
  `\usepackage{spectralsequences}`. A failure is a release blocker.

- **Proof.** Keep screenshots for 320/390/1280 in both modes and both themes,
  plus the passing `npm run preview:check` output.

## Gotchas

- `npm run preview:check` needs `pdflatex` with the `spectralsequences` package;
  CI installs `texlive-latex-base` and `texlive-pictures`.
- Do not use `\mathbb` in exported labels unless the generated preamble
  supplies it; use base-LaTeX `\mathbf` instead.
- The preview uses `--ss-axis-w`, `--ss-gap` and symbol CSS variables. Check the
  chart *scroll* dimensions, not only the page, when changing grid CSS.
 - `Show differentials` defaults off; enable it before checking the RP^2 arrow
   or copying a LaTeX block that should include `\d2`.
- Do not reintroduce fixed-height legend mini-cells for stacked `F_p^d`
   sub/superscripts. The label mode uses one `.legend-formula` with explicit
   script columns so the glyphs do not collide.
