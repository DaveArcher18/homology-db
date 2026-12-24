const DATA_URL = "../results/selected-spaces.json";
const SUBSCRIPT = { 2: "₂", 3: "₃", 5: "₅", 7: "₇", 11: "₁₁" };

const select = document.querySelector("#record-select");
const provenanceTag = document.querySelector("#provenance-tag");
const provenanceDetail = document.querySelector("#provenance-detail");
const bettiEl = document.querySelector("#betti");
const sourceLine = document.querySelector("#source-line");
const themeToggle = document.querySelector("#theme-toggle");

let payload = null;
let currentRecord = null;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function fieldLabel(prime, rank = 1) {
  const base = `F<sub>${prime}</sub>`;
  return rank > 1 ? `${base}<sup>${rank}</sup>` : base;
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
  const name = mode === "stable" ? "stable" : "unstable";
  return `<strong>${name} Ext<sup>${cell.s},${cell.t}</sup>(M, ${fieldLabel(record.prime)})</strong> has dimension ${cell.dim} at stem n = ${cell.n} (s = ${cell.s}, t = ${cell.t}).`;
}

function renderChart(record, mode) {
  const result = record[mode];
  const card = document.querySelector(`#${mode}-card`);
  const chart = document.querySelector(`#${mode}-chart`);
  const rangeTag = document.querySelector(`#${mode}-range`);
  const sub = document.querySelector(`#${mode}-sub`);
  const stats = document.querySelector(`#${mode}-stats`);
  const detail = document.querySelector(`#${mode}-detail`);
  const params = result.parameters;
  const maxS = params.max_s;
  const minDegree = result.min_degree;
  const nMin = minDegree;
  const nMax = mode === "stable" ? params.max_t : params.max_n;
  const nValues = [];
  for (let n = nMin; n <= nMax; n += 1) nValues.push(n);
  const cellMap = new Map(result.cells.map((cell) => [`${cell.s},${cell.n}`, cell]));

  rangeTag.textContent = mode === "stable"
    ? `t ≤ ${params.max_t} · s ≤ ${maxS}`
    : `n ≤ ${params.max_n} · s ≤ ${maxS}`;
  sub.innerHTML = mode === "stable"
    ? `Full unreduced module; min degree ${minDegree}; horizontal coordinate is stem n = t − s.`
    : `Reduced module (degree-0 unit removed); stems begin at min degree ${minDegree}; horizontal coordinate is stem n = t − s.`;

  chart.replaceChildren();
  const grid = document.createElement("div");
  grid.className = "ss-grid";
  grid.style.gridTemplateColumns = `2.6rem repeat(${nValues.length}, 1.55rem)`;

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

  for (let s = maxS; s >= 0; s -= 1) {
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
        button.setAttribute("aria-label", `${mode} Ext at s=${cell.s}, n=${cell.n}, t=${cell.t}, dimension ${cell.dim}`);
        button.title = `Ext^{${cell.s},${cell.t}} = ${fieldLabel(record.prime, cell.dim)}`;
        const dot = document.createElement("span");
        dot.className = "dot";
        button.append(dot);
        if (cell.dim > 1) {
          const label = document.createElement("span");
          label.className = "dim";
          label.textContent = String(cell.dim);
          button.append(label);
        }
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

  const totalDim = result.cells.reduce((sum, cell) => sum + cell.dim, 0);
  const large = result.large_cells.length ? ` · ${result.large_cells.length} cells above 9` : "";
  stats.textContent = `${result.cells.length} nonzero bidegrees · ${totalDim} total dimension${large}`;
  detail.textContent = "Click a dot to inspect a bidegree.";

  const legend = card.querySelector(".legend");
  legend.innerHTML = [
    ["d1", "1"], ["d2", "2"], ["d3", "3"], ["d4", "4+"],
  ].map(([cls, label]) => `<span class="legend-item"><span class="legend-dot ${cls}"></span>${label}</span>`).join("");
}

function showRecord(index) {
  currentRecord = payload.records[index];
  select.value = String(index);
  renderMeta(currentRecord);
  renderChart(currentRecord, "stable");
  renderChart(currentRecord, "unstable");
  const url = new URL(window.location.href);
  url.searchParams.set("record", `${currentRecord.space}:${currentRecord.prime}`);
  window.history.replaceState({}, "", url);
}

function renderSource() {
  const upstream = payload.upstream || {};
  const commit = upstream.commit ? upstream.commit.slice(0, 7) : "unknown commit";
  const repo = upstream.repository || "https://github.com/SpectralSequences/sseq";
  sourceLine.innerHTML = `Inputs: corpus/cohomology-tables-v1 mod-p cohomology modules. Computed with <a href="${escapeHtml(repo)}" target="_blank" rel="noreferrer">ext-rs</a> at <code>${escapeHtml(commit)}</code>; bounded output saved locally by <code>prototype/ext-rs/run_ext.py</code>. ${escapeHtml(payload.warning || "")}`;
}

async function boot() {
  initTheme();
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    payload = await response.json();
    populateSelect();
    select.addEventListener("change", () => showRecord(Number(select.value)));
    renderSource();
    showRecord(Number(select.value));
  } catch (error) {
    document.querySelector("main").innerHTML = `<div class="error-box"><strong>Could not load preview data.</strong><br>Serve <code>prototype/ext-rs/</code> locally (for example <code>python3 -m http.server 8787</code>) and open <code>http://127.0.0.1:8787/preview/</code>.<br><code>${escapeHtml(error.message)}</code></div>`;
  }
}

boot();
