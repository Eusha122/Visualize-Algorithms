(() => {
  const PV = (window.PV = window.PV || {});

  PV.W = 44;
  PV.H = 28;
  PV.N = PV.W * PV.H;

  PV.State = {
    IDLE: "idle",
    SEARCH: "search",
    PATH: "path",
    PAUSED: "paused",
    DONE: "done",
  };

  PV.colors = {
    grid: "rgba(255,255,255,0.06)",
    wall: "#0a0f1d",
    empty: "rgba(255,255,255,0.03)",
    frontier: "rgba(71,166,255,0.20)",
    visited: "rgba(71,166,255,0.62)",
    path: "rgba(255,210,74,0.92)",
    start: "#48d18d",
    end: "#ff5b6b",
    currentStroke: "rgba(233,238,252,0.92)",
  };

  PV.idx = function idx(x, y) {
    return y * PV.W + x;
  };

  PV.clamp = function clamp(n, lo, hi) {
    return Math.max(lo, Math.min(hi, n));
  };

  PV.lerp = function lerp(a, b, t) {
    return a + (b - a) * t;
  };

  PV.weightColor = function weightColor(w) {
    const t = PV.clamp((w - 1) / 4, 0, 1);
    const r = Math.round(PV.lerp(255, 255, t));
    const g = Math.round(PV.lerp(255, 210, t));
    const b = Math.round(PV.lerp(255, 74, t));
    return `rgba(${r},${g},${b},${PV.lerp(0.02, 0.18, t).toFixed(3)})`;
  };

  PV.manhattan = function manhattan(ax, ay, bx, by) {
    return Math.abs(ax - bx) + Math.abs(ay - by);
  };

  PV.octile = function octile(ax, ay, bx, by) {
    const dx = Math.abs(ax - bx);
    const dy = Math.abs(ay - by);
    const D = 1;
    const D2 = Math.SQRT2;
    return D * (dx + dy) + (D2 - 2 * D) * Math.min(dx, dy);
  };

  PV.reconstructPath = function reconstructPath(prev, s, t) {
    const path = [];
    if (prev[t] === -1 && t !== s) return path;
    let at = t;
    while (at !== -1) {
      path.push(at);
      if (at === s) break;
      at = prev[at];
    }
    path.reverse();
    return path;
  };

  PV.weightedPathCost = function weightedPathCost(path, weights) {
    let cost = 0;
    for (let k = 1; k < path.length; k++) cost += Math.max(1, weights[path[k]] || 1);
    return cost;
  };

  class MinHeap {
    constructor() {
      this.a = [];
    }
    push(v) {
      this.a.push(v);
      this._up(this.a.length - 1);
    }
    pop() {
      if (this.a.length === 0) return null;
      const top = this.a[0];
      const last = this.a.pop();
      if (this.a.length) {
        this.a[0] = last;
        this._down(0);
      }
      return top;
    }
    get size() {
      return this.a.length;
    }
    _up(i) {
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (this.a[p].d <= this.a[i].d) break;
        [this.a[p], this.a[i]] = [this.a[i], this.a[p]];
        i = p;
      }
    }
    _down(i) {
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < this.a.length && this.a[l].d < this.a[m].d) m = l;
        if (r < this.a.length && this.a[r].d < this.a[m].d) m = r;
        if (m === i) break;
        [this.a[m], this.a[i]] = [this.a[i], this.a[m]];
        i = m;
      }
    }
  }
  PV.MinHeap = MinHeap;

  PV.makeRenderer = function makeRenderer(canvas) {
    const ctx = canvas.getContext("2d");
    const cell = Math.floor(Math.min(canvas.width / PV.W, canvas.height / PV.H));
    const padX = Math.floor((canvas.width - cell * PV.W) / 2);
    const padY = Math.floor((canvas.height - cell * PV.H) / 2);

    function mouseToCell(evt) {
      const rect = canvas.getBoundingClientRect();
      const mx = (evt.clientX - rect.left) * (canvas.width / rect.width);
      const my = (evt.clientY - rect.top) * (canvas.height / rect.height);
      const x = Math.floor((mx - padX) / cell);
      const y = Math.floor((my - padY) / cell);
      if (x < 0 || x >= PV.W || y < 0 || y >= PV.H) return null;
      return { x, y };
    }

    function drawCell(x, y, fill) {
      const px = padX + x * cell;
      const py = padY + y * cell;
      ctx.fillStyle = fill;
      ctx.fillRect(px, py, cell, cell);
      ctx.strokeStyle = PV.colors.grid;
      ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
    }

    function strokeCell(x, y, stroke, width) {
      const px = padX + x * cell;
      const py = padY + y * cell;
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.strokeRect(px + width / 2, py + width / 2, cell - width, cell - width);
      ctx.lineWidth = 1;
    }

    return { canvas, ctx, cell, padX, padY, mouseToCell, drawCell, strokeCell };
  };
})();

