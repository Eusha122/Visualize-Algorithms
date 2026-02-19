(() => {
  const PV = window.PV;

  function makeViz(algoKey) {
    return {
      algoKey,
      state: PV.State.IDLE,
      prevState: null,
      visitedStep: 0,
      pathStep: 0,
      visitedOrder: [],
      path: [],
      distToEnd: Infinity,
      discoveredAt: null,
      visitedAt: null,
      totalSteps: 0,
    };
  }

  // DOM
  const viewModeEl = document.getElementById("viewMode");
  const algoEl = document.getElementById("algo");
  const heurWEl = document.getElementById("heurW");
  const braidEl = document.getElementById("braid");
  const speedEl = document.getElementById("speed");
  const paintModeEl = document.getElementById("paintMode");
  const paintWeightEl = document.getElementById("paintWeight");
  const timelineEl = document.getElementById("timeline");
  const diagEl = document.getElementById("diag");
  const cornerCutEl = document.getElementById("cornerCut");

  const runBtn = document.getElementById("runBtn");
  const stepBtn = document.getElementById("stepBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const resetBtn = document.getElementById("resetBtn");
  const clearWallsBtn = document.getElementById("clearWallsBtn");
  const randomWallsBtn = document.getElementById("randomWallsBtn");
  const randomWeightsBtn = document.getElementById("randomWeightsBtn");
  const mazeBtn = document.getElementById("mazeBtn");

  const singleStageEl = document.getElementById("singleStage");
  const quadStageEl = document.getElementById("quadStage");

  const visitedCountEl = document.getElementById("visitedCount");
  const pathLenEl = document.getElementById("pathLen");
  const pathCostEl = document.getElementById("pathCost");
  const foundTimeEl = document.getElementById("foundTime");
  const statusEl = document.getElementById("status");
  // (Removed: Compare/Map/Notes/Algorithm sidebar elements)
  const scoreboardEl = document.getElementById("pathScoreboard");

  const titleEls = {
    dijkstra: document.getElementById("title_dijkstra"),
    astar: document.getElementById("title_astar"),
    bfs: document.getElementById("title_bfs"),
    greedy: document.getElementById("title_greedy"),
  };

  // (Removed: algoInfo)

  // Renderers
  const rSingle = PV.makeRenderer(document.getElementById("canvas"));
  const rQuad = {
    dijkstra: PV.makeRenderer(document.getElementById("canvas_dijkstra")),
    astar: PV.makeRenderer(document.getElementById("canvas_astar")),
    bfs: PV.makeRenderer(document.getElementById("canvas_bfs")),
    greedy: PV.makeRenderer(document.getElementById("canvas_greedy")),
  };

  // Shared grid
  const grid = {
    walls: new Uint8Array(PV.N),
    weights: new Uint8Array(PV.N),
    start: { x: 4, y: Math.floor(PV.H / 2) },
    end: { x: PV.W - 5, y: Math.floor(PV.H / 2) },
  };
  grid.weights.fill(1);

  // App state
  const app = {
    viewMode: "single",
    editMode: null, // "setStart" | "setEnd" | null
    mouseDown: false,
    paintMode: "walls",
    paintWeight: 3,
    drawWallTo: 1,
    raf: 0,
    lastFrame: 0,
  };

  // Shared sound is managed by `va_sound.js` (VA_Sound).
  const Sound = window.VA_Sound;

  // Viz
  const vSingle = makeViz("dijkstra");
  const vQuad = {
    dijkstra: makeViz("dijkstra"),
    astar: makeViz("astar"),
    bfs: makeViz("bfs"),
    greedy: makeViz("greedy"),
  };

  const BENCH_ALGOS = [
    { key: "dijkstra", name: "Dijkstra" },
    { key: "astar", name: "A*" },
    { key: "wastar", name: "Weighted A*" },
    { key: "bfs", name: "BFS" },
    { key: "greedy", name: "Greedy" },
  ];

  function opts() {
    return {
      allowDiag: !!diagEl.checked,
      noCornerCut: !!cornerCutEl.checked,
      heurW: PV.clamp(Number(heurWEl.value) / 10, 1.0, 4.0),
    };
  }

  function activeVizes() {
    if (app.viewMode === "quad") return [vQuad.dijkstra, vQuad.astar, vQuad.bfs, vQuad.greedy];
    return [vSingle];
  }

  function activePairs() {
    if (app.viewMode === "quad") {
      return [
        { v: vQuad.dijkstra, r: rQuad.dijkstra },
        { v: vQuad.astar, r: rQuad.astar },
        { v: vQuad.bfs, r: rQuad.bfs },
        { v: vQuad.greedy, r: rQuad.greedy },
      ];
    }
    return [{ v: vSingle, r: rSingle }];
  }

  function anyRunning() {
    for (const v of activeVizes()) if (v.state === PV.State.SEARCH || v.state === PV.State.PATH) return true;
    return false;
  }

  function setButtons() {
    const running = anyRunning();
    const paused = activeVizes().some((v) => v.state === PV.State.PAUSED);
    runBtn.disabled = running || paused;
    stepBtn.disabled = running;
    pauseBtn.disabled = !(running || paused);
    pauseBtn.textContent = paused ? "Resume" : "Pause";
    algoEl.disabled = app.viewMode === "quad" || running || paused;
    heurWEl.disabled = app.viewMode === "quad" || running || paused;
  }

  // (Removed: updateAlgoDesc)

  function resetViz(v) {
    v.state = PV.State.IDLE;
    v.prevState = null;
    v.visitedStep = 0;
    v.pathStep = 0;
    v.visitedOrder = [];
    v.path = [];
    v.distToEnd = Infinity;
    v.discoveredAt = null;
    v.visitedAt = null;
    v.totalSteps = 0;
    v.foundMs = null;
  }

  function stopAnim() {
    if (!app.raf) return;
    cancelAnimationFrame(app.raf);
    app.raf = 0;
  }

  function syncTimeline() {
    let max = 1;
    for (const v of activeVizes()) max = Math.max(max, v.totalSteps || 1);
    timelineEl.max = String(max);
    if (!anyRunning()) timelineEl.value = "0";
  }

  function updateStats() {
    if (app.viewMode === "quad") {
      visitedCountEl.textContent = "-";
      pathLenEl.textContent = "-";
      pathCostEl.textContent = "-";
      foundTimeEl.textContent = "-";
      statusEl.textContent = app.editMode ? `multiple (${app.editMode})` : "multiple";
      return;
    }
    const v = vSingle;
    visitedCountEl.textContent = String(Math.min(v.visitedStep, v.visitedOrder.length));
    const pathShown = Math.min(v.pathStep, v.path.length);
    pathLenEl.textContent = v.path.length ? String(Math.max(0, pathShown - 1)) : "0";
    pathCostEl.textContent = v.distToEnd === Infinity ? "∞" : String(v.distToEnd.toFixed(2));
    foundTimeEl.textContent = v.foundMs == null ? "-" : `${(v.foundMs / 1000).toFixed(2)}s`;
    statusEl.textContent = app.editMode ? `${v.state} (${app.editMode})` : v.state;
  }

  function computeBench() {
    const o = opts();
    const rows = [];
    for (const a of BENCH_ALGOS) {
      const t0 = performance.now();
      const r = PV.runAlgorithm(a.key, grid, o);
      const t1 = performance.now();
      rows.push({
        key: a.key,
        name: a.name,
        ms: t1 - t0,
        visited: r.visitedOrder.length,
        steps: r.path.length ? Math.max(0, r.path.length - 1) : 0,
        cost: r.distToEnd === Infinity ? Infinity : r.distToEnd,
      });
    }
    return rows;
  }

  function renderScoreboard(bench) {
    if (!scoreboardEl) return;
    const rankRows = bench
      .slice()
      .sort((a, b) => {
        // Prefer found solutions; then lowest cost; then visited; then time.
        const af = Number(a.cost !== Infinity);
        const bf = Number(b.cost !== Infinity);
        if (af !== bf) return bf - af;
        if (a.cost !== b.cost) return a.cost - b.cost;
        if (a.visited !== b.visited) return a.visited - b.visited;
        return a.ms - b.ms;
      })
      .map((r, i) => ({ ...r, rank: i + 1 }));

    scoreboardEl.innerHTML =
      `<div>Benchmark (same grid, same options). Rank prefers cheapest path cost.</div>` +
      `<table><thead><tr><th>#</th><th>algo</th><th>ms</th><th>visited</th><th>steps</th><th>cost</th></tr></thead><tbody>` +
      rankRows
        .map((r) => {
          const cost = r.cost === Infinity ? "∞" : r.cost.toFixed(2);
          return `<tr><td>${r.rank}</td><td>${r.name}</td><td>${r.ms.toFixed(2)}</td><td>${r.visited}</td><td>${r.steps}</td><td>${cost}</td></tr>`;
        })
        .join("") +
      `</tbody></table>`;
  }

  function drawOne(r, v) {
    const { ctx, canvas } = r;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let y = 0; y < PV.H; y++) {
      for (let x = 0; x < PV.W; x++) {
        const i = PV.idx(x, y);
        if (grid.walls[i]) {
          r.drawCell(x, y, PV.colors.wall);
          continue;
        }
        const w = Math.max(1, grid.weights[i] || 1);
        r.drawCell(x, y, PV.colors.empty);
        const px = r.padX + x * r.cell;
        const py = r.padY + y * r.cell;
        ctx.fillStyle = PV.weightColor(w);
        ctx.fillRect(px, py, r.cell, r.cell);
        ctx.strokeStyle = PV.colors.grid;
        ctx.strokeRect(px + 0.5, py + 0.5, r.cell - 1, r.cell - 1);
      }
    }

    if (v.discoveredAt && v.visitedAt && v.state !== PV.State.IDLE) {
      for (let i = 0; i < PV.N; i++) {
        if (grid.walls[i]) continue;
        if (v.discoveredAt[i] === -1) continue;
        if (v.visitedAt[i] !== -1) continue;
        if (v.discoveredAt[i] > v.visitedStep) continue;
        r.drawCell(i % PV.W, (i / PV.W) | 0, PV.colors.frontier);
      }
    }

    for (let k = 0; k < v.visitedStep && k < v.visitedOrder.length; k++) {
      const i = v.visitedOrder[k];
      if (grid.walls[i]) continue;
      r.drawCell(i % PV.W, (i / PV.W) | 0, PV.colors.visited);
    }

    if (v.state === PV.State.SEARCH && v.visitedStep > 0 && v.visitedOrder.length) {
      const i = v.visitedOrder[Math.min(v.visitedStep - 1, v.visitedOrder.length - 1)];
      r.strokeCell(i % PV.W, (i / PV.W) | 0, PV.colors.currentStroke, 3);
    }

    for (let k = 0; k < v.pathStep && k < v.path.length; k++) {
      const i = v.path[k];
      r.drawCell(i % PV.W, (i / PV.W) | 0, PV.colors.path);
    }

    r.drawCell(grid.start.x, grid.start.y, PV.colors.start);
    r.drawCell(grid.end.x, grid.end.y, PV.colors.end);
  }

  function drawAll() {
    for (const p of activePairs()) drawOne(p.r, p.v);
  }

  function resetAllViz() {
    Sound.stop();
    stopAnim();
    resetViz(vSingle);
    resetViz(vQuad.dijkstra);
    resetViz(vQuad.astar);
    resetViz(vQuad.bfs);
    resetViz(vQuad.greedy);
    resetQuadTitles();
    renderScoreboard(computeBench());
    syncTimeline();
    updateStats();
    drawAll();
    setButtons();
  }

  function compute(v) {
    const r = PV.runAlgorithm(v.algoKey, grid, opts());
    v.visitedOrder = r.visitedOrder;
    v.path = r.path;
    v.distToEnd = r.distToEnd;
    v.discoveredAt = r.discoveredAt;
    v.visitedAt = r.visitedAt;
    v.visitedStep = 0;
    v.pathStep = 0;
    v.state = PV.State.SEARCH;
    v.totalSteps = v.visitedOrder.length + v.path.length;
  }

  function advance(v, steps) {
    let searchEnded = false;
    let foundEnd = false;
    const t = PV.idx(grid.end.x, grid.end.y);

    if (v.state === PV.State.SEARCH) {
      v.visitedStep = PV.clamp(v.visitedStep + steps, 0, v.visitedOrder.length);
      if (v.path.length && v.visitedStep > 0) {
        const last = v.visitedOrder[Math.min(v.visitedStep - 1, v.visitedOrder.length - 1)];
        if (last === t) {
          v.state = PV.State.PATH;
          searchEnded = true;
          foundEnd = true;
        }
      }
      if (v.visitedStep >= v.visitedOrder.length) {
        v.state = v.path.length ? PV.State.PATH : PV.State.DONE;
        searchEnded = true;
      }
    }

    if (v.state === PV.State.PATH) {
      v.pathStep = PV.clamp(v.pathStep + steps, 0, v.path.length);
      if (v.pathStep >= v.path.length) v.state = PV.State.DONE;
    }

    return { searchEnded, foundEnd };
  }

  function startAnim() {
    if (app.raf) return;
    app.lastFrame = performance.now();
    app.raf = requestAnimationFrame(tick);
  }

  function tick(now) {
    const vizes = activeVizes();
    if (!vizes.some((v) => v.state === PV.State.SEARCH || v.state === PV.State.PATH)) {
      Sound.stop();
      stopAnim();
      setButtons();
      updateStats();
      return;
    }

    const dt = Math.max(0, now - app.lastFrame);
    app.lastFrame = now;
    const steps = Math.max(1, Math.floor((dt / 1000) * Number(speedEl.value)));

    // Stop sound on the first "found end" transition.
    let anyFoundThisFrame = false;

    for (const v of vizes) {
      if (v.state !== PV.State.SEARCH && v.state !== PV.State.PATH) continue;
      const { foundEnd } = advance(v, steps);
      if (foundEnd) {
        anyFoundThisFrame = true;
        if (v.foundMs == null) v.foundMs = now - app.runStartMs;
      }
      if (foundEnd && app.viewMode === "single") Sound.stop();
    }

    if (app.viewMode === "quad" && anyFoundThisFrame) Sound.stop();
    if (app.viewMode === "quad") updateQuadRanks();

    drawAll();
    updateStats();
    app.raf = requestAnimationFrame(tick);
  }

  function scrubTo(value) {
    stopAnim();
    Sound.stop();
    const t = Number(value) | 0;
    for (const v of activeVizes()) {
      if (!v.visitedOrder.length && !v.path.length) continue;
      v.state = PV.State.PAUSED;
      v.prevState = null;
      const local = PV.clamp(t, 0, v.totalSteps);
      if (local <= v.visitedOrder.length) {
        v.visitedStep = local;
        v.pathStep = 0;
      } else {
        v.visitedStep = v.visitedOrder.length;
        v.pathStep = local - v.visitedOrder.length;
      }
    }
    setButtons();
    updateStats();
    drawAll();
  }

  function toggleWall(cellPos) {
    const i = PV.idx(cellPos.x, cellPos.y);
    const isStart = cellPos.x === grid.start.x && cellPos.y === grid.start.y;
    const isEnd = cellPos.x === grid.end.x && cellPos.y === grid.end.y;
    if (isStart || isEnd) return;
    grid.walls[i] = app.drawWallTo;
    if (grid.walls[i]) grid.weights[i] = 1;
  }

  function paintWeight(cellPos) {
    const i = PV.idx(cellPos.x, cellPos.y);
    const isStart = cellPos.x === grid.start.x && cellPos.y === grid.start.y;
    const isEnd = cellPos.x === grid.end.x && cellPos.y === grid.end.y;
    if (isStart || isEnd) return;
    if (grid.walls[i]) return;
    grid.weights[i] = PV.clamp(Number(app.paintWeight) | 0, 1, 5);
  }

  function setStart(cellPos) {
    if (cellPos.x === grid.end.x && cellPos.y === grid.end.y) return;
    grid.start = { x: cellPos.x, y: cellPos.y };
    grid.walls[PV.idx(cellPos.x, cellPos.y)] = 0;
    grid.weights[PV.idx(cellPos.x, cellPos.y)] = 1;
  }

  function setEnd(cellPos) {
    if (cellPos.x === grid.start.x && cellPos.y === grid.start.y) return;
    grid.end = { x: cellPos.x, y: cellPos.y };
    grid.walls[PV.idx(cellPos.x, cellPos.y)] = 0;
    grid.weights[PV.idx(cellPos.x, cellPos.y)] = 1;
  }

  function handleDown(r, e) {
    const cellPos = r.mouseToCell(e);
    if (!cellPos) return;
    app.mouseDown = true;

    if (app.editMode === "setStart") {
      setStart(cellPos);
      app.editMode = null;
      resetAllViz();
      return;
    }
    if (app.editMode === "setEnd") {
      setEnd(cellPos);
      app.editMode = null;
      resetAllViz();
      return;
    }
    if (anyRunning()) return;

    if (app.paintMode === "weights") {
      paintWeight(cellPos);
      resetAllViz();
      return;
    }

    const i = PV.idx(cellPos.x, cellPos.y);
    app.drawWallTo = grid.walls[i] ? 0 : 1;
    toggleWall(cellPos);
    resetAllViz();
  }

  function handleMove(r, e) {
    if (!app.mouseDown) return;
    const cellPos = r.mouseToCell(e);
    if (!cellPos) return;
    if (anyRunning()) return;
    if (app.paintMode === "weights") paintWeight(cellPos);
    else toggleWall(cellPos);
    drawAll();
  }

  function wireCanvas(r) {
    r.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    r.canvas.addEventListener("mousedown", (e) => handleDown(r, e));
    r.canvas.addEventListener("mousemove", (e) => handleMove(r, e));
  }

  wireCanvas(rSingle);
  wireCanvas(rQuad.dijkstra);
  wireCanvas(rQuad.astar);
  wireCanvas(rQuad.bfs);
  wireCanvas(rQuad.greedy);

  window.addEventListener("mouseup", () => {
    app.mouseDown = false;
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "s" || e.key === "S") app.editMode = "setStart";
    if (e.key === "e" || e.key === "E") app.editMode = "setEnd";
    if (e.key === "Escape") app.editMode = null;
    updateStats();
  });

  function setViewMode(mode) {
    app.viewMode = mode;
    if (mode === "quad") {
      singleStageEl.classList.add("hidden");
      quadStageEl.classList.remove("hidden");
    } else {
      quadStageEl.classList.add("hidden");
      singleStageEl.classList.remove("hidden");
    }
    Sound.stop();
    resetAllViz();
  }

  viewModeEl.addEventListener("change", () => setViewMode(String(viewModeEl.value)));
  algoEl.addEventListener("change", () => resetAllViz());
  heurWEl.addEventListener("input", () => resetAllViz());
  diagEl.addEventListener("change", () => resetAllViz());
  cornerCutEl.addEventListener("change", () => resetAllViz());
  timelineEl.addEventListener("input", () => scrubTo(timelineEl.value));

  paintModeEl.addEventListener("change", () => {
    app.paintMode = String(paintModeEl.value);
  });
  paintWeightEl.addEventListener("change", () => {
    app.paintWeight = Number(paintWeightEl.value) | 0;
  });

  runBtn.addEventListener("click", async () => {
    resetAllViz();
    app.runStartMs = performance.now();
    if (app.viewMode === "single") vSingle.algoKey = String(algoEl.value);
    for (const v of activeVizes()) compute(v);
    syncTimeline();
    setButtons();
    updateStats();
    drawAll();
    await Sound.play();
    startAnim();
  });

  stepBtn.addEventListener("click", () => {
    if (anyRunning()) return;
    if (app.viewMode === "single" && (vSingle.state === PV.State.IDLE || vSingle.state === PV.State.DONE)) {
      vSingle.algoKey = String(algoEl.value);
    }
    for (const v of activeVizes()) {
      if (v.state === PV.State.IDLE || v.state === PV.State.DONE) compute(v);
      advance(v, 1);
    }
    setButtons();
    updateStats();
    drawAll();
  });

  pauseBtn.addEventListener("click", async () => {
    const vizes = activeVizes();
    const paused = vizes.some((v) => v.state === PV.State.PAUSED);
    if (paused) {
      for (const v of vizes) {
        if (v.state !== PV.State.PAUSED) continue;
        v.state = v.prevState || PV.State.SEARCH;
        v.prevState = null;
      }
      setButtons();
      updateStats();
      drawAll();
      if (app.viewMode === "single" && vSingle.state === PV.State.SEARCH) await Sound.play();
      startAnim();
      return;
    }
    stopAnim();
    Sound.pause();
    for (const v of vizes) {
      if (v.state === PV.State.SEARCH || v.state === PV.State.PATH) {
        v.prevState = v.state;
        v.state = PV.State.PAUSED;
      }
    }
    setButtons();
    updateStats();
  });

  resetBtn.addEventListener("click", () => resetAllViz());

  clearWallsBtn.addEventListener("click", () => {
    grid.walls.fill(0);
    resetAllViz();
  });

  randomWallsBtn.addEventListener("click", () => {
    const density = 0.26;
    for (let y = 0; y < PV.H; y++) {
      for (let x = 0; x < PV.W; x++) {
        const atStart = x === grid.start.x && y === grid.start.y;
        const atEnd = x === grid.end.x && y === grid.end.y;
        grid.walls[PV.idx(x, y)] = atStart || atEnd ? 0 : Math.random() < density ? 1 : 0;
      }
    }
    for (let i = 0; i < PV.N; i++) if (grid.walls[i]) grid.weights[i] = 1;
    resetAllViz();
  });

  randomWeightsBtn.addEventListener("click", () => {
    for (let y = 0; y < PV.H; y++) {
      for (let x = 0; x < PV.W; x++) {
        const i = PV.idx(x, y);
        if (grid.walls[i]) {
          grid.weights[i] = 1;
          continue;
        }
        const atStart = x === grid.start.x && y === grid.start.y;
        const atEnd = x === grid.end.x && y === grid.end.y;
        if (atStart || atEnd) {
          grid.weights[i] = 1;
          continue;
        }
        const r = Math.random();
        grid.weights[i] = r < 0.55 ? 1 : r < 0.75 ? 2 : r < 0.88 ? 3 : r < 0.96 ? 4 : 5;
      }
    }
    resetAllViz();
  });

  mazeBtn.addEventListener("click", () => {
    PV.generateMaze(grid, Number(braidEl.value) | 0);
    resetAllViz();
  });

  // (Removed: Compare/Map sidebar actions)

  function resetQuadTitles() {
    if (!titleEls.dijkstra) return;
    titleEls.dijkstra.textContent = "Dijkstra";
    titleEls.astar.textContent = "A*";
    titleEls.bfs.textContent = "BFS";
    titleEls.greedy.textContent = "Greedy";
  }

  function ordinal(n) {
    if (n === 1) return "1st";
    if (n === 2) return "2nd";
    if (n === 3) return "3rd";
    return `${n}th`;
  }

  function updateQuadRanks() {
    if (app.viewMode !== "quad") return;
    const entries = [
      { key: "dijkstra", v: vQuad.dijkstra },
      { key: "astar", v: vQuad.astar },
      { key: "bfs", v: vQuad.bfs },
      { key: "greedy", v: vQuad.greedy },
    ];
    const finished = entries
      .filter((e) => e.v.foundMs != null)
      .sort((a, b) => a.v.foundMs - b.v.foundMs);

    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const el = titleEls[e.key];
      if (!el) continue;
      const base =
        e.key === "dijkstra" ? "Dijkstra" : e.key === "astar" ? "A*" : e.key === "bfs" ? "BFS" : "Greedy";
      if (e.v.foundMs == null) {
        el.textContent = base;
        continue;
      }
      const rank = finished.findIndex((x) => x.key === e.key) + 1;
      el.textContent = `${base} ${ordinal(rank)} ${(e.v.foundMs / 1000).toFixed(2)}s`;
    }
  }

  // Init
  app.paintMode = String(paintModeEl.value);
  app.paintWeight = Number(paintWeightEl.value) | 0;
  app.runStartMs = 0;
  setViewMode(String(viewModeEl.value || "single"));

  window.PathApp = {
    stop: () => resetAllViz(),
  };
})();
