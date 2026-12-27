/**
 * 연등광장의 사람들: 겨울옷을 입은 어른을 빚고, 걷기, 합장, 절, 인사 자세를 관절 계산으로 만든다.
 * 자세(pose)는 숫자 54개다. 동작이 바뀌면 앞 자세에서 새 자세로 부드럽게 넘어간다.
 */
window.PlazaPeople = (() => {
  const A = window.PlazaArt;
  const { LOW, V3, clamp, lerp, smooth, lin, rng, F, Batch } = A;

  /* ---------- 뼈대. 사람은 +z를 보고 선다. 왼쪽이 +x ---------- */
  const ARM = 0.36, D = [Math.sin(ARM), -Math.cos(ARM), 0], UA = 0.44, FA = 0.4, TH = 0.58, SH = 0.59;
  const S0 = [0.262, 2.03, 0], E0 = [S0[0] + D[0] * UA, S0[1] + D[1] * UA, 0], W0 = [E0[0] + D[0] * FA, E0[1] + D[1] * FA, 0];
  const flip = (p) => [-p[0], p[1], p[2]];
  const BONES = [[0, 1.34, 0], [0, 1.62, 0], [0, 2.2, -0.01], S0, E0, W0, flip(S0), flip(E0), flip(W0), [0.13, 1.3, 0], [0.13, 0.72, 0], [0.13, 0.13, 0], [-0.13, 1.3, 0], [-0.13, 0.72, 0], [-0.13, 0.13, 0]];
  const PELVIS = 0, CHEST = 1, HEAD = 2, ARM_L = 3, ARM_R = 6, LEG_L = 9, LEG_R = 12;

  /* 자세 번호: 골반 자리 0~2, 골반·가슴·머리 기울기 3~11, 왼손 12, 오른손 25, 왼발 38, 오른발 46 */
  const N = 54, HL = 12, HR = 25, FL = 38, FR = 46;
  const REST = (() => {
    const o = new Float32Array(N);
    o.set([0, 1.322, 0]);
    for (const [k, s] of [[HL, 1], [HR, -1]]) o.set([s * 0.375, 1.235, 0.05, s * 0.3, 0, -1, 0, -1, 0.1, -s, 0, 0, 0], k);
    for (const [k, s] of [[FL, 1], [FR, -1]]) o.set([s * 0.135, 0.13, 0, 0, s * 0.13, s * 0.12, 0, 1], k);
    return o;
  })();

  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e0 = new THREE.Euler(0, 0, 0, "YXZ"), m0 = new THREE.Matrix4();
  const a0 = V3(), a1 = V3(), a2 = V3(), a3 = V3(), a4 = V3(), a5 = V3(), a6 = V3();
  /** 뼈가 향할 곳(d)과 팔꿈치·무릎이 굽는 쪽(p)으로 회전을 만든다 */
  const frame = (q, d, p) => { a5.copy(p).addScaledVector(d, -p.dot(d)).normalize(); a6.crossVectors(d, a5); return q.setFromRotationMatrix(m0.makeBasis(a6, d, a5)); };
  const inv = (d, p) => frame(new THREE.Quaternion(), V3(...d), V3(...p)).invert();
  const BACK = { arm: inv(D, [0, 0, -1]), armR: inv(flip(D), [0, 0, -1]), leg: inv([0, -1, 0], [0, 0, 1]), hand: inv(D, [-Math.cos(ARM), -Math.sin(ARM), 0]), handR: inv(flip(D), [Math.cos(ARM), -Math.sin(ARM), 0]) };

  /* ---------- 몸 빚기 ---------- */
  const mirror = (g) => {
    const p = g.attributes.position, n = g.attributes.normal, i = g.index.array;
    const out = g.clone();
    for (let k = 0; k < p.count; k++) { out.attributes.position.setX(k, -p.getX(k)); out.attributes.normal.setX(k, -n.getX(k)); }
    for (let k = 0; k < i.length; k += 3) { out.index.array[k + 1] = i[k + 2]; out.index.array[k + 2] = i[k + 1]; }
    return out;
  };

  const faceCache = new Map();
  const bodyCache = new Map();

  /** 얼굴 그림. 살빛에 곱해진다. 가장자리는 흰색이라 옆얼굴과 이어진다 */
  function faceTexture(look) {
    if (look && look.seed && faceCache.has(look.seed)) return faceCache.get(look.seed);
    const n = 256, cv = A.canvas(n), c = cv.getContext("2d");
    c.fillStyle = "#ffffff"; c.fillRect(0, 0, n, n);
    const soft = (x, y, rx, ry, col, a) => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 6.2832); c.fill(); c.restore(); };
    for (const s of [-1, 1]) {
      const x = 128 + s * 43;
      soft(128 + s * 58, 146, 34, 26, "226,120,104", look.female ? 0.4 : 0.26);  // 추위에 물든 볼
      soft(x, 84, 32, 17, "120,74,58", 0.42);
      c.fillStyle = "#f4efe9"; c.beginPath(); c.ellipse(x, 86, 17, 7.6, 0, 0, 6.2832); c.fill();
      c.fillStyle = "#2b1a14"; c.beginPath(); c.arc(x + s * -1, 85.5, 7.4, 0, 6.2832); c.fill();
      c.fillStyle = "#ffffff"; c.beginPath(); c.arc(x + 2, 83, 2, 0, 6.2832); c.fill();
      c.strokeStyle = "#2a1a16"; c.lineWidth = look.female ? 4.6 : 3.6; c.lineCap = "round"; c.beginPath(); c.moveTo(x - 18, 87); c.quadraticCurveTo(x, 74, x + 18, 86); c.stroke();
      c.strokeStyle = look.elder ? "rgba(120,112,108,.8)" : "rgba(52,36,30,.85)"; c.lineWidth = look.female ? 5.5 : 8; c.beginPath(); c.moveTo(x - 20, 63); c.quadraticCurveTo(x, 53, x + 20, 61); c.stroke();
      soft(128 + s * 9, 128, 6, 4, "110,56,44", 0.7);
      if (look.elder) { c.strokeStyle = "rgba(130,80,62,.4)"; c.lineWidth = 2; for (const q of [0, 6]) { c.beginPath(); c.moveTo(x + s * 20, 84 + q); c.lineTo(x + s * 32, 80 + q * 1.6); c.stroke(); } c.beginPath(); c.moveTo(128 + s * 24, 126); c.quadraticCurveTo(128 + s * 36, 148, 128 + s * 32, 166); c.stroke(); }
    }
    soft(128, 112, 9, 34, "255,255,255", 0.25);
    soft(128, 134, 26, 8, "130,70,56", 0.3);
    c.fillStyle = look.female ? "#c96a62" : "#c58273"; c.beginPath(); c.moveTo(103, 162); c.quadraticCurveTo(118, 154, 128, 158); c.quadraticCurveTo(138, 154, 153, 162); c.quadraticCurveTo(128, 176, 103, 162); c.fill();
    c.strokeStyle = "rgba(96,40,36,.75)"; c.lineWidth = 2.6; c.beginPath(); c.moveTo(102, 162); c.quadraticCurveTo(128, 165, 154, 162); c.stroke();
    soft(128, 180, 22, 6, "130,70,56", 0.28);
    if (look.glasses) { c.strokeStyle = "#1c1a1a"; c.lineWidth = 4.5; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(128 + s * 43, 86, 30, 24, 0, 0, 6.2832); c.stroke(); } c.beginPath(); c.moveTo(114, 82); c.lineTo(142, 82); c.stroke(); }
    c.clearRect(0, 0, 0, 0);
    const tex = A.texture(cv, { repeat: false });
    if (look && look.seed) faceCache.set(look.seed, tex);
    return tex;
  }
  const FACE = [-0.13, 2.25, 0.26];

  /** 한 사람의 몸을 한 덩어리로 만든다 */
  const BIG = 1.1, big = (g) => { const p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) * BIG, 2.2 + (p.getY(k) - 2.2) * BIG, p.getZ(k) * BIG); return g; };
  function bodyGeometry(look, near) {
    if (look.dye) {
      const key = `${look.id}:${near ? 1 : 0}`;
      if (!bodyCache.has(key)) bodyCache.set(key, dyed(bodyGeometry(ROBES[look.id[0]], near), look.dye));
      return bodyCache.get(key);
    }
    const cacheKey = look && look.seed ? `${look.seed}:${near ? 1 : 0}` : null;
    if (cacheKey && bodyCache.has(cacheKey)) return bodyCache.get(cacheKey);
    const P = [], No = [], T = [], C = [], I = [], SI = [], SW = [];
    const cell = (near ? 0.042 : 0.052) * (LOW ? 1.25 : 1), fine = (near ? 0.021 : 0.027) * (LOW ? 1.25 : 1);
    const add = (g, bones, uv) => {
      const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, base = P.length / 3;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), y = p.getY(k), z = p.getZ(k), w = bones(x, y, z).filter((q) => q[1] > 0.001).slice(0, 4), s = w.reduce((q, r) => q + r[1], 0), t = uv ? uv(x, y, z) : [0.002, 0.998];
        P.push(x, y, z); No.push(n.getX(k), n.getY(k), n.getZ(k)); C.push(c.getX(k), c.getY(k), c.getZ(k)); T.push(t[0], t[1]);
        for (let j = 0; j < 4; j++) { SI.push(w[j] ? w[j][0] : 0); SW.push(w[j] ? w[j][1] / s : 0); }
      }
      for (const q of g.index.array) I.push(base + q);
    };
    const tone = (hex, k = 1) => { if (hex[0] === "@") return [k, -k * hex[1], 0]; const c = lin(hex); return [c.r * k, c.g * k, c.b * k]; };
    const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const shade = (c, ny, k = 1) => { const q = (0.74 + 0.26 * smooth(-0.7, 0.3, ny)) * k; return [c[0] * q, c[1] * q, c[2] * q]; };

    const o = look.coat, W = look.wide || 1, main = tone(o.color), dark = tone(o.color, 0.45), hem = o.hem, puff = o.type === "puff", quilt = o.type === "quilt", wool = o.type === "wool", robe = o.type === "robe";
    const bodyA = puff ? 0.292 : quilt ? 0.285 : robe ? 0.27 : 0.262, bodyB = puff ? 0.212 : quilt ? 0.198 : robe ? 0.186 : 0.178, hemA = o.flare || (puff ? 0.335 : 0.36), hemB = puff ? 0.25 : robe ? 0.305 : 0.262;
    const baffle = (v) => (puff ? 0.024 * Math.pow(Math.abs(Math.sin((v * Math.PI) / 0.15)), 0.55) : 0);

    // 몸통과 치마폭
    const torso = (x, y, z) => {
      const X = Math.abs(x), t = clamp((1.54 - y) / (1.54 - Math.min(hem, 1.2))), a = lerp(bodyA, hemA, t) * W, b = lerp(bodyB, hemB, t) * W;
      let d = Math.max((Math.hypot(x / a, (z + 0.004) / b) - 1) * b * 0.92, hem - y, y - 2.0);
      if (wool) d = F.join(d, F.egg(x, y - 1.5, z, 0.24 * W, 0.16, 0.17 * W) + 0.012, 0.08);
      d = F.join(d, F.egg(x, y - 1.83, z + 0.005, (puff ? 0.282 : 0.252) * W, 0.3, (puff ? 0.21 : 0.182) * W), 0.14);
      d = F.join(d, F.rod(X, y, z, [0, 2.1, -0.025], [0.235 * W, 2.0, -0.01], puff ? 0.1 : 0.082, puff ? 0.11 : 0.09), 0.1);
      const an = Math.atan2(x, z);
      d += (wool ? -0.013 * Math.sin(an * 8 + 0.6) * smooth(0.25, 1, t) : 0) - baffle(y) * smooth(2.12, 2.02, y);
      if (quilt) d -= 0.006 * Math.abs(Math.sin(x * 52)) + 0.01 * Math.sin(an * 7) * t;
      if (robe) d -= 0.016 * Math.sin(an * 9 + 0.5) * t * t;
      // 옷깃과 모자
      if (o.hood) d = F.join(d, F.egg(x, y - 2.13, z + 0.13, 0.19, 0.115, 0.12), 0.06);
      else if (robe) d = Math.max(d, 0.108 - Math.hypot(x / 1.05, z + 0.012) - (2.1 - y) * 0.7); // 목이 드나드는 자리
      else d = F.join(d, Math.max(Math.abs(Math.hypot(x / 1.05, z + 0.01) - 0.12) - 0.022, Math.abs(y - 2.13) - 0.06), 0.05);
      return d;
    };
    // 소매
    const r0 = puff ? 0.112 : quilt ? 0.108 : 0.093, r1 = puff ? 0.09 : quilt ? 0.098 : 0.076, along = (x, y) => (x - S0[0]) * D[0] + (y - S0[1]) * D[1];
    const sleeve = (x, y, z) => {
      const s = along(x, y), ax = (x - S0[0]) * -D[1] + (y - S0[1]) * D[0], r = lerp(r0, r1, clamp(s / 0.84)) + (puff ? 0.018 * Math.pow(Math.abs(Math.sin((s * Math.PI) / 0.14)), 0.55) * smooth(0.02, 0.12, s) : 0.006 * Math.sin(s * 34 + z * 20) * smooth(0.2, 0.44, s) * smooth(0.7, 0.44, s));
      if (robe) {
        const w = smooth(0.1, 0.74, s), a = lerp(0.1, 0.078, w), b = lerp(0.104, 0.138, w);
        return Math.max(s < 0 ? Math.hypot(ax, z, s) - 0.102 : (Math.hypot(ax / a, (z + 0.056 * w) / b) - 1) * a * 0.94, s - 0.79);
      }
      const c = clamp(s, 0, 0.8);
      return Math.max(Math.hypot(ax, z, s < 0 ? s : 0) - r, s - 0.84) + (c > 0.78 ? 0.006 * smooth(0.78, 0.84, s) : 0);
    };
    const coat = (x, y, z) => { const X = Math.abs(x); return X < 0.12 ? torso(x, y, z) : F.join(torso(x, y, z), sleeve(X, y, z), 0.004 + 0.075 * smooth(1.76, 1.94, y)); };
    const onSleeve = (x, y, z) => { const X = Math.abs(x); return X < 0.12 ? 0 : smooth(0.035, -0.035, sleeve(X, y, z) - torso(x, y, z)); };
    const inner = tone("#e4dccb");
    const coatTone = (x, y, z, nx, ny) => {
      const arm = onSleeve(x, y, z), s = along(Math.abs(x), y);
      if (arm > 0.5 && s > (robe ? 0.778 : 0.815)) return dark;
      if (robe && z > 0 && y > 1.72 && Math.abs(x) < lerp(0.115, -0.03, (2.137 - y) / 0.537)) return shade(inner, ny);
      let c = shade(main, ny, 0.9 + 0.1 * smooth(hem, 1.6, y));
      if (puff) c = shade(c, ny, 0.72 + 0.28 * Math.pow(Math.abs(Math.sin(arm > 0.5 ? (s * Math.PI) / 0.14 : (y * Math.PI) / 0.15)), 0.4));
      if (quilt) c = shade(c, ny, 0.86 + 0.14 * Math.abs(Math.sin(x * 52)));
      if (o.hood && o.fur && Math.hypot(x / 1.5, (y - 2.16) / 0.9, (z + 0.03) / 0.9) > 0.1 && z < 0.02 && y > 2.17) return tone(o.fur, 0.85 + 0.3 * Math.abs(Math.sin(x * 90) * Math.sin(y * 80)));
      return c;
    };
    const wCoat = (x, y) => { const leg = smooth(1.38, 1.0, y) * 0.95, s = smooth(-0.15, 0.15, x), up = smooth(1.42, 1.72, y); return [[CHEST, up * (1 - leg)], [PELVIS, (1 - up) * (1 - leg)], [LEG_L, leg * s], [LEG_R, leg * (1 - s)]]; };
    const wSuit = (x, y, z) => {
      const a = onSleeve(x, y, z);
      if (a < 0.002) return wCoat(x, y);
      const up = x > 0 ? ARM_L : ARM_R, b = smooth(UA - 0.08, UA + 0.08, along(Math.abs(x), y)), w = [[up, a * (1 - b)], [up + 1, a * b]];
      return a > 0.998 ? w : w.concat(wCoat(x, y).map(([k, v]) => [k, v * (1 - a)])).sort((p, q) => q[1] - p[1]);
    };
    add(A.sculpt(coat, [-0.76, Math.min(hem, 1.2) - 0.06, -0.42], [0.76, 2.36, 0.42], cell, { color: coatTone }), wSuit);

    /** 옷 앞면(dir이 -1이면 등)에 천 조각을 붙인다. f(u,v)는 정면에서 본 자리, h는 두께 */
    const drape = (nu, nv, f, h, col, dir = 1) => {
      const p = [], n = [], c = [], i = [];
      for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++) {
        const [x, y] = f(a / nu, b / nv), e = 0.004;
        let z1 = 0.46 * dir, z0 = 0;
        for (let k = 0; k < 13; k++) { const m = (z0 + z1) / 2; if (coat(x, y, m) > 0) z1 = m; else z0 = m; }
        const N3 = a0.set(coat(x + e, y, z1) - coat(x - e, y, z1), coat(x, y + e, z1) - coat(x, y - e, z1), coat(x, y, z1 + e) - coat(x, y, z1 - e)).normalize(), k = typeof h === "function" ? h(a / nu, b / nv) : a && b && a < nu && b < nv ? h : -0.004;
        p.push(x + N3.x * k, y + N3.y * k, z1 + N3.z * k); n.push(N3.x, N3.y, N3.z); c.push(...shade(typeof col === "function" ? col(x, y) : col, N3.y));
        if (a && b) { const q = b * (nu + 1) + a; i.push(q - nu - 2, q - nu - 1, q, q - nu - 2, q, q - 1); }
      }
      // 바깥을 보게 감는다
      const [A0, B0, C0] = [i[0], i[1], i[2]].map((q) => [p[q * 3], p[q * 3 + 1]]);
      if (((B0[0] - A0[0]) * (C0[1] - A0[1]) - (B0[1] - A0[1]) * (C0[0] - A0[0])) * dir < 0) for (let k = 0; k < i.length; k += 3) { const q = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = q; }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i);
      add(g, wCoat);
    };
    const button = (x, y, r, col) => drape(8, 3, (u, v) => [x + Math.cos(u * 6.2832) * r * Math.max(v, 0.02), y + Math.sin(u * 6.2832) * r * Math.max(v, 0.02)], (u, v) => 0.012 * Math.sqrt(Math.max(0, 1 - v * v)) + 0.002, col);
    if (wool) {
      const lapel = tone(o.color, 0.84), V0 = 1.66, open = (y) => Math.max(0, y - V0) * 0.27; // 벌어진 깃 사이로 안에 입은 옷이 보인다
      drape(4, 8, (u, v) => { const y = lerp(V0, 2.1, v); return [(u * 2 - 1) * (open(y) + 0.012), y]; }, 0.003, tone(look.inner || "#d8d0c2", 0.8));
      for (const s of [1, -1]) drape(6, 14, (u, v) => { const y = lerp(V0 - 0.02, 2.11, v), out = v < 0.72 ? 0.02 + v * 0.17 : v < 0.77 ? 0.118 : 0.15 - (v - 0.77) * 0.12; return [s * (open(y) + u * out) + 0.008, y]; }, 0.013, lapel);
      drape(2, 12, (u, v) => [0.024 + u * 0.009, lerp(hem + 0.02, V0 - 0.01, v)], 0.003, tone(o.color, 0.4));
      for (const q of [1.6, 1.42, 1.24]) if (q > hem + 0.1) button(-0.022, q, 0.021, tone(o.button || "#2a1d16"));
      for (const s of [1, -1]) drape(3, 2, (u, v) => [s * (0.12 + u * 0.095), 1.33 + v * 0.045 + u * 0.02], 0.009, lapel);
    } else if (puff) {
      drape(2, 26, (u, v) => [-0.017 + u * 0.034, lerp(hem + 0.02, 2.1, v)], 0.01, tone(o.color, 0.7));
      for (const s of [1, -1]) drape(2, 5, (u, v) => [s * (0.15 + v * 0.05 + u * 0.012), lerp(1.4, 1.24, v)], 0.004, tone(o.color, 0.4));
    } else if (robe) {
      const trim = tone(o.trim), tie = tone(o.tie), white = tone("#f2ede2");
      drape(2, 14, (u, v) => [lerp(-0.075, -0.13, v) + u * 0.009, lerp(1.6, hem + 0.02, v)], 0.003, tone(o.color, 0.5));
      // 깃: 목 뒤에서 시작해 어깨를 넘어 가슴에서 여민다. 왼자락이 위로 온다. 안쪽 가장자리에는 흰 동정
      const band = (s, end, lift, w0, w1, col) => {
        const p = [], n = [], c = [], i = [], rows = 22, cols = 3;
        for (let b = 0; b <= rows; b++) {
          const v = (b / rows) * end, a = Math.PI * (1 - Math.min(1, v / 0.52) * 0.72), low = clamp((v - 0.52) / 0.48);
          for (let q = 0; q <= cols; q++) {
            const w = lerp(w0, w1, q / cols), edge = q === 0 || q === cols ? -0.008 : 0;
            let x, y, z, nx, ny, nz;
            if (low <= 0) { // 목둘레
              const r = 0.114 + w * 0.42, t = v / 0.52;
              x = s * Math.sin(a) * r; z = Math.cos(a) * r - 0.012; y = 2.222 - w * 0.92 - 0.085 * t * t;
              nx = s * Math.sin(a) * 0.9; nz = Math.cos(a) * 0.9; ny = 0.42;
            } else { // 가슴
              x = s * (lerp(0.088 + w * 0.42, -0.062, low) + w * 0.75 * low); y = lerp(2.137 - w * 0.92, 1.6 + w * 0.12, low);
              let z1 = 0.46, z0 = 0;
              for (let k = 0; k < 13; k++) { const m = (z0 + z1) / 2; if (torso(x, y, m) > 0) z1 = m; else z0 = m; }
              z = Math.max(z1, Math.cos(Math.PI * 0.28) * (0.114 + w * 0.42) - 0.012); nx = x; ny = 0.12; nz = 1;
            }
            const l = Math.hypot(nx, ny, nz), h = lift + edge;
            p.push(x + (nx / l) * h, y + (ny / l) * h, z + (nz / l) * h); n.push(nx / l, ny / l, nz / l); c.push(...shade(col, ny / l));
            if (b && q) { const k = b * (cols + 1) + q; i.push(...(s > 0 ? [k - cols - 2, k - 1, k, k - cols - 2, k, k - cols - 1] : [k - cols - 2, k, k - 1, k - cols - 2, k - cols - 1, k])); }
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i);
        add(g, wCoat);
      };
      band(-1, 0.88, 0.012, 0.018, 0.088, trim); band(-1, 0.84, 0.016, 0, 0.022, white);
      band(1, 1, 0.024, 0.018, 0.088, trim); band(1, 0.86, 0.029, 0, 0.022, white);
      drape(4, 5, (u, v) => { const a = (v - 0.5) * 2; return [-0.075 - u * 0.135, 1.585 + u * 0.035 + a * 0.034 * Math.sin(0.5 + u * 2.2)]; }, 0.02, tie); // 고리
      for (const [x, a, y1, w] of [[-0.082, 0.02, 0.98, 0.027], [-0.052, 0.075, 1.14, 0.025]]) drape(3, 12, (u, v) => [x + v * a + (u - 0.5) * 2 * w, lerp(1.6, y1, v)], 0.013, tie);
    } else {
      const neck = (v) => [lerp(0.13, -0.035, v), lerp(2.12, 1.52, v)];
      drape(3, 12, (u, v) => { const [x, y] = neck(v); return [x - 0.028 + u * 0.056, y - 0.01 + u * 0.012]; }, 0.011, tone(o.trim || o.color));
      drape(3, 12, (u, v) => { const [x, y] = neck(v); return [-x * 0.9 + 0.024 - u * 0.05, Math.max(y, 1.74 + (2.12 - 1.74) * (1 - v)) - 0.01]; }, 0.007, tone(o.trim || o.color));
      for (const [x, a] of [[-0.05, 0.02], [-0.02, 0.07]]) drape(2, 6, (u, v) => [x + v * a - 0.013 + u * 0.026, lerp(1.53, 1.2, v)], 0.009, tone(o.trim || o.color, 0.85));
    }

    // 손(장갑). 손바닥은 몸 쪽, 엄지는 앞쪽
    const skin = tone(look.skin || "#d8a384"), glove = look.glove ? tone(look.glove) : skin;
    const hand = A.sculpt((x, y, z) => {
      const px = x - W0[0], py = y - W0[1], u = px * D[0] + py * D[1], s = px * -D[1] + py * D[0]; // u 손끝 쪽, s 손등 쪽
      let d = F.box(s, u - 0.055, z, 0.03, 0.07, 0.052, 0.026);
      d = F.join(d, F.box(s + 0.012, u - 0.15, z + 0.002, 0.022, 0.062, 0.047, 0.022), 0.03);
      return F.join(d, F.rod(s, u, z, [-0.012, 0.03, 0.045], [-0.03, 0.112, 0.08], 0.021, 0.017), 0.025);
    }, [W0[0] - 0.12, W0[1] - 0.26, -0.1], [W0[0] + 0.18, W0[1] + 0.09, 0.13], fine * 1.05, { color: (x, y, z, nx, ny) => shade(glove, ny) });
    const wHand = (k) => () => [[k, 1]];
    add(hand, wHand(ARM_L + 2)); add(mirror(hand), wHand(ARM_R + 2));
    if (robe) { // 끝동
      const trim = tone(o.trim), cuff = A.sculpt((x, y, z) => { const s = along(x, y); return Math.max(sleeve(x, y, z) - 0.009, 0.655 - s, s - 0.797); }, [W0[0] - 0.2, W0[1] - 0.05, -0.27], [W0[0] + 0.16, W0[1] + 0.29, 0.16], fine * 1.25, { color: (x, y, z, nx, ny) => (along(x, y) > 0.785 ? tone(o.trim, 0.4) : shade(trim, ny)) });
      add(cuff, wHand(ARM_L + 1)); add(mirror(cuff), wHand(ARM_R + 1));
    }

    // 다리와 신발
    const pants = tone(look.pants || "#23252b"), shoe = tone(look.shoes || "#1b1613"), sole = tone(look.sole || "#2a2522"), loose = quilt ? 1.32 : 1, boot = look.boot || 0;
    const leg = A.sculpt((x, y, z) => {
      const X = x - 0.13;
      let r = y > 0.72 ? lerp(0.1, 0.128, clamp((y - 0.72) / 0.5)) : lerp(0.084, 0.1, clamp((y - 0.13) / 0.55));
      r *= y > 0.3 ? loose : lerp(1, loose, smooth(0.16, 0.34, y));
      let d = Math.max(Math.hypot(X, z + 0.01) - r - 0.005 * Math.sin(y * 40 + z * 14) * smooth(0.5, 0.2, y), y - 1.34, 0.12 - y);
      let s = F.egg(X * 0.96, y - 0.075, z - 0.045, 0.078, 0.085, 0.19);
      s = F.join(s, F.egg(X, y - 0.12, z + 0.045, 0.074, 0.1, 0.095), 0.05);
      s = Math.max(s, -y + 0.004);
      if (boot) s = F.join(s, Math.max(Math.hypot(X, z + 0.012) - 0.108, y - boot, 0.05 - y), 0.03);
      return Math.min(d, s);
    }, [-0.06, -0.03, -0.24], [0.32, 1.38, 0.28], cell * 0.92, { color: (x, y, z, nx, ny) => (y < Math.max(0.155, boot) && (y < 0.13 || boot || z > 0.05) ? (y < 0.034 ? sole : shade(shoe, ny, boot && y > boot - 0.03 ? 1.5 : 1)) : shade(robe && y > 0.78 ? main : pants, ny, 0.95)) }); // 두루마기 밖으로 비어져 나와도 티가 나지 않게
    const wLeg = (up) => (x, y) => { const a = smooth(0.8, 0.64, y), b = smooth(0.2, 0.09, y); return [[up, 1 - a], [up + 1, a * (1 - b)], [up + 2, a * b]]; };
    add(leg, wLeg(LEG_L)); add(mirror(leg), wLeg(LEG_R));

    // 머리와 목
    const head = A.sculpt((x, y, z) => {
      const X = Math.abs(x);
      let d = F.egg(x, y - 2.455, z + 0.012, 0.117, 0.138, 0.146);
      d = F.join(d, F.egg(x, y - 2.375, z - 0.03, 0.09, 0.112, 0.1), 0.06);
      d = F.join(d, F.egg(x, y - 2.296, z - 0.056, 0.044, 0.032, 0.04), 0.05);
      d = F.cut(d, F.egg(X - 0.045, y - 2.424, z - 0.146, 0.03, 0.016, 0.022), 0.035);
      d = F.join(d, F.rod(x, y, z, [0, 2.44, 0.116], [0, 2.386, 0.14], 0.01, 0.019), 0.022);
      d = F.join(d, F.egg(x, y - 2.342, z - 0.112, 0.036, 0.018, 0.022), 0.03);
      d = F.join(d, F.egg(X - 0.118, y - 2.4, z + 0.008, 0.013, 0.04, 0.026), 0.012);
      return F.join(d, F.rod(x, y, z, [0, 2.04, -0.03], [0, 2.32, -0.01], 0.07, 0.06), 0.04);
    }, [-0.19, 2.02, -0.2], [0.19, 2.64, 0.21], fine, { soft: 0.7, color: (x, y, z, nx, ny, nz) => { const c = shade(skin, ny, y < 2.27 ? 0.8 : 1); return look.hair.type === "shaved" && y > 2.47 - z * 0.3 ? mix(c, tone("#6d6a6c"), 0.42) : c; } });
    const wHead = (x, y) => { const t = smooth(2.12, 2.27, y); return [[HEAD, t], [CHEST, 1 - t]]; }, wTop = () => [[HEAD, 1]];
    add(big(head), wHead, (x, y, z) => (z > 0.0 ? [clamp((x / BIG - FACE[0]) / FACE[2], 0.002, 0.998), clamp(((y - 2.2) / BIG + 2.2 - FACE[1]) / FACE[2], 0.002, 0.998)] : [x > 0 ? 0.998 : 0.002, 0.998]));

    // 머리카락
    const H = look.hair, hc = tone(H.color || "#1d1512"), strand = (x, y, z, ny) => shade(hc, ny, 0.8 + 0.5 * Math.pow(Math.abs(Math.sin(x * 70 + z * 26 + Math.sin(y * 24) * 0.8)), 3));
    if (H.type !== "shaved") {
      const hair = (x, y, z) => {
        const X = Math.abs(x);
        let d = F.egg(x, y - 2.462, z + 0.018, 0.142, 0.158, 0.166);
        if (H.type === "bob") { d = F.join(d, F.egg(x, y - 2.34, z + 0.045, 0.152, 0.165, 0.135), 0.08); d = Math.max(d, 2.215 + z * 0.12 - y); }
        else if (H.type === "long") { d = F.join(d, F.egg(x, y - 2.3, z + 0.07, 0.15, 0.28, 0.115), 0.1); d = F.join(d, F.egg(x, y - 2.08, z + 0.15, 0.15, 0.22, 0.06), 0.08); d = Math.max(d, 1.86 + 0.02 * Math.sin(x * 40) - y); }
        else if (H.type === "braid") d = Math.max(d, 2.3 - z * 0.3 + 0.07 * smooth(0.0, 0.08, z) - y);
        else if (H.type === "bun") { d = Math.max(d, 2.3 - z * 0.3 + 0.07 * smooth(0.0, 0.08, z) - y); d = F.join(d, F.ball(x, y - 2.5, z + 0.205, 0.062), 0.02); }
        else if (H.type === "perm") d += -0.012 - 0.016 * Math.sin(x * 46) * Math.sin(y * 46 + 1) * Math.sin(z * 46 + 2);
        if (H.type === "short" || H.type === "perm") d = Math.max(d, 2.325 - z * 0.3 + 0.1 * smooth(0.0, 0.08, z) - y);
        // 이마와 얼굴 자리를 비운다
        const brow = 2.5 + (H.part ? 0.03 * Math.cos((x - 0.03) * 22) : 0.012 * Math.cos(x * 30)), open = Math.max(F.egg(x, y - 2.36, z - 0.14, 0.1, 0.152, 0.12), y - brow);
        d = F.cut(d, open, 0.012);
        if (H.type !== "long" && H.type !== "bob") d = Math.max(d, -F.egg(X - 0.125, y - 2.39, z - 0.0, 0.03, 0.045, 0.035));
        return d - 0.004 * Math.sin(x * 70 + z * 26 + Math.sin(y * 24) * 0.8);
      };
      if (H.type === "braid") { // 한 가닥으로 땋아 댕기를 드린 머리
        const rope = (x, y, z) => { const t = clamp((2.32 - y) / 0.74), k = y * 40; return Math.max(Math.hypot((x - 0.012 * Math.sin(k)) / 1.2, z + lerp(0.15, 0.218, smooth(0, 0.42, t))) - lerp(0.05, 0.032, t) * (0.84 + 0.16 * Math.abs(Math.cos(k))), y - 2.36, 1.58 - y) - 0.002; };
        add(A.sculpt(rope, [-0.09, 1.53, -0.31], [0.09, 2.4, -0.06], fine, { color: (x, y, z, nx, ny) => (y < 1.655 ? shade(tone(o.tie), ny) : strand(x, y, z, ny)) }), (x, y) => { const t = smooth(2.0, 2.28, y); return [[HEAD, t], [CHEST, 1 - t]]; });
        for (const [x0, x1, y1] of [[-0.016, -0.034, 1.2], [0.016, 0.03, 1.27]]) drape(3, 8, (u, v) => [lerp(x0, x1, v) + (u - 0.5) * lerp(0.05, 0.075, v), lerp(1.63, y1, v)], 0.03, tone(o.tie), -1);
      }
      if (look.hood) { // 남바위: 이마와 귀, 목덜미를 덮는 겨울 쓰개
        const face = (x, y, z) => Math.max(F.egg(x, y - 2.36, z - 0.15, 0.112, 0.165, 0.13), y - 2.535), low = (z) => 2.2 + z * 0.42;
        const edge = (x, y, z) => Math.min(y - low(z), face(x, y, z)), cap = tone(look.hood), fur = tone(look.fur);
        const hood = (x, y, z) => { let d = F.join(F.egg(x, y - 2.468, z + 0.02, 0.162, 0.176, 0.186), F.egg(x, y - 2.34, z + 0.075, 0.15, 0.19, 0.115), 0.07); d -= 0.014 * smooth(0.05, 0.02, edge(x, y, z)); d = Math.max(d, low(z) - y); return F.cut(d, face(x, y, z), 0.008); };
        add(big(A.sculpt(hood, [-0.21, 2.06, -0.26], [0.21, 2.7, 0.2], fine * 1.1, { color: (x, y, z, nx, ny) => (edge(x, y, z) < 0.042 ? shade(fur, ny, 0.8 + 0.4 * Math.abs(Math.sin(x * 95) * Math.sin(y * 85 + z * 60))) : shade(cap, ny)) })), wTop);
        add(big(A.sculpt((x, y, z) => F.join(F.ball(x, y - 2.645, z + 0.02, 0.026), F.rod(x, y, z, [0, 2.65, -0.02], [0, 2.6, 0.13], 0.008, 0.016), 0.01), [-0.05, 2.57, -0.07], [0.05, 2.69, 0.17], fine * 0.8, { color: (x, y, z, nx, ny) => shade(tone(o.tie), ny) })), wTop);
      } else if (!look.hat) add(big(A.sculpt(hair, [-0.2, 1.8, -0.31], [0.2, 2.68, 0.2], fine * 1.1, { color: (x, y, z, nx, ny) => strand(x, y, z, ny) })), H.type === "long" ? (x, y) => { const t = smooth(2.0, 2.26, y); return [[HEAD, t], [CHEST, 1 - t]]; } : wTop);
      else {
        const hat = tone(look.hat), knit = (x, z, y) => 0.8 + 0.28 * Math.abs(Math.sin(Math.atan2(x, z) * 17)) * (0.8 + 0.2 * Math.sin(y * 130));
        add(big(A.sculpt((x, y, z) => { let d = Math.max(F.egg(x, y - 2.475, z + 0.014, 0.141, 0.172, 0.166), 2.47 - z * 0.05 - y); return F.join(d, Math.max(Math.abs(Math.hypot(x / 0.147, (z + 0.014) / 0.172) - 1) * 0.15 - 0.016, Math.abs(y - 2.505 + z * 0.1) - 0.042), 0.012); }, [-0.2, 2.38, -0.22], [0.2, 2.7, 0.2], fine * 1.1, { color: (x, y, z, nx, ny) => shade(hat, ny, knit(x, z, y)) })), wTop);
        add(big(A.sculpt((x, y, z) => Math.max(hair(x, y, z) + 0.006, y - 2.54), [-0.2, 2.18, -0.24], [0.2, 2.58, 0.18], fine * 1.1, { color: (x, y, z, nx, ny) => strand(x, y, z, ny) })), wTop);
      }
    }

    if (look.gat) { // 갓: 머리에 얹은 대우와 넓은 양태, 턱 밑으로 맨 끈
      const g = new THREE.LatheGeometry([[0.001, 0.19], [0.08, 0.19], [0.088, 0.18], [0.106, 0.014], [0.12, 0.002], [0.215, -0.012], [0.305, -0.034], [0.303, -0.046], [0.1, -0.022], [0.001, -0.02]].map(([r, y]) => new THREE.Vector2(r, y)), LOW ? 20 : 28), n = g.attributes.normal, c = [], cloth = tone(look.gat);
      for (let k = 0; k < n.count; k++) c.push(...shade(cloth, n.getY(k)));
      g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
      add(g.rotateX(-0.05).translate(0, 2.628, -0.02), wTop);
      const strap = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.15, 2.6, 0.01], [0.147, 2.44, 0.03], [0.1, 2.24, 0.1], [0.012, 2.17, 0.135]].map((q) => V3(...q))), 10, 0.008, 4);
      strap.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: strap.attributes.position.count }, () => tone(look.gat, 1.6)).flat(), 3));
      add(strap, wTop); add(mirror(strap), wTop);
    }

    // 목도리
    if (look.scarf) {
      const c1 = tone(look.scarf), c2 = tone(look.scarf2 || look.scarf, look.scarf2 ? 1 : 0.7), plaid = (x, y, z) => (look.scarf2 ? (Math.sin((x + z) * 46) > 0.45 ? 0.6 : 0) + (Math.sin(y * 52) > 0.45 ? 0.4 : 0) : 0.35 * Math.abs(Math.sin(y * 90 + x * 30)));
      add(A.sculpt((x, y, z) => {
        const a = Math.atan2(x, z), R = Math.hypot(x, z + 0.012), yy = y - 2.175 - 0.012 * Math.sin(a * 2 + 0.6) + 0.02 * Math.cos(a);
        const d = Math.hypot(R - 0.132, Math.max(0, Math.abs(yy) - 0.036)) - 0.05 - 0.007 * Math.sin(yy * 70 + a * 3);
        return F.join(d, F.egg(x - 0.05, y - 2.12, z - 0.165, 0.06, 0.055, 0.045), 0.03); // 매듭
      }, [-0.24, 2.02, -0.24], [0.24, 2.34, 0.26], fine * 1.2, { color: (x, y, z, nx, ny) => shade(mix(c1, c2, clamp(plaid(x, y, z))), ny, 0.92) }), (x, y) => { const t = smooth(2.12, 2.3, y) * 0.5; return [[HEAD, t], [CHEST, 1 - t]]; });
      for (const [x0, y1, w, h] of [[0.085, 1.6, 0.062, 0.03], [0.02, 1.7, 0.055, 0.02]]) drape(6, 14, (u, v) => { const y = lerp(2.1, y1, v); return [x0 + v * 0.02 + (u - 0.5) * 2 * w * (0.72 + 0.28 * v), y]; }, (u, v) => (u > 0 && u < 1 ? h + 0.006 * Math.cos(u * 12.6) : 0.012), (x, y) => mix(c1, c2, clamp(plaid(x, y, 0.1))));
    }
    // 배낭이나 가방
    if (look.pack) add(A.sculpt((x, y, z) => { let d = F.box(x, y - 1.8, z + 0.3, 0.17, 0.24, 0.095, 0.06); d = F.join(d, F.box(x, y - 1.7, z + 0.4, 0.12, 0.1, 0.04, 0.03), 0.02); const X = Math.abs(x); return Math.min(d, F.rod(X, y, z, [0.16, 2.0, -0.2], [0.165, 2.16, -0.02], 0.022, 0.024), F.rod(X, y, z, [0.165, 2.16, -0.02], [0.17, 1.9, 0.19], 0.024, 0.022), F.rod(X, y, z, [0.17, 1.9, 0.19], [0.2, 1.62, -0.12], 0.022, 0.02)); }, [-0.28, 1.5, -0.48], [0.28, 2.24, 0.26], cell * 0.8, { color: (x, y, z, nx, ny) => shade(tone(look.pack), ny, Math.abs(y - 1.86) < 0.012 && z < -0.3 ? 0.4 : 1) }), () => [[CHEST, 1]]);

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(No, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(T, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(SI, 4));
    g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(SW, 4));
    g.setIndex(I);
    if (cacheKey) bodyCache.set(cacheKey, g);
    return g;
  }

  /** 몸은 한 번만 빚고 천의 색만 바꿔 입힌다. "@1"로 적은 색은 [밝기, -밝기, 0]처럼 남아 있어 몇째 색인지 알아볼 수 있다 */
  function dyed(base, colors) {
    const g = new THREE.BufferGeometry(), c = base.attributes.color.array, out = Float32Array.from(c), D = colors.map(lin);
    for (const k of ["position", "normal", "uv", "skinIndex", "skinWeight"]) g.setAttribute(k, base.attributes[k]);
    g.setIndex(base.index);
    for (let k = 0; k < c.length; k += 3) {
      if (c[k + 1] >= 0) continue;
      const d = D[Math.round(-c[k + 1] / c[k]) - 1];
      out[k] = c[k] * d.r; out[k + 1] = c[k] * d.g; out[k + 2] = c[k] * d.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(out, 3));
    return g;
  }

  /* ---------- 자세 ---------- */
  const chestPos = V3(), chestQ = new THREE.Quaternion();
  /** 가슴에서 잰 자리를 발밑에서 잰 자리로 바꾼다 */
  const onChest = (o, x, y, z, out = a4) => {
    q0.setFromEuler(e0.set(o[3], o[4], o[5]));
    chestPos.set(0, 0.28, 0).applyQuaternion(q0).add(a0.set(o[0], o[1], o[2]));
    chestQ.setFromEuler(e0.set(o[6], o[7], o[8]));
    return out.set(x, y, z).applyQuaternion(chestQ).add(chestPos);
  };
  const turnChest = (o, x, y, z) => a4.set(x, y, z).applyQuaternion(chestQ.setFromEuler(e0.set(o[6], o[7], o[8])));
  /** 손을 가슴 앞 어느 자리에 둔다. f 손끝 방향, n 손바닥 방향 */
  const hold = (o, side, p, f, n, pole = [0.9, -0.5, -0.5]) => {
    const k = side > 0 ? HL : HR;
    onChest(o, p[0], p[1], p[2]); o[k] = a4.x; o[k + 1] = a4.y; o[k + 2] = a4.z;
    turnChest(o, side * pole[0], pole[1], pole[2]); o[k + 3] = a4.x; o[k + 4] = a4.y; o[k + 5] = a4.z;
    turnChest(o, ...f); o[k + 6] = a4.x; o[k + 7] = a4.y; o[k + 8] = a4.z;
    turnChest(o, ...n); o[k + 9] = a4.x; o[k + 10] = a4.y; o[k + 11] = a4.z;
    o[k + 12] = 1;
  };
  /** 합장: 두 손바닥을 마주 대고 손끝을 세운다 */
  const palms = (o, up = 0.23, out = 0.25) => { for (const s of [1, -1]) hold(o, s, [s * 0.026, up, out], [0, 1, 0.42], [-s, 0, 0], [0.8, -0.75, -0.2]); };
  /** 공수: 두 손을 포개 배 앞에 둔다 */
  const folded = (o) => { hold(o, 1, [0.075, -0.13, 0.24], [-1, -0.25, 0.1], [0, 0.1, -1], [0.9, -0.2, -0.5]); hold(o, -1, [-0.075, -0.16, 0.215], [1, -0.25, 0.1], [0, 0.1, -1], [0.9, -0.2, -0.5]); };

  /** 걷기. phase는 두 걸음에 1, v는 빠르기. 발이 땅에서 미끄러지지 않게 디딤발은 몸과 반대로 움직인다 */
  const strideOf = (v) => 1.24 + 0.29 * v;
  function walk(o, phase, v) {
    const L = strideOf(v), run = smooth(3.6, 5.6, v), st = lerp(0.6, 0.37, smooth(2.2, 6.2, v)), reach = (st * L) / 2, lift = lerp(0.13, 0.34, run), w = clamp(v / 1.2);
    let hip = 9;
    for (const [k, s, off] of [[FL, 1, 0], [FR, -1, 0.5]]) {
      const p = (phase + off) % 1;
      let z, y = 0.13, pitch;
      if (p < st) {
        const t = p / st;
        z = lerp(reach, -reach, t);
        pitch = lerp(-0.32, 0, smooth(0, 0.16, t)) + 0.62 * smooth(0.62, 1, t);
        y += 0.13 * Math.sin(Math.max(0, pitch)) * 1.15 + 0.03 * smooth(0.16, 0, t);
        const d = z + 0.02; hip = Math.min(hip, y + Math.sqrt(Math.max(0.2, 1.352 - d * d)));
      } else {
        const t = (p - st) / (1 - st), e = t * t * (3 - 2 * t);
        z = lerp(-reach, reach, e);
        y += lift * Math.sin(Math.PI * Math.pow(t, 0.75)) + 0.1 * (1 - t) * smooth(0.4, 0, t);
        pitch = lerp(0.62 + run * 0.5, -0.32, smooth(0, 0.85, t));
      }
      o[k] = s * lerp(0.13, 0.07, clamp(v / 3)); o[k + 1] = lerp(0.13, y, w); o[k + 2] = z * w; o[k + 3] = pitch * w; o[k + 4] = s * 0.09;
      o[k + 5] = s * 0.06; o[k + 6] = 0; o[k + 7] = 1;
    }
    const c = Math.cos(phase * Math.PI * 2), s2 = Math.cos((phase - st / 2) * Math.PI * 4);
    const stand = 1.322 - 0.02 * w - 0.05 * run;
    o[0] = 0.022 * Math.cos((phase - st / 2) * Math.PI * 2) * w * (1 - run * 0.6);
    o[1] = Math.min(stand + (run ? -0.035 * s2 * run : 0.014 * s2 * w), hip + 0.04 + run * 0.2);
    o[2] = 0.02 * w;
    o[3] = lerp(0.03, 0.16, run) * w; o[4] = -0.1 * c * w; o[5] = -0.035 * Math.cos((phase - st / 2) * Math.PI * 2) * w;
    o[6] = lerp(0.045, 0.2, run) * w; o[7] = 0.13 * c * w; o[8] = 0;
    o[9] = lerp(0.02, -0.02, run); o[10] = 0; o[11] = 0;
    for (const [k, s] of [[HL, 1], [HR, -1]]) {
      const q = -c * s * w, amp = lerp(0.27, 0.34, run), bend = lerp(0.06, 0.52, run);
      onChest(o, s * lerp(0.365, 0.31, run), -0.395 + bend * 0.72 + 0.05 * Math.abs(q), 0.06 + q * amp + bend * 0.32);
      o[k] = a4.x; o[k + 1] = a4.y; o[k + 2] = a4.z;
      o[k + 3] = s * 0.35; o[k + 4] = -0.1; o[k + 5] = -1; o[k + 12] = 0;
    }
  }

  /** 서 있기: 숨, 무게 옮기기, 둘러보기 */
  function idle(o, t, seed) {
    const br = Math.sin(t * 1.35 + seed), sh = Math.sin(t * 0.31 + seed * 2), ss = sh * Math.abs(sh) * 0.5 + sh * 0.5;
    o[0] = 0.045 * ss; o[1] = 1.316 + 0.003 * br - 0.006 * Math.abs(ss); o[4] = 0.05 * ss; o[5] = 0.035 * ss;
    o[6] = 0.02 - 0.012 * br; o[7] = -0.03 * ss; o[8] = -0.03 * ss;
    const look = Math.sin(t * 0.23 + seed * 3) + 0.6 * Math.sin(t * 0.41 + seed);
    o[9] = 0.02 + 0.03 * Math.sin(t * 0.37 + seed); o[10] = 0.42 * Math.sign(look) * smooth(0.35, 0.95, Math.abs(look)); o[11] = 0;
    for (const [k, s] of [[HL, 1], [HR, -1]]) { o[k] = s * 0.37 + o[0] * 0.8; o[k + 1] = 1.235 + 0.005 * br; o[k + 2] = 0.055 + 0.01 * Math.sin(t * 0.6 + s + seed); }
    o[FL + 2] = 0.02; o[FR + 2] = -0.03; o[FR + 4] = -0.2;
  }

  /* 큰절: 합장 → 무릎 꿇기 → 이마와 손을 바닥에 → 손바닥을 귀 높이로 받들기 → 일어서기 */
  const KNEEL = (o, p) => { // p 0 서기 → 1 무릎 꿇기
    const a = smooth(0, 0.55, p), b = smooth(0.4, 1, p);
    o[1] = lerp(1.316, 0.665, smooth(0, 1, p)); o[2] = lerp(0, -0.05, p); o[3] = 0.32 * Math.sin(Math.PI * p); o[6] = 0.4 * Math.sin(Math.PI * p) + 0.05 * p; o[9] = 0.16 + 0.12 * p;
    for (const [k, s, q] of [[FR, -1, a], [FL, 1, b]]) { o[k] = s * 0.125; o[k + 1] = lerp(0.13, 0.1, q) + 0.1 * Math.sin(Math.PI * q); o[k + 2] = lerp(0, -0.44, q); o[k + 3] = lerp(0, 2.75, smooth(0.15, 1, q)); o[k + 4] = 0; o[k + 5] = s * lerp(0.1, 0.18, q); o[k + 6] = -0.25 * q; o[k + 7] = 1; }
  };
  const FLOOR = (o, d, raise) => { // d 0 무릎 → 1 이마를 바닥에
    const e = smooth(0, 1, d);
    o[1] = lerp(0.665, 0.5, smooth(0.1, 1, d)); o[2] = lerp(-0.05, -0.33, e); o[3] = lerp(0, 1.02, e); o[6] = lerp(0.05, 2.12, e); o[9] = lerp(0.28, 2.32, e);
    const touch = smooth(0.35, 0.92, d);
    if (touch <= 0) return palms(o);
    palms(o);
    for (const [k, s] of [[HL, 1], [HR, -1]]) {
      const p = [s * 0.2, 0.07 + 0.2 * raise, 0.62 - 0.06 * raise, s * 1, -0.15, -0.55, 0, 0.16 * raise, 1, 0, raise > 0.5 ? 1 : -1, 0.12];
      if (raise > 0 && raise < 1) { const g = raise * Math.PI; p[9] = -s * Math.sin(g); p[10] = -Math.cos(g); p[11] = 0; }
      for (let j = 0; j < 12; j++) o[k + j] = lerp(o[k + j], p[j], touch);
    }
  };
  /** 한 번 절하는 동안의 자세. p 0~1 */
  function bow(o, p) {
    o[9] = 0.16;
    if (p < 0.12) { const b = Math.sin((p / 0.12) * Math.PI); o[3] = 0.16 * b; o[6] = 0.42 * b; o[2] = -0.05 * b; o[9] = 0.16 + 0.4 * b; palms(o); return; }
    if (p < 0.32) { KNEEL(o, (p - 0.12) / 0.2); palms(o); return; }
    if (p < 0.8) {
      KNEEL(o, 1);
      const d = p < 0.46 ? (p - 0.32) / 0.14 : p < 0.66 ? 1 : 1 - (p - 0.66) / 0.14, raise = smooth(0.49, 0.54, p) * (1 - smooth(0.6, 0.65, p));
      FLOOR(o, d, raise);
      return;
    }
    KNEEL(o, 1 - (p - 0.8) / 0.2); palms(o);
  }

  /** 동작 목록: (자세, 지난 시간, 사람) */
  const ACT = {
    idle: (o, t, u) => idle(o, u.clock, u.seed),
    walk: (o, t, u) => walk(o, u.phase, u.v),
    /** 연등 올려다보기 */
    gaze: (o, t, u) => { idle(o, u.clock, u.seed); const k = smooth(0, 1, t); o[6] = -0.06 * k; o[9] = lerp(0, -0.5 - 0.06 * Math.sin(u.clock * 0.5), k); o[10] = 0.5 * Math.sin(u.clock * 0.35 + u.seed); },
    /** 휴대폰으로 사진 찍기 */
    photo: (o, t, u) => { idle(o, u.clock, u.seed); o[6] = -0.05; o[9] = -0.2; o[10] = 0; o[7] = 0; for (const s of [1, -1]) hold(o, s, [s * 0.085, 0.545, 0.4], [-s * 0.12, 1, 0.15], [-s * 0.75, 0, -0.6], [0.7, -0.9, 0.1]); },
    /** 손을 비비며 입김 불기 */
    warm: (o, t, u) => { idle(o, u.clock, u.seed); const r = Math.sin(u.clock * 9) * 0.02; o[9] = 0.24; o[10] = 0; for (const s of [1, -1]) hold(o, s, [s * 0.03, 0.42 + r * s, 0.25], [-s * 0.3, 1, 0.3], [-s, 0, -0.1], [0.8, -0.8, 0]); },
    /** 선 채로 합장하고 고개 숙이기 */
    palms: (o, t) => { const b = 0.75 + 0.25 * Math.sin(t * 0.9); o[3] = 0.05; o[6] = 0.12 * b; o[9] = 0.34 * b; palms(o, 0.24, 0.245); },
    /** 마주 보고 허리를 90도로 굽히는 인사 */
    greet: (o, t) => {
      const b = smooth(0.12, 0.95, t) * (1 - smooth(1.5, 2.45, t));
      o[2] = -0.2 * b; o[3] = 0.86 * b; o[6] = 1.57 * b; o[9] = 1.5 * b + 0.05; o[1] = 1.316 - 0.02 * b;
      folded(o);
    },
    bow: (o, t, u) => bow(o, clamp(u.bowP)),
    jump: (o, t, u) => {
      const up = clamp(u.air); idle(o, u.clock, u.seed);
      o[1] = 1.3; o[3] = 0.1; o[6] = 0.12; o[9] = -0.04; o[10] = 0;
      o[FL + 2] = 0.2 * up; o[FL + 1] = 0.13 + 0.26 * up; o[FL + 3] = 0.35 * up; o[FR + 2] = -0.24 * up; o[FR + 1] = 0.13 + 0.14 * up; o[FR + 3] = 0.6 * up;
      for (const [k, s] of [[HL, 1], [HR, -1]]) { o[k] = s * 0.52; o[k + 1] = 1.5; o[k + 2] = 0.12 * -s; }
    },
    /** 동전 던지기: 아래에서 위로 가볍게 */
    toss: (o, t, u) => {
      idle(o, u.clock, u.seed);
      const a = smooth(0, 0.26, t), b = smooth(0.26, 0.46, t), c = smooth(0.62, 1.1, t);
      o[6] = 0.06 * a + 0.1 * b * (1 - c); o[7] = -0.28 * a * (1 - b) + 0.22 * b * (1 - c); o[10] = 0; o[9] = 0.05;
      o[FL + 2] = 0.2 * a * (1 - c); o[FR + 2] = -0.16 * a * (1 - c);
      const P = [lerp(lerp(-0.375, -0.34, a), -0.16, b), lerp(lerp(1.235, 1.27, a), 1.84, b), lerp(lerp(0.05, -0.34, a), 0.66, b)];
      o[HR] = lerp(P[0], -0.375, c); o[HR + 1] = lerp(P[1], 1.235, c); o[HR + 2] = lerp(P[2], 0.05, c);
      const w = a * (1 - c); o[HR + 6] = 0; o[HR + 7] = lerp(-1, 0.5, b); o[HR + 8] = lerp(0.2, 0.9, b); o[HR + 9] = 0.2; o[HR + 10] = b; o[HR + 11] = lerp(1, -0.2, b); o[HR + 12] = w;
    },
    /** 두 손으로 등을 받쳐 하늘로 올려 보내고 바라본다 */
    release: (o, t, u) => {
      idle(o, u.clock, u.seed);
      const a = smooth(0, 0.7, t), b = smooth(1.0, 2.1, t), c = smooth(3.0, 4.2, t);
      o[10] = 0; o[7] = 0; o[6] = lerp(0.04, -0.12, b) * (1 - c * 0.4); o[9] = lerp(0.1, -0.62, b);
      const y = lerp(0.12, 0.98, b), z = lerp(0.42, 0.3, b), w = a * (1 - c);
      const keep = o.slice(HL, HL + 26);
      for (const s of [1, -1]) hold(o, s, [s * lerp(0.25, 0.3, b), y, z], [-s * 0.15, lerp(0.35, 1, b), 0.8], [-s * 0.8, 0.45, 0], [1, -0.6, 0]);
      for (let k = 0; k < 26; k++) o[HL + k] = lerp(keep[k], o[HL + k], w);
    }
  };

  /* ---------- 들고 다니는 것 ---------- */
  const parts = new Map();
  /** 우산이나 휴대전화처럼 누구 것이든 모양이 같은 것은 한 번만 빚어 함께 쓴다 */
  const shared = (key, make) => {
    if (!parts.has(key)) parts.set(key, make());
    return parts.get(key);
  };
  function umbrella(hex) {
    const g = shared("umbrella", () => {
      const g = new THREE.Group(), cloth = new Batch("iron"), rod = new Batch("iron"), top = new THREE.Group(), n = 8, R = 1.02;
      const dome = (a, t) => { const seg = Math.floor(a), f = a - seg, s = 1 - 0.09 * Math.sin(Math.PI * f) * t, th = (a / n) * 6.2832, r = R * Math.sin(t * 1.12) / Math.sin(1.12) * s; return [Math.cos(th) * r, 0.42 * (Math.cos(t * 1.12) - 1) / (1 - Math.cos(1.12)) + 0.03 * Math.sin(Math.PI * f) * t, Math.sin(th) * r]; };
      cloth.grid(n * 4, 6, (u, v) => dome(u * n - 1e-6, 0.03 + 0.97 * v), { flip: true });
      rod.lathe(0, 0, [[0.06, -0.012], [0.05, 0.012], [0.014, 0.03], [0.01, 0.13], [0, 0.135]], 8);
      for (let k = 0; k < n; k++) rod.tube([[0, -0.01, 0], dome(k, 0.5), dome(k, 1)].map(([x, y, z]) => [x, y - 0.012, z]), 0.006, 3);
      cloth.mesh(top); rod.mesh(top, false, false);
      const pole = new Batch("iron");
      pole.cyl(0, -1.38, 0, 0.011, 0.011, 1.38, 6);
      const grip = new Batch(A.std({ color: lin("#4a2c1c"), roughness: 0.5 }));
      grip.tube([[0, -1.3, 0], [0, -1.52, 0], [0, -1.58, 0.03], [0, -1.58, 0.09], [0, -1.53, 0.11]], 0.022, 7);
      g.add(top);
      pole.mesh(g, false, false); grip.mesh(g, false, false);
      g.visible = false;
      g.traverse((q) => { q.matrixAutoUpdate = true; });
      return g;
    }).clone(), top = g.children[0];
    top.children[0].material = shared("cloth" + hex, () => A.std({ color: lin(hex), roughness: 0.7, side: THREE.DoubleSide }));
    return { group: g, top, open: 0 };
  }
  const phone = () => shared("phone", () => {
    const b = new Batch(A.std({ color: lin("#15161a"), roughness: 0.3, metalness: 0.4 })), g = new THREE.Group();
    b.box(0, 0, 0, 0.115, 0.235, 0.014, { b: 0.005 });
    const m = b.mesh(g, false, false), glow = new THREE.Mesh(new THREE.PlaneGeometry(0.104, 0.216), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.42, 0.3) }));
    glow.position.z = -0.0085; glow.rotation.y = Math.PI;
    g.add(glow); m.matrixAutoUpdate = true;
    g.visible = false;
    return g;
  }).clone();

  /** 발밑 그늘 */
  const blob = () => shared("blob", () => {
    const map = A.texture(A.paint(64, 64, (x, y, o) => { const d = Math.hypot(x - 31.5, y - 31.5) / 31.5; o[0] = o[1] = o[2] = 0; o[3] = 255 * 0.62 * Math.pow(clamp(1 - d), 1.4); }), { repeat: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.renderOrder = 1;
    return m;
  }).clone();

  /* ---------- 사람 ---------- */
  class Person {
    constructor(look, parent, near = false) {
      this.look = look;
      this.root = new THREE.Group();
      this.seed = (look.seed || 1) * 1.7;
      this.clock = this.seed * 3;
      this.phase = 0; this.v = 0; this.bowP = 0; this.air = 0;
      this.pose = Float32Array.from(REST); this.from = Float32Array.from(REST); this.goal = Float32Array.from(REST);
      this.act = "idle"; this.t = 0; this.blend = 1; this.fade = 0.4;
      this.holdR = 0; this.holdL = 0; this.wantR = 0; this.wantL = 0;
      this.bones = BONES.map(([x, y, z]) => { const b = new THREE.Bone(); b.position.set(x, y, z); return b; });
      const body = new THREE.Group();
      body.scale.setScalar(look.size || 1);
      this.body = body;
      this.thin = { value: 0 }; // 카메라 앞을 가릴 때 옅어지는 정도(1이면 보이지 않는다)
      const mat = A.outdoor(A.std({ map: faceTexture(look), roughness: 0.86, vertexColors: true, skinning: true, envMapIntensity: 0.35 }), {
        key: "person", uniforms: { uThin: this.thin }, fragHead: "#define DRY\nuniform float uThin;\n",
        color: "if (uThin > .004 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < uThin) discard;"
      });
      this.mesh = new THREE.SkinnedMesh(bodyGeometry(look, near), mat);
      this.mesh.castShadow = !A.LOW; // 폰에서는 발밑 그늘만 둔다
      this.mesh.receiveShadow = true;
      this.mesh.frustumCulled = false;
      this.bones.forEach((b) => body.add(b));
      body.add(this.mesh);
      this.root.add(body);
      this.root.updateMatrixWorld(true);
      this.mesh.bind(new THREE.Skeleton(this.bones));
      this.shade = blob();
      this.shade.position.y = 0.055;
      this.root.add(this.shade);
      if (look.umbrella) { this.umb = umbrella(look.umbrella); body.add(this.umb.group); }
      if (look.phone) { this.phone = phone(); body.add(this.phone); }
      parent.add(this.root);
      this.solve();
    }
    /** 동작을 바꾼다. 지금 자세에서 fade초에 걸쳐 넘어간다 */
    play(act, fade = 0.4) {
      if (this.act === act) return;
      this.from.set(this.pose);
      this.act = act; this.t = 0; this.blend = 0; this.fade = fade;
    }
    update(dt) {
      this.clock += dt; this.t += dt;
      if (this.act === "walk") this.phase = (this.phase + (this.v * dt) / (strideOf(this.v) * (this.look.size || 1))) % 1;
      this.goal.set(REST);
      ACT[this.act](this.goal, this.t, this);
      this.blend = Math.min(1, this.blend + dt / this.fade);
      const w = this.blend * this.blend * (3 - 2 * this.blend);
      for (let k = 0; k < N; k++) this.pose[k] = w >= 1 ? this.goal[k] : lerp(this.from[k], this.goal[k], w);
      this.holdR += (this.wantR - this.holdR) * (1 - Math.exp(-dt * 6));
      this.holdL += (this.wantL - this.holdL) * (1 - Math.exp(-dt * 6));
      if (this.holdR > 0.002) this.carry(-1, this.holdR);
      if (this.holdL > 0.002) this.carry(1, this.holdL);
      if (this.ground) this.plant(dt);
      this.solve();
      this.props(dt);
    }
    /** 두 발을 그 자리의 바닥 높이에 놓는다. 계단에서는 발마다 다른 단을 딛는다 */
    plant(dt) {
      const o = this.pose, R = this.root, k = this.look.size || 1, c = Math.cos(R.rotation.y) * k, s = Math.sin(R.rotation.y) * k, step = this.step || (this.step = [R.position.y, R.position.y]);
      let hip = 9;
      [FL, FR].forEach((f, j) => {
        const want = this.act === "jump" ? R.position.y : this.ground(R.position.x + o[f] * c + o[f + 2] * s, R.position.z - o[f] * s + o[f + 2] * c);
        step[j] = Math.abs(want - step[j]) > 1.2 ? want : step[j] + (want - step[j]) * (1 - Math.exp(-dt * 17));
        o[f + 1] += clamp((step[j] - R.position.y) / k, -0.6, 0.6);
        const dx = o[f] - o[0], dz = o[f + 2] - o[2];
        hip = Math.min(hip, o[f + 1] + Math.sqrt(Math.max(0.2, 1.36 - dx * dx * 0.3 - dz * dz)) + 0.04);
      });
      // 아래 단에 발이 닿도록 몸을 낮춘다
      const down = Math.min(0, hip - o[1]);
      if (down < -0.001 && this.act !== "bow") { o[1] += down; o[HL + 1] += down; o[HR + 1] += down; }
    }
    /** 우산(오른손)이나 등(왼손)을 든 팔 */
    carry(s, w) {
      const o = this.goal, k = s > 0 ? HL : HR, bob = 0.012 * Math.sin(this.phase * 12.566);
      o.set(this.pose);
      if (s < 0) hold(o, -1, [-0.2, 0.14 + bob, 0.27], [0.12, 0.12, 1], [1, 0, 0], [0.75, -0.9, -0.2]);
      else hold(o, 1, [0.43, 0.0 + bob, 0.27], [0.55, 0.05, 1], [-1, 0, 0.4], [0.8, -0.6, -0.6]);
      for (let j = 0; j < 13; j++) this.pose[k + j] = lerp(this.pose[k + j], o[k + j], w);
    }
    props(dt) {
      if (this.umb) {
        const u = this.umb, want = this.wantR ? 1 : 0;
        u.open += clamp(want - u.open, -dt * 2.6, dt * 2.6);
        u.group.visible = this.holdR > 0.04 && this.thin.value < 0.5;
        if (u.group.visible) {
          const h = this.bones[ARM_R + 2].position, e = smooth(0, 1, u.open);
          a0.set(lerp(-0.35, 0.02, e) - h.x, 1.42, lerp(0.5, -0.03, e) - h.z).normalize();
          u.group.quaternion.setFromUnitVectors(a1.set(0, 1, 0), a0);
          u.group.position.copy(h).addScaledVector(a0, 1.4).add(a2.set(0.02, -0.02, 0.06));
          u.top.scale.set(lerp(0.1, 1, e), lerp(2.1, 1, e), lerp(0.1, 1, e));
        }
      }
      if (this.phone) {
        const on = this.act === "photo" && this.t > this.fade * 0.8;
        this.phone.visible = on && this.thin.value < 0.5;
        if (on) {
          const l = this.bones[ARM_L + 2].position, r = this.bones[ARM_R + 2].position;
          this.phone.position.copy(l).add(r).multiplyScalar(0.5).add(a0.set(0, 0.13, 0.02));
          this.phone.rotation.set(-0.12, this.pose[7], Math.PI / 2);
        }
      }
      const low = clamp((this.pose[1] - 0.45) / 0.9);
      this.shade.scale.set(lerp(1.1, 0.78, low), 1, lerp(1.7, 0.78, low));
      this.shade.position.z = lerp(0.1, 0, low);
    }
    /** 자세 숫자를 뼈의 자리와 방향으로 푼다 */
    solve() {
      const o = this.pose, B = this.bones;
      B[PELVIS].position.set(o[0], o[1], o[2]);
      B[PELVIS].quaternion.setFromEuler(e0.set(o[3], o[4], o[5]));
      B[CHEST].position.set(0, 0.28, 0).applyQuaternion(B[PELVIS].quaternion).add(B[PELVIS].position);
      B[CHEST].quaternion.setFromEuler(e0.set(o[6], o[7], o[8]));
      B[HEAD].position.set(0, 0.58, -0.01).applyQuaternion(B[CHEST].quaternion).add(B[CHEST].position);
      B[HEAD].quaternion.setFromEuler(e0.set(o[9], o[10] + o[7] * 0.4, o[11]));
      for (const [k, h, s] of [[ARM_L, HL, 1], [ARM_R, HR, -1]]) {
        const S = B[k].position.set(s * S0[0], S0[1] - 1.62, 0).applyQuaternion(B[CHEST].quaternion).add(B[CHEST].position);
        this.limb(S, a0.set(o[h], o[h + 1], o[h + 2]), a1.set(o[h + 3], o[h + 4], o[h + 5]), UA, FA, B[k], B[k + 1], B[k + 2], s > 0 ? BACK.arm : BACK.armR);
        const H = B[k + 2];
        H.quaternion.copy(B[k + 1].quaternion);
        if (o[h + 12] > 0.001) { frame(q1, a2.set(o[h + 6], o[h + 7], o[h + 8]).normalize(), a3.set(o[h + 9], o[h + 10], o[h + 11])); q1.multiply(s > 0 ? BACK.hand : BACK.handR); H.quaternion.slerp(q1, Math.min(1, o[h + 12])); }
      }
      for (const [k, f, s] of [[LEG_L, FL, 1], [LEG_R, FR, -1]]) {
        const S = B[k].position.set(s * 0.13, -0.04, 0).applyQuaternion(B[PELVIS].quaternion).add(B[PELVIS].position);
        this.limb(S, a0.set(o[f], o[f + 1], o[f + 2]), a1.set(o[f + 5], o[f + 6], o[f + 7]), TH, SH, B[k], B[k + 1], B[k + 2], BACK.leg);
        B[k + 2].quaternion.setFromEuler(e0.set(o[f + 3], o[f + 4], 0));
      }
    }
    /** 두 마디 팔다리: 끝을 목표에 놓고 가운데 관절을 pole 쪽으로 굽힌다 */
    limb(S, T, pole, l1, l2, b1, b2, b3, back) {
      a2.copy(T).sub(S);
      const len = a2.length() || 0.001, d = clamp(len, Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.0015);
      a2.multiplyScalar(1 / len);
      const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sn = Math.sqrt(Math.max(0, 1 - c * c));
      a3.copy(pole).addScaledVector(a2, -pole.dot(a2));
      if (a3.lengthSq() < 1e-6) a3.set(0, 0, 1);
      a3.normalize();
      b2.position.copy(S).addScaledVector(a2, l1 * c).addScaledVector(a3, l1 * sn);
      b3.position.copy(S).addScaledVector(a2, d);
      a4.copy(b2.position).sub(S).normalize();
      frame(b1.quaternion, a4, a3).multiply(back);
      a4.copy(b3.position).sub(b2.position).normalize();
      frame(b2.quaternion, a4, a3).multiply(back);
    }
    /** 떠난 사람의 것만 치운다. 몸과 얼굴, 우산은 같은 차림끼리 함께 쓰므로 남겨 둔다 */
    dispose() {
      if (this.root.parent) this.root.parent.remove(this.root);
      this.mesh.material.dispose();
      this.mesh.skeleton.dispose();
    }
    /** 손 끝마디의 자리(세상 좌표) */
    handAt(s, out) { this.body.updateWorldMatrix(true, false); return out.copy(this.bones[s > 0 ? ARM_L + 2 : ARM_R + 2].position).applyMatrix4(this.body.matrixWorld); }
  }

  /** 옷차림 */
  const LOOKS = {
    seoyeon: { seed: 2, female: true, size: 0.955, coat: { type: "puff", color: "#d9cdb8", hem: 0.62, hood: true, fur: "#8a6a4c" }, hair: { type: "long", color: "#2b1b14", part: true }, pants: "#2b2d33", shoes: "#8a6a4a", sole: "#d8d0c2", boot: 0.3, glove: "#b98f8a", umbrella: "#c9c3b6", phone: true },
    jihun: { seed: 3, size: 1.035, wide: 1.05, coat: { type: "puff", color: "#1f2226", hem: 1.18, hood: true, fur: null }, hat: "#5c6066", hair: { type: "short", color: "#15110f" }, pants: "#2f3e55", shoes: "#d5d0c6", sole: "#efe9de", umbrella: "#1c1e22", phone: true, pack: "#3c4a3a" },
    haneul: { seed: 4, elder: true, female: true, size: 0.925, wide: 1.06, coat: { type: "quilt", color: "#80858b", hem: 1.0, trim: "#4d5157" }, hair: { type: "perm", color: "#6d6a68" }, pants: "#767b82", shoes: "#26211e", sole: "#6b5a48", scarf: "#6b4a3a", umbrella: "#5f4a63" },
    minsu: { seed: 5, size: 1.02, glasses: true, coat: { type: "wool", color: "#232a38", hem: 0.98, button: "#101218" }, scarf: "#8b8e94", hair: { type: "short", color: "#1a1412" }, pants: "#3b3a3a", shoes: "#241a14", glove: "#1f1f22", umbrella: "#23252a", phone: true },
    sua: { seed: 6, female: true, size: 0.965, coat: { type: "wool", color: "#7b3a3c", hem: 0.8, flare: 0.37, button: "#d2b98c" }, scarf: "#c9b48c", scarf2: "#4a3a30", hair: { type: "bun", color: "#261813" }, pants: "#1f1d20", shoes: "#2a1c17", boot: 0.42, glove: "#3c2a26", umbrella: "#8d3a3a" }
  };

  /* 실제로 접속한 사람은 연등회 손님처럼 한복을 입는다. 모양 넷에 여덟 빛깔(두루마기, 깃과 끝동, 고름과 댕기)을 입힌다 */
  const robe = { type: "robe", color: "@1", trim: "@2", tie: "@3", hem: 0.55, flare: 0.43 };
  const ROBES = {
    a: { seed: 11, name: "댕기머리", female: true, size: 0.96, coat: robe, hair: { type: "braid", color: "#1c1411" }, pants: "#cfc7b6", shoes: "#7a2f45", sole: "#d8d0c2", glove: "#cfc7b6" },
    b: { seed: 12, name: "갓", size: 1.03, coat: robe, gat: "#17171a", hair: { type: "short", color: "#15110f" }, pants: "#cfc7b6", shoes: "#1f1a18", sole: "#d8d0c2" },
    c: { seed: 13, name: "남바위", female: true, size: 0.965, coat: robe, hood: "@2", fur: "#b9a68c", hair: { type: "bun", color: "#1c1411" }, pants: "#cfc7b6", shoes: "#2a3b52", sole: "#d8d0c2", glove: "#cfc7b6" },
    d: { seed: 14, name: "목도리", size: 1.02, coat: robe, scarf: "@3", hair: { type: "short", color: "#1a1412" }, pants: "#3a3734", shoes: "#241a14" }
  };
  const DYES = [
    ["분홍", "#d7929c", "#7a2f45", "#7a2f45"], ["옥색", "#7fb3a4", "#2f4a5f", "#e0cfa8"], ["쪽빛", "#44619a", "#c9a24f", "#a63c3c"], ["치자색", "#d9ae4f", "#6d3a2a", "#2f5a4f"],
    ["보라", "#8a6aa8", "#e0d2b4", "#4a2f63"], ["다홍", "#b5453c", "#2c3a55", "#e3c078"], ["미색", "#e6dcc6", "#3a5a5c", "#a8443c"], ["연두", "#9db565", "#7a2f45", "#e8d9b0"]
  ];
  const ROBE_IDS = Object.keys(ROBES).flatMap((shape) => DYES.map((dye, k) => shape + (k + 1)));
  /** "a3"처럼 적힌 한복 차림. 모르는 이름이면 null */
  const robeLook = (id) => (ROBE_IDS.includes(id) ? { ...ROBES[id[0]], id, dye: DYES[id[1] - 1].slice(1), umbrella: DYES[id[1] - 1][2] } : null);
  /** 누가 들어올 때 화면이 멈칫하지 않도록 몸을 미리 빚어 둔다 */
  const warm = (shape) => { faceTexture(ROBES[shape]); bodyGeometry(ROBES[shape], false); };

  const clearCache = () => {
    faceCache.clear();
    bodyCache.clear();
    parts.clear();
  };

  return { Person, LOOKS, ROBES, DYES, ROBE_IDS, robeLook, warm, ACT, REST, strideOf, clearCache };
})();
