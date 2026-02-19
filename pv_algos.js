(() => {
  const PV = window.PV;

  function neighbors(x, y, grid, opts) {
    const out = [];
    const allowDiag = !!opts.allowDiag;

    if (x > 0) out.push({ x: x - 1, y, base: 1 });
    if (x < PV.W - 1) out.push({ x: x + 1, y, base: 1 });
    if (y > 0) out.push({ x, y: y - 1, base: 1 });
    if (y < PV.H - 1) out.push({ x, y: y + 1, base: 1 });
    if (!allowDiag) return out;

    const noCornerCut = !!opts.noCornerCut;
    const checks = [
      { dx: -1, dy: -1, ax: -1, ay: 0, bx: 0, by: -1 },
      { dx: 1, dy: -1, ax: 1, ay: 0, bx: 0, by: -1 },
      { dx: -1, dy: 1, ax: -1, ay: 0, bx: 0, by: 1 },
      { dx: 1, dy: 1, ax: 1, ay: 0, bx: 0, by: 1 },
    ];

    for (const c of checks) {
      const nx = x + c.dx;
      const ny = y + c.dy;
      if (nx < 0 || nx >= PV.W || ny < 0 || ny >= PV.H) continue;
      if (noCornerCut) {
        const ax = x + c.ax;
        const ay = y + c.ay;
        const bx = x + c.bx;
        const by = y + c.by;
        if (grid.walls[PV.idx(ax, ay)] || grid.walls[PV.idx(bx, by)]) continue;
      }
      out.push({ x: nx, y: ny, base: Math.SQRT2 });
    }

    return out;
  }

  function heuristic(x, y, grid, opts) {
    if (opts.allowDiag) return PV.octile(x, y, grid.end.x, grid.end.y);
    return PV.manhattan(x, y, grid.end.x, grid.end.y);
  }

  function runDijkstraWeighted(grid, opts) {
    const dist = new Float64Array(PV.N);
    const prev = new Int32Array(PV.N);
    const closed = new Uint8Array(PV.N);
    const discoveredAt = new Int32Array(PV.N);
    const visitedAt = new Int32Array(PV.N);
    for (let i = 0; i < PV.N; i++) {
      dist[i] = Infinity;
      prev[i] = -1;
      discoveredAt[i] = -1;
      visitedAt[i] = -1;
    }

    const s = PV.idx(grid.start.x, grid.start.y);
    const t = PV.idx(grid.end.x, grid.end.y);
    dist[s] = 0;
    discoveredAt[s] = 0;
    const pq = new PV.MinHeap();
    pq.push({ i: s, d: 0 });

    const visitedOrder = [];
    let step = 0;
    while (pq.size) {
      const cur = pq.pop();
      if (!cur) break;
      if (closed[cur.i]) continue;
      closed[cur.i] = 1;
      visitedAt[cur.i] = step;
      visitedOrder.push(cur.i);
      if (cur.i === t) break;

      const cx = cur.i % PV.W;
      const cy = (cur.i / PV.W) | 0;
      for (const nb of neighbors(cx, cy, grid, opts)) {
        const ni = PV.idx(nb.x, nb.y);
        if (grid.walls[ni]) continue;
        if (closed[ni]) continue;
        const w = Math.max(1, grid.weights[ni] || 1);
        const nd = dist[cur.i] + w * nb.base;
        if (nd < dist[ni]) {
          dist[ni] = nd;
          prev[ni] = cur.i;
          if (discoveredAt[ni] === -1) discoveredAt[ni] = step;
          pq.push({ i: ni, d: nd });
        }
      }
      step++;
    }

    const path = dist[t] === Infinity ? [] : PV.reconstructPath(prev, s, t);
    return { visitedOrder, path, distToEnd: dist[t], discoveredAt, visitedAt };
  }

  function runAStarWeighted(grid, opts, heurW) {
    const g = new Float64Array(PV.N);
    const prev = new Int32Array(PV.N);
    const closed = new Uint8Array(PV.N);
    const discoveredAt = new Int32Array(PV.N);
    const visitedAt = new Int32Array(PV.N);
    for (let i = 0; i < PV.N; i++) {
      g[i] = Infinity;
      prev[i] = -1;
      discoveredAt[i] = -1;
      visitedAt[i] = -1;
    }

    const s = PV.idx(grid.start.x, grid.start.y);
    const t = PV.idx(grid.end.x, grid.end.y);
    g[s] = 0;
    discoveredAt[s] = 0;

    const pq = new PV.MinHeap();
    pq.push({ i: s, d: 0 });

    const visitedOrder = [];
    let step = 0;
    while (pq.size) {
      const cur = pq.pop();
      if (!cur) break;
      if (closed[cur.i]) continue;
      closed[cur.i] = 1;
      visitedAt[cur.i] = step;
      visitedOrder.push(cur.i);
      if (cur.i === t) break;

      const cx = cur.i % PV.W;
      const cy = (cur.i / PV.W) | 0;
      for (const nb of neighbors(cx, cy, grid, opts)) {
        const ni = PV.idx(nb.x, nb.y);
        if (grid.walls[ni]) continue;
        if (closed[ni]) continue;
        const w = Math.max(1, grid.weights[ni] || 1);
        const ng = g[cur.i] + w * nb.base;
        if (ng < g[ni]) {
          g[ni] = ng;
          prev[ni] = cur.i;
          if (discoveredAt[ni] === -1) discoveredAt[ni] = step;
          const h = heuristic(nb.x, nb.y, grid, opts);
          pq.push({ i: ni, d: ng + heurW * h });
        }
      }
      step++;
    }

    const path = g[t] === Infinity ? [] : PV.reconstructPath(prev, s, t);
    return { visitedOrder, path, distToEnd: g[t], discoveredAt, visitedAt };
  }

  function runBfsUnweighted(grid, opts) {
    const dist = new Int32Array(PV.N);
    const prev = new Int32Array(PV.N);
    const discoveredAt = new Int32Array(PV.N);
    const visitedAt = new Int32Array(PV.N);
    dist.fill(-1);
    prev.fill(-1);
    discoveredAt.fill(-1);
    visitedAt.fill(-1);

    const s = PV.idx(grid.start.x, grid.start.y);
    const t = PV.idx(grid.end.x, grid.end.y);
    const q = new Int32Array(PV.N);
    let qh = 0;
    let qt = 0;
    q[qt++] = s;
    dist[s] = 0;
    discoveredAt[s] = 0;

    const visitedOrder = [];
    let step = 0;
    while (qh < qt) {
      const cur = q[qh++];
      visitedAt[cur] = step;
      visitedOrder.push(cur);
      if (cur === t) break;
      const cx = cur % PV.W;
      const cy = (cur / PV.W) | 0;
      for (const nb of neighbors(cx, cy, grid, opts)) {
        const ni = PV.idx(nb.x, nb.y);
        if (grid.walls[ni]) continue;
        if (dist[ni] !== -1) continue;
        dist[ni] = dist[cur] + 1;
        prev[ni] = cur;
        if (discoveredAt[ni] === -1) discoveredAt[ni] = step;
        q[qt++] = ni;
      }
      step++;
    }

    const path = dist[t] === -1 ? [] : PV.reconstructPath(prev, s, t);
    const distToEnd = path.length ? PV.weightedPathCost(path, grid.weights) : Infinity;
    return { visitedOrder, path, distToEnd, discoveredAt, visitedAt };
  }

  function runGreedyBestFirst(grid, opts) {
    const prev = new Int32Array(PV.N);
    const seen = new Uint8Array(PV.N);
    const discoveredAt = new Int32Array(PV.N);
    const visitedAt = new Int32Array(PV.N);
    prev.fill(-1);
    discoveredAt.fill(-1);
    visitedAt.fill(-1);

    const s = PV.idx(grid.start.x, grid.start.y);
    const t = PV.idx(grid.end.x, grid.end.y);
    discoveredAt[s] = 0;
    const pq = new PV.MinHeap();
    pq.push({ i: s, d: heuristic(grid.start.x, grid.start.y, grid, opts) });

    const visitedOrder = [];
    let step = 0;
    while (pq.size) {
      const cur = pq.pop();
      if (!cur) break;
      if (seen[cur.i]) continue;
      seen[cur.i] = 1;
      visitedAt[cur.i] = step;
      visitedOrder.push(cur.i);
      if (cur.i === t) break;

      const cx = cur.i % PV.W;
      const cy = (cur.i / PV.W) | 0;
      for (const nb of neighbors(cx, cy, grid, opts)) {
        const ni = PV.idx(nb.x, nb.y);
        if (grid.walls[ni]) continue;
        if (seen[ni]) continue;
        if (prev[ni] === -1 && ni !== s) prev[ni] = cur.i;
        if (discoveredAt[ni] === -1) discoveredAt[ni] = step;
        pq.push({ i: ni, d: heuristic(nb.x, nb.y, grid, opts) });
      }
      step++;
    }

    const path = seen[t] ? PV.reconstructPath(prev, s, t) : [];
    const distToEnd = path.length ? PV.weightedPathCost(path, grid.weights) : Infinity;
    return { visitedOrder, path, distToEnd, discoveredAt, visitedAt };
  }

  PV.runAlgorithm = function runAlgorithm(algoKey, grid, opts) {
    if (algoKey === "astar") return runAStarWeighted(grid, opts, 1.0);
    if (algoKey === "wastar") return runAStarWeighted(grid, opts, PV.clamp(Number(opts.heurW) || 1.0, 1.0, 4.0));
    if (algoKey === "bfs") return runBfsUnweighted(grid, opts);
    if (algoKey === "greedy") return runGreedyBestFirst(grid, opts);
    return runDijkstraWeighted(grid, opts);
  };
})();

