/**
 * 연등광장의 길 찾기(A*). 석등과 기둥, 벽을 돌아 걸어갈 수 있는 길을 찾는다.
 * 광장을 0.75m 칸으로 나누고, 설 수 있는 칸인지는 처음 지날 때 한 번만 재어 적어 둔다.
 */
window.PlazaPath = (() => {
  const CELL = 0.75, X0 = -44.25, Z0 = -75, W = 119, H = 162;
  const xOf = (k) => X0 + (k % W) * CELL, zOf = (k) => Z0 + Math.floor(k / W) * CELL;

  /** 값이 가장 작은 것부터 꺼내는 줄 */
  class Heap {
    constructor() { this.v = []; this.k = []; }
    push(v, k) {
      let i = this.v.length;
      for (let up; i > 0 && this.v[up = (i - 1) >> 1] > v; i = up) { this.v[i] = this.v[up]; this.k[i] = this.k[up]; }
      this.v[i] = v; this.k[i] = k;
    }
    pop() {
      const top = this.k[0], v = this.v.pop(), k = this.k.pop(), n = this.v.length;
      let i = 0;
      for (let c = 1; c < n; c = i * 2 + 1) {
        if (c + 1 < n && this.v[c + 1] < this.v[c]) c++;
        if (this.v[c] >= v) break;
        this.v[i] = this.v[c]; this.k[i] = this.k[c]; i = c;
      }
      if (n) { this.v[i] = v; this.k[i] = k; }
      return top;
    }
  }

  class Finder {
    /** free(x, z)는 그 자리에 설 수 있는지, clear(x0, z0, x1, z1)는 곧장 걸어갈 수 있는지 알려 준다 */
    constructor(free, clear) {
      this.free = free;
      this.clear = clear;
      this.map = new Uint8Array(W * H); // 0 아직 모름, 1 설 수 있음, 2 막힘
    }
    open(k) {
      return (this.map[k] || (this.map[k] = this.free(xOf(k), zOf(k)) ? 1 : 2)) === 1;
    }
    /** 그 자리에서 가장 가까운, 설 수 있는 칸. 4.5m 안에 없으면 -1 */
    cellNear(x, z) {
      const i0 = Math.round((x - X0) / CELL), j0 = Math.round((z - Z0) / CELL);
      let best = -1, least = Infinity;
      for (let r = 0; r <= 6 && r * CELL <= least; r++) {
        for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
          if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || i < 0 || j < 0 || i >= W || j >= H) continue;
          const k = j * W + i, d = Math.hypot(xOf(k) - x, zOf(k) - z);
          if (d < least && this.open(k)) { least = d; best = k; }
        }
      }
      return best;
    }
    /** 차례로 지날 자리 { way: [[x, z], …], reached }. 끝까지 갈 수 없으면 가장 가까운 자리까지만 간다. 한 걸음도 못 가면 null */
    find(x0, z0, x1, z1) {
      const from = this.cellNear(x0, z0), to = this.cellNear(x1, z1);
      if (from < 0 || to < 0) return null;
      const ti = to % W, tj = Math.floor(to / W), left = (k) => { const a = Math.abs((k % W) - ti), b = Math.abs(Math.floor(k / W) - tj); return Math.max(a, b) + 0.414 * Math.min(a, b); };
      const cost = new Float32Array(W * H).fill(Infinity), back = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H), next = new Heap();
      let best = from, least = left(from);
      cost[from] = 0;
      next.push(least, from);
      while (next.k.length && best !== to) {
        const k = next.pop();
        if (done[k]) continue;
        done[k] = 1;
        const far = left(k), i = k % W, j = Math.floor(k / W);
        if (far < least) { least = far; best = k; }
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const q = k + dj * W + di, turn = di && dj;
          if ((!di && !dj) || i + di < 0 || i + di >= W || j + dj < 0 || j + dj >= H || done[q] || !this.open(q)) continue;
          if (turn && !(this.open(k + di) && this.open(k + dj * W))) continue; // 모서리를 가로지르지 않는다
          const c = cost[k] + (turn ? 1.414 : 1);
          if (c < cost[q]) { cost[q] = c; back[q] = k; next.push(c + left(q), q); }
        }
      }
      const cells = [];
      for (let k = best; k >= 0; k = back[k]) cells.unshift([xOf(k), zOf(k)]);
      const reached = best === to;
      if (reached && this.free(x1, z1)) cells.push([x1, z1]);
      // 곧장 갈 수 있는 데까지 이어 붙여 칸칸이 꺾인 길을 편다
      const way = [];
      for (let at = [x0, z0], k = 0; k < cells.length; k++) {
        let q = cells.length - 1;
        while (q > k && !this.clear(at[0], at[1], cells[q][0], cells[q][1])) q -= Math.max(1, Math.floor((q - k) / 6));
        k = Math.max(k, q);
        way.push(at = cells[k]);
      }
      return { way, reached };
    }
  }

  return { Finder };
})();
