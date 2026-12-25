/**
 * 연등광장의 집과 돌: 큰 법당(안팎), 범종각과 명부전, 일주문, 석등과 석탑, 돌다리와 연못, 소원판.
 */
(() => {
  const A = window.PlazaArt, W = window.PlazaWorld;
  const { LOW, V3, clamp, lerp, smooth, lin, rng, Batch, many, F, U } = A;
  const { HALL, PAGODA, LAMP, POND, PINES, HAETAE, color } = W;
  const { RED, GREEN, PINE, BLUE, ORANGE, GOLD, WHITE, INK } = color;

  /** 바닥이나 천장처럼 눕힌 판 */
  const plane = (b, x0, x1, z0, z1, y, s = 4, down = false) => b.poly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, down ? -1 : 1, 0], [[x0 / s, -z0 / s], [x1 / s, -z0 / s], [x1 / s, -z1 / s], [x0 / s, -z1 / s]]);

  /** 단청 머리초가 양 끝에 오는 들보. 두 기둥 사이 한 칸을 그림 한 장으로 덮는다 */
  function beam(b, x0, z0, x1, z1, y, h, t) {
    const l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, nx = -dz, nz = dx, k = t / 2;
    for (const s of [1, -1]) {
      const p = (x, z, q) => [x + nx * k * s, q, z + nz * k * s];
      b.poly([p(x0, z0, y), p(x1, z1, y), p(x1, z1, y + h), p(x0, z0, y + h)], [nx * s, 0, nz * s], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    for (const [q, n, v] of [[y, -1, 0.5], [y + h, 1, 0.5]]) b.poly([[x0 + nx * k, q, z0 + nz * k], [x1 + nx * k, q, z1 + nz * k], [x1 - nx * k, q, z1 - nz * k], [x0 - nx * k, q, z0 - nz * k]], [0, n, 0], [[0, v], [1, v], [1, v + 0.12], [0, v + 0.12]]);
  }

  /** 문짝: 창호 그림을 앞뒤로 붙인 얇은 판. v0~v1로 그림의 일부만 쓸 수도 있다 */
  function leaf(b, x0, z0, x1, z1, y0, y1, v0 = 0, v1 = 1) {
    const l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l, nz = (x1 - x0) / l;
    for (const s of [1, -1]) b.poly([[x0 + nx * 0.05 * s, y0, z0 + nz * 0.05 * s], [x1 + nx * 0.05 * s, y0, z1 + nz * 0.05 * s], [x1 + nx * 0.05 * s, y1, z1 + nz * 0.05 * s], [x0 + nx * 0.05 * s, y1, z0 + nz * 0.05 * s]], [nx * s, 0, nz * s], [[0, v0], [1, v0], [1, v1], [0, v1]]);
  }

  /** 기둥 머리의 단청 띠 */
  const collar = (b, x, z, r, y) => {
    for (const [f, a, h] of [[WHITE, 0, 0.06], ["#8f2f22", 0.06, 0.2], [ORANGE, 0.26, 0.16], [WHITE, 0.42, 0.05], [BLUE, 0.47, 0.22], [WHITE, 0.69, 0.05], [GREEN, 0.74, 0.75]]) b.tint(f, 0.9).cyl(x, y + a, z, r, r, h, 16, { cap: false });
  };

  Object.assign(W.World.prototype, {
    /* ========== 큰 법당 바깥 ========== */
    hall() {
      const H = HALL, Y = H.floor, r = rng(301);
      const block = new Batch("block"), stone = new Batch("granite"), slab = new Batch("path"), wood = new Batch("paint"), dan = new Batch(this.dancheong()), door = new Batch(this.doorMaterial()), wall = new Batch("plaster"), tile = new Batch("tile");

      // 기단: 장대석을 쌓고 갑석을 둘렀다
      block.tint("#e6e0d4", 0.95).box(0, Y / 2 - 0.16, -54.2, 68, Y - 0.32, 47.6, { s: 4, skip: "+y-y" });
      for (const e of [1, -1]) {
        for (let k = 0; k < 6; k++) stone.tint("#efe9dd", 0.85 + r() * 0.2).box(e * (12.1 + k * 4.06), Y - 0.17, -31.05, 4.02, 0.34, 1.5, { b: 0.05, s: 2.4, r: 1 });
        for (let k = 0; k < 11; k++) stone.tint("#efe9dd", 0.85 + r() * 0.2).box(e * 33.6, Y - 0.17, -33.9 - k * 4.06, 1.2, 0.34, 4.02, { b: 0.05, s: 2.4, r: 1 });
      }
      slab.tint("#e4ddcf", 0.95);
      plane(slab, -10.1, 10.1, -35.2, -30.95, Y, 7.5);
      for (const e of [1, -1]) plane(slab, Math.min(e * 10.1, e * 33.1), Math.max(e * 10.1, e * 33.1), -35.2, -31.75, Y, 7.5);
      for (const e of [1, -1]) plane(slab, Math.min(e * 28.9, e * 33.1), Math.max(e * 28.9, e * 33.1), -78, -35.2, Y, 7.5);

      // 돌계단 11단과 소맷돌
      for (let i = 0; i < 11; i++) for (let k = 0; k < 4; k++) stone.tint("#efe9dd", 0.82 + r() * 0.24).box(-7.2 + k * 4.8, 0.38 + 0.347 * i - 0.19, -22.4 - 0.84 * i, 4.77, 0.38, 1.04, { b: 0.035, s: 2.4, r: 1, skip: "-y-z" });
      for (const e of [1, -1]) {
        const P = [[-20.9, 0], [-20.9, 0.42], [-21.3, 0.8], [-21.9, 1.02], [-22.8, 1.22], [-30.4, 4.36], [-31.2, 4.36], [-31.2, 0]], x0 = 9.62 * e, x1 = 10.42 * e;
        stone.tint("#e9e2d5", 0.92);
        for (const [x, n] of [[x0, -e], [x1, e]]) { stone.poly([P[0], P[1], P[2], P[3], P[4], [-22.8, 0]].map(([z, y]) => [x, y, z]), [n, 0, 0], [P[0], P[1], P[2], P[3], P[4], [-22.8, 0]].map(([z, y]) => [z / 2.4, y / 2.4])); stone.poly([P[4], P[5], P[6], P[7], [-22.8, 0]].map(([z, y]) => [x, y, z]), [n, 0, 0], [P[4], P[5], P[6], P[7], [-22.8, 0]].map(([z, y]) => [z / 2.4, y / 2.4])); }
        for (let k = 0, w = 0; k < 6; k++) { const a = P[k], b = P[k + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), v = w / 2.4, q = (w += l) / 2.4; stone.poly([[x0, a[1], a[0]], [x1, a[1], a[0]], [x1, b[1], b[0]], [x0, b[1], b[0]]], [0, -(b[0] - a[0]) / l, (b[1] - a[1]) / l], [[0, v], [0.33, v], [0.33, q], [0, q]]); }
      }

      // 계단 양옆 화계(꽃 계단): 두 단으로 쌓고 키 작은 나무를 심었다
      const soil = new Batch(A.outdoor(A.std({ ...A.tex("soil"), roughness: 1, vertexColors: true }), { key: "hill" }));
      soil.tint("#6d5a41");
      for (const e of [1, -1]) {
        for (const [z0, z1, h] of [[-24.4, -27.3, 1.15], [-27.3, -30.45, 2.4]]) {
          block.tint("#ddd6c8", 0.9).box(e * 22.3, h / 2 - 0.1, (z0 + z1) / 2, 23.7, h - 0.2, z0 - z1, { s: 4, skip: "+y-y-z" });
          for (let k = 0; k < 6; k++) stone.tint("#ece5d8", 0.82 + r() * 0.22).box(e * (12.4 + k * 3.95), h - 0.12, z0 - 0.3, 3.92, 0.24, 0.7, { b: 0.04, s: 2.4, r: 1 });
          plane(soil, Math.min(e * 10.45, e * 34.1), Math.max(e * 10.45, e * 34.1), z1, z0 - 0.6, h - 0.05, 5);
        }
      }
      soil.mesh(this.root, false);

      // 기둥과 주춧돌
      const zs = [0, 1, 2, 3, 4, 5].map((k) => H.front - k * 7.6), pillar = (x, z) => {
        stone.tint("#e6dfd2", 0.9).box(x, Y + 0.09, z, 1.75, 0.18, 1.75, { b: 0.05, s: 2.4 });
        stone.lathe(x, z, [[0.86, Y + 0.18], [0.84, Y + 0.36], [0.74, Y + 0.46], [0.56, Y + 0.47]], 18);
        wood.tint(RED).lathe(x, z, [[0.6, Y + 0.4], [0.62, Y + 2.6], [0.57, Y + 6], [0.5, 12.1]], LOW ? 12 : 18, { s: 2 });
      };
      H.bays.forEach((x) => pillar(x, H.front));
      for (const e of [1, -1]) zs.slice(1, 4).forEach((z) => pillar(e * H.half, z));

      // 앞면 벽체: 가운데 세 칸은 문을 활짝 열고, 양쪽 두 칸씩은 띠살문을 닫았다
      dan.tint("#ffffff");
      for (let k = 0; k < 7; k++) {
        const x0 = H.bays[k], x1 = H.bays[k + 1], closed = Math.abs((x0 + x1) / 2) > H.open;
        beam(dan, x0 + 0.4, H.front, x1 - 0.4, H.front, 12.0, 0.78, 0.5);
        beam(dan, x0, H.front, x1, H.front, 12.8, 0.4, 1.15);
        wood.tint(RED, 0.95).box((x0 + x1) / 2, H.head + 0.1, H.front, 7.3, 0.36, 0.42, { turn: 1 });
        leaf(door, x0 + 0.5, H.front, (x0 + x1) / 2, H.front, H.head + 0.28, 12.0, 0.62, 0.76);
        leaf(door, (x0 + x1) / 2, H.front, x1 - 0.5, H.front, H.head + 0.28, 12.0, 0.62, 0.76);
        if (!closed) { wood.tint(RED, 0.85).box((x0 + x1) / 2, Y + 0.09, H.front, 7.2, 0.18, 0.7, { turn: 1 }); continue; }
        wood.tint(RED, 0.9).box((x0 + x1) / 2, Y + 0.25, H.front, 7.3, 0.5, 0.46, { turn: 1 });
        for (const x of [x0 + 0.68, (x0 + x1) / 2, x1 - 0.68]) wood.tint(RED, 0.92).box(x, (Y + 0.5 + H.head) / 2, H.front, 0.26, H.head - Y - 0.55, 0.36);
        const w = (x1 - x0 - 1.62) / 4;
        door.tint("#ffffff");
        for (let d = 0; d < 4; d++) { const s = x0 + 0.81 + d * w; leaf(door, s, H.front, s + w - 0.03, H.front, Y + 0.5, H.head - 0.06); }
      }
      // 옆벽: 회벽과 중방
      for (const e of [1, -1]) for (let k = 0; k < 5; k++) {
        const z0 = zs[k], z1 = zs[k + 1], x = e * H.half;
        beam(dan, x, z0 - 0.4, x, z1 + 0.4, 12.0, 0.78, 0.5);
        beam(dan, x, z0, x, z1, 12.8, 0.4, 1.15);
        wall.tint("#c9a878", 0.9).box(x, (Y + 12) / 2, (z0 + z1) / 2, 0.3, 12 - Y, 7.6, { s: 4, skip: e > 0 ? "-x" : "+x" });
        for (const y of [Y + 0.3, Y + 3.1, 9.4]) wood.tint(RED, 0.9).box(x, y, (z0 + z1) / 2, 0.42, 0.42, 7.2);
      }

      // 공포와 포벽
      const set = this.bracketGeometry(), spots = [], up = [], S2 = 0.84, h1 = 13.2;
      for (let i = 0; i <= 21; i++) spots.push([-H.half + (i * H.half * 2) / 21, h1, H.front, 0]);
      for (const e of [1, -1]) {
        for (let i = 0; i <= 9; i++) spots.push([e * H.half, h1, H.front - i * 2.533, (e * Math.PI) / 2]);
        spots.push([e * H.half, h1, H.front, (e * Math.PI) / 4]);
      }
      wall.tint("#a99a78", 0.62).box(0, 14.4, H.front - 0.02, H.half * 2, 2.5, 0.16, { s: 3 });
      for (const e of [1, -1]) wall.box(e * (H.half - 0.02), 14.4, H.cz, 0.16, 2.5, 38, { s: 3 });
      const purlin = (hx, hz, y, h, n, m) => {
        for (let k = 0; k < n; k++) beam(dan, lerp(-hx, hx, k / n), H.cz + hz, lerp(-hx, hx, (k + 1) / n), H.cz + hz, y, h, 0.34);
        for (const e of [1, -1]) for (let k = 0; k < m; k++) beam(dan, e * hx, lerp(H.cz + hz, H.cz - hz, k / m), e * hx, lerp(H.cz + hz, H.cz - hz, (k + 1) / m), y, h, 0.34);
      };
      purlin(H.half + 1.7, 20.7, 15.12, 0.48, 7, 5);

      // 아래층 지붕
      const at = (b) => b.at(0, 0, H.cz);
      const lower = this.roof({ tile: at(tile), wood: at(wood), a: 36.1, b: 26.4, g: 21.9, y0: 14.95, top: 27.6, wall: [30.4, 20.7, 15.6], lift: 2.15, push: 0.7, k: 0.35, skirt: true, beasts: true, back: false });
      tile.home(); wood.home();

      // 위층: 살창에 불빛이 비치는 낮은 벽
      const ux = 21.3, uz = 11.8, uy = 20.3, ut = 23.6;
      for (let k = 0; k <= 5; k++) { const x = lerp(-ux, ux, k / 5); wood.tint(RED).cyl(x, uy, H.cz + uz, 0.42, 0.4, ut - uy, 12); }
      for (const e of [1, -1]) for (let k = 1; k <= 3; k++) wood.tint(RED).cyl(e * ux, uy, lerp(H.cz + uz, H.cz - uz, k / 3), 0.42, 0.4, ut - uy, 12);
      wall.tint("#c9a878", 0.75).box(0, (uy + ut) / 2, H.cz, ux * 2 - 0.2, ut - uy, uz * 2 - 0.2, { s: 3, skip: "+y-y-z" });
      door.tint("#ffffff", 0.9);
      for (let k = 0; k < 5; k++) {
        const x0 = lerp(-ux, ux, k / 5), x1 = lerp(-ux, ux, (k + 1) / 5), z = H.cz + uz;
        for (let d = 0; d < 4; d++) { const w = (x1 - x0 - 1.2) / 4, s = x0 + 0.6 + d * w; leaf(door, s, z, s + w - 0.04, z, uy + 0.75, ut - 0.35, 0.3, 0.72); }
        beam(dan, x0, z, x1, z, ut, 0.6, 0.5);
        beam(dan, x0, z, x1, z, ut + 0.6, 0.34, 1);
      }
      for (const e of [1, -1]) for (let k = 0; k < 3; k++) { const z0 = lerp(H.cz + uz, H.cz - uz, k / 3), z1 = lerp(H.cz + uz, H.cz - uz, (k + 1) / 3); beam(dan, e * ux, z0, e * ux, z1, ut, 0.6, 0.5); beam(dan, e * ux, z0, e * ux, z1, ut + 0.6, 0.34, 1); }
      const h2 = ut + 0.94;
      for (let i = 0; i <= 15; i++) up.push([lerp(-ux, ux, i / 15), h2, H.cz + uz, 0, S2]);
      for (const e of [1, -1]) { for (let i = 0; i <= 6; i++) up.push([e * ux, h2, H.cz + uz - i * 2.6, (e * Math.PI) / 2, S2]); up.push([e * ux, h2, H.cz + uz, (e * Math.PI) / 4, S2]); }
      wall.tint("#a99a78", 0.6).box(0, h2 + 1, H.cz, ux * 2 - 0.1, 2.1, uz * 2 - 0.1, { s: 3, skip: "+y-y-z" });
      purlin(ux + 1.43, uz + 1.43, h2 + 1.62, 0.44, 5, 3);
      many(set, A.mat("paint"), [...spots, ...up], { parent: this.root, dim: true });

      const upper = this.roof({ tile: at(tile), wood: at(wood), a: 28.4, b: 18.9, g: 18.4, y0: 26.1, top: 37.4, wall: [ux + 1.43, uz + 1.43, h2 + 2.02], lift: 2.0, push: 0.6, k: 0.42, beasts: true, crest: 1.5 });
      tile.home(); wood.home();
      const shift = new THREE.Matrix4().makeTranslation(0, 0, H.cz), move = (l) => l.map((m) => m.premultiply(shift));
      this.rafterMeshes(move([...lower.rafters, ...upper.rafters]), move([...lower.flying, ...upper.flying]), this.root);

      this.sign("大雄殿", 0, 14.35, H.front + 2.15, 2.1, 0.24);
      [block, stone, slab, wood, dan, door, wall, tile].forEach((b) => b.mesh(this.root));
    }
  });

  /* ========== 돌로 만든 것들 ========== */
  /** 꽃잎 한 바퀴: 반지름 r0에서 r1로 벌어지며 h만큼 오르거나(앙련) 내려간다(복련) */
  function petals(b, x, y, z, r0, r1, h, n, o = {}) {
    const turn = o.turn || 0, w = (Math.PI / n) * (o.wide || 1.08), bulge = (o.bulge || 0.12) * Math.abs(r1 - r0 + 0.3), q = o.cells || (LOW ? 3 : 4);
    for (let k = 0; k < n; k++) {
      const a0 = turn + (k / n) * Math.PI * 2;
      b.grid(q, q + 1, (u, v) => {
        const s = u * 2 - 1, a = a0 + s * w * Math.pow(Math.sin(Math.PI * (0.2 + 0.8 * v)), 0.62), R = lerp(r0, r1, Math.sin(v * 1.5708)) + (1 - s * s) * bulge * Math.sin(Math.PI * (0.15 + v * 0.8));
        return [x + Math.cos(a) * R, y + h * (0.3 * v + 0.7 * v * v) + (o.curl || 0) * v * v * v, z + Math.sin(a) * R];
      }, { flip: h > 0, s: o.s || 2 });
    }
  }

  /** 네모난 지붕돌: 받침 다섯 단, 처마 두께, 귀가 살짝 들린 낙수면 */
  function capStone(b, w, body, top, y, t, h, lift) {
    for (let k = 0; k < 5; k++) { const s = lerp(body / 2 + 0.12, w / 2 - 0.55, k / 4); b.box(0, y - 0.5 + k * 0.1 + 0.05, 0, s * 2, 0.1, s * 2, { skip: "+y" }); }
    const turn = (r, x, q, z) => (r === 0 ? [x, q, z] : r === 1 ? [z, q, -x] : r === 2 ? [-x, q, -z] : [-z, q, x]);
    for (let r = 0; r < 4; r++) {
      const e = (s, v) => lift * Math.pow(Math.abs(s), 3.4) * (1 - v) * (1 - v), out = (s, v) => 0.1 * Math.pow(Math.abs(s), 3) * (1 - v) * (1 - v);
      b.grid(10, 5, (u, v) => { const s = u * 2 - 1, half = lerp(w / 2, top / 2, v) + out(s, v); return turn(r, s * half, y + t + h * (0.62 * v + 0.38 * v * v) + e(s, v), half); }, { s: 2.2, flip: false });
      b.grid(10, 1, (u, v) => { const s = u * 2 - 1, half = w / 2 + out(s, 0); return turn(r, s * half, y + t * v + e(s, 0) * (0.55 + 0.45 * v), half); }, { s: 2.2 });
      b.grid(10, 1, (u, v) => { const s = u * 2 - 1, half = lerp(w / 2 - 0.55, w / 2 + out(s, 0), v); return turn(r, s * half, y + e(s, 0) * 0.55 * v, half); }, { s: 2.2 });
    }
  }

  /** 네 귀에 기둥을 새긴 몸돌 */
  function bodyStone(b, w, y, h, mid = 0) {
    b.box(0, y + h / 2, 0, w, h, w, { s: 2.2, r: 1, skip: "+y-y" });
    const p = Math.min(0.36, w * 0.13);
    for (const i of [1, -1]) for (const j of [1, -1]) b.box(i * (w / 2 - p / 2 + 0.035), y + h / 2, j * (w / 2 - p / 2 + 0.035), p, h, p, { s: 2.2, r: 1, skip: "+y-y" });
    for (let k = 1; k <= mid; k++) { const x = lerp(-w / 2, w / 2, k / (mid + 1)); for (const d of [1, -1]) { b.box(x, y + h / 2, d * (w / 2 + 0.01), p * 0.8, h, 0.05, { skip: "+y-y" }); b.box(d * (w / 2 + 0.01), y + h / 2, x, 0.05, h, p * 0.8, { skip: "+y-y" }); } }
  }

  Object.assign(W.World.prototype, {
    /** 가운데 석등: 연꽃 받침 위 팔각 기둥, 불을 밝힌 화사석, 팔각 지붕돌 */
    stoneLamp() {
      const b = new Batch("granite"), { x, z } = LAMP, oct = { flat: true, off: Math.PI / 8, sharp: true, s: 2.2 };
      b.tint("#ece5d8", 0.9).box(x, 0.13, z, 3.1, 0.3, 3.1, { b: 0.05 });
      b.lathe(x, z, [[1.3, 0.28], [1.3, 0.5], [1.18, 0.56], [0, 0.58]], 8, oct);
      petals(b, x, 0.98, z, 0.5, 1.16, -0.42, 8, { bulge: 0.24, turn: 0.39 });
      petals(b, x, 0.96, z, 0.48, 1.08, -0.42, 8, { bulge: 0.2 });
      b.tint("#e4dccd", 0.95).lathe(x, z, [[0.62, 0.9], [0.6, 1.02], [0.46, 1.08]], 16);
      b.lathe(x, z, [[0.42, 1.06], [0.4, 1.76], [0.47, 1.8], [0.49, 1.88], [0.47, 1.96], [0.4, 2.0], [0.41, 2.74]], 8, oct);
      petals(b, x, 2.72, z, 0.4, 0.98, 0.42, 8, { bulge: 0.24 });
      petals(b, x, 2.72, z, 0.38, 0.92, 0.4, 8, { bulge: 0.2, turn: 0.39 });
      b.lathe(x, z, [[0.4, 2.76], [0.86, 3.08], [1.0, 3.12], [1.0, 3.25], [0, 3.26]], 8, oct);
      for (let k = 0; k < 8; k++) {
        b.at(x, 0, z, (k * Math.PI) / 4);
        const w = 0.56, d = 0.13, r = 0.62;
        if (k % 2) { b.box(0, 3.78, r, w, 1.06, d, { r: 1 }); continue; }
        b.box(0, 3.36, r, w, 0.22, d).box(0, 4.2, r, w, 0.22, d);
        for (const e of [1, -1]) b.box(e * 0.23, 3.78, r, 0.11, 0.64, d);
      }
      b.home();
      for (let k = 0; k < 8; k++) { // 지붕돌
        const c = (k * Math.PI) / 4, f = (s, v, lift) => { const R = lerp(1.22, 0.24, v), half = R * Math.tan(Math.PI / 8), n = Math.pow(Math.abs(s), 3) * (1 - v) * (1 - v), q = R + n * 0.04; return [x + Math.sin(c) * q + Math.cos(c) * s * half, lift + n * 0.13, z + Math.cos(c) * q - Math.sin(c) * s * half]; };
        b.tint("#ddd5c6", 0.86).grid(6, 5, (u, v) => f(u * 2 - 1, v, 4.44 + 0.5 * (0.5 * v + 0.5 * v * v)));
        b.grid(6, 1, (u, v) => f(u * 2 - 1, 0, 4.3 + 0.14 * v));
        b.grid(6, 1, (u, v) => { const p = f(u * 2 - 1, 0, 4.3), q = f(u * 2 - 1, 0.55, 4.3); return [lerp(p[0], q[0], v), 4.3 + (p[1] - 4.3) * (1 - v), lerp(p[2], q[2], v)]; }, { flip: true });
      }
      b.tint("#ddd5c6", 0.92).lathe(x, z, [[0.24, 4.9], [0.32, 4.96], [0.33, 5.04], [0.18, 5.1], [0.25, 5.2], [0.26, 5.3], [0.14, 5.44], [0, 5.54]], 14);
      b.mesh(this.root);
      const fire = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.7, 8, 1, true, Math.PI / 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.1, 1.02, 0.3) }));
      fire.position.set(x, 3.78, z);
      this.root.add(fire);
      this.lampFire = fire;
      this.spot(x, 3.8, z, 5.2, "#ffb25c", 0.34);
      for (const a of [0, 1.5708, 3.1416, 4.7124]) this.spot(x + Math.sin(a) * 0.72, 3.78, z + Math.cos(a) * 0.72, 1.5, "#ffc070", 0.5);
    },

    /** 마당 양쪽 삼층석탑 */
    pagodas() {
      const b = new Batch("granite");
      PAGODA.forEach(([x, z], k) => {
        b.at(x, 0, z, k ? 0 : Math.PI / 2);
        b.tint("#e6dfd1", 0.86).box(0, 0.14, 0, 6.1, 0.34, 6.1, { b: 0.06, r: 1 });
        b.tint("#e9e2d5", 0.92); bodyStone(b, 5.0, 0.3, 0.86, 2);
        b.tint("#ddd6c7", 0.84).box(0, 1.29, 0, 5.5, 0.26, 5.5, { b: 0.07, r: 1 }).box(0, 1.47, 0, 4.4, 0.12, 4.4);
        b.tint("#ebe4d8", 0.95); bodyStone(b, 3.86, 1.5, 2.0, 1);
        b.tint("#ddd6c7", 0.84).box(0, 3.62, 0, 4.5, 0.26, 4.5, { b: 0.07, r: 1 }).box(0, 3.8, 0, 2.9, 0.12, 2.9);
        let y = 3.86;
        for (const [w, h, cap, top] of [[2.46, 2.2, 4.1, 2.3], [2.06, 0.86, 3.6, 1.95], [1.72, 0.78, 3.1, 1.0]]) {
          b.tint("#ebe4d8", 0.96); bodyStone(b, w, y, h);
          y += h + 0.5;
          b.tint("#ddd5c5", 0.86); capStone(b, cap, w, top, y, 0.22, 0.62, 0.2);
          y += 0.8;
        }
        // 상륜부: 노반, 복발, 앙화, 보륜, 보개, 보주
        b.tint("#d9d2c3", 0.85).box(0, y + 0.2, 0, 1.0, 0.46, 1.0, { b: 0.05 });
        b.lathe(0, 0, [[0.46, y + 0.43], [0.48, y + 0.62], [0.34, y + 0.84], [0.16, y + 0.9]], 14);
        petals(b, 0, y + 0.86, 0, 0.16, 0.46, 0.24, 8, { cells: 2 });
        for (let q = 0; q < 4; q++) b.lathe(0, 0, [[0.08, y + 1.24 + q * 0.26], [0.36 - q * 0.04, y + 1.28 + q * 0.26], [0.36 - q * 0.04, y + 1.38 + q * 0.26], [0.08, y + 1.42 + q * 0.26]], 12);
        b.lathe(0, 0, [[0.08, y + 1.1], [0.07, y + 2.4], [0.42, y + 2.42], [0.3, y + 2.56], [0.07, y + 2.62], [0.05, y + 2.9], [0.17, y + 3.02], [0.18, y + 3.12], [0, y + 3.34]], 12);
      });
      b.mesh(this.root);
    },

    /** 계단 앞을 지키는 해태 한 쌍 */
    haetae() {
      const sdf = (x, y, z) => {
        const X = Math.abs(x);
        let d = F.rod(x, y, z, [0, 0.62, -0.62], [0, 1.36, 0.12], 0.56, 0.5);
        d = F.join(d, F.egg(x, y - 1.32, z - 0.32, 0.54, 0.62, 0.46), 0.25);
        d = F.join(d, F.egg(X - 0.5, y - 0.46, z + 0.34, 0.3, 0.46, 0.58), 0.16);
        d = F.join(d, F.egg(X - 0.54, y - 0.1, z - 0.2, 0.2, 0.13, 0.38), 0.08);
        d = F.join(d, F.rod(X, y, z, [0.33, 1.1, 0.56], [0.36, 0.14, 0.76], 0.23, 0.19), 0.14);
        d = F.join(d, F.egg(X - 0.36, y - 0.1, z - 0.94, 0.23, 0.15, 0.32), 0.07);
        // 갈기: 소용돌이 곱슬
        let mane = F.egg(x, y - 1.86, z - 0.12, 0.66, 0.7, 0.52);
        mane += 0.055 * Math.sin(x * 11) * Math.sin(y * 11 + 1) * Math.sin(z * 11);
        d = F.join(d, mane, 0.14);
        d = F.join(d, F.egg(x, y - 2.08, z - 0.5, 0.5, 0.46, 0.5), 0.1);
        d = F.join(d, F.box(x, y - 1.92, z - 0.92, 0.33, 0.2, 0.22, 0.14), 0.1);
        d = F.join(d, F.egg(x, y - 2.13, z - 1.1, 0.17, 0.11, 0.12), 0.05);
        d = F.join(d, F.egg(X - 0.21, y - 2.31, z - 0.88, 0.17, 0.08, 0.1), 0.05);
        d = Math.min(d, F.ball(X - 0.21, y - 2.2, z - 0.9, 0.105));
        d = F.cut(d, F.box(x, y - 1.84, z - 1.12, 0.25, 0.035, 0.2, 0.02), 0.05);
        d = F.join(d, F.egg(X - 0.46, y - 2.42, z - 0.32, 0.13, 0.22, 0.1), 0.06);
        d = F.join(d, F.rod(x, y, z, [0, 2.45, 0.5], [0, 2.78, 0.34], 0.12, 0.05), 0.08);
        d = F.join(d, F.egg(x, y - 1.1, z + 1.06, 0.26, 0.62, 0.2) + 0.03 * Math.sin(y * 13 + X * 9), 0.12);
        // 비늘
        return d + 0.014 * Math.sin((y + z * 0.4) * 21) * Math.sin(x * 21) * smooth(0.5, -0.1, z);
      };
      const base = lin("#ddd5c6"), geo = A.sculpt(sdf, [-1.05, -0.06, -1.45], [1.05, 2.95, 1.5], LOW ? 0.1 : 0.075, {
        uv: 2.2,
        color: (x, y, z, nx, ny) => { const k = (0.62 + 0.38 * smooth(-0.7, 0.4, ny)) * (0.8 + 0.2 * smooth(0, 1.2, y)); return [base.r * k, base.g * k, base.b * k]; }
      });
      const b = new Batch("granite");
      for (const e of [1, -1]) {
        const [x, z] = HAETAE;
        b.tint("#e2dbcd", 0.88).box(e * x, 0.4, z, 2.3, 0.84, 3.1, { b: 0.07, r: 1 }).box(e * x, 0.9, z, 2.0, 0.2, 2.8, { b: 0.05, r: 1 });
        b.at(e * x, 1.0, z, -e * 0.12).add(geo, true).home();
      }
      b.mesh(this.root);
    },

    /* ========== 마당과 길 ========== */
    ground() {
      const soil = new Batch(A.outdoor(A.std({ ...A.tex("soil"), normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.97, vertexColors: true }), { key: "hill" })), path = new Batch("path"), stone = new Batch("granite"), r = rng(41);
      soil.tint("#d9d2c4", 0.72);
      plane(soil, -50, 50, -84, 21.6, 0, 6.5);
      plane(soil, -50, -32.6, 21.6, 43, 0, 6.5);
      plane(soil, 32.6, 50, 21.6, 43, 0, 6.5);
      plane(soil, -50, 50, 43, 62, 0, 6.5);
      path.tint("#e2dacb", 0.95);
      const lay = (x0, x1, z0, z1, along) => {
        plane(path, x0, x1, z0, z1, 0.045, 7.5);
        const w = 0.34;
        const row = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 2.2)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, long = l / n - 0.03, s = ax === bx; stone.tint("#ddd5c6", 0.78 + r() * 0.22).box(lerp(ax, bx, t), 0.02, lerp(az, bz, t), s ? w : long, 0.13, s ? long : w, { b: 0.03, r: 1, skip: "-y" }); } };
        if (along !== "x") { row(x0 - w / 2, z0, x0 - w / 2, z1); row(x1 + w / 2, z0, x1 + w / 2, z1); }
        if (along !== "z") { row(x0, z0 - w / 2, x1, z0 - w / 2); row(x0, z1 + w / 2, x1, z1 + w / 2); }
      };
      lay(-3.75, 3.75, -5.2, 21.7, "z");
      lay(-3.75, 3.75, -18.6, -14.8, "z");
      lay(-4.8, 4.8, -14.8, -5.2, "all");
      lay(-13.6, 13.6, -21.95, -18.6, "all");
      // 석탑과 양쪽 집으로 이어지는 디딤돌
      for (const e of [1, -1]) {
        for (let k = 0; k < 10; k++) { const x = 6.1 + k * 1.24; if (x > 14 && x < 21.4) continue; stone.tint("#d6cebf", 0.76 + r() * 0.22).lathe(e * x, -10.3 + Math.sin(k * 1.9) * 0.16, [[0.5 + r() * 0.08, -0.02], [0.48, 0.07], [0.4, 0.1], [0, 0.1]], 8, { off: r() * 3, flat: true }); }
        for (let k = 0; k < 8; k++) stone.tint("#d6cebf", 0.76 + r() * 0.22).lathe(e * (21.9 + k * 1.2), -14.2 - k * 0.36 + Math.sin(k * 2.3) * 0.14, [[0.52, -0.02], [0.5, 0.07], [0.42, 0.1], [0, 0.1]], 8, { off: r() * 3, flat: true });
      }
      soil.mesh(this.root, false);
      path.mesh(this.root, false);
      stone.mesh(this.root, false);
    },

    /* ========== 연못과 다리 ========== */
    pond() {
      const stone = new Batch("granite"), path = new Batch("path"), r = rng(52), rock = new Batch("granite");
      // 물가에 돌아가며 놓은 장대석과 자연석
      const bank = (ax, az, bx, bz) => {
        const l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 1.7), nx = -(bz - az) / l, nz = (bx - ax) / l;
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n, x = lerp(ax, bx, t), z = lerp(az, bz, t), s = ax === bx, w = l / n - 0.02, h = 0.16 + r() * 0.1;
          stone.tint("#cfc7b8", 0.72 + r() * 0.26).box(x, h / 2 - 0.36, z, s ? 0.8 : w, h + 0.72, s ? w : 0.8, { b: 0.06, r: 1, skip: "-y" });
          if (r() < 0.24 && Math.abs(x) > 6) rock.tint("#b9b1a2", 0.66 + r() * 0.3).at(x + nx * 0.75, 0.05, z + nz * 0.75, r() * 6, [0.55 + r() * 0.5, 0.34 + r() * 0.34, 0.5 + r() * 0.4]).lathe(0, 0, [[0.86, -0.4], [1, 0.1], [0.82, 0.62], [0.42, 0.92], [0, 1]], 7, { off: r() * 3 }).home();
        }
      };
      bank(-3.9, 21.9, -32.4, 21.9); bank(3.9, 21.9, 32.4, 21.9); bank(-32.4, 42.2, -3.9, 42.2); bank(32.4, 42.2, 3.9, 42.2); bank(-32.4, 42.2, -32.4, 21.9); bank(32.4, 21.9, 32.4, 42.2);

      // 홍예다리: 걸음 높이는 이 곡선을 그대로 쓴다
      const top = (z) => 0.35 + Math.sin(((z - 22) / 20) * Math.PI) * 0.55, N = 10;
      for (let k = 0; k < N; k++) {
        const z0 = 22 + (k * 20) / N, z1 = z0 + 20 / N - 0.02, y0 = top(z0), y1 = top(z1), sl = (y1 - y0) / (z1 - z0), nl = Math.hypot(1, sl);
        path.tint("#ddd5c7", 0.84 + r() * 0.16);
        for (let q = 0; q < 3; q++) { const x0 = -3.3 + q * 2.2 + 0.012, x1 = x0 + 2.176, u = r(), v = r(); stone.tint("#ddd6c8", 0.78 + r() * 0.22).poly([[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1 / nl, -sl / nl], [[u, v], [u + 1, v], [u + 1, v + 0.9], [u, v + 0.9]]); }
        for (const e of [1, -1]) {
          stone.tint("#d8d0c1", 0.76 + r() * 0.2);
          const X = 3.66 * e, w = 0.36, zm = (z0 + z1) / 2;
          stone.sweep([[X, y0 - 0.12, z0], [X, y1 - 0.12, z1]], [[-w, -0.4], [w, -0.4], [w, 0.26], [w - 0.05, 0.31], [-w + 0.05, 0.31], [-w, 0.26]], { s: 2.2 });
          // 돌난간: 엄지기둥과 연꽃봉오리, 동자석, 난간대
          const yz = top(z0 + 0.02);
          if (k % 2 === 0 || k === N - 1) {
            const pz = k === N - 1 ? 41.9 : z0 + 0.1, py = top(pz);
            stone.box(X, py + 0.72, pz, 0.36, 1.1, 0.36, { b: 0.04, r: 1 });
            stone.lathe(X, pz, [[0.16, py + 1.26], [0.2, py + 1.34], [0.24, py + 1.46], [0.16, py + 1.64], [0, py + 1.78]], 10);
          }
          stone.sweep([[X, y0 + 1.0, z0], [X, y1 + 1.0, z1]], [[-0.1, -0.12], [0.1, -0.12], [0.13, 0.02], [0.08, 0.13], [-0.08, 0.13], [-0.13, 0.02]], { s: 2.2 });
          if (k % 2) stone.box(X, yz + 0.52, z0 + 0.1, 0.2, 0.74, 0.2, { b: 0.03 });
        }
      }
      // 물 위로 보이는 다리 옆면과 물속 기둥
      for (const e of [1, -1]) stone.tint("#b9b1a3", 0.6).grid(20, 3, (u, v) => { const z = lerp(22, 42, u), arch = Math.abs(((z - 22) % 6.67) - 3.33) < 2.4 ? 0.62 * Math.sqrt(Math.max(0, 1 - Math.pow((((z - 22) % 6.67) - 3.33) / 2.4, 2))) : 0; return [3.42 * e, lerp(-0.9 + arch, top(z) - 0.4, v), z]; }, { flip: e > 0 });
      plane(path, -3.75, 3.75, 42, 44.9, 0.35, 7.5);
      stone.tint("#d8d0c1", 0.86).box(0, 0.1, 43.5, 7.9, 0.42, 3.1, { skip: "+y-y", s: 2.2 });
      stone.mesh(this.root); path.mesh(this.root, false); rock.mesh(this.root);
      this.water();
    },

    /** 물낯: 하늘과 불빛이 비치고 잔물결이 인다. 컴퓨터에서는 둘레 풍경을 뒤집어 한 번 더 그린다 */
    water() {
      const size = LOW ? 256 : 768, rt = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, encoding: THREE.sRGBEncoding }), M = new THREE.Matrix4(), cam = new THREE.PerspectiveCamera(), level = -0.12;
      // 물에는 법당 안을 다 그리는 대신, 열린 문으로 새어 나오는 불빛만 비친다
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(25.2, 8.2), new THREE.MeshBasicMaterial({ color: lin("#8f5a32") }));
      glow.position.set(0, HALL.floor + 4.1, HALL.front - 1.2);
      glow.layers.set(2);
      cam.layers.enable(2);
      this.root.add(glow);
      const mat = new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uRain: { value: 0 }, uIce: { value: 0 } }]),
        vertexShader: `uniform mat4 uM; varying vec4 vP; varying vec3 vW;
          #include <fog_pars_vertex>
          void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vP = uM * w; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
          }`,
        fragmentShader: `uniform sampler2D uMap, uNoise; uniform float uTime, uRain, uIce; varying vec4 vP; varying vec3 vW;
          #include <common>
          #include <fog_pars_fragment>
          float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
          vec3 seen(vec2 uv) { vec3 c = pow(texture2D(uMap, uv).rgb, vec3(2.2)); return c * (1. + c * 1.8); } // 화면 색을 빛의 세기로 되돌린다
          vec2 drop(vec2 p) {
            vec2 c = floor(p), f = fract(p) - .5; float h = hash(c), t = fract(uTime * .9 + h * 7.), d = length(f - (vec2(h, hash(c + 3.)) - .5) * .5);
            float w = sin((d - t * .5) * 60.) * smoothstep(.09, 0., abs(d - t * .5)) * (1. - t);
            return w * normalize(f + .001);
          }
          void main() {
            vec2 p = vW.xz;
            vec2 n = vec2(texture2D(uNoise, p * .055 + uTime * vec2(.012, .006)).r - texture2D(uNoise, p * .055 + .37 - uTime * vec2(.007, .011)).r, texture2D(uNoise, p * .06 + .61 + uTime * vec2(-.009, .01)).r - texture2D(uNoise, p * .06 + .13 + uTime * vec2(.01, -.004)).r);
            n += (vec2(texture2D(uNoise, p * .31 + uTime * .03).r, texture2D(uNoise, p * .31 + .5 - uTime * .026).r) - .5) * .22;
            if (uRain > .01) n += (drop(p * 1.1) + drop(p * 1.7 + 4.)) * .5 * uRain;
            vec3 v = cameraPosition - vW; float far = length(v), c = abs(v.y) / far;
            vec2 uv = vP.xy / vP.w * .5 + .5 + n * vec2(.028, .075) * (1. - uIce * .7);
            vec3 r = seen(uv) * .62 + seen(uv + n.yx * .035 + vec2(0., .012)) * .38;
            float F = .06 + .9 * pow(1. - c, 3.2);
            vec3 deep = vec3(.0022, .0046, .0056) + vec3(.004, .006, .006) * texture2D(uNoise, p * .08).r;
            vec3 col = mix(deep, r, clamp(F * 1.25, 0., 1.));
            float ice = uIce * smoothstep(.35, .7, texture2D(uNoise, p * .035).r + .15);
            col = mix(col, r * .35 + vec3(.05, .062, .08), ice * .7);
            gl_FragColor = vec4(col, 1.);
            #include <tonemapping_fragment>
            #include <encodings_fragment>
            #include <fog_fragment>
          }`,
        fog: true
      });
      Object.assign(mat.uniforms, { uM: { value: M }, uMap: { value: rt.texture }, uTime: U.uTime, uNoise: U.uNoise });
      const g = new THREE.PlaneGeometry(64.4, 19.9);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, mat);
      m.position.set(0, level, 32.05);
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      this.root.add(m);
      this.pondWater = m;
      const bias = new THREE.Matrix4(), plane3 = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), look = V3(), eye = V3(), rot = new THREE.Matrix4();
      let busy = false;
      m.onBeforeRender = (R, scene, camera) => {
        // 물에 비친 풍경은 몇 장면에 한 번만 새로 그린다. 그림자를 새로 그리는 장면과는 겹치지 않게 한다
        if (busy || camera.isOrthographicCamera || (this.frame + 1) % this.mirrorEvery) return;
        eye.setFromMatrixPosition(camera.matrixWorld);
        if (eye.y < level + 0.05) return;
        rot.extractRotation(camera.matrixWorld);
        look.set(0, 0, -1).applyMatrix4(rot).add(eye);
        cam.position.set(eye.x, 2 * level - eye.y, eye.z);
        cam.up.set(0, 1, 0).applyMatrix4(rot);
        cam.up.y *= -1; cam.up.negate();
        cam.lookAt(look.x, 2 * level - look.y, look.z);
        cam.near = camera.near; cam.far = camera.far;
        cam.updateMatrixWorld();
        cam.projectionMatrix.copy(camera.projectionMatrix);
        M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
        // 물 아래쪽은 잘라 낸다
        plane3.setFromNormalAndCoplanarPoint(V3(0, 1, 0), V3(0, level, 0)).applyMatrix4(cam.matrixWorldInverse);
        clip.set(plane3.normal.x, plane3.normal.y, plane3.normal.z, plane3.constant);
        const pm = cam.projectionMatrix, e = pm.elements;
        q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
        clip.multiplyScalar(2 / clip.dot(q));
        e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1 - 0.003; e[14] = clip.w;
        busy = true;
        const old = R.getRenderTarget(), sh = R.shadowMap.autoUpdate, need = R.shadowMap.needsUpdate;
        m.visible = false;
        R.shadowMap.autoUpdate = R.shadowMap.needsUpdate = false;
        (this.noMirror || []).forEach((o) => { o.userData.was = o.visible; o.visible = false; });
        R.setRenderTarget(rt);
        R.clear();
        R.render(scene, cam);
        (this.noMirror || []).forEach((o) => { o.visible = o.userData.was; });
        R.setRenderTarget(old);
        R.shadowMap.autoUpdate = sh;
        R.shadowMap.needsUpdate = need;
        m.visible = true;
        busy = false;
      };
    },

    /** 불빛 번짐 자리를 적어 둔다. 한꺼번에 그린다 */
    spot(x, y, z, size, hex, power) {
      (this.spots = this.spots || []).push([x, y, z, size, lin(hex), power]);
      return this.spots.length - 1;
    }
  });

  /* ========== 그림 ========== */
  const flower = (c, x, y, r, n, out, mid, eye) => {
    for (const [k, f, q] of [[0, out, 1], [1, mid, 0.74]]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + k * 0.0; c.save(); c.translate(x + Math.cos(a) * r * 0.56 * q, y + Math.sin(a) * r * 0.56 * q); c.rotate(a); c.fillStyle = f; c.beginPath(); c.ellipse(0, 0, r * 0.44 * q, r * 0.27 * q, 0, 0, 6.2832); c.fill(); c.restore(); }
    c.fillStyle = eye; c.beginPath(); c.arc(x, y, r * 0.24, 0, 6.2832); c.fill();
  };
  const age = (c, w, h, seed, lo = 0.62, amp = 0.5) => { const n = A.fbm(256, 6, 5, seed), im = c.getImageData(0, 0, w, h), d = im.data; for (let i = 0, k = 0; i < d.length; i += 4, k++) { const v = lo + n[((k / w) & 255) * 256 + ((k % w) & 255)] * amp; d[i] *= v; d[i + 1] *= v; d[i + 2] *= v; } c.putImageData(im, 0, 0); };

  /** 우물천장 한 칸: 연꽃과 테두리 */
  function cofferTexture() {
    const n = 256, cv = A.canvas(n), c = cv.getContext("2d");
    c.fillStyle = "#6a2a20"; c.fillRect(0, 0, n, n);
    [["#d9d2bf", 22], ["#2f5a4b", 26], ["#c79f4d", 40], ["#23463c", 44]].forEach(([f, b]) => { c.fillStyle = f; c.fillRect(b, b, n - b * 2, n - b * 2); });
    for (const [x, y] of [[52, 52], [204, 52], [52, 204], [204, 204]]) { c.fillStyle = "#b8653a"; c.beginPath(); c.arc(x, y, 14, 0, 6.2832); c.fill(); c.fillStyle = "#d9d2bf"; c.beginPath(); c.arc(x, y, 6, 0, 6.2832); c.fill(); }
    flower(c, 128, 128, 78, 8, "#d9d2bf", "#b0463a", "#c79f4d");
    age(c, n, n, 160, 0.6, 0.45);
    return A.texture(cv);
  }

  /** 후불탱: 가운데 부처와 좌우로 늘어선 보살들. 멀리서 보는 그림이라 덩어리와 광배로 그린다 */
  function altarPainting() {
    const w = 1536, h = 640, cv = A.canvas(w, h), c = cv.getContext("2d"), r = rng(171);
    c.fillStyle = "#3a1712"; c.fillRect(0, 0, w, h);
    const g = c.createRadialGradient(w / 2, h * 0.45, 40, w / 2, h * 0.45, w * 0.55);
    g.addColorStop(0, "#7c3324"); g.addColorStop(0.5, "#54211a"); g.addColorStop(1, "#24110f");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    // 오색 구름
    for (let k = 0; k < 130; k++) { const x = r() * w, y = r() * h * 0.5, s = 14 + r() * 30; c.strokeStyle = ["#6d8f7a", "#a35a40", "#c79f4d", "#5b7f9a", "#d9c9a4"][Math.floor(r() * 5)]; c.globalAlpha = 0.5; c.lineWidth = 3; for (let q = 0; q < 3; q++) { c.beginPath(); c.arc(x, y, s - q * 6, Math.PI * (0.9 + r() * 0.1), Math.PI * 2.1); c.stroke(); } }
    c.globalAlpha = 1;
    const figure = (x, y, s, robe, sash, halo, crown) => {
      c.fillStyle = halo; c.beginPath(); c.arc(x, y - s * 1.02, s * 0.5, 0, 6.2832); c.fill();
      c.lineWidth = s * 0.035; c.strokeStyle = "#e0b962"; c.stroke();
      c.fillStyle = robe; c.beginPath(); c.moveTo(x - s * 0.62, y + s * 0.9); c.bezierCurveTo(x - s * 0.72, y - s * 0.1, x - s * 0.44, y - s * 0.56, x, y - s * 0.62); c.bezierCurveTo(x + s * 0.44, y - s * 0.56, x + s * 0.72, y - s * 0.1, x + s * 0.62, y + s * 0.9); c.fill();
      c.strokeStyle = "rgba(20,10,8,.55)"; c.lineWidth = s * 0.02; for (let q = -3; q <= 3; q++) { c.beginPath(); c.moveTo(x + q * s * 0.1, y - s * 0.4); c.quadraticCurveTo(x + q * s * 0.2, y + s * 0.2, x + q * s * 0.17, y + s * 0.9); c.stroke(); }
      c.fillStyle = sash; c.beginPath(); c.ellipse(x, y - s * 0.02, s * 0.3, s * 0.44, 0, 0, 6.2832); c.fill();
      c.fillStyle = "#e3b987"; c.beginPath(); c.ellipse(x, y - s * 0.34, s * 0.17, s * 0.25, 0, 0, 6.2832); c.fill();
      c.beginPath(); c.ellipse(x, y - s * 0.98, s * 0.2, s * 0.26, 0, 0, 6.2832); c.fill();
      c.beginPath(); c.ellipse(x, y - s * 0.1, s * 0.16, s * 0.1, 0, 0, 6.2832); c.fill();
      c.fillStyle = crown ? "#d8a944" : "#1d2438"; c.beginPath(); c.ellipse(x, y - s * 1.17, s * 0.22, s * 0.17, 0, Math.PI, 6.2832); c.fill();
      if (crown) { for (let q = -2; q <= 2; q++) { c.beginPath(); c.moveTo(x + q * s * 0.08 - s * 0.05, y - s * 1.2); c.lineTo(x + q * s * 0.09, y - s * (1.48 - Math.abs(q) * 0.05)); c.lineTo(x + q * s * 0.08 + s * 0.05, y - s * 1.2); c.fill(); } } else { c.beginPath(); c.arc(x, y - s * 1.34, s * 0.09, 0, 6.2832); c.fill(); }
      c.fillStyle = "#3a1c14"; for (const e of [-1, 1]) c.fillRect(x + e * s * 0.09 - s * 0.045, y - s * 1.0, s * 0.09, s * 0.02);
      c.fillStyle = "#a83c30"; c.fillRect(x - s * 0.035, y - s * 0.85, s * 0.07, s * 0.022);
    };
    const robes = ["#8e2f24", "#3f6d5b", "#a8562f", "#35557a", "#7a2c2c"], halos = ["#4f7a68", "#6d8f7a", "#3f6486", "#7d9a86"];
    for (let k = 0; k < 11; k++) figure(70 + k * 140, 250, 72, robes[k % 5], "#c9a25c", halos[k % 4], k % 2);
    for (let k = 0; k < 9; k++) if (k !== 4) figure(130 + k * 160, 420, 96, robes[(k + 2) % 5], "#d2ad66", halos[(k + 1) % 4], true);
    // 부처 뒤의 광배: 햇살 무늬와 꽃 테, 불꽃 가장자리
    const nimbus = (x, y, R) => {
      for (let k = 0; k < 44; k++) { const a = (k / 44) * 6.2832; c.save(); c.translate(x + Math.cos(a) * R, y + Math.sin(a) * R); c.rotate(a + 0.5); c.fillStyle = k % 2 ? "#b8653a" : "#c79f4d"; c.beginPath(); c.ellipse(0, 0, R * 0.12, R * 0.045, 0, 0, 6.2832); c.fill(); c.restore(); }
      const disc = (f, q) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, R * q, 0, 6.2832); c.fill(); };
      disc("#d8b45c", 1); disc("#7c2c21", 0.975);
      for (let k = 0; k < 20; k++) { const a = (k / 20) * 6.2832; flower(c, x + Math.cos(a) * R * 0.88, y + Math.sin(a) * R * 0.88, R * 0.085, 6, k % 2 ? "#e0cfa6" : "#d98a72", k % 2 ? "#4f7a68" : "#8e2f24", "#d8b45c"); }
      disc("#d8b45c", 0.785); disc("#48705e", 0.765);
      for (let k = 0; k < 72; k++) { const a = (k / 72) * 6.2832; c.strokeStyle = k % 2 ? "#c9a24e" : "#6d9480"; c.lineWidth = R * 0.013; c.beginPath(); c.moveTo(x + Math.cos(a) * R * 0.2, y + Math.sin(a) * R * 0.2); c.lineTo(x + Math.cos(a) * R * 0.74, y + Math.sin(a) * R * 0.74); c.stroke(); }
      disc("#d8b45c", 0.44); disc("#8a3326", 0.42);
    };
    nimbus(w * 0.166, 372, 170); nimbus(w * 0.834, 372, 170); nimbus(w / 2, 330, 236);
    c.strokeStyle = "#d8a944"; c.lineWidth = 10; c.strokeRect(8, 8, w - 16, h - 16);
    c.strokeStyle = "#2f5a4b"; c.lineWidth = 12; c.strokeRect(20, 20, w - 40, h - 40);
    age(c, w, h, 172, 0.55, 0.6);
    return A.texture(cv, { repeat: false });
  }

  /** 수미단 앞면: 칸마다 연꽃과 모란을 새겼다 */
  function altarPanels() {
    const w = 1024, h = 128, cv = A.canvas(w, h), c = cv.getContext("2d");
    c.fillStyle = "#7a2c20"; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 8; k++) {
      const x = k * 128;
      c.fillStyle = "#c79f4d"; c.fillRect(x + 7, 8, 114, 112);
      c.fillStyle = k % 2 ? "#23463c" : "#5e1f18"; c.fillRect(x + 11, 12, 106, 104);
      for (const [dx, dy, s] of [[64, 62, 38], [30, 92, 17], [98, 92, 17], [30, 32, 15], [98, 32, 15]]) flower(c, x + dx, dy, s, 7, k % 2 ? "#d98a72" : "#d9c9a4", k % 2 ? "#a8402e" : "#c79f4d", "#e8c877");
      c.strokeStyle = "#4f7a5a"; c.lineWidth = 4; c.beginPath(); c.moveTo(x + 20, 104); c.bezierCurveTo(x + 50, 120, x + 76, 82, x + 108, 106); c.stroke();
    }
    age(c, w, h, 181, 0.62, 0.45);
    return A.texture(cv, { repeat: false });
  }

  /** 법고 가죽: 삼태극과 연꽃 테 */
  function drumTexture() {
    const n = 256, cv = A.canvas(n), c = cv.getContext("2d");
    c.fillStyle = "#cdb48a"; c.fillRect(0, 0, n, n);
    for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.2832; c.fillStyle = k % 2 ? "#a8402e" : "#3b5b80"; c.beginPath(); c.arc(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112, 11, 0, 6.2832); c.fill(); }
    [["#8e2f24", 58], ["#cdb48a", 54]].forEach(([f, r]) => { c.fillStyle = f; c.beginPath(); c.arc(128, 128, r, 0, 6.2832); c.fill(); });
    ["#a8402e", "#2f5f86", "#c79f3a"].forEach((f, k) => { const a = (k / 3) * 6.2832; c.fillStyle = f; c.beginPath(); c.arc(128, 128, 50, a, a + 2.0944); c.arc(128 + Math.cos(a + 2.0944) * 25, 128 + Math.sin(a + 2.0944) * 25, 25, a + 2.0944, a + 2.0944 + Math.PI, true); c.arc(128 + Math.cos(a) * 25, 128 + Math.sin(a) * 25, 25, a + Math.PI, a, false); c.fill(); });
    age(c, n, n, 191, 0.7, 0.4);
    return A.texture(cv, { repeat: false });
  }

  /* ========== 큰 법당 안 ========== */
  /** 앉은 부처: 오른손은 땅을 가리키고 왼손은 무릎 위에 두었다(항마촉지인) */
  function buddhaGeometry() {
    // 옷깃 안쪽(가슴)은 주름이 없다. ridge는 -1~1의 주름결
    const bare = (x, y, z) => smooth(0.1, -0.06, Math.abs(x) - 0.52 * Math.sqrt(clamp((y - 1.62) / 1.1))) * smooth(1.6, 1.72, y) * smooth(0, 0.15, z);
    const ridge = (x, y, z) => {
      const X = Math.abs(x), wave = (v) => { const q = Math.sin(v); return q > 0 ? Math.pow(q, 0.7) : -Math.pow(-q, 1.4); };
      const chest = wave(12.5 * (y - 0.7 * x * x)), arm = wave(13 * (y * 0.8 + z * 0.5 + X * 0.25)), lap = wave(Math.atan2(x, z + 0.8) * 13 + y * 2.4);
      const a = smooth(0.72, 1.0, X), l = smooth(1.0, 0.72, y);
      return lerp(lerp(chest, arm, a), lap, l);
    };
    const body = (x, y, z) => {
      const X = Math.abs(x);
      let d = F.rod(X, y, z, [0.62, 0.5, -0.22], [1.5, 0.44, 0.5], 0.5, 0.4);
      d = F.join(d, F.rod(x, y, z, [1.5, 0.42, 0.55], [-0.62, 0.5, 0.98], 0.38, 0.3), 0.22);
      d = F.join(d, F.rod(x, y, z, [-1.5, 0.42, 0.55], [0.55, 0.42, 0.94], 0.38, 0.3), 0.2);
      d = F.join(d, F.egg(x, y - 0.18, z - 0.36, 1.96, 0.26, 1.24), 0.24);
      let q = F.egg(x, y - 1.46, z + 0.12, 0.84, 1.24, 0.62);
      q = F.join(q, F.egg(x, y - 2.14, z + 0.04, 0.94, 0.68, 0.56), 0.3);
      q = F.join(q, F.rod(x, y, z, [-0.78, 2.52, -0.1], [0.78, 2.52, -0.1], 0.37, 0.37), 0.3);
      d = F.join(d, q, 0.34);
      // 소매는 넓게 흘러 무릎 위로 내려앉는다
      d = F.join(d, F.rod(x, y, z, [-0.96, 2.4, -0.1], [-1.24, 1.5, -0.06], 0.37, 0.36), 0.14);
      d = F.join(d, F.rod(x, y, z, [-1.24, 1.5, -0.06], [-1.18, 1.12, 0.52], 0.36, 0.25), 0.14);
      d = F.join(d, F.rod(x, y, z, [-1.3, 1.2, 0.0], [-1.42, 0.62, 0.22], 0.3, 0.3), 0.2);
      d = F.join(d, F.rod(x, y, z, [0.96, 2.4, -0.1], [1.24, 1.5, -0.04], 0.37, 0.37), 0.14);
      d = F.join(d, F.rod(x, y, z, [1.24, 1.5, -0.04], [0.56, 1.06, 0.68], 0.36, 0.26), 0.14);
      d = F.join(d, F.rod(x, y, z, [1.2, 1.2, 0.05], [1.2, 0.62, 0.35], 0.3, 0.3), 0.2);
      const b = bare(x, y, z);
      if (d < 0.25) d -= 0.042 * ridge(x, y, z) * (1 - b) * smooth(2.95, 2.6, y);
      d += 0.035 * b;
      // 가슴 아래로 보이는 속옷 띠
      d = F.join(d, F.egg(x, y - 1.66, z - 0.44, 0.4, 0.06, 0.08), 0.04);
      d = F.join(d, F.rod(x, y, z, [-1.18, 1.1, 0.55], [-1.2, 0.98, 0.8], 0.13, 0.11), 0.05);
      d = F.join(d, F.egg(x + 1.21, y - 0.76, z - 0.93, 0.15, 0.27, 0.1), 0.06);
      d = F.join(d, F.egg(x - 0.12, y - 0.95, z - 0.92, 0.34, 0.085, 0.19), 0.06);
      d = F.join(d, F.rod(x, y, z, [0, 2.6, -0.04], [0, 3.1, 0.02], 0.27, 0.25), 0.16);
      return d;
    };
    const head = (x, y, z) => {
      const X = Math.abs(x);
      let d = F.egg(x, y - 3.5, z - 0.06, 0.45, 0.56, 0.48);
      d = F.join(d, F.egg(x, y - 3.26, z - 0.18, 0.33, 0.3, 0.34), 0.2);
      d = F.join(d, F.rod(x, y, z, [0, 3.62, 0.52], [0, 3.42, 0.6], 0.035, 0.07), 0.07);
      d = F.join(d, F.egg(X - 0.05, y - 3.41, z - 0.56, 0.045, 0.035, 0.045), 0.03);
      d = F.join(d, F.egg(X - 0.18, y - 3.6, z - 0.46, 0.15, 0.055, 0.07), 0.05);
      d = F.cut(d, F.box(X - 0.18, y - 3.585, z - 0.56, 0.12, 0.008, 0.08, 0.005), 0.03);
      d = F.join(d, F.egg(x, y - 3.27, z - 0.53, 0.12, 0.032, 0.05), 0.03);
      d = F.join(d, F.egg(x, y - 3.2, z - 0.5, 0.09, 0.035, 0.05), 0.03);
      d = F.join(d, F.egg(X - 0.47, y - 3.42, z - 0.0, 0.055, 0.32, 0.12), 0.05);
      // 나발: 소라처럼 말린 머리칼
      let hair = F.egg(x, y - 3.68, z + 0.02, 0.5, 0.5, 0.53);
      hair = F.join(hair, F.egg(x, y - 4.14, z + 0.04, 0.27, 0.24, 0.27), 0.12);
      hair -= 0.026 * Math.abs(Math.sin(x * 17) * Math.sin(y * 17) * Math.sin(z * 17 + 1));
      const line = 3.8 - 0.42 * smooth(0.1, -0.24, z) + 0.05 * Math.cos(x * 5);
      hair = Math.max(hair, line - y);
      return Math.min(d, hair);
    };
    const gold = (x, y, z, nx, ny, nz) => { const k = (0.55 + 0.45 * smooth(-0.8, 0.5, ny)) * (0.72 + 0.28 * smooth(-0.6, 0.6, nz)) * (y > 2.9 ? 1 : lerp(1, 0.66 + 0.34 * smooth(-0.9, 0.3, ridge(x, y, z)), 1 - bare(x, y, z))); return [k, k * 0.97, k * 0.92]; };
    const line = (x, z) => 3.8 - 0.42 * smooth(0.1, -0.24, z) + 0.05 * Math.cos(x * 5);
    const face = (x, y, z, nx, ny, nz) => {
      if (y > line(x, z) - 0.02 && Math.abs(x) < 0.6) return [0.012, 0.022, 0.085];
      if (z > 0.48 && Math.abs(y - 3.24) < 0.055 && Math.abs(x) < 0.12) return [0.62, 0.24, 0.17];
      if (z > 0.35 && Math.abs(y - (3.72 - Math.pow(Math.abs(x) - 0.2, 2) * 2)) < 0.018 && Math.abs(x) > 0.05 && Math.abs(x) < 0.34) return [0.06, 0.05, 0.05];
      if (z > 0.35 && Math.abs(y - 3.583) < 0.02 && Math.abs(Math.abs(x) - 0.18) < 0.12) return [0.05, 0.04, 0.04];
      if (Math.hypot(x, y - 3.79) < 0.035 && z > 0.3) return [1.6, 1.6, 1.6];
      return gold(x, y, z, nx, ny, nz);
    };
    const b = new Batch("gold"), c = LOW ? 0.12 : 0.066;
    b.add(A.sculpt(body, [-2.1, -0.08, -1.1], [2.1, 3.12, 1.7], c, { color: gold, soft: 0.55 }), true);
    b.add(A.sculpt(head, [-0.66, 2.9, -0.66], [0.66, 4.5, 0.82], LOW ? 0.052 : 0.037, { color: face, soft: 0.8 }), true);
    return b.geometry();
  }

  Object.assign(W.World.prototype, {
    interior() {
      const H = HALL, Y = H.floor, wood = new Batch("lacquer"), wall = new Batch("wall"), floor = new Batch("floor"), dan = new Batch(this.dancheong()), gold = new Batch("gold"), door = new Batch(this.doorMaterial()), r = rng(211);
      const zs = [0, 1, 2, 3, 4, 5].map((k) => H.front - k * 7.6), top = 15.3, ix = 12.3;
      floor.tint("#c9b9a4", 0.8);
      plane(floor, -H.half, H.half, H.back, H.front - 0.35, Y, 5.4);

      // 천장: 가운데는 한 단 높은 우물천장
      const ceil = new Batch(A.std({ map: cofferTexture(), roughness: 0.85, vertexColors: true }));
      ceil.tint("#ffffff", 0.95);
      plane(ceil, -H.half, H.half, H.back, H.front, top, 1.92, true);
      ceil.mesh(this.root);

      // 안기둥, 대들보, 창방
      for (const e of [1, -1]) zs.slice(1, 5).forEach((z) => {
        wood.tint("#cfc4b4", 0.7).lathe(e * ix, z, [[0.92, Y], [0.9, Y + 0.16], [0.78, Y + 0.24], [0.5, Y + 0.25]], 16);
        wood.tint(RED, 1.05).cyl(e * ix, Y + 0.2, z, 0.64, 0.56, top - Y - 0.2, LOW ? 12 : 18, { cap: false });
        collar(wood, e * ix, z, 0.585, 12.2);
      });
      dan.tint("#ffffff");
      zs.slice(1, 5).forEach((z) => {
        beam(dan, -ix + 0.5, z, ix - 0.5, z, 13.1, 1.15, 0.8);
        for (const e of [1, -1]) beam(dan, e * (H.half - 0.3), z, e * (ix + 0.5), z, 12.3, 0.8, 0.6);
      });
      for (const e of [1, -1]) for (let k = 0; k < 5; k++) beam(dan, e * ix, zs[k] - 0.4, e * ix, zs[k + 1] + 0.4, 13.5, 0.7, 0.5);
      // 바깥 벽의 안쪽 면
      for (const e of [1, -1]) {
        for (let k = 0; k < 5; k++) {
          const z0 = zs[k], z1 = zs[k + 1], x = e * (H.half - 0.16);
          wall.tint("#d9c196", 0.86).poly([[x, Y, z0], [x, Y, z1], [x, top, z1], [x, top, z0]], [-e, 0, 0], [[z0 / 4, Y / 4], [z1 / 4, Y / 4], [z1 / 4, top / 4], [z0 / 4, top / 4]]);
          beam(dan, x, z0 - 0.4, x, z1 + 0.4, 12.2, 0.8, 0.5);
          wood.tint(RED, 1).box(x, Y + 0.3, (z0 + z1) / 2, 0.4, 0.42, 7).box(x, 10.9, (z0 + z1) / 2, 0.4, 0.42, 7);
        }
        zs.slice(1, 5).forEach((z) => { wood.tint(RED, 1.05).cyl(e * H.half, Y, z, 0.56, 0.52, top - Y, 14, { cap: false }); collar(wood, e * H.half, z, 0.55, 11.4); });
      }
      wall.tint("#d9c196", 0.8).poly([[-H.half, Y, H.back + 0.2], [H.half, Y, H.back + 0.2], [H.half, top, H.back + 0.2], [-H.half, top, H.back + 0.2]], [0, 0, 1], [[-7, 1], [7, 1], [7, 4], [-7, 4]]);
      // 앞벽 안쪽: 닫힌 문은 안에서 보면 어둑하고, 열린 칸의 문짝은 접어서 들쇠에 걸었다
      for (const e of [1, -1]) wall.tint("#c9ab7c", 0.5).poly([[e * 12.6, 12, H.front - 0.3], [e * H.half, 12, H.front - 0.3], [e * H.half, top, H.front - 0.3], [e * 12.6, top, H.front - 0.3]], [0, 0, -1], [[3, 3], [7, 3], [7, 4], [3, 4]]);
      wall.poly([[-12.6, 13.2, H.front - 0.3], [12.6, 13.2, H.front - 0.3], [12.6, top, H.front - 0.3], [-12.6, top, H.front - 0.3]], [0, 0, -1], [[0, 3], [6, 3], [6, 4], [0, 4]]);
      door.tint("#ffffff", 0.34);
      for (let k = 2; k < 5; k++) for (let d = 0; d < 2; d++) for (let q = 0; q < 2; q++) {
        const x0 = H.bays[k] + 0.9 + d * 3.3, x1 = x0 + 3.1, y = 10.75 + q * 0.13, z0 = H.front - 0.5, z1 = z0 - 6.4;
        for (const s of [1, -1]) for (let p = 0; p < 2; p++) { const a = lerp(x0, x1, p / 2), b = lerp(x0, x1, (p + 1) / 2) - 0.03; door.poly([[a, y + s * 0.05, z1], [b, y + s * 0.05, z1], [b, y + s * 0.05, z0], [a, y + s * 0.05, z0]], [0, s, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
        wood.tint(RED, 0.8).box((x0 + x1) / 2, y, z1, x1 - x0, 0.12, 0.1);
      }
      for (const x of [-10.6, -5.8, -2.4, 2.4, 5.8, 10.6]) wood.tint("#4a4038").box(x, 12.0, H.front - 6.1, 0.05, 2.5, 0.05);

      this.altar(wood, gold, wall);

      // 법고(동쪽)와 큰 목탁(서쪽)
      const skin = new Batch(A.std({ map: drumTexture(), roughness: 0.7, vertexColors: true }));
      const dx = 22.4, dz = -60, dy = Y + 3.1;
      wood.at(dx, dy, dz, 0, 1, 0, Math.PI / 2).tint("#7a2f22", 1.05).lathe(0, 0, [[1.5, -1.25], [1.78, -0.7], [1.86, 0], [1.78, 0.7], [1.5, 1.25]], 26, { s: 2 }).home();
      for (const e of [1, -1]) {
        const N = 26, P = Array.from({ length: N }, (_, k) => { const a = (k / N) * 6.2832; return [dx + e * 1.27, dy + Math.sin(a) * 1.52, dz + Math.cos(a) * 1.52]; });
        skin.tint("#ffffff").poly(P, [e, 0, 0], P.map(([, y, z]) => [0.5 + ((z - dz) / 3.1) * -e, 0.5 + (y - dy) / 3.1]));
        for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.2832; gold.tint("#ffffff", 0.8).at(dx + e * 1.12, dy + Math.sin(a) * 1.58, dz + Math.cos(a) * 1.58).lathe(0, 0, [[0.07, -0.05], [0.07, 0.03], [0, 0.07]], 6).home(); }
        for (const q of [1, -1]) wood.tint(GREEN, 0.9).box(dx + e * 1.0, Y + 1.5, dz + q * 1.7, 0.3, 3.0, 0.3, { b: 0.04 });
        wood.tint(RED, 0.95).box(dx + e * 1.0, Y + 0.2, dz, 0.42, 0.4, 4.6, { b: 0.05 }).box(dx + e * 1.0, Y + 1.25, dz, 0.26, 0.3, 3.4, { b: 0.04 });
      }
      for (const q of [1, -1]) wood.tint(GREEN, 0.85).box(dx, Y + 0.6, dz + q * 1.7, 2.0, 0.26, 0.26, { b: 0.04 });
      skin.mesh(this.root, false);
      const mok = A.sculpt((x, y, z) => { let d = F.egg(x, y - 0.9, z, 1.05, 0.9, 1.15); d = F.join(d, F.rod(x, y, z, [0, 0.75, -1.0], [0, 0.95, -1.75], 0.2, 0.17), 0.2); d = F.cut(d, F.box(x, y - 0.98, z - 0.9, 1.2, 0.07, 0.75, 0.05), 0.08); return F.cut(d, F.ball(Math.abs(x) - 0.98, y - 0.98, z - 0.15, 0.19), 0.06); }, [-1.2, -0.1, -2.05], [1.2, 1.95, 1.3], LOW ? 0.1 : 0.075, { uv: 1.5, color: (x, y, z, nx, ny) => { const c = lin("#8a3f22"), k = 0.6 + 0.4 * smooth(-0.6, 0.6, ny); return [c.r * k, c.g * k, c.b * k]; } });
      wood.at(-22.4, Y + 1.42, -60, 0.9).add(mok, true).home();
      wood.tint("#54271c").box(-22.4, Y + 0.95, -60, 3.0, 0.16, 3.0, { b: 0.05 });
      for (const i of [1, -1]) for (const j of [1, -1]) wood.box(-22.4 + i * 1.25, Y + 0.44, -60 + j * 1.25, 0.24, 0.88, 0.24, { b: 0.03 });
      const pad = new Batch("cloth");
      pad.tint("#8c2f2a", 0.9).box(-22.4, Y + 1.17, -60, 2.3, 0.28, 2.3, { b: 0.12 });

      // 방석: 회색 무명 방석이 가지런히 놓여 있다
      const cushion = (x, z, c, k) => {
        const side = (q) => Math.sign(q) * (1 - Math.pow(1 - Math.abs(q), 1.8)); // 가장자리로 갈수록 촘촘하게
        pad.tint(c, k).grid(12, 12, (u, v) => { const a = side(u * 2 - 1), b = side(v * 2 - 1), e = (1 - Math.pow(Math.abs(a), 9)) * (1 - Math.pow(Math.abs(b), 9)); return [x + a * 0.8 * (1 - 0.045 * b * b), Y + 0.02 + 0.2 * Math.pow(e, 0.5) - 0.05 * Math.exp(-(a * a + b * b) * 14), z - b * 0.8 * (1 - 0.045 * a * a)]; }, { s: 1 });
        pad.tint(c, k * 0.5).box(x, Y + 0.225, z, 0.09, 0.03, 0.09);
      };
      [0, -3.2, 3.2, -6.4, 6.4].forEach((x, k) => cushion(x, -57.5, "#8b857c", 0.72 + r() * 0.12));
      for (const e of [1, -1]) for (let k = 0; k < 5; k++) pad.tint(["#8b857c", "#7d7a78", "#94897a"][k % 3], 0.72).box(e * 15.2 + r() * 0.06, Y + 0.11 + k * 0.2, -69.5 + r() * 0.06, 1.42, 0.18, 1.42, { b: 0.07 });
      pad.mesh(this.root, false);

      // 벽을 채운 작은 원불
      const mini = new Batch("gold"), q = LOW ? 5 : 7;
      mini.tint("#ffffff", 0.85).lathe(0, 0, [[0.2, 0], [0.24, 0.05], [0.18, 0.1]], q).lathe(0, 0, [[0.23, 0.1], [0.24, 0.17], [0.15, 0.24], [0.16, 0.38], [0.13, 0.46], [0.05, 0.5]], q);
      mini.lathe(0, 0, [[0.05, 0.48], [0.085, 0.54], [0.09, 0.6], [0.06, 0.66], [0, 0.69]], q);
      const seats = [], nx = LOW ? 11 : 15, ny = LOW ? 6 : 8;
      for (const e of [1, -1]) {
        for (let j = 0; j < ny; j++) {
          const y = Y + 1.7 + j * (7.6 / ny);
          wood.tint("#5c2a1e", 0.9).box(e * 20.5, y - 0.05, H.back + 0.62, 13.6, 0.09, 0.8);
          for (let i = 0; i < nx; i++) seats.push([e * (14.1 + (i * 12.8) / (nx - 1)), y, H.back + 0.68, 0, (7.6 / ny) * 1.12]);
        }
        wood.tint(RED, 0.9).box(e * 20.5, Y + 0.75, H.back + 0.9, 14.2, 1.5, 1.5, { b: 0.04 });
        for (const x of [13.5, 27.5]) wood.box(e * x, Y + 5.3, H.back + 0.7, 0.26, 9.4, 0.9);
        wood.tint(GREEN, 0.9).box(e * 20.5, Y + 9.6, H.back + 0.74, 14.4, 0.42, 1.1, { b: 0.05 });
      }
      many(mini.geometry(), A.mat("gold"), seats, { parent: this.root });

      [wood, wall, floor, dan, gold, door].forEach((b) => b.mesh(this.root, false));
    },

    /** 불단: 삼존불, 후불탱, 닫집, 초와 향로, 공양물 */
    altar(wood, gold, wall) {
      const Y = HALL.floor, z1 = -69.4, z0 = -63.6, w = 21.4, top = Y + 2.2;
      const face = new Batch(A.std({ map: altarPanels(), roughness: 0.62, vertexColors: true }));
      const tier = (y, h, out) => {
        face.tint("#ffffff").poly([[-w / 2, y, z0 + out], [w / 2, y, z0 + out], [w / 2, y + h, z0 + out], [-w / 2, y + h, z0 + out]], [0, 0, 1], [[0, 0], [1.5, 0], [1.5, 1], [0, 1]]);
        for (const e of [1, -1]) face.poly([[(e * w) / 2, y, z0 + out], [(e * w) / 2, y, z1], [(e * w) / 2, y + h, z1], [(e * w) / 2, y + h, z0 + out]], [e, 0, 0], [[0, 0], [0.4, 0], [0.4, 1], [0, 1]]);
      };
      tier(Y + 0.36, 0.72, 0); tier(Y + 1.22, 0.62, -0.06);
      wood.tint("#6b2318").box(0, Y + 0.18, (z0 + z1) / 2, w + 0.5, 0.36, z0 - z1 + 0.4, { b: 0.05 }).box(0, Y + 1.15, (z0 + z1) / 2, w + 0.26, 0.14, z0 - z1 + 0.16, { b: 0.04 }).box(0, top - 0.17, (z0 + z1) / 2, w + 0.6, 0.34, z0 - z1 + 0.5, { b: 0.06 });
      gold.tint("#ffffff", 0.75).box(0, Y + 1.06, z0 + 0.12, w + 0.1, 0.05, 0.1).box(0, top - 0.02, z0 + 0.27, w + 0.6, 0.05, 0.06);
      face.mesh(this.root, false);

      // 후불탱과 틀
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(20.4, 8.5), A.std({ map: altarPainting(), roughness: 0.75 }));
      pic.position.set(0, top + 4.5, z1 - 0.35);
      this.root.add(pic);
      wall.tint("#6b2318", 0.7).box(0, Y + 5.6, z1 - 0.62, 22.4, 11.4, 0.4);
      for (const y of [top + 0.2, top + 8.85]) wood.tint(RED, 1).box(0, y, z1 - 0.3, 21.2, 0.3, 0.3, { b: 0.05 });
      for (const e of [1, -1]) wood.box(e * 10.45, top + 4.5, z1 - 0.3, 0.32, 8.9, 0.3, { b: 0.05 });

      // 연화대와 부처
      const seat = new Batch("gold"), N = 14;
      seat.tint("#ffffff", 0.9).lathe(0, 0, [[1.9, 0], [1.95, 0.12], [1.8, 0.2], [1.5, 0.3]], 24);
      petals(seat, 0, 0.62, 0, 1.3, 1.86, -0.4, N, { bulge: 0.2 });
      seat.tint("#ffffff", 0.7).lathe(0, 0, [[1.36, 0.3], [1.3, 0.62], [1.36, 0.74]], 24);
      seat.tint("#ffffff", 0.95);
      petals(seat, 0, 0.66, 0, 1.32, 2.12, 0.56, N, { bulge: 0.26, turn: 0.22 });
      petals(seat, 0, 0.7, 0, 1.28, 2.0, 0.56, N, { bulge: 0.2 });
      seat.lathe(0, 0, [[1.4, 1.02], [1.95, 1.08], [0, 1.12]], 24);
      const spots = [[0, top, -66.3, 0, 1], [-7.1, top, -66.5, 0, 0.88], [7.1, top, -66.5, 0, 0.88]];
      many(seat.geometry(), A.mat("gold"), spots, { parent: this.root });
      many(buddhaGeometry(), A.mat("gold"), spots.map(([x, y, z, a, s]) => [x, y + 1.02 * s, z - 0.05, a, [s * 1.02, s, s]]), { parent: this.root });

      // 닫집: 부처 위에 드리운 작은 지붕
      const dan = new Batch(this.dancheong()), B = this.bracketGeometry(), list = [];
      for (const [x, cw] of [[0, 5.6], [-7.1, 4.6], [7.1, 4.6]]) {
        const y = 12.3 + (x ? 0 : 0.35), cz = -65.6, d = 3.4;
        dan.tint("#ffffff");
        beam(dan, x - cw / 2, cz + d / 2, x + cw / 2, cz + d / 2, y, 0.5, 0.22);
        for (const e of [1, -1]) beam(dan, x + (e * cw) / 2, cz + d / 2, x + (e * cw) / 2, cz - d / 2, y, 0.5, 0.22);
        for (let k = 0; k <= 6; k++) list.push([x - cw / 2 + (k * cw) / 6, y + 0.5, cz + d / 2, 0, 0.42]);
        for (const e of [1, -1]) for (let k = 0; k <= 3; k++) list.push([x + (e * cw) / 2, y + 0.5, cz + d / 2 - (k * d) / 3, (e * Math.PI) / 2, 0.42]);
        wood.tint(RED, 0.9).box(x, y + 1.5, cz + 0.3, cw + 1.5, 0.14, d + 1.5).tint("#2d4f43").box(x, y + 1.66, cz + 0.3, cw + 1.7, 0.16, d + 1.7, { b: 0.05 });
        gold.tint("#ffffff", 0.7).box(x, y - 0.04, cz + d / 2 + 0.02, cw + 0.3, 0.07, 0.3);
        for (let k = 0; k < 9; k++) gold.lathe(x - cw / 2 + (k * cw) / 8, cz + d / 2 + 0.06, [[0.015, y - 0.06], [0.05, y - 0.16], [0.05, y - 0.3], [0.09, y - 0.42], [0.0, y - 0.46]], 6);
      }
      dan.mesh(this.root, false);
      many(B, A.mat("lacquer"), list, { parent: this.root });

      // 공양상: 향로, 초, 꽃, 과일, 쌀
      const tz = -61.7, ty = Y + 1.5, brass = new Batch(A.std({ color: lin("#c99a4a"), metalness: 1, roughness: 0.34, vertexColors: true })), soft = new Batch("cloth"), wax = new Batch(A.std({ roughness: 0.6, vertexColors: true, emissive: lin("#ff9a48"), emissiveIntensity: 0.12 })), r = rng(231);
      brass.material.envMap = this.envIn;
      wood.tint("#5a2318", 1).box(0, ty - 0.09, tz, 13.4, 0.18, 1.7, { b: 0.05 });
      const hang = (y0, y1, out, hex, k) => soft.tint(hex, k).grid(LOW ? 70 : 130, 2, (u, v) => { const x = lerp(-6.6, 6.6, u), q = 1 - v; return [x, lerp(y0, y1, v), tz + 0.88 + out + (0.045 * Math.sin(x * 9.4 + Math.sin(x * 1.7) * 2) + 0.02 * Math.sin(x * 23)) * (0.35 + q * 0.65)]; }, { s: 1 });
      hang(ty - 1.32, ty - 0.02, 0, "#8a2a22", 0.92); hang(ty - 1.36, ty - 1.24, 0.015, "#c79f4d", 0.95); hang(ty - 0.42, ty + 0.0, 0.05, "#b98f3c", 0.8); hang(ty - 0.46, ty - 0.4, 0.06, "#7a241c", 0.9);
      for (const e of [1, -1]) for (const q of [1, -1]) wood.tint("#4a1d14").box(e * 6.4, Y + 0.7, tz + q * 0.65, 0.2, 1.4, 0.2);
      brass.tint("#ffffff").lathe(0, tz, [[0.3, ty], [0.34, ty + 0.06], [0.2, ty + 0.16], [0.46, ty + 0.34], [0.56, ty + 0.52], [0.5, ty + 0.68], [0.58, ty + 0.74], [0.5, ty + 0.73], [0.42, ty + 0.62], [0, ty + 0.62]], 22);
      for (const e of [1, -1]) brass.tube([[e * 0.5, ty + 0.5, tz], [e * 0.76, ty + 0.62, tz], [e * 0.72, ty + 0.92, tz]], 0.045, 6);
      this.incense = V3(0, ty + 1.25, tz);
      for (const x of [-0.13, 0.02, 0.15]) wood.tint("#7a3a1e").cyl(x, ty + 0.62, tz + r() * 0.1, 0.012, 0.012, 0.62, 4);
      this.candles = [];
      for (const e of [1, -1]) {
        for (const [x, h, k] of [[1.7, 1.15, 1], [5.6, 1.5, 1.15]]) {
          brass.lathe(e * x, tz, [[0.32 * k, ty], [0.3 * k, ty + 0.06], [0.08, ty + 0.14], [0.06, ty + h * 0.5], [0.12, ty + h * 0.55], [0.06, ty + h * 0.6], [0.26 * k, ty + h * 0.68], [0.24 * k, ty + h * 0.7], [0, ty + h * 0.7]], 16);
          wax.tint("#f1dcb0", 0.95).cyl(e * x, ty + h * 0.7, tz, 0.1, 0.095, h * 0.52, 10);
          this.candles.push([e * x, ty + h * 1.22 + 0.16, tz]);
        }
        // 꽃: 흰 국화와 분홍 연꽃 종이꽃
        brass.lathe(e * 3.6, tz, [[0.2, ty], [0.24, ty + 0.05], [0.14, ty + 0.14], [0.3, ty + 0.5], [0.22, ty + 0.84], [0.28, ty + 0.92], [0.2, ty + 0.9]], 14);
        for (let k = 0; k < 17; k++) {
          const a = k * 2.4 + r() * 0.5, d = Math.sqrt((k + 0.4) / 17) * 0.66, y = ty + 1.86 - d * d * 1.1 + r() * 0.14, X = e * 3.6 + Math.cos(a) * d, Z = tz + Math.sin(a) * d * 0.72, tilt = d * 1.1;
          soft.at(X, y, Z, -a + Math.PI / 2, 1, tilt, 0).tint(["#f3eee2", "#e9bcc6", "#f3eee2", "#dc93a6", "#ecd894"][k % 5], 0.95);
          petals(soft, 0, 0, 0, 0.02, 0.17, 0.1, 9, { cells: 2, bulge: 0.05, curl: -0.03 });
          petals(soft, 0, 0.03, 0, 0.01, 0.1, 0.12, 7, { cells: 2, bulge: 0.05, turn: 0.3 });
          soft.tint("#d9b34a", 0.9).lathe(0, 0, [[0.035, 0.07], [0.03, 0.11], [0, 0.12]], 5);
          soft.home().tint("#56703f", 0.75).tube([[e * 3.6, ty + 0.85, tz], [(X + e * 3.6) / 2, (y + ty + 0.9) / 2 + 0.1, (Z + tz) / 2], [X, y, Z]], 0.018, 4);
          if (k % 2) for (const s of [1, -1]) soft.tint("#4d6b3f", 0.7 + r() * 0.3).at(lerp(e * 3.6, X, 0.7), lerp(ty + 0.9, y, 0.62), lerp(tz, Z, 0.7), a * s, 1, 0.7).grid(2, 3, (u, v) => [(u - 0.5) * 0.16 * Math.sin(Math.PI * (0.1 + v * 0.9)), 0.02 * Math.sin(v * 3), v * 0.42], {}).home();
        }
        // 과일을 괸 접시
        [[2.65, "#b3402c"], [4.6, "#d58a2e"]].forEach(([x, hex], q) => {
          brass.lathe(e * x, tz + 0.1, [[0.2, ty], [0.1, ty + 0.12], [0.42, ty + 0.24], [0.44, ty + 0.27], [0, ty + 0.25]], 16);
          for (const [n, d, y] of [[6, 0.25, 0.38], [4, 0.15, 0.58], [1, 0, 0.77]]) for (let k = 0; k < n; k++) { const a = (k / n) * 6.28 + q; soft.tint(hex, 0.8 + r() * 0.3).at(e * x + Math.cos(a) * d, ty + y, tz + 0.1 + Math.sin(a) * d).lathe(0, 0, [[0, -0.13], [0.1, -0.1], [0.14, 0], [0.1, 0.1], [0.02, 0.1]], 9).home(); }
        });
      }
      for (let k = -2; k <= 2; k++) if (k) { brass.lathe(k * 0.52, tz + 0.52, [[0.1, ty], [0.09, ty + 0.05], [0.17, ty + 0.18], [0.15, ty + 0.18], [0, ty + 0.14]], 12); }
      [brass, soft, wax].forEach((b) => b.mesh(this.root, false));

      // 촛불
      const fl = new Batch(null);
      fl.lathe(0, 0, [[0.012, -0.12], [0.05, -0.03], [0.045, 0.05], [0.018, 0.16], [0, 0.24]], 8);
      this.flames = many(fl.geometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.55) }), this.candles.map((c) => [...c, 0, 1]), { parent: this.root, receive: false });
      this.candles.forEach(([x, y, z]) => this.spot(x, y, z, 1.7, "#ffb050", 0.42));
    }
  });

  /* ========== 마당 둘레 ========== */
  /** 돌아선 자리에서 만든 배치를 땅 위 좌표로 옮긴다 */
  const place = (x, z, ry) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
  const local = ([x, y, z, ry = 0, s = 1]) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), V3(s, s, s));

  Object.assign(W.World.prototype, {
    /** 화계와 담장 밑의 둥근 회양목, 눈향나무 */
    shrubs() {
      const r = rng(77), make = (seed, flat) => {
        const b = new Batch(this.leafMaterial()), q = rng(seed), n = LOW ? 26 : 46;
        for (let k = 0; k < n; k++) {
          const a = q() * 6.2832, e = Math.asin(q() * 1.05 - 0.05), dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e), dz = Math.sin(a) * Math.cos(e), s = 0.3 + q() * 0.16;
          const nn = V3(dx + (q() - 0.5) * 0.9, dy + (q() - 0.5) * 0.9 + 0.2, dz + (q() - 0.5) * 0.9).normalize(), u = V3(q() - 0.5, q() - 0.5, q() - 0.5).cross(nn).normalize(), v = nn.clone().cross(u), k2 = (0.36 + 0.64 * smooth(-0.1, 0.8, dy)) * (0.8 + q() * 0.3);
          b.col = [k2 * 0.82, k2 * 0.9, k2 * 0.8];
          const id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => b.v(dx * 0.66 + (u.x * i + v.x * j) * s, dy * 0.66 * flat + (u.y * i + v.y * j) * s * flat, dz * 0.66 + (u.z * i + v.z * j) * s, dx * 0.8, dy * 0.8 + 0.35, dz * 0.8, (i + 1) / 2, (j + 1) / 2));
          b.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
        }
        return b.geometry();
      };
      const list = [[], []], put = (x, y, z, s) => list[r() < 0.55 ? 0 : 1].push([x, y, z, r() * 6.28, [s, s * (0.8 + r() * 0.3), s]]);
      for (const e of [1, -1]) {
        for (let k = 0; k < 11; k++) put(e * (12.2 + k * 2.1 + (r() - 0.5) * 0.7), 1.2, -26.2 + (r() - 0.5) * 0.7, 0.86 + r() * 0.42);
        for (let k = 0; k < 11; k++) put(e * (12.0 + k * 2.1 + (r() - 0.5) * 0.7), 2.45, -29.3 + (r() - 0.5) * 0.5, 0.86 + r() * 0.42);
        for (let k = 0; k < 16; k++) { const z = 40 - k * 3.2 + (r() - 0.5) * 1.6; if (z > -8) put(e * (43.4 + r() * 0.5), 0.1, z, 0.8 + r() * 0.6); }
        for (let k = 0; k < 9; k++) put(e * (12 + k * 3.4 + r()), 0.05, 43.3 + r() * 0.5, 0.8 + r() * 0.6);
      }
      PINES.forEach(([x, z]) => { for (let k = 0; k < 3; k++) { const a = r() * 6.28; put(x + Math.cos(a) * (1.7 + r()), 0.05, z + Math.sin(a) * (1.7 + r()), 0.5 + r() * 0.4); } });
      list.forEach((l, k) => { const m = many(make(k * 9 + 5, k ? 0.62 : 0.95), this.leafMaterial(), l, { parent: this.root, cast: true }); m.customDepthMaterial = this.leafDepth; });
    },

    /** 양쪽 집: 동쪽은 사방이 트인 범종각, 서쪽은 문에 불이 켜진 명부전 */
    wings() {
      const block = new Batch("block"), stone = new Batch("granite"), slab = new Batch("path"), wood = new Batch("paint"), dan = new Batch(this.dancheong()), door = new Batch(this.doorMaterial()), wall = new Batch("plaster"), tile = new Batch("tile"), all = [block, stone, slab, wood, dan, door, wall, tile];
      const rafters = [], flying = [], sets = [], r = rng(88), F0 = 0.95, PX = [-6.3, -2.1, 2.1, 6.3], T = 6.9;
      for (const [x, z, ry, open] of [[40, -18, -Math.PI / 2, true], [-40, -18, Math.PI / 2, false]]) {
        const M = place(x, z, ry);
        all.forEach((b) => b.at(x, 0, z, ry));
        block.tint("#e0d9cb", 0.92).box(0, (F0 - 0.24) / 2, -0.55, 16.6, F0 - 0.24, 15.4, { s: 3.4, skip: "+y-y" });
        for (const e of [1, -1]) { for (let k = 0; k < 6; k++) stone.tint("#ece5d8", 0.84 + r() * 0.2).box(-7.05 + k * 2.82, F0 - 0.12, -0.55 + e * 7.55, 2.8, 0.24, 0.9, { b: 0.04, r: 1 }); for (let k = 0; k < 5; k++) stone.tint("#ece5d8", 0.84 + r() * 0.2).box(e * 8.1, F0 - 0.12, -6.4 + k * 2.92, 0.9, 0.24, 2.9, { b: 0.04, r: 1 }); }
        plane(slab, -7.7, 7.7, -7.7, 6.6, F0, 6);
        for (let k = 0; k < 2; k++) stone.tint("#ece5d8", 0.9).box(0, 0.16 + k * 0.32, 8.05 - k * 0.55, 5.2, 0.34, 0.75, { b: 0.04, r: 1 });
        // 기둥 네 줄
        for (const i of PX) for (const j of PX) {
          if (Math.abs(i) < 3 && Math.abs(j) < 3) continue;
          stone.tint("#e2dbcd", 0.9).lathe(i, j, [[0.66, F0], [0.64, F0 + 0.14], [0.54, F0 + 0.24], [0.3, F0 + 0.25]], 14);
          wood.tint(RED).lathe(i, j, [[0.42, F0 + 0.2], [0.42, F0 + 2], [0.35, T]], 14);
        }
        dan.tint("#ffffff");
        for (let k = 0; k < 3; k++) for (const e of [1, -1]) {
          beam(dan, PX[k] + 0.25, e * 6.3, PX[k + 1] - 0.25, e * 6.3, T - 0.7, 0.56, 0.36); beam(dan, PX[k], e * 6.3, PX[k + 1], e * 6.3, T - 0.1, 0.3, 0.8);
          beam(dan, e * 6.3, PX[k] + 0.25, e * 6.3, PX[k + 1] - 0.25, T - 0.7, 0.56, 0.36); beam(dan, e * 6.3, PX[k], e * 6.3, PX[k + 1], T - 0.1, 0.3, 0.8);
        }
        for (let k = 0; k <= 6; k++) for (const e of [1, -1]) { sets.push(local([-6.3 + k * 2.1, T + 0.2, e * 6.3, e > 0 ? 0 : Math.PI, 0.56]).premultiply(M)); sets.push(local([e * 6.3, T + 0.2, -6.3 + k * 2.1, (e * Math.PI) / 2, 0.56]).premultiply(M)); }
        wall.tint("#a99a78", 0.6).box(0, T + 0.72, 0, 12.5, 1.05, 12.5, { s: 3, skip: "+y-y" });
        for (const e of [1, -1]) for (let k = 0; k < 3; k++) { beam(dan, lerp(-7.25, 7.25, k / 3), e * 7.25, lerp(-7.25, 7.25, (k + 1) / 3), e * 7.25, T + 1.24, 0.34, 0.24); beam(dan, e * 7.25, lerp(-7.25, 7.25, k / 3), e * 7.25, lerp(-7.25, 7.25, (k + 1) / 3), T + 1.24, 0.34, 0.24); }
        const R = this.roof({ tile, wood, a: 10.2, b: 9.7, g: 6.1, y0: T + 1.0, top: T + 7.2, wall: [7.25, 7.25, T + 1.62], lift: 1.15, push: 0.35, k: 0.42, ov: 0.6, pitch: 0.58, crest: 0.95, seg: LOW ? 3 : 5 });
        rafters.push(...R.rafters.map((m) => m.premultiply(M)));
        flying.push(...R.flying.map((m) => m.premultiply(M)));
        // 천장 판: 처마 밑에서 하늘이 비쳐 보이지 않게
        plane(wood.tint("#4a261c", 0.8), -6.4, 6.4, -6.4, 6.4, T + 1.2, 3, true);
        if (open) {
          // 난간(가운데 칸만 비워 둔다)
          for (const e of [1, -1]) for (const [a, b] of [[-6.3, -2.1], [-2.1, 2.1], [2.1, 6.3]]) for (const front of [0, 1]) {
            if (front && e > 0 && a === -2.1) continue;
            const run = (y, h, w, f, k) => { wood.tint(f, k); front ? wood.box((a + b) / 2, F0 + y, e * 6.3, b - a - 0.7, h, w) : wood.box(e * 6.3, F0 + y, (a + b) / 2, w, h, b - a - 0.7); };
            run(0.16, 0.14, 0.16, RED, 0.9); run(0.72, 0.1, 0.12, RED, 0.9); run(1.32, 0.13, 0.15, GREEN, 0.95);
            for (let k = 0; k < 5; k++) { const p = lerp(a + 0.6, b - 0.6, k / 4); wood.tint(k % 2 ? GREEN : RED, 0.85); front ? wood.box(p, F0 + 0.72, e * 6.3, 0.1, 1.1, 0.1) : wood.box(e * 6.3, F0 + 0.72, p, 0.1, 1.1, 0.1); }
          }
          this.bell(M, x, z);
          this.sign("梵鐘閣", 0, T + 0.62, 7.62, 1.15, 0.22).applyMatrix4(M);
        } else {
          for (let k = 0; k < 3; k++) {
            const a = PX[k], b = PX[k + 1], w = (b - a - 0.96) / 4;
            wood.tint(RED, 0.9).box((a + b) / 2, F0 + 0.36, 6.3, b - a - 0.5, 0.4, 0.34, { turn: 1 }).box((a + b) / 2, T - 0.82, 6.3, b - a - 0.5, 0.24, 0.34, { turn: 1 });
            door.tint("#ffffff");
            for (let d = 0; d < 4; d++) leaf(door, a + 0.48 + d * w, 6.3, a + 0.48 + (d + 1) * w - 0.03, 6.3, F0 + 0.56, T - 0.94);
            for (const [ax, az, bx, bz, n] of [[a, -6.3, b, -6.3, [0, 0, -1]], [-6.3, a, -6.3, b, [-1, 0, 0]], [6.3, a, 6.3, b, [1, 0, 0]]]) {
              wall.tint("#d2b88c", 0.85).poly([[ax, F0, az], [bx, F0, bz], [bx, T, bz], [ax, T, az]], n, [[0, 0], [1, 0], [1, 1.4], [0, 1.4]]);
              for (const y of [F0 + 0.3, F0 + 2.4, F0 + 4.4]) wood.tint(RED, 0.88).box((ax + bx) / 2, y, (az + bz) / 2, ax === bx ? 0.28 : b - a, 0.28, ax === bx ? b - a : 0.28);
            }
          }
          this.sign("冥府殿", 0, T + 0.62, 7.62, 1.15, 0.22).applyMatrix4(M);
        }
      }
      all.forEach((b) => b.home());
      // 산문: 문짝을 닫아 둔 세 칸 문
      this.gate({ block, stone, wood, dan, door, wall, tile, slab }, rafters, flying, sets);
      this.fences({ block, wall, tile });
      many(this.bracketGeometry(), A.mat("paint"), sets, { parent: this.root, dim: true });
      this.rafterMeshes(rafters, flying, this.root);
      all.forEach((b) => b.mesh(this.root));
    },

    /** 범종: 비천상 대신 당좌와 유곽을 두르고, 용뉴로 들보에 매달았다 */
    bell(M, x, z) {
      const b = new Batch(A.std({ color: lin("#6f6a4c"), metalness: 0.75, roughness: 0.52, vertexColors: true })), w = new Batch("paint"), y0 = 1.75, h = 3.5;
      b.at(x, 0, z, -Math.PI / 2);
      const R = (t) => 1.42 - 0.62 * Math.pow(clamp((t - 0.24) / 0.76), 2.4) - 0.1 * Math.pow(clamp((0.24 - t) / 0.24), 2), P = Array.from({ length: 22 }, (_, k) => [R(k / 21), y0 + (h * k) / 21]);
      b.tint("#ffffff", 0.95).lathe(0, 0, [[1.18, y0 + 0.3], [1.22, y0], ...P, [0.5, y0 + h + 0.12], [0, y0 + h + 0.16]], LOW ? 26 : 40);
      const band = (t0, t1, k) => b.tint("#ffffff", k).lathe(0, 0, [[R(t0) + 0.005, y0 + h * t0], [R(t0) + 0.045, y0 + h * t0 + 0.02], [R(t1) + 0.045, y0 + h * t1 - 0.02], [R(t1) + 0.005, y0 + h * t1]], LOW ? 26 : 40);
      band(0.015, 0.1, 0.8); band(0.88, 0.96, 0.8);
      for (let q = 0; q < 4; q++) {
        const a = (q * Math.PI) / 2 + Math.PI / 4;
        for (let i = -1; i <= 1; i++) for (let j = 0; j < 3; j++) { const g = a + i * 0.21, t = 0.66 + j * 0.075, r = R(t); b.tint("#ffffff", 1.1).add(new THREE.SphereGeometry(0.062, 7, 5).translate(Math.cos(g) * r, y0 + h * t, Math.sin(g) * r)); }
        const g = a + Math.PI / 4, disc = new THREE.CylinderGeometry(0.3, 0.34, 0.06, 16).rotateZ(-Math.PI / 2).translate(R(0.27) + 0.01, y0 + h * 0.27, 0).rotateY(-g);
        b.tint("#ffffff", 0.85).add(disc);
      }
      b.tint("#ffffff", 0.9).tube([[0.0, y0 + h + 0.05, -0.34], [0, y0 + h + 0.42, -0.3], [0, y0 + h + 0.58, 0], [0, y0 + h + 0.42, 0.3], [0, y0 + h + 0.05, 0.34]], 0.09, 8).lathe(0.26, 0, [[0.09, y0 + h], [0.1, y0 + h + 0.52], [0.05, y0 + h + 0.52]], 8);
      b.home().mesh(this.root);
      w.at(x, 0, z, -Math.PI / 2).tint(RED, 0.8).box(0, y0 + h + 0.95, 0, 0.5, 0.5, 12.4).tint("#6b4a30", 0.9).tube([[-3.9, y0 + 0.95, 0], [-1.72, y0 + 0.95, 0]], 0.17, 12);
      w.tint("#54402c").tube([[-3.6, y0 + 1.1, 0], [-3.6, 7.6, 0]], 0.03, 4).tube([[-2.1, y0 + 1.1, 0], [-2.1, 7.6, 0]], 0.03, 4).box(0, y0 + h + 0.66, 0, 0.12, 0.3, 0.12);
      w.home().mesh(this.root);
    },

    gate(b, rafters, flying, sets) {
      const Z = 48.6, T = 6.6, M = place(0, Z, Math.PI), X = [-8.4, -3.3, 3.3, 8.4];
      Object.values(b).forEach((q) => q.at(0, 0, Z, Math.PI));
      b.stone.tint("#e2dbcd", 0.88).box(0, 0.17, 0.3, 19.5, 0.36, 7.4, { s: 2.4, skip: "-y" });
      for (const i of X) for (const j of [1.7, -1.7]) { b.stone.lathe(i, j, [[0.72, 0.34], [0.7, 0.62], [0.56, 0.74], [0.36, 0.75]], 14); b.wood.tint(RED).lathe(i, j, [[0.44, 0.7], [0.44, 2.2], [0.37, T]], 14); }
      b.dan.tint("#ffffff");
      for (let k = 0; k < 3; k++) for (const e of [1, -1]) { beam(b.dan, X[k] + 0.25, e * 1.7, X[k + 1] - 0.25, e * 1.7, T - 0.72, 0.58, 0.36); beam(b.dan, X[k], e * 1.7, X[k + 1], e * 1.7, T - 0.1, 0.3, 0.8); }
      for (const e of [1, -1]) { beam(b.dan, e * 8.4, -1.7, e * 8.4, 1.7, T - 0.72, 0.58, 0.36); beam(b.dan, e * 8.4, -1.7, e * 8.4, 1.7, T - 0.1, 0.3, 0.8); }
      for (let k = 0; k <= 8; k++) sets.push(local([-8.4 + k * 2.1, T + 0.2, 1.7, 0, 0.5]).premultiply(M));
      for (const e of [1, -1]) for (const j of [1.7, 0, -1.7]) sets.push(local([e * 8.4, T + 0.2, j, (e * Math.PI) / 2, 0.5]).premultiply(M));
      b.wall.tint("#a99a78", 0.6).box(0, T + 0.66, 0, 16.6, 0.95, 3.2, { s: 3, skip: "+y-y" });
      for (const e of [1, -1]) {
        for (let k = 0; k < 4; k++) beam(b.dan, lerp(-9.25, 9.25, k / 4), e * 2.55, lerp(-9.25, 9.25, (k + 1) / 4), e * 2.55, T + 1.1, 0.32, 0.22);
        beam(b.dan, e * 9.25, -2.55, e * 9.25, 2.55, T + 1.1, 0.32, 0.22);
        b.wall.tint("#d2b88c", 0.85).box(e * 5.85, 3.3, 0, 4.6, 5.4, 0.3, { s: 4 });
        for (const y of [0.6, 3.0, 5.6]) b.wood.tint(RED, 0.88).box(e * 5.85, y, 0, 4.7, 0.3, 0.42, { turn: 1 });
        for (const x of [3.3, 8.4]) b.wood.tint(RED, 0.9).box(e * x, 3.3, 0, 0.36, 5.8, 0.5);
        // 두 짝 문: 널판과 띠쇠, 고리
        for (let k = 0; k < 6; k++) b.wood.tint("#6b3a24", 0.85 + (k % 3) * 0.08).box(e * (0.28 + k * 0.52), 3.15, 0, 0.505, 5.1, 0.16);
        for (const y of [1.1, 3.1, 5.1]) { b.wood.tint("#3a2a22").box(e * 1.58, y, 0.12, 3.05, 0.26, 0.08); for (let k = 0; k < 6; k++) b.wood.tint("#8b8478", 0.9).box(e * (0.28 + k * 0.52), y, 0.18, 0.1, 0.1, 0.05); }
        b.wood.tint("#a98d55").at(0, 0, Z, Math.PI).tube(Array.from({ length: 13 }, (_, k) => { const a = (k / 12) * 6.2832; return [e * 0.34 + Math.cos(a) * 0.17, 2.75 + Math.sin(a) * 0.17, 0.2]; }), 0.028, 5);
      }
      b.wood.tint(RED, 0.9).box(0, 0.5, 0, 6.4, 0.34, 0.42, { turn: 1 }).box(0, 5.86, 0, 6.4, 0.3, 0.42, { turn: 1 });
      const R = this.roof({ tile: b.tile, wood: b.wood, a: 12.3, b: 5.3, g: 9.4, y0: T + 0.95, top: T + 4.6, wall: [9.25, 2.55, T + 1.45], lift: 0.95, push: 0.3, k: 0.4, ov: 0.5, pitch: 0.56, crest: 0.85, seg: 3 });
      rafters.push(...R.rafters.map((m) => m.premultiply(M)));
      flying.push(...R.flying.map((m) => m.premultiply(M)));
      plane(b.wood.tint("#4a261c", 0.8), -9.2, 9.2, -2.5, 2.5, T + 1.05, 3, true);
      this.sign("月燈齋", 0, T + 0.62, 2.95, 1.2, 0.2).applyMatrix4(M);
      Object.values(b).forEach((q) => q.home());
    },

    /** 기와를 얹은 흙돌담 */
    fences(b) {
      const run = (x0, z0, x1, z1) => {
        const l = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0), n = Math.max(1, Math.round(l / 0.56)), all = [b.block, b.wall, b.tile];
        all.forEach((q) => q.at((x0 + x1) / 2, 0, (z0 + z1) / 2, ry));
        b.block.tint("#d6cebf", 0.86).box(0, 0.42, 0, l, 0.9, 0.95, { s: 3.2, skip: "-y" });
        b.wall.tint("#cdb58c", 0.86).box(0, 1.6, 0, l, 1.5, 0.66, { s: 4, skip: "-y+y" });
        for (const y of [1.2, 1.66, 2.12]) b.tile.tint("#8a8f99", 0.8).box(0, y, 0, l, 0.075, 0.72);
        const P = [[0.96, 2.36], [0.55, 2.52], [0.12, 2.86]];
        for (const e of [1, -1]) {
          b.tile.tint("#8d929c", 0.6);
          for (let k = 0; k < 2; k++) { const [a, y0] = P[k], [c, y1] = P[k + 1], q = Math.hypot(a - c, y1 - y0); b.tile.poly([[-l / 2, y0, e * a], [l / 2, y0, e * a], [l / 2, y1, e * c], [-l / 2, y1, e * c]], [0, (a - c) / q, (e * (y1 - y0)) / q], [[0, k * 0.2], [l / 2.4, k * 0.2], [l / 2.4, k * 0.2 + 0.2], [0, k * 0.2 + 0.2]]); }
          b.tile.poly([[-l / 2, 2.26, e * 0.3], [l / 2, 2.26, e * 0.3], [l / 2, 2.36, e * 0.96], [-l / 2, 2.36, e * 0.96]], [0, -1, 0], [[0, 0], [l / 2.4, 0], [l / 2.4, 0.3], [0, 0.3]]);
          b.tile.tint("#a3a8b3", 0.8);
          const r = 0.13;
          for (let i = 0; i < n; i++) {
            const x = -l / 2 + ((i + 0.5) * l) / n;
            for (let k = 0; k < 2; k++) {
              const [a, y0] = P[k], [c, y1] = P[k + 1], q = Math.hypot(a - c, y1 - y0), uy = (a - c) / q, uz = (e * (y1 - y0)) / q, N = [[1, 0], [0.5, 0.86], [-0.5, 0.86], [-1, 0]];
              for (let j = 0; j < 3; j++) { const A0 = N[j], B0 = N[j + 1], p = (y, z, w) => [x + w[0] * r, y + w[1] * r * uy, z + w[1] * r * uz], mx = (A0[0] + B0[0]) / 2, my = (A0[1] + B0[1]) / 2; b.tile.poly([p(y0, e * a, A0), p(y0, e * a, B0), p(y1, e * c, B0), p(y1, e * c, A0)], [mx, my * uy, my * uz], [[j * 0.1, 0], [j * 0.1 + 0.1, 0], [j * 0.1 + 0.1, 0.3], [j * 0.1, 0.3]]); }
            }
            const D = Array.from({ length: 6 }, (_, j) => { const a = (j / 6) * 6.2832; return [x + Math.cos(a) * 0.145, 2.4 + Math.sin(a) * 0.145, e * 1.0]; });
            b.tile.poly(D, [0, 0, e], D.map(() => [0.1, 0.1]));
          }
        }
        b.tile.tint("#8f949e", 0.78).box(0, 2.97, 0, l + 0.1, 0.3, 0.34).cyl(0, 0, 0, 0, 0, 0, 3);
        all.forEach((q) => q.home());
      };
      for (const e of [1, -1]) {
        run(e * 44.9, -9.6, e * 44.9, 45.4);
        run(e * 9.2, 48.6, e * 44.9, 48.6);
        run(e * 44.9, 45.4, e * 44.9, 49.1);
        run(e * 34.4, -29.2, e * 40.6, -29.2);
        run(e * 40.6, -29.2, e * 40.6, -26.6);
      }
    },

    /* ========== 동전 연못 ========== */
    coinPond() {
      const { x, z, r: R } = POND, r = rng(93), rock = new Batch("granite"), moss = lin("#6f7a4e"), stoneC = lin("#cfc7b8"), LEVEL = 0.36;
      // 가장자리 자연석. 안쪽은 흙과 잔돌로 메워 물이 고인다
      const N = 17;
      for (let k = 0; k < N; k++) {
        const a = (k / N) * 6.2832 + (r() - 0.5) * 0.14, s = 0.62 + r() * 0.28;
        rock.tint("#c9c1b2", 0.66 + r() * 0.34).at(x + Math.cos(a) * (R + 0.02), 0.06, z + Math.sin(a) * (R + 0.02), -a + (r() - 0.5) * 0.5, [s * 0.86, 0.4 + r() * 0.26, s * 1.18], (r() - 0.5) * 0.2, (r() - 0.5) * 0.2);
        rock.lathe(0, 0, [[0.84, -0.8], [1, -0.2], [0.99, 0.2], [0.88, 0.58], [0.66, 0.84], [0.34, 0.98], [0, 1.0]], LOW ? 9 : 14, { off: r() * 3, s: 2.4 });
      }
      rock.home().tint("#8f8672", 0.6).lathe(x, z, [[R - 0.34, 0], [R - 0.26, 0.36], [R - 0.1, 0.42], [R + 0.16, 0.4], [R + 0.3, 0]].reverse(), 34, { s: 2 });
      // 돌확: 바위 위에 둥글게 판 물그릇. 이 구멍에 동전이 들어가야 한다
      const boulder = A.sculpt((px, py, pz) => {
        let d = F.egg(px, py - 0.12, pz, 1.2, 0.84, 1.12) + 0.05 * Math.sin(px * 4.1 + 1) * Math.sin(py * 5.3) * Math.sin(pz * 4.6) + 0.02 * Math.sin(px * 11) * Math.sin(pz * 13 + py * 9);
        d = F.join(d, F.rod(px, py, pz, [0, 0.5, 0], [0, 0.86, 0], 0.56, 0.44), 0.16);
        d = Math.max(d, py - 0.97);
        return F.cut(d, Math.max(F.egg(px, py - 1.0, pz, 0.29, 0.4, 0.29), -5), 0.03);
      }, [-1.4, -0.5, -1.35], [1.4, 1.06, 1.35], LOW ? 0.075 : 0.052, {
        uv: 2, soft: 0.6,
        color: (px, py, pz, nx, ny) => { const m = smooth(0.35, 0.9, ny) * smooth(0.9, 0.55, py) * (0.4 + 0.6 * Math.sin(px * 5 + pz * 3) ** 2), k = (0.62 + 0.38 * smooth(-0.5, 0.5, ny)) * (py > 0.4 && Math.hypot(px, pz) < 0.27 ? 0.42 : 1) * (py < 0.12 ? 0.55 : 1); return [lerp(stoneC.r, moss.r, m) * k, lerp(stoneC.g, moss.g, m) * k, lerp(stoneC.b, moss.b, m) * k]; }
      });
      rock.at(x, 0, z).add(boulder, true).home();
      rock.mesh(this.root);

      // 물밑 자갈과 그 위에 깔린 동전
      const bed = new Batch(A.outdoor(A.std({ ...A.tex("soil"), roughness: 1, vertexColors: true }), { key: "hill", fragHead: "#define DRY\n" }));
      bed.tint("#5d5a4a", 0.62).lathe(x, z, [[R - 0.1, 0.3], [R * 0.84, 0.07], [0, 0.035]].reverse(), 32);
      bed.i.reverse();
      bed.mesh(this.root, false);
      const coin = new THREE.CylinderGeometry(0.085, 0.085, 0.016, 14), list = [];
      for (let k = 0; k < (LOW ? 110 : 230); k++) { const a = r() * 6.2832, d = 1.2 + Math.pow(r(), 1.7) * 1.75; list.push([x + Math.cos(a) * d, 0.06 + smooth(2.6, 3.3, d) * 0.12 + r() * 0.03, z + Math.sin(a) * d, 0, 1, (r() - 0.5) * 0.4, (r() - 0.5) * 0.4]); }
      this.coinMat = A.outdoor(A.std({ color: lin("#e0c17a"), metalness: 0.62, roughness: 0.3, envMap: this.envOut, envMapIntensity: 1.6 }), { key: "coin", fragHead: "#define DRY\n" });
      const many_ = many(coin, this.coinMat, list, { parent: this.root, cast: false }), tone = ["#e9c06a", "#d8d5cc", "#c98a55"];
      list.forEach((_, k) => many_.setColorAt(k, lin(tone[k % 7 < 4 ? 0 : k % 7 < 6 ? 1 : 2])));

      // 물가의 청사초롱: 기둥 끝 가지에 걸려 물낯을 비춘다
      const px = x - 3.9, pz = z + 3.5, dx = 0.744, dz = -0.668, lx = px + dx * 1.35, lz = pz + dz * 1.35, top = 4.05, wood = new Batch("paint");
      wood.tint("#5a3c2a", 0.8).cyl(px, 0, pz, 0.105, 0.085, top + 0.35, 10).tube([[px, top - 0.75, pz], [px + dx * 0.45, top - 0.2, pz + dz * 0.45], [px + dx * 0.95, top + 0.06, pz + dz * 0.95], [lx + dx * 0.16, top + 0.04, lz + dz * 0.16]], 0.05, 7);
      const L0 = top - 0.52;
      wood.tint("#2a1a14", 0.8).cyl(lx, L0, lz, 0.012, 0.012, 0.5, 4).cyl(lx, L0 - 0.06, lz, 0.26, 0.2, 0.08, 14).cyl(lx, L0 - 1.0, lz, 0.2, 0.26, 0.08, 14).cyl(lx, L0 - 1.36, lz, 0.03, 0.045, 0.36, 7);
      wood.mesh(this.root);
      const silk = new Batch(A.paper(A.std({ emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 1.05, roughness: 0.8, vertexColors: true, side: THREE.DoubleSide }), { rim: 0.4, core: 0.06, pow: 1.4 }));
      silk.tint("#2f62c4", 0.9).lathe(lx, lz, [[0.25, L0 - 0.94], [0.32, L0 - 0.84], [0.355, L0 - 0.6]], 18).tint("#ff2f1e").lathe(lx, lz, [[0.355, L0 - 0.6], [0.35, L0 - 0.32], [0.31, L0 - 0.12], [0.25, L0 - 0.04]], 18);
      silk.mesh(this.root, false, false);
      this.spot(lx, L0 - 0.5, lz, 3.6, "#ff9a5c", 0.3);
      (this.poolLamps = this.poolLamps || []).push([lx + 0.5, 3.2, lz - 0.4, 11, "#ffb27c"]);

      // 물낯: 등불이 잔물결에 부서져 비친다
      const water = new THREE.Mesh(new THREE.CircleGeometry(R - 0.12, 40).rotateX(-Math.PI / 2), A.std({ color: lin("#0c1a18"), roughness: 0.06, metalness: 0, transparent: true, opacity: 0.34, envMapIntensity: 0.9, normalMap: this.rippleMap() }));
      water.material.normalScale.set(0.09, 0.09);
      water.material.onBeforeCompile = (s) => {
        s.uniforms.lamp = { value: V3(lx, L0 - 0.5, lz) };
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 lamp;").replace("#include <emissivemap_fragment>", `
          vec3 toLamp = normalize((viewMatrix * vec4(lamp, 1.)).xyz + vViewPosition), back = reflect(-normalize(vViewPosition), normal);
          float hit = max(dot(toLamp, back), 0.);
          totalEmissiveRadiance += vec3(1., .42, .2) * (pow(hit, 260.) * 3. + pow(hit, 30.) * .12);`);
      };
      water.position.set(x, LEVEL, z);
      water.receiveShadow = true;
      this.root.add(water);
      this.coinWater = water;
      this.tick.push((t) => { water.material.normalMap.offset.set(t * 0.011, t * 0.007); });
      const cup = new THREE.Mesh(new THREE.CircleGeometry(0.25, 24).rotateX(-Math.PI / 2), water.material);
      cup.position.set(x, 0.84, z);
      this.root.add(cup);
    },

    /** 잔물결 무늬 */
    rippleMap() {
      const n = 256, a = A.fbm(n, 6, 4, 260, 0.45);
      const t = A.normalTexture(a, n, n, 5);
      t.repeat.set(2.4, 2.4);
      return t;
    },

    /** 마당 둘레의 작은 것들: 돌탑, 기와불사 상 */
    details() {
      const stone = new Batch("granite"), wood = new Batch("paint"), tile = new Batch("tile"), r = rng(404);
      // 누군가 하나씩 올린 돌탑
      const cairns = [[-41.2, 20], [-41.9, 14.5], [-40.6, 17.4], [41.4, 21], [41.9, 16.2], [-30.4, 19.3], [38.6, 2.6], [40.4, 0.4], [-39.2, 1.4], [29.6, -6.8], [-24.4, 19.9]];
      cairns.forEach(([x, z], q) => {
        let y = 0, s = 0.42 + r() * 0.3;
        const n = 5 + Math.floor(r() * 4);
        for (let k = 0; k < n; k++) { const h = s * (0.42 + r() * 0.2); stone.tint(["#d0c8b9", "#b5aea1", "#c2b7a2"][(k + q) % 3], 0.7 + r() * 0.3).at(x + (r() - 0.5) * 0.08, y + h * 0.5, z + (r() - 0.5) * 0.08, r() * 6, [s, h, s * (0.8 + r() * 0.3)], (r() - 0.5) * 0.12, (r() - 0.5) * 0.12).lathe(0, 0, [[0.3, -0.52], [0.86, -0.34], [1, 0], [0.84, 0.36], [0.3, 0.52], [0, 0.52]], 9, { s: 1.6 }); y += h * 0.98; s *= 0.8; }
      });
      stone.home();
      // 기와불사: 소원을 적은 기왓장을 쌓아 둔 상
      for (const [x, z, ry] of [[-25.6, -4.8 + 4.6, 0.5]]) {
        wood.at(x, 0, z, ry).tint("#7a4a2e", 0.85).box(0, 1.25, 0, 4.4, 0.12, 1.6, { b: 0.03 });
        for (const i of [1, -1]) for (const j of [1, -1]) wood.box(i * 2.0, 0.6, j * 0.65, 0.16, 1.24, 0.16);
        wood.box(0, 0.4, 0.65, 4, 0.12, 0.1).box(0, 0.4, -0.65, 4, 0.12, 0.1).home();
        for (let k = 0; k < 34; k++) {
          const c = k % 6, l = Math.floor(k / 6), top = l === 5;
          tile.tint("#9aa0aa", 0.75 + r() * 0.25).at(x, 0, z, ry).grid(6, 1, (u, v) => { const a = (u - 0.5) * 1.5; return [-1.75 + c * 0.7 + Math.sin(a) * 0.36, 1.33 + l * 0.07 + (1 - Math.cos(a)) * 0.36 + (top ? 0.02 : 0), (0.5 - v) * 1.1 + (r() - 0.5) * 0.02]; }, { s: 1.5 }).home();
        }
      }
      [stone, wood, tile].forEach((b) => b.mesh(this.root));
    }
  });

  W.petals = petals;
  W.plane = plane;
  W.beam = beam;
  W.leaf = leaf;
  W.collar = collar;
})();
