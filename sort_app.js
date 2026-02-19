(() => {
  const Sound = window.VA_Sound;

  const canvas = document.getElementById("sortCanvas");
  const ctx = canvas.getContext("2d");

  const viewEl = document.getElementById("sortViewMode");
  const singleStageEl = document.getElementById("sortSingleStage");
  const quadStageEl = document.getElementById("sortQuadStage");
  const quadTitles = [
    document.getElementById("sort_title_0"),
    document.getElementById("sort_title_1"),
    document.getElementById("sort_title_2"),
    document.getElementById("sort_title_3"),
  ];
  const quadCanvases = [
    document.getElementById("sort_canvas_0"),
    document.getElementById("sort_canvas_1"),
    document.getElementById("sort_canvas_2"),
    document.getElementById("sort_canvas_3"),
  ];
  const quadCtxs = quadCanvases.map((c) => c.getContext("2d"));

  const runBtn = document.getElementById("runSortBtn");
  const stepBtn = document.getElementById("stepSortBtn");
  const pauseBtn = document.getElementById("pauseSortBtn");
  const resetBtn = document.getElementById("resetSortBtn");
  const shuffleBtn = document.getElementById("shuffleSortBtn");
  const algoEl = document.getElementById("sortAlgo");
  const sizeEl = document.getElementById("sortSize");
  const speedEl = document.getElementById("sortSpeed");

  const descEl = document.getElementById("sortAlgoDesc");
  const cmpEl = document.getElementById("sortCmp");
  const writesEl = document.getElementById("sortWrites");
  const timeEl = document.getElementById("sortTime");
  const statusEl = document.getElementById("sortStatus");
  const scoreboardEl = document.getElementById("sortScoreboard");

  const State = { IDLE: "idle", RUN: "run", PAUSED: "paused", DONE: "done" };

  const algoInfo = {
    bubble: "Bubble sort: repeatedly swaps adjacent out-of-order items. O(n^2) time, O(1) space.",
    selection: "Selection sort: selects min and swaps into position. O(n^2) time, O(1) space.",
    insertion: "Insertion sort: grows a sorted prefix by shifting. O(n^2) worst-case, fast on nearly sorted, O(1) space.",
    merge: "Merge sort: divide and merge with writes. O(n log n) time, O(n) space.",
    quick: "Quick sort (Lomuto): partition around pivot. O(n log n) average, O(n^2) worst-case, O(log n) stack.",
    heap: "Heap sort: heapify then pop max. O(n log n) time, O(1) space.",
  };

  const s = {
    state: State.IDLE,
    arr: [],
    initial: [],
    ops: [],
    opIndex: 0,
    cmp: 0,
    writes: 0,
    startMs: 0,
    elapsedMs: null,
    raf: 0,
    lastFrame: 0,
    lastOp: null,
  };

  const quad = {
    algos: ["bubble", "insertion", "merge", "quick"],
    v: [],
    raf: 0,
    lastFrame: 0,
    startMs: 0,
  };

  function randPerm(n) {
    const a = Array.from({ length: n }, (_, i) => i + 1);
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function recordSortOps(algoKey, input) {
    const a = input.slice();
    const ops = [];

    function cmp(i, j) {
      ops.push({ t: "cmp", i, j });
    }
    function swp(i, j) {
      ops.push({ t: "swp", i, j });
      [a[i], a[j]] = [a[j], a[i]];
    }
    function wr(i, v) {
      ops.push({ t: "wr", i, v });
      a[i] = v;
    }

    if (algoKey === "bubble") {
      for (let end = a.length - 1; end > 0; end--) {
        let swapped = false;
        for (let i = 0; i < end; i++) {
          cmp(i, i + 1);
          if (a[i] > a[i + 1]) {
            swp(i, i + 1);
            swapped = true;
          }
        }
        if (!swapped) break;
      }
    } else if (algoKey === "selection") {
      for (let i = 0; i < a.length; i++) {
        let m = i;
        for (let j = i + 1; j < a.length; j++) {
          cmp(m, j);
          if (a[j] < a[m]) m = j;
        }
        if (m !== i) swp(i, m);
      }
    } else if (algoKey === "insertion") {
      for (let i = 1; i < a.length; i++) {
        const key = a[i];
        let j = i - 1;
        while (j >= 0) {
          cmp(j, i);
          if (a[j] <= key) break;
          wr(j + 1, a[j]);
          j--;
        }
        wr(j + 1, key);
      }
    } else if (algoKey === "merge") {
      const tmp = new Array(a.length);
      function merge(lo, mid, hi) {
        let i = lo;
        let j = mid;
        let k = lo;
        while (i < mid && j < hi) {
          cmp(i, j);
          if (a[i] <= a[j]) tmp[k++] = a[i++];
          else tmp[k++] = a[j++];
        }
        while (i < mid) tmp[k++] = a[i++];
        while (j < hi) tmp[k++] = a[j++];
        for (let p = lo; p < hi; p++) wr(p, tmp[p]);
      }
      function rec(lo, hi) {
        if (hi - lo <= 1) return;
        const mid = (lo + hi) >> 1;
        rec(lo, mid);
        rec(mid, hi);
        merge(lo, mid, hi);
      }
      rec(0, a.length);
    } else if (algoKey === "quick") {
      function part(lo, hi) {
        const pivot = a[hi];
        let i = lo;
        for (let j = lo; j < hi; j++) {
          cmp(j, hi);
          if (a[j] < pivot) {
            if (i !== j) swp(i, j);
            i++;
          }
        }
        if (i !== hi) swp(i, hi);
        return i;
      }
      function rec(lo, hi) {
        if (lo >= hi) return;
        const p = part(lo, hi);
        rec(lo, p - 1);
        rec(p + 1, hi);
      }
      rec(0, a.length - 1);
    } else if (algoKey === "heap") {
      function siftDown(i, n) {
        for (;;) {
          const l = i * 2 + 1;
          const r = l + 1;
          let m = i;
          if (l < n) {
            cmp(m, l);
            if (a[l] > a[m]) m = l;
          }
          if (r < n) {
            cmp(m, r);
            if (a[r] > a[m]) m = r;
          }
          if (m === i) break;
          swp(i, m);
          i = m;
        }
      }
      for (let i = (a.length >> 1) - 1; i >= 0; i--) siftDown(i, a.length);
      for (let end = a.length - 1; end > 0; end--) {
        swp(0, end);
        siftDown(0, end);
      }
    }

    return ops;
  }

  function applyOp(op) {
    if (!op) return;
    if (op.t === "cmp") s.cmp++;
    if (op.t === "swp") {
      s.writes += 2;
      const { i, j } = op;
      [s.arr[i], s.arr[j]] = [s.arr[j], s.arr[i]];
    }
    if (op.t === "wr") {
      s.writes += 1;
      s.arr[op.i] = op.v;
    }
  }

  function drawBars(drawCtx, drawCanvas, arr, lastOp, done) {
    drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
    const n = arr.length || 1;
    const w = drawCanvas.width / n;
    const max = n;
    const pad = 20;
    const hMax = drawCanvas.height - pad * 2;

    let hiA = -1;
    let hiB = -1;
    if (lastOp && (lastOp.t === "cmp" || lastOp.t === "swp")) {
      hiA = lastOp.i;
      hiB = lastOp.j;
    } else if (lastOp && lastOp.t === "wr") {
      hiA = lastOp.i;
    }

    for (let i = 0; i < n; i++) {
      const v = arr[i];
      const bh = (v / max) * hMax;
      const x = i * w;
      const y = drawCanvas.height - pad - bh;

      const isHi = i === hiA || i === hiB;
      drawCtx.fillStyle = isHi ? "rgba(71,166,255,0.85)" : "rgba(233,238,252,0.22)";
      drawCtx.fillRect(x + 1, y, Math.max(1, w - 2), bh);
    }

    if (done) {
      drawCtx.fillStyle = "rgba(255,210,74,0.10)";
      drawCtx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);
    }
  }

  function setButtons() {
    const isQuad = String(viewEl.value) === "quad";
    const running = isQuad ? quad.v.some((v) => v.state === State.RUN) : s.state === State.RUN;
    const paused = isQuad ? quad.v.some((v) => v.state === State.PAUSED) : s.state === State.PAUSED;
    runBtn.disabled = running;
    stepBtn.disabled = running;
    pauseBtn.disabled = !(running || paused);
    pauseBtn.textContent = paused ? "Resume" : "Pause";
    algoEl.disabled = isQuad;
  }

  function updateDesc() {
    descEl.textContent = algoInfo[String(algoEl.value)] || "";
  }

  function updateStats() {
    const isQuad = String(viewEl.value) === "quad";
    if (isQuad) {
      cmpEl.textContent = "-";
      writesEl.textContent = "-";
      timeEl.textContent = "-";
      const anyRun = quad.v.some((v) => v.state === State.RUN);
      const anyPause = quad.v.some((v) => v.state === State.PAUSED);
      const allDone = quad.v.length && quad.v.every((v) => v.state === State.DONE);
      statusEl.textContent = anyRun ? State.RUN : anyPause ? State.PAUSED : allDone ? State.DONE : State.IDLE;
      return;
    }
    cmpEl.textContent = String(s.cmp);
    writesEl.textContent = String(s.writes);
    timeEl.textContent = s.elapsedMs == null ? "-" : `${(s.elapsedMs / 1000).toFixed(2)}s`;
    statusEl.textContent = s.state;
  }

  function draw() {
    const isQuad = String(viewEl.value) === "quad";
    if (!isQuad) {
      drawBars(ctx, canvas, s.arr, s.lastOp, s.state === State.DONE);
      return;
    }
    for (let i = 0; i < quad.v.length; i++) {
      const v = quad.v[i];
      drawBars(quadCtxs[i], quadCanvases[i], v.arr, v.lastOp, v.state === State.DONE);
    }
  }

  function resetRunOnly() {
    Sound.stop();
    cancelAnimationFrame(s.raf);
    s.raf = 0;
    s.lastFrame = 0;
    s.ops = [];
    s.opIndex = 0;
    s.cmp = 0;
    s.writes = 0;
    s.startMs = 0;
    s.elapsedMs = null;
    s.lastOp = null;
    s.state = State.IDLE;
    setButtons();
    updateStats();
    draw();
  }

  function resetQuadOnly() {
    Sound.stop();
    cancelAnimationFrame(quad.raf);
    quad.raf = 0;
    quad.lastFrame = 0;
    quad.startMs = 0;
    quad.v = quad.algos.map((key) => ({
      key,
      name: key === "bubble" ? "Bubble" : key === "insertion" ? "Insertion" : key === "merge" ? "Merge" : "Quick",
      state: State.IDLE,
      arr: [],
      ops: [],
      opIndex: 0,
      cmp: 0,
      writes: 0,
      lastOp: null,
      elapsedMs: null,
      finishMs: null,
      opCount: 0,
    }));
    for (const t of quadTitles) if (t) t.textContent = "";
    setButtons();
    updateStats();
    draw();
    renderScoreboard();
  }

  function resetAll() {
    const n = Number(sizeEl.value) | 0;
    s.initial = randPerm(n);
    s.arr = s.initial.slice();
    resetRunOnly();
    resetQuadOnly();
  }

  function run() {
    const isQuad = String(viewEl.value) === "quad";
    if (isQuad) return runQuad();
    resetRunOnly();
    s.arr = s.initial.slice();
    s.ops = recordSortOps(String(algoEl.value), s.initial);
    s.state = State.RUN;
    s.startMs = performance.now();
    setButtons();
    updateStats();
    draw();
    Sound.play();
    s.lastFrame = performance.now();
    s.raf = requestAnimationFrame(tick);
  }

  function step() {
    const isQuad = String(viewEl.value) === "quad";
    if (isQuad) return stepQuad();
    if (s.state === State.RUN) return;
    if (s.state === State.IDLE || s.state === State.DONE) {
      resetRunOnly();
      s.arr = s.initial.slice();
      s.ops = recordSortOps(String(algoEl.value), s.initial);
      s.state = State.PAUSED;
    }
    const op = s.ops[s.opIndex++];
    s.lastOp = op || null;
    applyOp(op);
    if (s.opIndex >= s.ops.length) {
      s.state = State.DONE;
      s.elapsedMs = performance.now() - s.startMs;
      Sound.stop();
    }
    setButtons();
    updateStats();
    draw();
  }

  function togglePause() {
    const isQuad = String(viewEl.value) === "quad";
    if (isQuad) return togglePauseQuad();
    if (s.state === State.PAUSED) {
      s.state = State.RUN;
      setButtons();
      updateStats();
      Sound.play();
      s.lastFrame = performance.now();
      s.raf = requestAnimationFrame(tick);
      return;
    }
    if (s.state === State.RUN) {
      s.state = State.PAUSED;
      cancelAnimationFrame(s.raf);
      s.raf = 0;
      Sound.pause();
      setButtons();
      updateStats();
    }
  }

  function tick(now) {
    if (s.state !== State.RUN) return;
    const dt = Math.max(0, now - s.lastFrame);
    s.lastFrame = now;
    const steps = Math.max(1, Math.floor((dt / 1000) * Number(speedEl.value)));
    for (let k = 0; k < steps; k++) {
      const op = s.ops[s.opIndex++];
      s.lastOp = op || null;
      applyOp(op);
      if (s.opIndex >= s.ops.length) {
        s.state = State.DONE;
        s.elapsedMs = performance.now() - s.startMs;
        Sound.stop();
        cancelAnimationFrame(s.raf);
        s.raf = 0;
        break;
      }
    }
    setButtons();
    updateStats();
    draw();
    if (s.state === State.RUN) s.raf = requestAnimationFrame(tick);
  }

  function ordinal(n) {
    if (n === 1) return "1st";
    if (n === 2) return "2nd";
    if (n === 3) return "3rd";
    return `${n}th`;
  }

  function updateQuadTitles() {
    const finished = quad.v.filter((v) => v.finishMs != null).slice().sort((a, b) => a.finishMs - b.finishMs);
    for (let i = 0; i < quad.v.length; i++) {
      const v = quad.v[i];
      const el = quadTitles[i];
      if (!el) continue;
      if (v.finishMs == null) {
        el.textContent = v.name;
        continue;
      }
      const rank = finished.findIndex((x) => x.key === v.key) + 1;
      el.textContent = `${v.name} ${ordinal(rank)} ${(v.finishMs / 1000).toFixed(2)}s`;
    }
  }

  function renderScoreboard() {
    if (!scoreboardEl) return;
    const isQuad = String(viewEl.value) === "quad";
    const rows = isQuad ? quad.v : [];
    if (!isQuad) {
      scoreboardEl.textContent = "Switch View to 4-up Compare to see rankings.";
      return;
    }
    const ranked = rows
      .slice()
      .sort((a, b) => {
        const af = a.finishMs == null ? Infinity : a.finishMs;
        const bf = b.finishMs == null ? Infinity : b.finishMs;
        if (af !== bf) return af - bf;
        if (a.cmp !== b.cmp) return a.cmp - b.cmp;
        if (a.writes !== b.writes) return a.writes - b.writes;
        return a.opCount - b.opCount;
      })
      .map((r, i) => ({ ...r, rank: i + 1 }));

    scoreboardEl.innerHTML =
      `<div>4-up compare (same array).</div>` +
      `<table><thead><tr><th>#</th><th>algo</th><th>finish</th><th>cmp</th><th>writes</th><th>ops</th></tr></thead><tbody>` +
      ranked
        .map((r) => {
          const t = r.finishMs == null ? "-" : `${(r.finishMs / 1000).toFixed(2)}s`;
          return `<tr><td>${r.rank}</td><td>${r.name}</td><td>${t}</td><td>${r.cmp}</td><td>${r.writes}</td><td>${r.opCount}</td></tr>`;
        })
        .join("") +
      `</tbody></table>`;
  }

  function runQuad() {
    resetQuadOnly();
    quad.startMs = performance.now();
    for (const v of quad.v) {
      v.arr = s.initial.slice();
      v.ops = recordSortOps(v.key, s.initial);
      v.opCount = v.ops.length;
      v.state = State.RUN;
      v.opIndex = 0;
      v.cmp = 0;
      v.writes = 0;
      v.lastOp = null;
      v.finishMs = null;
    }
    setButtons();
    updateStats();
    draw();
    Sound.play();
    quad.lastFrame = performance.now();
    quad.raf = requestAnimationFrame(tickQuad);
  }

  function stepQuad() {
    if (quad.v.some((v) => v.state === State.RUN)) return;
    if (!quad.v.length || quad.v.every((v) => v.state === State.IDLE || v.state === State.DONE)) {
      resetQuadOnly();
      quad.startMs = performance.now();
      for (const v of quad.v) {
        v.arr = s.initial.slice();
        v.ops = recordSortOps(v.key, s.initial);
        v.opCount = v.ops.length;
        v.state = State.PAUSED;
      }
    }

    for (const v of quad.v) {
      if (v.state === State.DONE) continue;
      const op = v.ops[v.opIndex++];
      v.lastOp = op || null;
      // Apply with local counters.
      if (op) {
        if (op.t === "cmp") v.cmp++;
        if (op.t === "swp") {
          v.writes += 2;
          const { i, j } = op;
          [v.arr[i], v.arr[j]] = [v.arr[j], v.arr[i]];
        }
        if (op.t === "wr") {
          v.writes += 1;
          v.arr[op.i] = op.v;
        }
      }
      if (v.opIndex >= v.ops.length) {
        v.state = State.DONE;
        v.finishMs = performance.now() - quad.startMs;
      }
    }
    updateQuadTitles();
    renderScoreboard();
    setButtons();
    updateStats();
    draw();
  }

  function togglePauseQuad() {
    const paused = quad.v.some((v) => v.state === State.PAUSED);
    if (paused) {
      for (const v of quad.v) if (v.state === State.PAUSED) v.state = State.RUN;
      setButtons();
      updateStats();
      Sound.play();
      quad.lastFrame = performance.now();
      quad.raf = requestAnimationFrame(tickQuad);
      return;
    }
    if (quad.v.some((v) => v.state === State.RUN)) {
      cancelAnimationFrame(quad.raf);
      quad.raf = 0;
      for (const v of quad.v) if (v.state === State.RUN) v.state = State.PAUSED;
      Sound.pause();
      setButtons();
      updateStats();
    }
  }

  function tickQuad(now) {
    if (!quad.v.some((v) => v.state === State.RUN)) {
      Sound.stop();
      cancelAnimationFrame(quad.raf);
      quad.raf = 0;
      updateQuadTitles();
      renderScoreboard();
      setButtons();
      updateStats();
      draw();
      return;
    }

    const dt = Math.max(0, now - quad.lastFrame);
    quad.lastFrame = now;
    const steps = Math.max(1, Math.floor((dt / 1000) * Number(speedEl.value)));

    for (const v of quad.v) {
      if (v.state !== State.RUN) continue;
      for (let k = 0; k < steps; k++) {
        const op = v.ops[v.opIndex++];
        v.lastOp = op || null;
        if (op) {
          if (op.t === "cmp") v.cmp++;
          if (op.t === "swp") {
            v.writes += 2;
            const { i, j } = op;
            [v.arr[i], v.arr[j]] = [v.arr[j], v.arr[i]];
          }
          if (op.t === "wr") {
            v.writes += 1;
            v.arr[op.i] = op.v;
          }
        }
        if (v.opIndex >= v.ops.length) {
          v.state = State.DONE;
          v.finishMs = performance.now() - quad.startMs;
          break;
        }
      }
    }

    if (quad.v.every((v) => v.state !== State.RUN)) Sound.stop();
    updateQuadTitles();
    renderScoreboard();
    setButtons();
    updateStats();
    draw();
    quad.raf = requestAnimationFrame(tickQuad);
  }

  runBtn.addEventListener("click", () => run());
  stepBtn.addEventListener("click", () => step());
  pauseBtn.addEventListener("click", () => togglePause());
  resetBtn.addEventListener("click", () => resetRunOnly());
  shuffleBtn.addEventListener("click", () => {
    s.initial = randPerm(Number(sizeEl.value) | 0);
    s.arr = s.initial.slice();
    resetRunOnly();
  });
  algoEl.addEventListener("change", () => {
    updateDesc();
    resetRunOnly();
  });
  sizeEl.addEventListener("input", () => resetAll());
  viewEl.addEventListener("change", () => {
    const isQuad = String(viewEl.value) === "quad";
    singleStageEl.classList.toggle("hidden", isQuad);
    quadStageEl.classList.toggle("hidden", !isQuad);
    resetRunOnly();
    resetQuadOnly();
    setButtons();
    updateStats();
    draw();
  });

  function stop() {
    resetRunOnly();
    resetQuadOnly();
  }

  // Init
  updateDesc();
  resetAll();
  singleStageEl.classList.remove("hidden");
  quadStageEl.classList.add("hidden");
  renderScoreboard();
  window.SortApp = { stop };
})();
