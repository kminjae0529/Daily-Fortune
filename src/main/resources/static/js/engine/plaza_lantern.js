/**
 * 연등광장의 불빛: 마당 위 오색 주름등, 소원을 단 연꽃등, 하늘로 올린 풍등, 연못 유등, 불꽃.
 * 같은 모양은 한 번에 그린다. 소원 등은 group(자리, 방향, 크기)을 바꾸면 그대로 따라 움직인다.
 */
(() => {
  const A = window.PlazaArt, W = window.PlazaWorld;
  const { LOW, V3, clamp, lerp, smooth, lin, rng, Batch, many, U } = A;
  const { HALL, POSTS, LAMP, petals } = W;

  /* 걸린 줄의 자리: 소원 등 줄(±5.4) 바깥으로 주름등 세 줄씩 */
  const WISH_X = 5.4, ROWS = [7.7, 9.35, 11], WIRE = 8.5, ZS = [16, 3, -9, -21];
  /** 기둥 사이에서 살짝 처지는 줄의 높이 */
  const wireY = (z) => {
    for (let k = 0; k < 3; k++) if (z <= ZS[k] && z >= ZS[k + 1]) { const t = (ZS[k] - z) / (ZS[k] - ZS[k + 1]); return WIRE - 0.62 * 4 * t * (1 - t); }
    return WIRE - 0.05;
  };

  /** 소원의 종류에 맞는 연꽃 빛깔 */
  const wishColor = (cat = "") => cat.includes("건강") ? "#9fd89a" : cat.includes("시험") || cat.includes("합격") ? "#ffd964" : cat.includes("재물") || cat.includes("사업") ? "#ffb04e" : cat.includes("애정") || cat.includes("인연") ? "#ff8fb0" : cat.includes("마음") || cat.includes("평안") ? "#a9b8ff" : "#ffb3a4";

  /* ---------- 소원지 글씨 ---------- */
  const COLS = 8, ROWS_N = 4, CW = 128, CH = 256;
  const FONT = '"Gowun Batang", "Noto Serif KR", "Apple SD Gothic Neo", serif';

  /** 소원지 서른두 장을 한 장의 그림에 모아 쓴다 */
  class Notes {
    constructor(paper = "#f3ead6") {
      this.cv = A.canvas(COLS * CW, ROWS_N * CH);
      this.c = this.cv.getContext("2d");
      this.paper = paper;
      this.map = A.texture(this.cv, { repeat: false });
      this.map.generateMipmaps = true;
      for (let k = 0; k < COLS * ROWS_N; k++) this.write(k, "", "");
    }
    /** 세로쓰기: 오른쪽 줄부터 위에서 아래로. 넘치는 글은 …로 줄인다 */
    write(k, text, author, tone, done) {
      const c = this.c, x = (k % COLS) * CW, y = Math.floor(k / COLS) * CH, r = rng(k * 13 + 5);
      c.save();
      c.beginPath(); c.rect(x, y, CW, CH); c.clip();
      c.fillStyle = tone || this.paper; c.fillRect(x, y, CW, CH);
      const g = c.createLinearGradient(x, y, x + CW, y + CH);
      g.addColorStop(0, "rgba(255,255,255,.16)"); g.addColorStop(0.5, "rgba(120,90,50,.05)"); g.addColorStop(1, "rgba(90,60,30,.2)");
      c.fillStyle = g; c.fillRect(x, y, CW, CH);
      c.strokeStyle = "rgba(110,80,45,.16)"; c.lineWidth = 1;
      for (let i = 0; i < 26; i++) { const a = x + r() * CW, b = y + r() * CH; c.beginPath(); c.moveTo(a, b); c.lineTo(a + (r() - 0.5) * 26, b + (r() - 0.5) * 16); c.stroke(); }
      const words = [...String(text || "").replace(/\s+/g, " ").trim()], lay = (size) => ({ size, step: size * 1.1, wide: size * 1.24, per: Math.floor((CH - 34) / (size * 1.1)), room: Math.floor((CH - 34) / (size * 1.1)) * Math.floor((CW - 34) / (size * 1.24)) });
      const { size, step, wide, per, room } = [30, 27, 24, 21].map(lay).find((q) => q.room >= words.length) || lay(18); // 다 들어가는 가장 큰 글씨
      if (words.length > room) words.splice(room - 1, words.length, "…");
      c.fillStyle = "#2a201a"; c.textAlign = "center"; c.textBaseline = "middle";
      c.font = `700 ${size}px ${FONT}`;
      words.forEach((ch, i) => {
        const col = Math.floor(i / per), row = i % per;
        c.save();
        c.translate(x + CW - 14 - wide / 2 - col * wide + (r() - 0.5) * 1.6, y + 18 + step / 2 + row * step);
        c.rotate((r() - 0.5) * 0.06 + (ch === "…" ? Math.PI / 2 : 0));
        c.fillText(ch, 0, 0);
        c.restore();
      });
      const name = [...String(author || "").slice(0, 7)];
      c.font = `400 16px ${FONT}`; c.fillStyle = "#6a2a20";
      name.forEach((ch, i) => c.fillText(ch, x + 13, y + CH - 16 - (name.length - 1 - i) * 17));
      if (done) {
        c.translate(x + CW - 30, y + CH - 32); c.rotate(-0.08);
        c.fillStyle = "rgba(176,42,30,.9)"; c.fillRect(-21, -21, 42, 42);
        c.fillStyle = "#f8ecd4"; c.font = `700 17px ${FONT}`; c.fillText("이룸", 0, 1);
      }
      c.restore();
      this.map.needsUpdate = true;
    }
    cell(k) { return [(k % COLS) / COLS, 1 - (Math.floor(k / COLS) + 1) / ROWS_N]; }
  }
  const CELL = { head: "attribute vec2 cell;\n", uv: `#ifdef USE_UV\n vUv = uv * vec2(${(1 / COLS).toFixed(4)}, ${(1 / ROWS_N).toFixed(4)}) * .985 + cell + .0008;\n#endif`, move: "transformed *= step(-.5, cell.x);" };

  /** 자리마다 따로 움직이는 같은 모양들. parts: [도형, 재질, 색을 입힐까, 그림자] */
  class Fleet {
    constructor(count, parts, parent) {
      this.free = Array.from({ length: count }, (_, k) => count - 1 - k);
      this.items = new Map();
      this.zero = new THREE.Matrix4().makeScale(0, 0, 0);
      this.parts = parts.map(([geo, mat, tint, cast]) => {
        const m = new THREE.InstancedMesh(geo, mat, count);
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        m.frustumCulled = false;
        m.castShadow = Boolean(cast);
        if (tint) for (let k = 0; k < count; k++) m.setColorAt(k, new THREE.Color(1, 1, 1));
        if (mat.userData.cell) geo.setAttribute("cell", new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2));
        for (let k = 0; k < count; k++) m.setMatrixAt(k, this.zero);
        parent.add(m);
        return { m, tint, cell: mat.userData.cell };
      });
    }
    take(hex, cell) {
      const k = this.free.pop();
      if (k === undefined) return null;
      const item = { k, group: new THREE.Object3D() }, c = lin(hex || "#ffffff");
      this.parts.forEach((p) => {
        if (p.tint) { p.m.setColorAt(k, c); p.m.instanceColor.needsUpdate = true; }
        if (p.cell) { p.m.geometry.attributes.cell.setXY(k, cell ? cell[0] : -1, cell ? cell[1] : 0); p.m.geometry.attributes.cell.needsUpdate = true; }
      });
      this.items.set(k, item);
      return item;
    }
    /** 소원지 글을 다른 칸의 글로 바꾼다 */
    page(item, cell) {
      this.parts.forEach((p) => { if (p.cell) { p.m.geometry.attributes.cell.setXY(item.k, cell[0], cell[1]); p.m.geometry.attributes.cell.needsUpdate = true; } });
    }
    drop(item) {
      if (!item || !this.items.delete(item.k)) return;
      this.free.push(item.k);
      this.parts.forEach((p) => { p.m.setMatrixAt(item.k, this.zero); p.m.instanceMatrix.needsUpdate = true; });
    }
    sync() {
      this.items.forEach(({ k, group }) => { group.updateMatrix(); this.parts.forEach((p) => p.m.setMatrixAt(k, group.matrix)); });
      this.parts.forEach((p) => { p.m.instanceMatrix.needsUpdate = true; });
    }
  }

  /* ---------- 모양 ---------- */
  /** 주름등: 종이를 접어 부풀린 몸통에 위아래 테, 매다는 끈. 매단 점이 y = 0 */
  function pleatGeometry(cord, seg, rings) {
    const b = new Batch(null), P = [], h = 0.94, y1 = -cord - 0.05, y0 = y1 - h;
    b.tint("#2a211b", 0.5).box(0, -cord / 2, 0, 0.018, cord, 0.018, { skip: "+y-y" });
    b.tint("#4a3524", 0.9).lathe(0, 0, [[0.2, y1 - 0.02], [0.215, y1 + 0.02], [0.2, y1 + 0.05], [0, y1 + 0.05]], LOW ? 6 : seg);
    for (let k = 0; k <= rings; k++) { const t = k / rings, q = Math.sin(Math.PI * (0.13 + 0.74 * t)); P.push([0.47 * Math.pow(q, 0.72) * (k % 2 ? 0.972 : 1), y0 + h * t]); }
    // 불이 있는 가운데 아래쪽이 가장 밝다
    const n0 = b.p.length / 3;
    b.tint("#ffffff").lathe(0, 0, P, seg, { s: 0.5 });
    for (let k = n0; k < b.p.length / 3; k++) { const t = (b.p[k * 3 + 1] - y0) / h, v = 0.42 + 0.58 * Math.exp(-Math.pow((t - 0.42) / 0.36, 2)); b.c[k * 3] = b.c[k * 3 + 1] = b.c[k * 3 + 2] = v; }
    b.tint("#4a3524", 0.9).lathe(0, 0, [[0, y0 - 0.05], [0.2, y0 - 0.05], [0.215, y0 - 0.02], [0.2, y0 + 0.02]], LOW ? 6 : seg);
    return b.geometry();
  }

  /** 연꽃등: 꽃잎 세 겹. 매단 점이 y = 0 */
  function lotusGeometry(cord) {
    const b = new Batch(null), y = -cord - 0.62, q = LOW ? 2 : 3;
    const ring = (y0, r0, r1, h, n, turn, o) => {
      const at = b.p.length / 3;
      b.tint("#ffffff");
      petals(b, 0, y0, 0, r0, r1, h, n, { turn, cells: q, bulge: 0.24, ...o });
      // 꽃잎 뿌리는 속불에 환하고, 끝으로 갈수록 제 빛깔이 짙다
      for (let k = at; k < b.p.length / 3; k++) { const t = clamp((b.p[k * 3 + 1] - y0) / h), v = lerp(1.15, 0.4, Math.pow(t, 0.8)); b.c[k * 3] = b.c[k * 3 + 1] = b.c[k * 3 + 2] = v; }
    };
    ring(y - 0.42, 0.14, 0.66, 0.42, 10, 0, { wide: 1.25, curl: -0.05 });
    ring(y - 0.38, 0.14, 0.6, 0.62, 10, 0.31, { wide: 1.25, curl: -0.02 });
    ring(y - 0.3, 0.16, 0.46, 0.74, 9, 0.1, { wide: 1.3 });
    ring(y - 0.2, 0.14, 0.26, 0.74, 7, 0.4, { wide: 1.35, curl: 0.02 });
    return b.geometry();
  }
  /** 연꽃등의 초록 받침잎과 매다는 줄 */
  function sepalGeometry(cord) {
    const b = new Batch(null), y = -cord - 0.62;
    b.tint("#4f8a4c", 0.72);
    petals(b, 0, y - 0.42, 0, 0.1, 0.47, 0.03, 9, { turn: 0.16, cells: LOW ? 2 : 3, bulge: 0.12, wide: 0.9, curl: -0.1 });
    b.tint("#3b6b3c", 0.6);
    petals(b, 0, y - 0.44, 0, 0.05, 0.36, 0.0, 9, { turn: 0.5, cells: 2, bulge: 0.08, wide: 1.1, curl: -0.08 });
    b.lathe(0, 0, [[0.0, y - 0.52], [0.13, y - 0.5], [0.19, y - 0.44], [0.16, y - 0.38]].reverse(), 9);
    b.i.reverse();
    if (cord) b.tint("#2a211b", 0.6).box(0, (y + 0.3) / 2, 0, 0.018, -y - 0.3, 0.018, { skip: "+y-y" }).box(0, y - 0.56, 0, 0.016, 0.2, 0.016, { skip: "+y-y" });
    return b.geometry();
  }

  /** 풍등: 아래가 열린 한지 주머니. 불꽃 바로 위가 가장 밝다. 가운데가 y = 0 */
  function skyGeometry(seg) {
    const b = new Batch(null), P = [[0.44, -0.78], [0.5, -0.5], [0.57, -0.1], [0.6, 0.3], [0.55, 0.58], [0.4, 0.76], [0.2, 0.84], [0, 0.86]];
    const at = b.p.length / 3;
    b.tint("#ffffff").lathe(0, 0, P, seg);
    for (let k = at; k < b.p.length / 3; k++) { const t = (b.p[k * 3 + 1] + 0.78) / 1.64, v = 0.36 + 0.86 * Math.exp(-t * 2.3); b.c[k * 3] = v; b.c[k * 3 + 1] = v * lerp(1, 0.86, t); b.c[k * 3 + 2] = v * lerp(1, 0.7, t); }
    b.tint("#5a3c22", 0.4).lathe(0, 0, [[0.45, -0.8], [0.46, -0.76], [0.44, -0.74]], seg);
    return b.geometry();
  }

  const paperMat = (o, p) => A.paper(A.std({ emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 1, roughness: 0.86, vertexColors: true, side: THREE.DoubleSide, ...o }), p);

  Object.assign(W.World.prototype, {
    /** 등과 불꽃에 쓰는 재질과 도형 */
    lanternKit() {
      if (this.kit) return this.kit;
      const pleat = A.tex("pleat"), notes = new Notes();
      const tag = paperMat({ map: notes.map, emissiveMap: notes.map, emissiveIntensity: 0.2, vertexColors: false, roughness: 0.95 }, { ...CELL, rim: 1, core: 0.001, pow: 0.1 });
      tag.userData.cell = true;
      this.kit = {
        notes, tag,
        pleat: paperMat({ map: pleat.map, normalMap: pleat.normalMap, emissiveMap: pleat.map, emissiveIntensity: 1.7 }, { move: A.sway(0, 0.05), rim: 0.34, core: 0.2, pow: 1.9 }),
        petal: paperMat({ emissiveIntensity: 1.35 }, { rim: 0.6, core: 0.1, pow: 0.9 }),
        leaf: paperMat({ emissiveIntensity: 0.35 }, { rim: 0.8, core: 0.02, pow: 0.6 }),
        sky: paperMat({ emissiveIntensity: 1.25 }, { rim: 0.6, core: 0.06, pow: 0.8 })
      };
      return this.kit;
    },

    /** 기둥, 줄, 오색 주름등 */
    strings() {
      const K = this.lanternKit(), wood = new Batch("paint"), stone = new Batch("granite"), wire = new Batch(A.std({ color: lin("#1d1a18"), roughness: 0.8 })), r = rng(61);
      POSTS.forEach(([x, z]) => {
        stone.tint("#d9d1c2", 0.86).lathe(x, z, [[0.46, -0.05], [0.44, 0.34], [0.36, 0.42], [0, 0.42]], 8, { flat: true, off: Math.PI / 8 });
        wood.tint("#6e4a34", 0.8).lathe(x, z, [[0.2, 0.38], [0.18, 4], [0.14, WIRE + 0.42], [0, WIRE + 0.46]], 12);
        wood.tint("#8a7a5c", 0.9).lathe(x, z, [[0.165, WIRE - 0.16], [0.175, WIRE - 0.14], [0.175, WIRE + 0.06], [0.165, WIRE + 0.08]], 12);
        // 당김줄
        wire.tube([[x, WIRE - 0.1, z], z < -20 ? [x * 1.02, 0.02, z - 3.1] : [x * 1.27, 0.02, z + (r() - 0.5) * 0.6]], 0.018, 4);
      });
      ZS.forEach((z) => { wire.tube(Array.from({ length: 13 }, (_, k) => { const x = lerp(-11, 11, k / 12); return [x, WIRE - 0.16 * (1 - (x * x) / 121), z]; }), 0.022, 4); });
      const line = (x) => { const P = []; for (let z = 17.4; z > -21.01; z -= 0.8) P.push([x, wireY(z), z]); wire.tube(P, 0.02, 4); };
      const tone = ["#ff5b46", "#ffc83e", "#5fc27a", "#ff86a8", "#5f9bff"], list = [], colors = [], tags = [], pool = [], cord = 0.32;
      for (const s of [1, -1]) {
        line(s * WISH_X);
        ROWS.forEach((x0, q) => {
          line(s * x0);
          for (let k = 0; k < 30; k++) {
            const z = 17 - k * 1.27 - (q % 2) * 0.4;
            if (ZS.some((p) => Math.abs(p - z) < 0.36) && q === 2) continue;
            const y = wireY(z), c = (k + q * 2 + (s > 0 ? 0 : 1)) % 5;
            list.push([s * x0, y, z, r() * 6.28, 0.94 + r() * 0.12]);
            colors.push(tone[c]);
            tags.push([s * x0, y, z, r() * 0.9 - 0.45]);
            pool.push([s * x0, y - 0.85, z, 1.9, ["#ffc09a", "#ffd79a", "#e2e2a8", "#ffc6b8", "#d6d4e6"][c]]);
            this.spot(s * x0, y - 0.86, z, 2.5, tone[c], 0.075);
          }
        });
      }
      const m = many(pleatGeometry(cord, LOW ? 12 : 14, LOW ? 8 : 10), K.pleat, list, { parent: this.root, receive: false });
      colors.forEach((c, k) => m.setColorAt(k, lin(c)));
      this.pleats = m;
      // 등마다 달린 이름표
      const t = new Batch(null), y1 = -cord - 1.06;
      t.poly([[-0.085, y1 - 0.5, 0], [0.085, y1 - 0.5, 0], [0.085, y1, 0], [-0.085, y1, 0]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      const slip = A.canvas(64, 192), c = slip.getContext("2d");
      c.fillStyle = "#efe6d2"; c.fillRect(0, 0, 64, 192);
      c.fillStyle = "#3a2c24";
      for (let k = 0; k < 7; k++) { c.fillRect(24 + r() * 4, 22 + k * 21, 14 + r() * 5, 3); c.fillRect(26 + r() * 4, 30 + k * 21, 10 + r() * 6, 3); c.fillRect(30, 20 + k * 21, 3, 14); }
      const map = A.texture(slip, { repeat: false });
      many(t.geometry(), paperMat({ map, emissiveMap: map, emissiveIntensity: 0.22, vertexColors: false }, { move: A.sway(0, 0.075), rim: 1, core: 0.001, pow: 0.1 }), tags, { parent: this.root, receive: false });
      [wood, stone, wire].forEach((b) => b.mesh(this.root));
      this.poolLamps = (this.poolLamps || []).concat(pool);
    },

    /** 소원을 다는 자리: 가운데 길 양옆 줄에 번갈아 스물여덟 */
    wishSlots() {
      const list = [];
      for (let k = 0; k < 14; k++) for (const s of [-1, 1]) { const z = 14.6 - k * 2.55 - (s > 0 ? 0 : 1.0); list.push({ x: s * WISH_X, y: wireY(z), z, side: s }); }
      list.sort((a, b) => Math.abs(a.z - 4) - Math.abs(b.z - 4)); // 들어서면 바로 보이는 자리부터 채운다
      return list.map((q, k) => ({ slotIndex: k, ...q }));
    },

    /** 연꽃등과 소원지, 풍등 무리 */
    fleets() {
      const K = this.lanternKit(), cord = 0.5, tag = new Batch(null), y = -cord - 1.3;
      tag.poly([[-0.25, y - 1.0, 0], [0.25, y - 1.0, 0], [0.25, y, 0], [-0.25, y, 0]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
      this.lotus = new Fleet(34, [[lotusGeometry(cord), K.petal, true], [sepalGeometry(cord), K.leaf], [tag.geometry(), K.tag]], this.root);
      const patch = new Batch(null);
      patch.grid(6, 1, (u, v) => { const a = (u - 0.5) * 1.05, R = lerp(0.56, 0.625, v); return [Math.sin(a) * R, lerp(-0.42, 0.5, v), Math.cos(a) * R]; }, { uv: (u, v) => [u, v] });
      const ink = paperMat({ map: K.notes.map, emissiveMap: K.notes.map, emissiveIntensity: 1.0, vertexColors: false, transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: false }, { ...CELL, rim: 1, core: 0.001, pow: 0.1 });
      ink.userData.cell = true;
      this.skies = new Fleet(30, [[skyGeometry(LOW ? 10 : 18), K.sky, true], [patch.geometry(), ink]], this.root);
      this.lotusDrop = cord + 0.62;
    },

    /** 손에 드는 연꽃등: 짧은 막대 끝에 매달려 걸음마다 흔들린다. 막대 손잡이가 원점, 앞이 +z */
    handLotus() {
      if (!this.handKit) {
        const K = this.lanternKit(), g = this.handKit = new THREE.Group(), swing = new THREE.Group(), stick = new Batch(A.std({ color: lin("#5a3a26"), roughness: 0.7 }));
        stick.tube([[0, -0.03, -0.2], [0, 0.08, 0.3], [0, 0.26, 0.72]], 0.013, 5);
        stick.mesh(g, false, false);
        const petal = new THREE.Mesh(lotusGeometry(0.12), K.petal.clone()), leaf = new THREE.Mesh(sepalGeometry(0.12), K.leaf);
        petal.material.onBeforeCompile = K.petal.onBeforeCompile;
        petal.material.customProgramCacheKey = K.petal.customProgramCacheKey;
        petal.material.color = lin("#ffb0b8"); petal.material.emissive = lin("#ffb0b8");
        swing.add(petal, leaf);
        swing.scale.setScalar(0.42);
        swing.position.set(0, 0.26, 0.72);
        g.add(swing);
        g.traverse((o) => { o.matrixAutoUpdate = true; o.castShadow = false; });
      }
      const g = this.handKit.clone(); // 모양과 색은 모두가 함께 쓴다
      g.userData.swing = g.children[1];
      return g;
    },

    /** 연못에 띄운 유등과 연잎 */
    floats() {
      const r = rng(140), list = [], tone = ["#ff9db5", "#ffd98a", "#ffb3a4", "#ff8fb0", "#fff0d0"];
      const down = (geo) => { const p = geo.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, (p.getY(k) + 1.02) * 0.9); return geo; }; // 물 위에 앉힌다
      for (let k = 0; k < (LOW ? 13 : 20); k++) {
        const s = k % 2 ? 1 : -1, x = s * (5.2 + Math.pow(r(), 0.8) * 24), z = 23.6 + r() * 16.6;
        if (list.some((q) => Math.hypot(q[0] - x, q[2] - z) < 2.2)) continue;
        list.push([x, -0.14, z, r() * 6.28, 0.8 + r() * 0.35]);
      }
      const move = `#ifdef USE_INSTANCING
        float fp_ = instanceMatrix[3].x * 1.3 + instanceMatrix[3].z;
        transformed.y += .03 * sin(uTime * 1.1 + fp_);
        transformed.x += .05 * transformed.y * sin(uTime * .8 + fp_) + .16 * sin(uTime * .11 + fp_);
        transformed.z += .16 * cos(uTime * .09 + fp_ * 1.4);
      #endif`;
      const m = many(down(lotusGeometry(0)), paperMat({ emissiveIntensity: 1.35 }, { move, rim: 0.6, core: 0.1, pow: 0.9 }), list, { parent: this.root, receive: false });
      many(down(sepalGeometry(0)), paperMat({ emissiveIntensity: 0.35 }, { move, rim: 0.8, core: 0.02, pow: 0.6 }), list, { parent: this.root, receive: false });
      list.forEach((q, k) => { m.setColorAt(k, lin(tone[k % 5])); this.spot(q[0], 0.35, q[2], 3.2, tone[k % 5], 0.16); });
      // 연잎(겨울이라 드문드문, 빛이 바랬다)
      const pad = new Batch(A.std({ color: lin("#4a5636"), roughness: 0.6, side: THREE.DoubleSide, envMapIntensity: 0.6 }));
      for (let k = 0; k < (LOW ? 26 : 44); k++) {
        const s = r() > 0.5 ? 1 : -1, x = s * (6 + r() * 25), z = 23 + r() * 18.4, R = 0.3 + r() * 0.42, a0 = r() * 6.28, n = 11, pts = [[x, -0.09, z]];
        for (let j = 0; j <= n; j++) { const a = a0 + 0.22 + (j / n) * 5.84, q = R * (0.94 + 0.1 * Math.sin(j * 2.1)); pts.push([x + Math.cos(a) * q, -0.095 + (r() - 0.4) * 0.03, z + Math.sin(a) * q]); }
        pad.poly(pts, [0, 1, 0], pts.map(() => [0, 0]));
      }
      pad.mesh(this.root, false, false);
    },

    /** 법당 안 두 등과 처마 등 */
    eaves() {
      const K = this.lanternKit(), wood = new Batch("lacquer"), pane = new Batch(paperMat({ emissiveIntensity: 1.3 }, { rim: 0.6, core: 0.1, pow: 0.8 })), gold = new Batch("gold");
      const octagon = (x, y, z, s, top) => { // 팔각등: 나무 틀에 한지를 바르고 술을 늘였다
        wood.at(x, y, z, 0.39, s).tint("#4c1d15");
        pane.at(x, y, z, 0.39, s);
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4, b2 = a + Math.PI / 4, r = 0.8, r2 = 0.66, p = (q, R, h) => [Math.cos(q) * R, h, Math.sin(q) * R], am = (a + b2) / 2;
          pane.tint("#ffd9a0", 0.95).poly([p(a, r2, -0.62), p(b2, r2, -0.62), p(b2, r, 0.5), p(a, r, 0.5)], [Math.cos(am), 0.1, Math.sin(am)], [[0, 0], [1, 0], [1, 1], [0, 1]]);
          wood.tube([p(a, r2 + 0.02, -0.66), p(a, r + 0.02, 0.54)], 0.035, 4).tube([p(a, r2 + 0.02, -0.62), p(b2, r2 + 0.02, -0.62)], 0.035, 4).tube([p(a, r + 0.02, 0.5), p(b2, r + 0.02, 0.5)], 0.045, 4).tube([p(a, 0.74, -0.05), p(b2, 0.74, -0.05)], 0.02, 4);
          wood.tube([p(a, r + 0.02, 0.52), p(a, r + 0.3, 0.62), p(a, 0.2, 0.98)], 0.03, 4);
          gold.at(x, y, z, 0.39, s).tint("#ffffff", 0.8).tube([p(a, r + 0.3, 0.62), p(a, r + 0.3, 0.2)], 0.018, 4);
        }
        wood.lathe(0, 0, [[1.0, 0.56], [0.5, 0.8], [0.16, 0.98], [0.1, 1.1], [0, 1.12]], 8).box(0, 1.1 + (top - y) / s / 2 - 0.55, 0, 0.03, (top - y) / s - 1.05, 0.03);
        gold.lathe(0, 0, [[0.05, -0.7], [0.13, -0.78], [0.05, -0.86], [0.09, -1.5], [0, -1.5]], 8);
        this.spot(x, y, z, 4.4 * s, "#ffbf74", 0.24);
      };
      octagon(-8.2, 10.9, -53.4, 1.15, 15.2); octagon(8.2, 10.9, -53.4, 1.15, 15.2);
      octagon(-8.2, 10.2, -32.9, 1.0, 14.6); octagon(8.2, 10.2, -32.9, 1.0, 14.6);
      for (const e of [1, -1]) for (const z of [-22.2, -18, -13.8]) octagon(e * 31.8, 6.6, z, 0.72, 8.3);
      for (const x of [-5.8, 5.8]) octagon(x, 5.8, 45.3, 0.66, 7.7);
      [wood, pane, gold].forEach((b) => { b.home(); b.mesh(this.root, false, false); });
      this.poolLamps = (this.poolLamps || []).concat([[-8.2, 9, -32.6, 14, "#ffbf80"], [8.2, 9, -32.6, 14, "#ffbf80"]], [1, -1].flatMap((e) => [-22.2, -18, -13.8].map((z) => [e * 31, 5.6, z, 7, "#ffbf80"])), [[-5.8, 5, 45, 7, "#ffbf80"], [5.8, 5, 45, 7, "#ffbf80"]]);
    },

    /** 소원판 둘: 나무 틀에 줄을 매고 소원지를 달았다. 서쪽이 내 것, 동쪽이 모두의 것 */
    boards() {
      const wood = new Batch("lacquer"), cord = new Batch(A.std({ color: lin("#7a5a34"), roughness: 0.9 })), Y = HALL.floor, r = rng(301), zc = -40.5;
      this.boardNotes = new Notes("#f4ecd8");
      const mat = paperMat({ map: this.boardNotes.map, emissiveMap: this.boardNotes.map, emissiveIntensity: 0.1, vertexColors: false, roughness: 0.95 }, { ...CELL, rim: 1, core: 0.001, pow: 0.1 }), list = [];
      for (const [e, text] of [[-1, "나의 소원"], [1, "모두의 소원"]]) {
        const x = e * 27.9;
        wood.tint("#7a4a30", 0.62).box(x + e * 0.16, Y + 3.35, zc, 0.08, 5.0, 9.3, { s: 3 });
        for (const q of [1, -1]) wood.tint("#5e2c1c", 1).box(x - e * 0.05, Y + 3.4, zc + q * 4.75, 0.34, 6.8, 0.34, { b: 0.04 });
        wood.box(x - e * 0.05, Y + 6.1, zc, 0.3, 0.3, 9.9, { b: 0.04 }).box(x - e * 0.05, Y + 0.85, zc, 0.3, 0.26, 9.9, { b: 0.04 });
        wood.tint("#4a2016").box(x - e * 0.25, Y + 6.95, zc, 1.2, 0.12, 10.7, { b: 0.03 }).box(x - e * 0.25, Y + 7.1, zc, 0.8, 0.18, 10.5, { b: 0.04 });
        const cv = A.canvas(640, 160), c = cv.getContext("2d");
        c.fillStyle = "#4a2a1a"; c.fillRect(0, 0, 640, 160);
        c.strokeStyle = "#c79f4d"; c.lineWidth = 5; c.strokeRect(10, 10, 620, 140);
        c.fillStyle = "#ead29a"; c.font = `700 84px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, 320, 84);
        const s = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), A.std({ map: A.texture(cv, { repeat: false }), roughness: 0.7 }));
        s.position.set(x - e * 0.34, Y + 6.42, zc);
        s.rotation.y = (-e * Math.PI) / 2;
        this.root.add(s);
        wood.tint("#4a2016").box(x - e * 0.28, Y + 6.42, zc, 0.09, 0.95, 3.5);
        const rows = [];
        for (let j = 0; j < 3; j++) {
          const y = Y + 5.55 - j * 1.5, sag = (z) => y - 0.16 * (1 - Math.pow((z - zc) / 4.6, 2));
          cord.tube(Array.from({ length: 11 }, (_, k) => { const z = zc - 4.6 + k * 0.92; return [x - e * 0.1, sag(z), z]; }), 0.022, 4);
          rows[j] = sag;
        }
        // 소원지 자리 열여섯: 눈높이 줄 가운데부터 바깥으로 채운다
        for (const [j, n] of [[1, 6], [0, 5], [2, 5]]) {
          const line = Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * 1.42).sort((p, q) => Math.abs(p) - Math.abs(q));
          for (const d of line) { const z = zc + d + (r() - 0.5) * 0.3; list.push([x - e * 0.17, rows[j](z) - 0.7, z, (-e * Math.PI) / 2, [1, 1 + r() * 0.05, 1], (r() - 0.5) * 0.05, (r() - 0.5) * 0.09]); }
        }
      }
      const g = new THREE.PlaneGeometry(0.66, 1.32);
      this.boardCells = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2).fill(-1), 2);
      g.setAttribute("cell", this.boardCells);
      many(g, mat, list, { parent: this.root, cast: false });
      [wood, cord].forEach((b) => b.mesh(this.root));
      this.spot(-26.6, Y + 6.2, zc, 5, "#ffbf74", 0.1); this.spot(26.6, Y + 6.2, zc, 5, "#ffbf74", 0.1);
    },

    /** 소원판에 실제 소원을 옮겨 적는다. side: 0 내 것, 1 모두의 것. 걸린 소원만큼만 종이가 달린다 */
    fillBoard(side, wishes) {
      const tones = ["#f4ecd8", "#f7e3c0", "#f2d9d3", "#dfe6d2", "#dbe2ea"], shown = wishes.length || side ? wishes : [{ text: "첫 소원을 적어 걸어 보세요", author: "" }];
      for (let k = 0; k < 16; k++) {
        const w = shown[k], id = side * 16 + k;
        if (w) this.boardNotes.write(id, w.text, w.author, w.fulfilled ? "#f8dc92" : tones[k % 5], w.fulfilled);
        this.boardCells.setXY(id, ...(w ? this.boardNotes.cell(id) : [-1, -1]));
      }
      this.boardCells.needsUpdate = true;
    },

    /* ---------- 불꽃 ---------- */
    /** 하늘에서 터지는 불꽃 하나. 별마다 꼬리를 끌며 처지고, 끝에 자잘하게 반짝인다 */
    firework(x, y, z, hex, o = {}) {
      const stars = Math.round((o.count || 150) * (LOW ? 0.6 : 1)), tail = LOW ? 9 : 22, speed = o.speed || 13, n = stars * tail, dir = new Float32Array(n * 3), info = new Float32Array(n * 3), r = Math.random, c = lin(hex);
      for (let s = 0, k = 0; s < stars; s++) {
        const u = 1 - (2 * (s + 0.5)) / stars, a = s * 2.399963 + r() * 0.25, q = Math.sqrt(1 - u * u), v = speed * (0.86 + r() * 0.2), seed = r();
        for (let j = 0; j < tail; j++, k++) { dir[k * 3] = Math.cos(a) * q * v; dir[k * 3 + 1] = u * v; dir[k * 3 + 2] = Math.sin(a) * q * v; info[k * 3] = j / tail; info[k * 3 + 1] = seed; info[k * 3 + 2] = j; }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(dir, 3));
      g.setAttribute("info", new THREE.BufferAttribute(info, 3));
      const life = o.life || 3.4, mat = new THREE.ShaderMaterial({
        uniforms: { t: { value: 0 }, at: { value: V3(x, y, z) }, tone: { value: c }, hot: { value: lin("#fff2d8") }, life: { value: life }, px: { value: this.renderer.getPixelRatio() * (this.renderer.domElement.height / this.renderer.getPixelRatio()) / 620 }, fall: { value: o.willow ? 3.4 : 2.1 }, trail: { value: o.willow ? 0.95 : 0.46 } },
        vertexShader: `attribute vec3 info; uniform float t, life, px, fall, trail; uniform vec3 at, tone, hot; varying vec4 vC;
          void main() {
            float back = info.x * trail * min(1., t * 1.4), s = max(0., t - back), k = 1.25, e = (1. - exp(-k * s)) / k;
            vec3 p = at + position * e; p.y -= fall * (s - e) / k * 1.6;
            float left = clamp(1. - t / (life * (.72 + .28 * info.y)), 0., 1.), head = 1. - info.x;
            float twinkle = mix(1., step(.35, fract(sin(floor(t * 18.) + info.y * 91.) * 43.7)), smoothstep(.55, .2, left));
            vC = vec4(mix(tone, hot, pow(head, 6.) * smoothstep(.25, .8, left)) * (pow(head, 1.7) * pow(left, .8) * twinkle * 2.4 + .0), 1.);
            vec4 m = modelViewMatrix * vec4(p, 1.);
            gl_Position = projectionMatrix * m;
            gl_PointSize = clamp((.55 + .75 * head * head) * px * 190. / -m.z, 1., 7.);
          }`,
        fragmentShader: "varying vec4 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC.rgb * pow(max(0., 1. - d), 1.5), 1.); }",
        blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
      });
      const m = new THREE.Points(g, mat);
      m.frustumCulled = false;
      m.renderOrder = 8;
      this.scene.add(m);
      return { mesh: m, t: 0, life, step(dt) { this.t += dt; mat.uniforms.t.value = this.t; return this.t >= life; }, end: () => { this.scene.remove(m); g.dispose(); mat.dispose(); } };
    },

    /** 땅에 떨어지는 불빛 지도와 불빛 번짐을 마무리한다 */
    finishLights() {
      const wish = this.wishSlots().map((q) => [q.x, q.y - 1.1, q.z, 2.6, "#ffcfa4"]);
      A.pool([...(this.poolLamps || []), ...wish, [LAMP.x, 3.8, LAMP.z, 5, "#ffb46a"]]);
      const S = this.spots || [], g = A.glows(S.length + 70);
      S.forEach((s, k) => g.userData.set(k, ...s));
      for (let k = S.length; k < S.length + 70; k++) g.userData.set(k, 0, -50, 0, 0, lin("#000000"));
      this.glow = g;
      this.glowFree = S.length;
      this.root.add(g);
    }
  });

  Object.assign(W, { Notes, wishColor, wireY });
})();
