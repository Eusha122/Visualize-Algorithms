(() => {
  const PV = window.PV;

  function nearestOdd(v, max) {
    const hi = max - 2;
    let x = PV.clamp(v, 1, hi);
    if (x % 2 === 1) return x;
    if (x + 1 <= hi) return x + 1;
    return x - 1;
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
  }

  PV.generateMaze = function generateMaze(grid, braidPct) {
    grid.walls.fill(1);
    grid.weights.fill(1);

    const cellXs = [];
    const cellYs = [];
    for (let x = 1; x < PV.W - 1; x += 2) cellXs.push(x);
    for (let y = 1; y < PV.H - 1; y += 2) cellYs.push(y);

    for (const y of cellYs) for (const x of cellXs) grid.walls[PV.idx(x, y)] = 0;

    grid.start = { x: nearestOdd(grid.start.x, PV.W), y: nearestOdd(grid.start.y, PV.H) };
    grid.end = { x: nearestOdd(grid.end.x, PV.W), y: nearestOdd(grid.end.y, PV.H) };
    grid.walls[PV.idx(grid.start.x, grid.start.y)] = 0;
    grid.walls[PV.idx(grid.end.x, grid.end.y)] = 0;

    const visited = new Uint8Array(PV.N);
    const stack = [{ x: grid.start.x, y: grid.start.y }];
    visited[PV.idx(grid.start.x, grid.start.y)] = 1;

    const dirs = [
      { dx: 2, dy: 0 },
      { dx: -2, dy: 0 },
      { dx: 0, dy: 2 },
      { dx: 0, dy: -2 },
    ];

    while (stack.length) {
      const cur = stack[stack.length - 1];
      const choices = [];
      for (const d of dirs) {
        const nx = cur.x + d.dx;
        const ny = cur.y + d.dy;
        if (nx <= 0 || nx >= PV.W - 1 || ny <= 0 || ny >= PV.H - 1) continue;
        const ni = PV.idx(nx, ny);
        if (visited[ni]) continue;
        choices.push({ nx, ny, wx: cur.x + d.dx / 2, wy: cur.y + d.dy / 2 });
      }
      if (!choices.length) {
        stack.pop();
        continue;
      }
      shuffle(choices);
      const ch = choices[0];
      grid.walls[PV.idx(ch.wx, ch.wy)] = 0;
      visited[PV.idx(ch.nx, ch.ny)] = 1;
      stack.push({ x: ch.nx, y: ch.ny });
    }

    const braid = PV.clamp((Number(braidPct) || 0) / 100, 0, 1);
    if (braid <= 0) return;

    for (const y of cellYs) {
      for (const x of cellXs) {
        const i = PV.idx(x, y);
        if (grid.walls[i]) continue;
        let open = 0;
        const wallsBetween = [];
        for (const d of dirs) {
          const wx = x + d.dx / 2;
          const wy = y + d.dy / 2;
          const nx = x + d.dx;
          const ny = y + d.dy;
          if (nx <= 0 || nx >= PV.W - 1 || ny <= 0 || ny >= PV.H - 1) continue;
          if (!grid.walls[PV.idx(wx, wy)] && !grid.walls[PV.idx(nx, ny)]) open++;
          if (grid.walls[PV.idx(wx, wy)] === 1 && grid.walls[PV.idx(nx, ny)] === 0) wallsBetween.push({ wx, wy });
        }
        if (open === 1 && wallsBetween.length && Math.random() < braid) {
          const w = wallsBetween[(Math.random() * wallsBetween.length) | 0];
          grid.walls[PV.idx(w.wx, w.wy)] = 0;
        }
      }
    }
  };
})();

