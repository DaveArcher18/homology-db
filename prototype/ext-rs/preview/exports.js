// Pure export helpers shared by the preview and its compile check.

export function displayedCells(record, mode, bounds) {
  const result = record[mode];
  if (!result) return [];
  const params = result.parameters;
  const nMax = Math.min(bounds.maxStem, mode === "stable" ? params.max_t : params.max_n);
  const sMax = Math.min(bounds.maxS, params.max_s);
  return result.cells.filter((cell) => cell.n <= nMax && cell.s <= sMax && (mode === "stable" ? cell.t <= params.max_t : true));
}

export function seqseeField(prime, rank = 1) {
  const base = `\\mathbb{F}_{${prime}}`;
  return rank > 1 ? `${base}^{${rank}}` : base;
}

export function latexField(prime, rank = 1) {
  // \\mathbf is available in base LaTeX; avoid requiring amssymb just for labels.
  const base = `\\mathbf{F}_{${prime}}`;
  return rank > 1 ? `${base}^{${rank}}` : base;
}

export function latexRecordName(record, mode, view = "labels") {
  const slug = record.space.replace(/[^a-zA-Z0-9]+/g, " ").trim().split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("");
  return `homologyAtlas${slug}P${record.prime}${mode === "stable" ? "Stable" : "Unstable"}${view === "symbols" ? "Symbols" : "Labels"}E2`;
}

export function buildSeqSeeChart(record, mode, bounds) {
  const result = record[mode];
  const shown = displayedCells(record, mode, bounds);
  const nodes = {};
  for (const cell of shown) {
    nodes[`s${cell.s}_n${cell.n}`] = {
      x: cell.n,
      y: cell.s,
      label: `$${seqseeField(record.prime, cell.dim)}$`,
    };
  }
  const edges = [];
  for (const diff of result?.differentials || []) {
    const source = `s${diff.source.s}_n${diff.source.n}`;
    const target = `s${diff.target.s}_n${diff.target.n}`;
    if (nodes[source] && nodes[target]) {
      edges.push({ source, target, attributes: [{ color: "#b13a3a", arrowTip: "simple" }] });
    }
  }
  const modeLabel = mode === "stable" ? "stable (suspension spectrum)" : "unstable (space)";
  return {
    $schema: "https://raw.githubusercontent.com/JoeyBF/SeqSee/refs/heads/master/seqsee/input_schema.json",
    header: {
      metadata: {
        htmltitle: `${record.name} p=${record.prime} ${mode} Adams E2`,
        displaytitle: `${record.name} · p=${record.prime} · ${mode} E_2`,
        title: `${record.name} · p=${record.prime} · ${mode} Adams E_2`,
        id: 2,
        source: "Homology Atlas prototype ext-rs",
        space: record.space,
        prime: record.prime,
        mode,
        mode_label: modeLabel,
        computed_range: mode === "stable"
          ? `t <= ${result.parameters.max_t}, s <= ${result.parameters.max_s}`
          : `n <= ${result.parameters.max_n}, s <= ${result.parameters.max_s}`,
        displayed_range: `n <= ${Math.min(bounds.maxStem, mode === "stable" ? result.parameters.max_t : result.parameters.max_n)}, s <= ${Math.min(bounds.maxS, result.parameters.max_s)}`,
        group_legend: "Each node is a finite F_p-vector space Ext^{s,t}(M,F_p); label F_p^d means dimension d.",
        note: "E_2 page; differential arrows (when present) are recorded d2 observations; no higher differentials or extensions are computed.",
      },
      chart: { scale: 60, nodeSize: 0.04, nodeSpacing: 0.02 },
      aliases: {
        attributes: {
          defaultNode: [{ color: "#2f66d0" }],
          defaultEdge: [{ color: "#b13a3a", thickness: 0.02, arrowTip: "simple" }],
        },
      },
    },
    nodes,
    edges,
  };
}

export function buildLatexBlock(record, mode, options) {
  const result = record[mode];
  if (!result) return `% No ${mode} computation is available for ${record.name} at p=${record.prime}.`;
  const shown = displayedCells(record, mode, options).slice()
    .sort((a, b) => a.s - b.s || a.n - b.n);
  const name = latexRecordName(record, mode, options.view);
  const nMin = shown.length ? Math.min(...shown.map((cell) => cell.n)) : result.min_degree;
  const nMax = shown.length ? Math.max(...shown.map((cell) => cell.n)) : result.min_degree;
  const sMax = shown.length ? Math.max(...shown.map((cell) => cell.s)) : 0;
  const lines = [
    "% Homology Atlas prototype spectral-sequence block",
    `% ${record.name} at p=${record.prime}; ${mode} Adams E_2; displayed range n <= ${nMax}, s <= ${sMax}.`,
    "% Requires \\usepackage{spectralsequences} in your preamble.",
    "\\begin{sseqdata}[",
    `  name = ${name},`,
    "  Adams grading,",
    `  xscale = ${Math.min(0.6, 9.4 / Math.max(1, nMax - nMin)).toFixed(2)},`,
    "  yscale = 0.6,",
  ];
  if (options.view === "symbols") {
    lines.push("  classes = {circle, draw},");
  } else {
    lines.push("  classes = {draw = none},");
    lines.push("  class labels = {font = \\small},");
  }
  lines.push(`  x range = {${nMin}}{${nMax}},`);
  lines.push(`  y range = {0}{${sMax}},`);
  lines.push("]");
  for (const cell of shown) {
    if (options.view === "symbols") {
      for (let i = 0; i < cell.dim; i += 1) lines.push(`  \\class(${cell.n},${cell.s})`);
    } else {
      lines.push(`  \\class["${latexField(record.prime, cell.dim)}"](${cell.n},${cell.s})`);
    }
  }
  if (options.showDifferentials) {
    for (const diff of result.differentials || []) {
      const sourceInRange = shown.some((cell) => cell.n === diff.source.n && cell.s === diff.source.s);
      const targetInRange = shown.some((cell) => cell.n === diff.target.n && cell.s === diff.target.s);
      if (!sourceInRange || !targetInRange) continue;
      const page = diff.page || 2;
      if (options.view === "symbols") {
        const sourceCell = shown.find((cell) => cell.n === diff.source.n && cell.s === diff.source.s);
        const targetCell = shown.find((cell) => cell.n === diff.target.n && cell.s === diff.target.s);
        const sourceIndex = (diff.source.basis_index || 0) + 1;
        const targetIndex = Math.max(1, (diff.target.coefficients || []).findIndex((value) => value !== 0) + 1);
        if ((sourceCell?.dim || 1) > 1 || (targetCell?.dim || 1) > 1) {
          lines.push(`  \\d${page}(${diff.source.n},${diff.source.s},${sourceIndex},${targetIndex})`);
        } else {
          lines.push(`  \\d${page}(${diff.source.n},${diff.source.s})`);
        }
      } else {
        lines.push(`  \\d${page}(${diff.source.n},${diff.source.s})`);
      }
    }
  } else if ((result.differentials || []).length > 0) {
    lines.push("% Recorded differentials are hidden in the preview; enable Show differentials to include them.");
  }
  lines.push("\\end{sseqdata}");
  lines.push(`\\printpage[name = ${name}, page = 2]`);
  return `${lines.join("\n")}\n`;
}
