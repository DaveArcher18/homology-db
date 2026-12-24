const DATA_URL = "../results/selected-spaces.json";

const select = document.querySelector("#record-select");
const provenanceTag = document.querySelector("#provenance-tag");
const provenanceDetail = document.querySelector("#provenance-detail");
const bettiEl = document.querySelector("#betti");
const sourceLine = document.querySelector("#source-line");
const themeToggle = document.querySelector("#theme-toggle");
const maxStemInput = document.querySelector("#max-stem");
const maxFiltrationInput = document.querySelector("#max-filtration");
const showDifferentialsInput = document.querySelector("#show-differentials");
const differentialsNote = document.querySelector("#differentials-note");
const rangeNote = document.querySelector("#range-note");

let payload = null;
let currentRecord = null;
let currentDisplay = { maxStem: 0, maxS: 0 };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function fieldLabel(prime, rank = 1) {
  const base = `F<sub>${prime}</sub>`;
  return rank > 1 ? `${base}<sup>${rank}</sup>` : base;
}

function latexGroup(prime, rank = 1) {
  const base = `\\mathbb{F}_{${prime}}`;
  return rank > 1 ? `${base}^{${rank}}` : base;
}

function groupText(prime, rank = 1) {
  return `F_${prime}${rank > 1 ? `^${rank}` : ""}`;
}

function setTheme(theme, persist = true) {
  document.documentElement.dataset.theme = theme;
  themeToggle.textContent = `Theme: ${theme}`;
  if (persist) {
    try { localStorage.setItem("homology-preview-theme", theme); } catch {}
  }
}

function initTheme() {
  let theme = "light";
  try {
    const saved = localStorage.getItem("homology-preview-theme");
    if (saved === "dark" || saved === "light") {
      theme = saved;
    } else if (window.matchMedia("(prefers-color-scheme: dark)").matches) {
      theme = "dark";
    }
  } catch {}
  setTheme(theme, false);
  themeToggle.addEventListener("click", () => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  });
}

function recordLabel(record) {
  return `${record.name} · p = ${record.prime}`;
}

function computedBounds(record) {
  const stable = record.stable?.parameters || {};
  const unstable = record.unstable?.parameters || {};
  return {
    maxStem: Math.max(stable.max_t ?? 0, unstable.max_n ?? 0),
    maxS: Math.max(stable.max_s ?? 0, unstable.max_s ?? 0),
    stableMaxT: stable.max_t ?? 0,
    stableMaxS: stable.max_s ?? 0,
    unstableMaxN: unstable.max_n ?? 0,
    unstableMaxS: unstable.max_s ?? 0,
  };
}

function clampInt(value, min, max, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function populateSelect() {
  select.innerHTML = "";
  payload.records.forEach((record, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = recordLabel(record);
    select.append(option);
  });
  const requested = new URLSearchParams(window.location.search).get("record");
  const found = payload.records.findIndex((record) => `${record.space}:${record.prime}` === requested);
  select.value = String(found >= 0 ? found : 0);
}

function renderMeta(record) {
  const derived = record.provenance.status === "derived";
  provenanceTag.textContent = derived ? "derived projective" : "FpKernel computed";
  provenanceTag.classList.toggle("derived", derived);
  provenanceTag.classList.toggle("computed", !derived);
  const coverage = record.provenance.coverage || "coverage not recorded";
  provenanceDetail.textContent = `${record.provenance.engine || "unknown engine"} · ${coverage}`;

  bettiEl.innerHTML = Object.entries(record.betti)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([degree, rank]) => `<span>H<sup>${degree}</sup> = ${fieldLabel(record.prime, rank)}</span>`)
    .join("");
}

function cellDescription(record, mode, cell) {
  const algebra = mode === "stable" ? "A" : "U";
  const module = mode === "stable" ? "H<sup>∗</sup>(X; F<sub>p</sub>)" : "H̃<sup>∗</sup>(X; F<sub>p</sub>)";
  const group = fieldLabel(record.prime, cell.dim);
  const abelian = `(Z/${record.prime})<sup>${cell.dim}</sup>`;
  return `<strong>Ext<sup>${cell.s},${cell.t}</sup><sub>${algebra}</sub>(${module}, ${fieldLabel(record.prime)}) ≅ ${group}</strong> · dimension ${cell.dim} · as an abelian group ${abelian} · stem n = ${cell.n} (s = ${cell.s}, t = ${cell.t}).`;
}

function displayedCells(record, mode, bounds) {
  const result = record[mode];
  if (!result) return [];
  const params = result.parameters;
  const nMax = Math.min(bounds.maxStem, mode === "stable" ? params.max_t : params.max_n);
  const sMax = Math.min(bounds.maxS, params.max_s);
  return result.cells.filter((cell) => cell.n <= nMax && cell.s <= sMax && (mode === "stable" ? cell.t <= params.max_t : true));
}

function renderLegend(card, prime) {
  const legend = card.querySelector(".legend");
  legend.innerHTML = [
    `<span class="legend-item"><span class="legend-cell">${fieldLabel(prime, 1)}</span>dim 1</span>`,
    `<span class="legend-item"><span class="legend-cell">${fieldLabel(prime, 2)}</span>dim 2</span>`,
    `<span class="legend-item"><span class="legend-cell">${fieldLabel(prime, 3)}</span>dim 3</span>`,
    `<span class="legend-item"><span class="legend-empty"></span>zero</span>`,
  ].join("");
}

function renderDifferentials(chart, grid, result) {
  const diffs = result.differentials || [];
  if (!showDifferentialsInput.checked || diffs.length === 0) return;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("diff-overlay");
  svg.setAttribute("width", String(grid.scrollWidth));
  svg.setAttribute("height", String(grid.scrollHeight));
  svg.setAttribute("viewBox", `0 0 ${grid.scrollWidth} ${grid.scrollHeight}`);
  const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
  defs.innerHTML = '<marker id="diff-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor"/></marker>';
  svg.append(defs);
  const gridRect = grid.getBoundingClientRect();
  for (const diff of diffs) {
    const source = grid.querySelector(`[data-s="${diff.source.s}"][data-n="${diff.source.n}"]`);
    const target = grid.querySelector(`[data-s="${diff.target.s}"][data-n="${diff.target.n}"]`);
    if (!source || !target) continue;
    const sr = source.getBoundingClientRect();
    const tr = target.getBoundingClientRect();
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", String(sr.left - gridRect.left + sr.width / 2));
    line.setAttribute("y1", String(sr.top - gridRect.top + sr.height / 2));
    line.setAttribute("x2", String(tr.left - gridRect.left + tr.width / 2));
    line.setAttribute("y2", String(tr.top - gridRect.top + tr.height / 2));
    line.setAttribute("class", "diff-line");
    line.setAttribute("marker-end", "url(#diff-arrow)");
    svg.append(line);
  }
  chart.append(svg);
}

function renderChart(record, mode) {
  const result = record[mode];
  const card = document.querySelector(`#${mode}-card`);
  const chart = document.querySelector(`#${mode}-chart`);
  const rangeTag = document.querySelector(`#${mode}-range`);
  const sub = document.querySelector(`#${mode}-sub`);
  const convergence = document.querySelector(`#${mode}-convergence`);
  const stats = document.querySelector(`#${mode}-stats`);
  const detail = document.querySelector(`#${mode}-detail`);
  if (!result) {
    chart.replaceChildren();
    rangeTag.textContent = "not computed";
    sub.textContent = "This mode was not computed for this record.";
    convergence.textContent = "";
    stats.textContent = "";
    detail.textContent = "";
    return;
  }
  const params = result.parameters;
  const computedMaxStem = mode === "stable" ? params.max_t : params.max_n;
  const computedMaxS = params.max_s;
  const nMax = Math.min(currentDisplay.maxStem, computedMaxStem);
  const sMax = Math.min(currentDisplay.maxS, computedMaxS);
  const minDegree = result.min_degree;
  const nMin = minDegree;
  const nValues = [];
  for (let n = nMin; n <= nMax; n += 1) nValues.push(n);
  const cellMap = new Map(result.cells.map((cell) => [`${cell.s},${cell.n}`, cell]));

  rangeTag.textContent = mode === "stable"
    ? `shown n ≤ ${nMax} · s ≤ ${sMax} · computed t ≤ ${params.max_t}`
    : `shown n ≤ ${nMax} · s ≤ ${sMax} · computed n ≤ ${params.max_n}`;
  sub.innerHTML = mode === "stable"
    ? `Suspension spectrum Σ<sup>∞</sup><sub>+</sub>X = S<sup>0</sup> ∨ Σ<sup>∞</sup>X · input H<sup>∗</sup>(X; F<sub>p</sub>) (unreduced) · classical Steenrod algebra A · min degree ${minDegree}.`
    : `Space X · input H̃<sup>∗</sup>(X; F<sub>p</sub>) (reduced, degree-zero unit removed) · unstable Steenrod algebra · min degree ${minDegree}.`;
  convergence.innerHTML = mode === "stable"
    ? `E<sub>2</sub><sup>s,t</sup> = Ext<sub>A</sub><sup>s,t</sup>(H<sup>∗</sup>(X; F<sub>p</sub>), F<sub>p</sub>) ⇒ π<sup>S</sup><sub>t−s</sub>(Σ<sup>∞</sup><sub>+</sub>X)<sup>∧</sup><sub>p</sub>`
    : `E<sub>2</sub><sup>s,t</sup> = Ext<sub>U</sub><sup>s,t</sup>(H̃<sup>∗</sup>(X; F<sub>p</sub>), F<sub>p</sub>) ⇒ π<sub>t−s</sub>(X)<sup>∧</sup><sub>p</sub> (unstable Adams)`;

  chart.replaceChildren();
  const grid = document.createElement("div");
  grid.className = "ss-grid";
  grid.style.gridTemplateColumns = `2.6rem repeat(${nValues.length}, 1.95rem)`;

  const corner = document.createElement("span");
  corner.className = "ss-corner";
  corner.setAttribute("aria-hidden", "true");
  grid.append(corner);
  for (const n of nValues) {
    const axis = document.createElement("span");
    axis.className = "ss-axis-n";
    axis.textContent = String(n);
    grid.append(axis);
  }

  for (let s = sMax; s >= 0; s -= 1) {
    const axis = document.createElement("span");
    axis.className = "ss-axis-s";
    axis.textContent = `s = ${s}`;
    grid.append(axis);
    for (const n of nValues) {
      const inDomain = mode === "stable" ? n + s <= params.max_t : true;
      const cell = cellMap.get(`${s},${n}`);
      if (cell) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = `ss-cell filled dim-${Math.min(cell.dim, 4)}`;
        button.dataset.s = String(cell.s);
        button.dataset.n = String(cell.n);
        button.dataset.t = String(cell.t);
        button.dataset.dim = String(cell.dim);
        button.setAttribute("aria-label", `${mode} Ext at s=${cell.s}, n=${cell.n}, t=${cell.t}, group ${groupText(record.prime, cell.dim)}`);
        button.title = `Ext^{${cell.s},${cell.t}} ≅ ${groupText(record.prime, cell.dim)}`;
        const label = document.createElement("span");
        label.className = "grp";
        label.innerHTML = fieldLabel(record.prime, cell.dim);
        button.append(label);
        button.addEventListener("click", () => {
          chart.querySelectorAll(".ss-cell.selected").forEach((el) => el.classList.remove("selected"));
          button.classList.add("selected");
          detail.innerHTML = cellDescription(record, mode, cell);
        });
        grid.append(button);
      } else {
        const empty = document.createElement("span");
        empty.className = `ss-cell ${inDomain ? "empty-cell" : "out"}`;
        empty.setAttribute("aria-hidden", "true");
        grid.append(empty);
      }
    }
  }
  chart.append(grid);

  const axes = document.createElement("div");
  axes.className = "chart-axes";
  axes.innerHTML = `<span>filtration <span class="math">s</span> ↑</span><span>stem <span class="math">n = t − s</span> →</span>`;
  chart.append(axes);

  const shown = displayedCells(record, mode, currentDisplay);
  const totalDim = shown.reduce((sum, cell) => sum + cell.dim, 0);
  const large = result.large_cells.length ? ` · ${result.large_cells.length} cells above 9` : "";
  const filtered = shown.length !== result.cells.length ? ` · ${result.cells.length} computed in total` : "";
  stats.textContent = `${shown.length} nonzero bidegrees shown · ${totalDim} total dimension${large}${filtered}`;
  detail.textContent = "Click a cell to inspect its group.";

  renderLegend(card, record.prime);
  renderDifferentials(chart, grid, result);
}

function renderAllCharts() {
  if (!currentRecord) return;
  renderChart(currentRecord, "stable");
  renderChart(currentRecord, "unstable");
  const bounds = computedBounds(currentRecord);
  rangeNote.textContent = `Computed: stable t ≤ ${bounds.stableMaxT}, s ≤ ${bounds.stableMaxS}; unstable n ≤ ${bounds.unstableMaxN}, s ≤ ${bounds.unstableMaxS}.`;
  const diffCount = ["stable", "unstable"].reduce(
    (sum, mode) => sum + (currentRecord[mode]?.differentials || []).length,
    0,
  );
  if (showDifferentialsInput.checked) {
    differentialsNote.textContent = diffCount > 0
      ? `Showing ${diffCount} recorded d₂ differential${diffCount === 1 ? "" : "s"} as arrows from source to target.`
      : "No differentials are recorded for this record; the charts show E₂ only.";
  } else {
    differentialsNote.textContent = diffCount > 0
      ? "Page E₂ only; check Show differentials to display the recorded d₂ arrows."
      : "Page E₂ only; no differentials are recorded for this record.";
  }
}

function showRecord(index) {
  currentRecord = payload.records[index];
  select.value = String(index);
  const bounds = computedBounds(currentRecord);
  maxStemInput.max = String(bounds.maxStem);
  maxFiltrationInput.max = String(bounds.maxS);
  maxStemInput.value = String(bounds.maxStem);
  maxFiltrationInput.value = String(bounds.maxS);
  currentDisplay = { maxStem: bounds.maxStem, maxS: bounds.maxS };
  renderMeta(currentRecord);
  renderAllCharts();
  const url = new URL(window.location.href);
  url.searchParams.set("record", `${currentRecord.space}:${currentRecord.prime}`);
  window.history.replaceState({}, "", url);
}

function applyRangeInputs() {
  if (!currentRecord) return;
  const bounds = computedBounds(currentRecord);
  currentDisplay = {
    maxStem: clampInt(maxStemInput.value, 0, bounds.maxStem, bounds.maxStem),
    maxS: clampInt(maxFiltrationInput.value, 0, bounds.maxS, bounds.maxS),
  };
  maxStemInput.value = String(currentDisplay.maxStem);
  maxFiltrationInput.value = String(currentDisplay.maxS);
  renderAllCharts();
}

function buildSeqSeeChart(record, mode) {
  const result = record[mode];
  const bounds = computedBounds(record);
  const shown = displayedCells(record, mode, currentDisplay);
  const nodes = {};
  for (const cell of shown) {
    nodes[`s${cell.s}_n${cell.n}`] = {
      x: cell.n,
      y: cell.s,
      label: `$${latexGroup(record.prime, cell.dim)}$`,
    };
  }
  const edges = [];
  for (const diff of result.differentials || []) {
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
        displayed_range: `n <= ${Math.min(currentDisplay.maxStem, mode === "stable" ? result.parameters.max_t : result.parameters.max_n)}, s <= ${Math.min(currentDisplay.maxS, result.parameters.max_s)}`,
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

function downloadJson(filename, value) {
  const blob = new Blob([JSON.stringify(value, null, 2) + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportSeqSee(mode) {
  if (!currentRecord) return;
  const chart = buildSeqSeeChart(currentRecord, mode);
  const filename = `homology-${currentRecord.space}-p${currentRecord.prime}-${mode}-E2.json`;
  downloadJson(filename, chart);
}

function renderSource() {
  const upstream = payload.upstream || {};
  const commit = upstream.commit ? upstream.commit.slice(0, 7) : "unknown commit";
  const repo = upstream.repository || "https://github.com/SpectralSequences/sseq";
  sourceLine.innerHTML = `Inputs: corpus/cohomology-tables-v1 mod-p cohomology modules. E₂ grids computed with <a href="${escapeHtml(repo)}" target="_blank" rel="noreferrer">ext-rs</a> at <code>${escapeHtml(commit)}</code> by <code>prototype/ext-rs/run_ext.py</code>; recorded d₂ arrows come from the ext-rs <code>secondary</code> example via <code>run_secondary.py</code>. Export uses the <a href="https://arxiv.org/abs/2501.18429" target="_blank" rel="noreferrer">SeqSee</a> JSON schema (Beauvais-Feisthauer–Isaksen). ${escapeHtml(payload.warning || "")}`;
}

async function boot() {
  initTheme();
  try {
    const response = await fetch(DATA_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    payload = await response.json();
    populateSelect();
    select.addEventListener("change", () => showRecord(Number(select.value)));
    maxStemInput.addEventListener("change", applyRangeInputs);
    maxFiltrationInput.addEventListener("change", applyRangeInputs);
    showDifferentialsInput.addEventListener("change", renderAllCharts);
    document.querySelector("#stable-export").addEventListener("click", () => exportSeqSee("stable"));
    document.querySelector("#unstable-export").addEventListener("click", () => exportSeqSee("unstable"));
    renderSource();
    showRecord(Number(select.value));
  } catch (error) {
    document.querySelector("main").innerHTML = `<div class="error-box"><strong>Could not load preview data.</strong><br>Serve <code>prototype/ext-rs/</code> locally (for example <code>python3 -m http.server 8787</code>) and open <code>http://127.0.0.1:8787/preview/</code>.<br><code>${escapeHtml(error.message)}</code></div>`;
  }
}

boot();
