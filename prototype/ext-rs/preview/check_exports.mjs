// Generate and compile every preview LaTeX export with the minimal documented preamble.
// Run: node prototype/ext-rs/preview/check_exports.mjs

import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildLatexBlock, buildSeqSeeChart } from "./exports.js";

const here = dirname(fileURLToPath(import.meta.url));
const payload = JSON.parse(await readFile(join(here, "../results/selected-spaces.json"), "utf8"));

function fail(message) {
  console.error(`check_exports: ${message}`);
  process.exit(1);
}

const pdflatex = spawnSync("pdflatex", ["--version"], { encoding: "utf8" });
if (pdflatex.error || pdflatex.status !== 0) {
  fail("pdflatex is required. Install TeX Live (texlive-latex-base + texlive-pictures) and rerun.");
}

const blocks = [];
for (const record of payload.records) {
  for (const mode of ["stable", "unstable"]) {
    if (!record[mode]) continue;
    const bounds = {
      maxStem: mode === "stable" ? record.stable.parameters.max_t : record.unstable.parameters.max_n,
      maxS: mode === "stable" ? record.stable.parameters.max_s : record.unstable.parameters.max_s,
    };
    for (const view of ["labels", "symbols"]) {
      const block = buildLatexBlock(record, mode, {
        ...bounds,
        view,
        showDifferentials: true,
      });
      const id = `${record.space}:${record.prime}:${mode}:${view}`;
      if (!block.includes("\\begin{sseqdata}") || !block.includes("\\printpage")) {
        fail(`${id} did not emit a complete spectralsequences block`);
      }
      const commandText = block.split("\n").filter((line) => !line.trimStart().startsWith("%")).join("\n");
      if (commandText.includes("\\mathbb") || commandText.includes("\\usepackage") || commandText.includes("\\RequirePackage")) {
        fail(`${id} uses a command outside the minimal spectralsequences preamble`);
      }
      blocks.push({ id, block });
      const chart = buildSeqSeeChart(record, mode, bounds);
      if (!chart.$schema || !chart.nodes || !Array.isArray(chart.edges)) {
        fail(`${id} did not emit a SeqSee chart`);
      }
    }
  }
}

const work = await mkdtemp(join(tmpdir(), "homology-preview-exports-"));
try {
  const body = blocks.map(({ id, block }) => `% ${id}\n${block}\n\\clearpage\n`).join("\n");
  const document = [
    "\\documentclass{article}",
    "\\usepackage{spectralsequences}",
    "\\begin{document}",
    body,
    "\\end{document}",
    "",
  ].join("\n");
  const texPath = join(work, "preview-exports.tex");
  await writeFile(texPath, document, "utf8");
  const result = spawnSync("pdflatex", ["-interaction=nonstopmode", "-halt-on-error", "preview-exports.tex"], {
    cwd: work,
    encoding: "utf8",
  });
  if (result.status !== 0) {
    const log = result.stdout + result.stderr;
    console.error(log.slice(-4000));
    fail(`pdflatex failed for ${blocks.length} generated blocks`);
  }
  console.log(`check_exports: ${blocks.length} LaTeX blocks and SeqSee charts generated; pdflatex passed.`);
} finally {
  await rm(work, { recursive: true, force: true });
}
