/**
 * 연등광장 재료: 무늬(텍스처), 재질, 도형 도구.
 * 그림 파일을 따로 받지 않고 모두 코드로 만든다. 길이는 1 = 약 65cm(어른 키 2.6)로 잡는다.
 */
window.PlazaArt = (() => {
  /** 그래픽 장치 없이 계산으로만 그리는 기기인가(가상 PC, 그래픽 가속을 끈 브라우저) */
  const SOFT = (() => {
    try {
      const gl = document.createElement("canvas").getContext("webgl"), info = gl.getExtension("WEBGL_debug_renderer_info");
      const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)), lose = gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
      return /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name);
    } catch (e) { return false; }
  })();
  /** 폰과 느린 기기에서는 가벼운 구성을 쓴다 */
  const LOW = SOFT || window.matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency || 8) <= 2;

  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  /** 화면에 보이는 색(#rrggbb)을 빛 계산에 쓰는 값으로 바꾼다 */
  const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();

  /** 늘 같은 순서로 나오는 난수. 들어올 때마다 풍경이 달라지지 않게 한다 */
  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- 무늬 ---------- */

  /** 이어 붙여도 이음매가 없는 구름 무늬 0~1 */
  function fbm(size, cells, octaves, seed, gain = 0.5) {
    const out = new Float32Array(size * size);
    let amp = 1;
    for (let o = 0; o < octaves && cells <= size; o++, cells *= 2, amp *= gain) {
      const r = rng(seed + o * 31), g = new Float32Array(cells * cells);
      for (let i = 0; i < g.length; i++) g[i] = r();
      const a = new Int32Array(size), b = new Int32Array(size), t = new Float32Array(size);
      for (let x = 0; x < size; x++) {
        const f = (x * cells) / size, i = Math.floor(f), d = f - i;
        a[x] = i; b[x] = (i + 1) % cells; t[x] = d * d * (3 - 2 * d);
      }
      for (let y = 0, k = 0; y < size; y++) {
        const p = a[y] * cells, q = b[y] * cells, ty = t[y];
        for (let x = 0; x < size; x++, k++) {
          const top = g[p + a[x]] + (g[p + b[x]] - g[p + a[x]]) * t[x];
          const bot = g[q + a[x]] + (g[q + b[x]] - g[q + a[x]]) * t[x];
          out[k] += amp * (top + (bot - top) * ty);
        }
      }
    }
    let lo = Infinity, hi = -Infinity;
    for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
    return out;
  }

  /** 무늬를 세로로 길게 늘인다(나뭇결). k = 늘이는 정도 */
  function stretch(a, n, k) {
    const out = new Float32Array(n * n);
    for (let y = 0; y < n; y++) {
      const f = y / k, i = Math.floor(f), t = f - i, p = (i % n) * n, q = ((i + 1) % Math.ceil(n / k)) * n;
      for (let x = 0; x < n; x++) out[y * n + x] = a[p + x] + (a[q + x] - a[p + x]) * t;
    }
    return out;
  }

  function canvas(w, h = w) {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    return cv;
  }

  /** 점마다 색을 계산해 그린다. fn(x, y, out, index) */
  function paint(w, h, fn) {
    const cv = canvas(w, h), cx = cv.getContext("2d"), im = cx.createImageData(w, h), d = im.data, o = [0, 0, 0, 255];
    for (let y = 0, i = 0, k = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i += 4, k++) {
        o[3] = 255;
        fn(x, y, o, k);
        d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = o[3];
      }
    }
    cx.putImageData(im, 0, 0);
    return cv;
  }

  let maxAniso = 4;
  function texture(cv, o = {}) {
    const t = new THREE.CanvasTexture(cv);
    if (o.data !== true) t.encoding = THREE.sRGBEncoding;
    if (o.repeat !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    return t;
  }

  /** 높낮이 배열을 빛이 꺾이는 방향 무늬로 바꾼다 */
  function normalTexture(h, w, ht, k, repeat = true) {
    return texture(paint(w, ht, (x, y, o, i) => {
      const l = h[y * w + ((x + w - 1) % w)], r = h[y * w + ((x + 1) % w)];
      const u = h[((y + ht - 1) % ht) * w + x], d = h[((y + 1) % ht) * w + x];
      const nx = (l - r) * k, ny = (d - u) * k, s = 127.5 / Math.sqrt(nx * nx + ny * ny + 1);
      o[0] = nx * s + 127.5; o[1] = ny * s + 127.5; o[2] = s + 127.5;
    }), { data: true, repeat });
  }

  /** 줄과 칸으로 나뉜 돌쌓기·박석: 줄마다 돌 너비가 다르고 어긋나 있다 */
  function stones(size, rows, cols, joint, seed) {
    const r = rng(seed), h = new Float32Array(size * size), tone = new Float32Array(size * size), edge = new Float32Array(size * size);
    const cut = (n, total, vary) => {
      const w = Array.from({ length: n }, () => 1 + (r() - 0.5) * vary), s = w.reduce((a, b) => a + b);
      let at = 0;
      return w.map((v) => [at, (at += (v / s) * total)]);
    };
    const wob = fbm(size, 16, 3, seed + 5);
    cut(rows, size, 0.35).forEach(([y0, y1]) => {
      const shift = r() * size;
      cut(cols, size, 0.8).forEach(([x0, x1]) => {
        const t = r(), tilt = (r() - 0.5) * 0.25, hw = (x1 - x0) / 2, hh = (y1 - y0) / 2, cx = x0 + hw, cy = y0 + hh, rad = Math.min(hw, hh) * 0.16;
        for (let y = Math.floor(y0); y < Math.min(size, Math.ceil(y1)); y++) {
          for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
            const k = y * size + (Math.floor(x + shift) % size);
            const qx = Math.abs(x + 0.5 - cx) - hw + rad, qy = Math.abs(y + 0.5 - cy) - hh + rad;
            const d = -(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rad) + (wob[k] - 0.5) * joint * 1.6;
            const e = smooth(joint * 0.35, joint * 1.5, d);
            edge[k] = e;
            tone[k] = t;
            h[k] = e * (1 + ((x - cx) / hw) * tilt * 0.4);
          }
        }
      });
    });
    return { h, tone, edge };
  }

  const TEX = {};
  const S1 = LOW ? 512 : 1024, S2 = LOW ? 256 : 512;

  const make = {
    /** 마사토 마당: 고운 흙에 잔돌이 섞여 있다 */
    soil() {
      const n = 512, a = fbm(n, 4, 6, 3), b = fbm(n, 64, 3, 9), h = new Float32Array(n * n), c = new Float32Array(n * n), r = rng(12);
      for (let i = 0; i < h.length; i++) { h[i] = a[i] * 0.5 + b[i] * 0.55; c[i] = 0.74 + a[i] * 0.34 + (b[i] - 0.5) * 0.34 + (r() - 0.5) * 0.12; }
      for (let k = 0; k < 900; k++) {
        const x = r() * n, y = r() * n, s = 0.8 + r() * r() * 3.6, t = (r() - 0.45) * 0.5;
        for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
          const d = Math.hypot(i, j) / s;
          if (d > 1) continue;
          const q = ((Math.floor(y + j) + n) % n) * n + ((Math.floor(x + i) + n) % n);
          h[q] += Math.sqrt(1 - d * d) * 0.45;
          c[q] += t;
        }
      }
      return { map: texture(paint(n, n, (x, y, o, i) => { const v = c[i]; o[0] = 158 * v; o[1] = 141 * v; o[2] = 118 * v; })), normalMap: normalTexture(h, n, n, 2.1) };
    },
    /** 화강암: 흰 바탕에 검은 운모와 분홍 장석 알갱이 */
    granite() {
      const n = S2, a = fbm(n, 6, 6, 21), b = fbm(n, 128, 2, 22), r = rng(23), h = new Float32Array(n * n);
      const map = texture(paint(n, n, (x, y, o, i) => {
        const s = r(), g = b[i];
        let v = 0.7 + (a[i] - 0.5) * 0.36 + (g - 0.5) * 0.28;
        if (s < 0.055) v *= 0.45; else if (s > 0.94) v *= 1.22;
        h[i] = g * 0.6 + a[i] * 0.8 + s * 0.12;
        o[0] = 206 * v; o[1] = 199 * v; o[2] = 188 * v;
      }));
      return { map, normalMap: normalTexture(h, n, n, 1.5) };
    },
    /** 법당으로 가는 돌길 */
    path() {
      const n = S1, s = stones(n, 8, 4, n / 130, 41), a = fbm(n, 5, 6, 42), b = fbm(n, 128, 2, 43), r = rng(44), h = new Float32Array(n * n);
      const map = texture(paint(n, n, (x, y, o, i) => {
        const e = s.edge[i], g = b[i];
        let v = (0.62 + s.tone[i] * 0.26 + (a[i] - 0.5) * 0.4 + (g - 0.5) * 0.26 + (r() - 0.5) * 0.08);
        v = lerp(0.42 + a[i] * 0.14, v, e);
        h[i] = s.h[i] * 2.4 + a[i] * 0.9 + g * 0.35;
        o[0] = lerp(140, 200 + s.tone[i] * 10, e) * v; o[1] = lerp(126, 192, e) * v; o[2] = lerp(100, 178 - s.tone[i] * 6, e) * v;
      }));
      return { map, normalMap: normalTexture(h, n, n, LOW ? 1.2 : 1.7) };
    },
    /** 기단과 축대의 장대석 */
    block() {
      const n = S2, s = stones(n, 5, 3, n / 110, 51), a = fbm(n, 5, 6, 52), b = fbm(n, 96, 2, 53), r = rng(54), h = new Float32Array(n * n);
      const map = texture(paint(n, n, (x, y, o, i) => {
        const e = s.edge[i];
        let v = 0.62 + s.tone[i] * 0.22 + (a[i] - 0.5) * 0.44 + (b[i] - 0.5) * 0.24 + (r() - 0.5) * 0.08;
        v = lerp(0.24, v, e);
        h[i] = s.h[i] * 2.6 + a[i] * 1.1 + b[i] * 0.35;
        o[0] = 198 * v; o[1] = 189 * v; o[2] = 174 * v;
      }));
      return { map, normalMap: normalTexture(h, n, n, 1.6) };
    },
    /** 나뭇결. 칠은 재질 색으로 입힌다 */
    wood() {
      const n = 256, a = stretch(fbm(n, 4, 5, 61), n, 2), b = stretch(fbm(n, 64, 3, 62), n, 16), h = new Float32Array(n * n);
      const map = texture(paint(n, n, (x, y, o, i) => {
        const g = 0.5 + 0.5 * Math.sin((x / n) * Math.PI * 2 * 7 + a[i] * 8 + b[i] * 3);
        const crack = smooth(0.965, 1, g) * smooth(0.5, 0.75, a[i]);
        const v = 0.8 + g * 0.1 + (b[i] - 0.5) * 0.36 - crack * 0.36 + (a[i] - 0.5) * 0.24;
        h[i] = b[i] * 0.9 - crack * 1.1;
        o[0] = o[1] = o[2] = clamp(v, 0, 1.08) * 236;
      }));
      return { map, normalMap: normalTexture(h, n, n, 1.4) };
    },
    /** 법당 우물마루: 긴 귀틀 사이에 짧은 널을 끼운 바닥 */
    floor() {
      const n = 512, r = rng(71), a = fbm(n, 4, 5, 72), b = stretch(fbm(n, 64, 3, 73), n, 16), h = new Float32Array(n * n);
      const col = 128, long = 26, row = 64, tone = Array.from({ length: 64 }, () => 0.72 + r() * 0.36);
      const map = texture(paint(n, n, (x, y, o, i) => {
        const cx = x % col, c = Math.floor(x / col), beam = cx < long, ry = (y + (c % 2) * 22) % n, rr = Math.floor(ry / row);
        const gap = Math.min(cx, Math.abs(cx - long), beam ? 9 : Math.min(ry % row, row - (ry % row)));
        const e = smooth(0.4, 2.2, gap);
        const grain = beam ? b[i] : b[x * n + y];
        const v = (beam ? 0.86 : tone[(c * 11 + rr * 3) % 64]) * (0.82 + grain * 0.3 + (a[i] - 0.5) * 0.24) * lerp(0.46, 1, e);
        h[i] = e * 1.4 + grain * 0.4;
        o[0] = 142 * v; o[1] = 86 * v; o[2] = 50 * v;
      }));
      return { map, normalMap: normalTexture(h, n, n, 1.1) };
    },
    /** 기와 표면의 이끼와 먼지 */
    tile() {
      const n = 256, a = fbm(n, 5, 6, 81), b = fbm(n, 64, 2, 82), h = new Float32Array(n * n);
      const map = texture(paint(n, n, (x, y, o, i) => {
        const joint = smooth(0, 5, Math.min(y % 64, 64 - (y % 64)));
        const v = (0.62 + (a[i] - 0.5) * 0.6 + (b[i] - 0.5) * 0.3) * lerp(0.55, 1, joint), m = smooth(0.62, 0.9, a[i]);
        h[i] = joint * 1.5 + b[i] * 0.4;
        o[0] = lerp(122, 128, m) * v; o[1] = lerp(128, 134, m) * v; o[2] = lerp(140, 130, m) * v;
      }));
      return { map, normalMap: normalTexture(h, n, n, 1.3) };
    },
    /** 회벽과 황토벽 */
    plaster() {
      const n = 256, a = fbm(n, 4, 6, 91), b = fbm(n, 64, 2, 92), h = new Float32Array(n * n);
      const map = texture(paint(n, n, (x, y, o, i) => {
        const v = 0.84 + (a[i] - 0.5) * 0.3 + (b[i] - 0.5) * 0.12;
        h[i] = a[i] + b[i] * 0.5;
        o[0] = 238 * v; o[1] = 228 * v; o[2] = 206 * v;
      }));
      return { map, normalMap: normalTexture(h, n, n, 1.2) };
    },
    /** 적송 껍질: 세로로 길쭉한 거북 등 무늬 */
    bark() {
      const w = 256, r = rng(101), pts = Array.from({ length: 120 }, () => [r() * w, r() * w, r()]), a = fbm(w, 16, 4, 102), h = new Float32Array(w * w), tone = new Float32Array(w * w);
      for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
        let d1 = 1e9, d2 = 1e9, t = 0;
        for (const p of pts) {
          let dx = Math.abs(x - p[0]), dy = Math.abs(y - p[1]);
          if (dx > w / 2) dx = w - dx;
          if (dy > w / 2) dy = w - dy;
          const d = dx * dx * 3.2 + dy * dy * 0.34;
          if (d < d1) { d2 = d1; d1 = d; t = p[2]; } else if (d < d2) d2 = d;
        }
        const i = y * w + x;
        h[i] = smooth(-1, 8, Math.sqrt(d2) - Math.sqrt(d1) + (a[i] - 0.5) * 9) + a[i] * 0.4;
        tone[i] = t;
      }
      const map = texture(paint(w, w, (x, y, o, i) => { const v = (0.46 + h[i] * 0.4) * (0.86 + tone[i] * 0.24) + (a[i] - 0.5) * 0.3; o[0] = 236 * v; o[1] = 224 * v; o[2] = 212 * v; }));
      return { map, normalMap: normalTexture(h, w, w, 2.4) };
    },
    /** 솔가지 하나(바탕은 투명): 잔가지마다 바늘잎이 부채처럼 퍼지고 사이로 하늘이 비친다 */
    needles() {
      const n = LOW ? 256 : 512, k = n / 256, cv = canvas(n), c = cv.getContext("2d", { willReadFrequently: true }), r = rng(111);
      c.lineCap = "round";
      const tuft = (x, y, len, dir) => {
        for (let j = 0; j < 46; j++) {
          const a = dir + (r() - 0.5) * (r() < 0.25 ? 5.6 : 2.7), l = len * (0.62 + r() * 0.42), g = r();
          c.strokeStyle = `rgb(${Math.round(48 + g * 44)},${Math.round(68 + g * 48)},${Math.round(44 + g * 26)})`;
          c.lineWidth = (1.1 + r() * 0.8) * k;
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.55, x + Math.cos(a) * l + (r() - 0.5) * 6 * k, y + Math.sin(a) * l + l * 0.05);
          c.stroke();
        }
      };
      const twig = (x0, y0, x1, y1, w) => { c.strokeStyle = "rgb(74,54,42)"; c.lineWidth = w * k; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
      const cx = n / 2, cy = n * 0.56;
      for (let j = 0; j < 9; j++) {
        const a = j * 0.698 + (r() - 0.5) * 0.4, d = (j % 2 ? 0.27 : 0.33) * n, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.86;
        twig(cx, cy, x, y, 2.4);
        tuft(lerp(cx, x, 0.5), lerp(cy, y, 0.5), 28 * k, a);
        tuft(x, y, 36 * k, a);
      }
      tuft(cx, cy - n * 0.06, 34 * k, -Math.PI / 2);
      return { map: alphaBleed(cv, [66, 88, 54]) };
    },
    /** 연꽃등 꽃잎: 밑은 밝고 끝으로 갈수록 짙다 */
    petal() {
      const w = 64, h = 128, a = fbm(128, 8, 3, 121);
      return { map: texture(paint(w, h, (x, y, o, i) => {
        const v = 1 - y / h, u = Math.abs(x / w - 0.5) * 2, vein = 0.5 + 0.5 * Math.cos((x / w - 0.5) * 46 * (0.6 + v * 0.5));
        const g = lerp(1, 0.62, smooth(0.25, 1, v)) * (0.9 + vein * 0.1) * (0.92 + a[i % a.length] * 0.12) * lerp(1, 0.82, u * u);
        o[0] = 255 * g; o[1] = 255 * lerp(g, g * g, 0.6); o[2] = 255 * lerp(g, g * g, 0.45);
      }), { repeat: false }) };
    },
    /** 주름등: 철사 테마다 한지가 접힌다 */
    pleat() {
      const w = 64, h = 256, hgt = new Float32Array(w * h), a = fbm(256, 16, 4, 131);
      const map = texture(paint(w, h, (x, y, o, i) => {
        const p = ((y / h) * 13) % 1, wire = smooth(0.12, 0, Math.min(p, 1 - p)), mid = Math.sin(p * Math.PI), v = y / h;
        const g = (0.66 + mid * 0.34 - wire * 0.32) * lerp(0.72, 1, Math.sin(clamp(v) * Math.PI)) * (0.94 + a[y * 256 + x] * 0.1);
        hgt[i] = mid * 1.6 - wire * 0.4;
        o[0] = o[1] = o[2] = 255 * g;
      }));
      return { map, normalMap: normalTexture(hgt, w, h, 1.3) };
    }
  };

  /** 투명한 그림의 빈 곳을 같은 색으로 채워 멀리서 흰 테가 생기지 않게 한다 */
  function alphaBleed(cv, rgb) {
    const c = cv.getContext("2d"), im = c.getImageData(0, 0, cv.width, cv.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3] / 255;
      if (a < 0.6) { const k = a / 0.6; for (let j = 0; j < 3; j++) d[i + j] = lerp(rgb[j], d[i + j], k); }
    }
    const t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), cv.width, cv.height, THREE.RGBAFormat);
    t.encoding = THREE.sRGBEncoding;
    t.flipY = true;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = maxAniso;
    t.needsUpdate = true;
    return t;
  }

  /** 필요한 무늬만 한 번 만들어 돌려쓴다 */
  const tex = (name) => TEX[name] || (TEX[name] = make[name]());

  /* ---------- 날씨가 스며드는 재질 ---------- */

  const U = { uTime: { value: 0 }, uSnow: { value: 0 }, uWet: { value: 0 }, uNoise: { value: null }, uPool: { value: null }, uPoolK: { value: 1 } };

  const VARY = "varying vec3 vWP;\nvarying vec3 vWN;\n";
  const WORLD = `
    vec4 wp_ = vec4(transformed, 1.0);
    vec3 wn_ = objectNormal;
    #ifdef USE_INSTANCING
      wp_ = instanceMatrix * wp_;
      wn_ = mat3(instanceMatrix) * wn_;
    #endif
    vWP = (modelMatrix * wp_).xyz;
    vWN = normalize(mat3(modelMatrix) * wn_);`;
  // 처마 밑(법당 앞 월대와 계단 위쪽)은 눈과 비가 덜 들친다
  const WEATHER = `
    #ifdef DRY
      float wet_ = 0., snow_ = 0., up_ = 0., wN = .5, wD = .5;
    #else
    float wN = texture2D(uNoise, vWP.xz * .021 + vWP.y * .013).r;
    float wD = texture2D(uNoise, vWP.xz * .19 + vWP.y * .11).r;
    diffuseColor.rgb *= .74 + .5 * wN;
    float eave_ = (1. - smoothstep(-30., -26.5, vWP.z)) * step(abs(vWP.x), 35.) * step(vWP.y, 13.);
    float up_ = vWN.y;
    float snow_ = smoothstep(0., .34, uSnow * 1.42 - 1. + wN * .45 + wD * .5) * smoothstep(.22, .62, up_) * (1. - eave_ * .96);
    float wet_ = uWet * (1. - eave_ * .85);
    diffuseColor.rgb *= 1. - wet_ * .42;
    #ifdef FAR
      snow_ *= .1 + .62 * smoothstep(.035, .16, dot(diffuseColor.rgb, vec3(.3, .6, .1))); // 먼 숲은 볕 드는 가지 위에만 눈이 얹힌다
    #endif
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.77, .82, .9) * (.86 + .2 * wD), snow_);
    #endif`;
  const ROUGH = `
    #if defined(LEAF) || defined(HILL)
      float pool_ = 0.;
    #else
    float pool_ = wet_ * smoothstep(.93, .99, up_) * smoothstep(.5, .72, wN * .75 + wD * .3) * step(vWP.y, .3);
    roughnessFactor = mix(roughnessFactor, .42 + .3 * wD, wet_ * smoothstep(-.2, .8, up_));
    #endif
    roughnessFactor = mix(roughnessFactor, .05, pool_);
    roughnessFactor = mix(roughnessFactor, .95, snow_);`;
  // 줄지어 걸린 연등 수백 개의 불빛. 미리 구한 바닥 밝기 지도를 면의 방향에 맞게 읽는다
  const POOL = `
    reflectedLight.indirectSpecular *= 1. - wet_ * (.55 - .3 * pool_);
    #ifdef LEAF
      vec3 pn_ = normalize(vWN);
    #else
      vec3 pn_ = normalize(vWN) * (gl_FrontFacing ? 1. : -1.);
    #endif
    vec3 pool3_ = texture2D(uPool, (vWP.xz + pn_.xz * 3.2) / 104. + .5).rgb;
    reflectedLight.indirectDiffuse += pool3_ * pool3_ * uPoolK * (.5 + .38 * pn_.y + .12 * abs(pn_.x)) * exp(-max(vWP.y - 6., 0.) * .2) * diffuseColor.rgb * RECIPROCAL_PI;`;

  /** 바깥에 놓이는 재질: 큰 얼룩으로 되풀이되는 무늬를 가리고, 비에 젖고 눈이 쌓인다 */
  function outdoor(mat, extra = {}) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, extra.uniforms || {});
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\n" + VARY + (extra.head || ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (extra.move || ""))
        .replace("#include <project_vertex>", "#include <project_vertex>\n" + WORLD);
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uTime, uSnow, uWet, uPoolK;\nuniform sampler2D uNoise, uPool;\n" + VARY + (extra.fragHead || ""))
        .replace("#include <color_fragment>", "#include <color_fragment>\n" + WEATHER + "\n" + (extra.color || ""))
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + ROUGH)
        .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n#ifdef LEAF\nnormal = normalize(vNormal); geometryNormal = normal;\n#endif")
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(mix(normal, geometryNormal, max(pool_, snow_ * .75)));")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + (extra.glow || ""))
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + POOL);
    };
    mat.customProgramCacheKey = () => "outdoor" + (extra.key || "");
    return mat;
  }

  /** 빛이 비치는 종이(연등, 창호지): 마주 보는 쪽이 밝고 가장자리는 어둡다 */
  function paper(mat, o = {}) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\n" + (o.head || ""))
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (o.move || ""))
        .replace("#include <uv_vertex>", "#include <uv_vertex>\n" + (o.uv || ""));
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;\n")
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
          float face_ = clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.);
          #ifdef USE_COLOR
            vec3 ink_ = vColor;
          #else
            vec3 ink_ = vec3(1.);
          #endif
          totalEmissiveRadiance *= mix(ink_ * ink_ * ${(o.rim || 0.5).toFixed(3)}, ink_ + ${(o.core || 0.25).toFixed(3)} * max(ink_.r, max(ink_.g, ink_.b)), pow(face_, ${(o.pow || 1.6).toFixed(2)}));`);
    };
    mat.customProgramCacheKey = () => "paper" + JSON.stringify(o);
    return mat;
  }

  /** 줄에 매달린 것이 바람에 흔들린다. len = 매단 점에서 아래로 늘어진 길이 */
  const sway = (top, amount) => `
    #ifdef USE_INSTANCING
      float ph_ = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
      float hang_ = ${top.toFixed(3)} - transformed.y;
      transformed.x += hang_ * ${amount.toFixed(4)} * (sin(uTime * 1.25 + ph_) + .5 * sin(uTime * 2.7 + ph_ * 1.9));
      transformed.z += hang_ * ${amount.toFixed(4)} * .8 * cos(uTime * 1.05 + ph_ * 1.3);
    #endif`;

  const MAT = {};
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ dithering: true }, o));
  const vec2 = (k) => new THREE.Vector2(k, k);

  /** 이름으로 꺼내 쓰는 재질. 색은 도형의 꼭짓점 색과 곱해진다 */
  const makeMat = {
    granite: () => outdoor(std({ ...tex("granite"), normalScale: vec2(0.8), roughness: 0.86, vertexColors: true })),
    block: () => outdoor(std({ ...tex("block"), normalScale: vec2(1), roughness: 0.9, vertexColors: true })),
    path: () => outdoor(std({ ...tex("path"), normalScale: vec2(0.9), roughness: 0.84, vertexColors: true })),
    tile: () => outdoor(std({ ...tex("tile"), normalScale: vec2(0.7), roughness: 0.62, metalness: 0.05, vertexColors: true, shadowSide: THREE.DoubleSide })),
    paint: () => outdoor(std({ ...tex("wood"), normalScale: vec2(0.55), roughness: 0.72, vertexColors: true })),
    plaster: () => outdoor(std({ ...tex("plaster"), normalScale: vec2(0.6), roughness: 0.94, vertexColors: true })),
    bark: () => outdoor(std({ ...tex("bark"), normalScale: vec2(1.2), roughness: 0.95, vertexColors: true })),
    lacquer: () => std({ ...tex("wood"), normalScale: vec2(0.4), roughness: 0.48, vertexColors: true }),
    wall: () => std({ ...tex("plaster"), normalScale: vec2(0.5), roughness: 0.92, vertexColors: true }),
    floor: () => std({ ...tex("floor"), normalScale: vec2(0.18), roughness: 0.42, vertexColors: true }),
    cloth: () => std({ roughness: 0.95, vertexColors: true, side: THREE.DoubleSide }),
    gold: () => std({ color: lin("#f2b64e"), metalness: 1, roughness: 0.3, vertexColors: true }),
    brass: () => std({ color: lin("#c99a4a"), metalness: 1, roughness: 0.34 }),
    iron: () => std({ color: lin("#2b2a2c"), metalness: 0.6, roughness: 0.6 })
  };
  const mat = (name) => MAT[name] || (MAT[name] = makeMat[name]());

  /* ---------- 도형을 한 덩어리로 모으는 도구 ---------- */

  const EPS = 1e-9;
  class Batch {
    constructor(material) {
      this.material = typeof material === "string" ? mat(material) : material;
      this.p = []; this.n = []; this.t = []; this.c = []; this.i = [];
      this.col = [1, 1, 1];
      this.m = null;
      this.rand = rng(7);
    }
    tint(hex, k = 1) { const c = lin(hex); this.col = [c.r * k, c.g * k, c.b * k]; return this; }
    /** 다음에 그릴 도형의 자리와 방향 */
    at(x, y, z, ry = 0, s = 1, rx = 0, rz = 0) {
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ"));
      this.m = new THREE.Matrix4().compose(V3(x, y, z), q, Array.isArray(s) ? V3(...s) : V3(s, s, s));
      this.nm = new THREE.Matrix3().getNormalMatrix(this.m);
      return this;
    }
    home() { this.m = null; return this; }
    v(x, y, z, nx, ny, nz, u, w) {
      if (this.m) {
        const e = this.m.elements, q = this.nm.elements;
        const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
        const A = q[0] * nx + q[3] * ny + q[6] * nz, B = q[1] * nx + q[4] * ny + q[7] * nz, C = q[2] * nx + q[5] * ny + q[8] * nz, l = 1 / (Math.hypot(A, B, C) || 1);
        this.p.push(X, Y, Z); this.n.push(A * l, B * l, C * l);
      } else {
        this.p.push(x, y, z); this.n.push(nx, ny, nz);
      }
      this.t.push(u, w);
      this.c.push(this.col[0], this.col[1], this.col[2]);
      return this.p.length / 3 - 1;
    }
    /** 평평한 다각형. 바깥쪽(n)을 향하도록 도는 방향을 맞춘다 */
    poly(pts, n, uv) {
      const [a, b, c] = pts, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const f = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
      const id = pts.map((q, k) => this.v(q[0], q[1], q[2], n[0], n[1], n[2], uv[k][0], uv[k][1]));
      for (let k = 1; k < id.length - 1; k++) f >= 0 ? this.i.push(id[0], id[k], id[k + 1]) : this.i.push(id[0], id[k + 1], id[k]);
    }
    /** 상자. s = 무늬 한 장이 덮는 길이, b = 모서리를 깎는 너비, skip = 그리지 않을 면 */
    box(x, y, z, w, h, d, o = {}) {
      const s = o.s || 2, b = o.b || 0, H = [w / 2, h / 2, d / 2], C = [x, y, z], ou = o.r ? this.rand() : 0, ov = o.r ? this.rand() : 0;
      const put = (n, pts) => {
        const ax = Math.abs(n[0]) >= Math.abs(n[1]) && Math.abs(n[0]) >= Math.abs(n[2]) ? 0 : Math.abs(n[1]) >= Math.abs(n[2]) ? 1 : 2;
        this.poly(pts.map((q) => [q[0] + x, q[1] + y, q[2] + z]), n, pts.map((q) => {
          const g = [q[0] + (o.r ? 0 : x), q[1] + (o.r ? 0 : y), q[2] + (o.r ? 0 : z)];
          const uv = ax === 0 ? [g[2], g[1]] : ax === 1 ? [g[0], g[2]] : [g[0], g[1]];
          return o.turn ? [uv[1] / s + ou, uv[0] / s + ov] : [uv[0] / s + ou, uv[1] / s + ov];
        }));
      };
      const names = ["x", "y", "z"], skip = o.skip || "";
      for (let a = 0; a < 3; a++) for (const g of [1, -1]) {
        if (skip.includes((g > 0 ? "+" : "-") + names[a])) continue;
        const u = (a + 1) % 3, v = (a + 2) % 3, n = [0, 0, 0];
        n[a] = g;
        put(n, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const q = [0, 0, 0]; q[a] = g * H[a]; q[u] = i * (H[u] - b); q[v] = j * (H[v] - b); return q; }));
      }
      if (!b) return this;
      const R = Math.SQRT1_2;
      for (let a = 0; a < 3; a++) {
        const u = (a + 1) % 3, v = (a + 2) % 3;
        for (const g of [1, -1]) for (const k of [1, -1]) {
          const n = [0, 0, 0];
          n[u] = g * R; n[v] = k * R;
          put(n, [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([i, j]) => { const q = [0, 0, 0]; q[a] = i * (H[a] - b); q[u] = g * (H[u] - (j ? b : 0)); q[v] = k * (H[v] - (j ? 0 : b)); return q; }));
        }
      }
      const T = 1 / Math.sqrt(3);
      for (const i of [1, -1]) for (const j of [1, -1]) for (const k of [1, -1]) {
        put([i * T, j * T, k * T], [[i * H[0], j * (H[1] - b), k * (H[2] - b)], [i * (H[0] - b), j * H[1], k * (H[2] - b)], [i * (H[0] - b), j * (H[1] - b), k * H[2]]]);
      }
      return this;
    }
    /** 둥근 모든 것: [반지름, 높이] 점을 이어 돌린다. flat이면 팔각기둥처럼 각이 진다 */
    lathe(x, z, prof, seg = 16, o = {}) {
      const s = o.s || 2, off = o.off || 0, arc = o.arc || Math.PI * 2;
      const seen = prof.slice(1).map((q, k) => { const a = q[0] - prof[k][0], b = q[1] - prof[k][1], l = Math.hypot(a, b) || EPS; return [b / l, -a / l, l]; });
      let run = 0;
      seen.forEach(([nr, ny, len], k) => {
        const mix = (q) => (q && q[0] * nr + q[1] * ny > 0.72 && !o.sharp ? [nr + q[0], ny + q[1]] : [nr, ny]);
        const e0 = mix(seen[k - 1]), e1 = mix(seen[k + 1]), A = prof[k], B = prof[k + 1];
        const ring = (a, ca, sa, cn, sn) => [[A, e0, run], [B, e1, run + len]].map(([q, e, t]) => {
          const l = 1 / (Math.hypot(e[0], e[1]) || 1);
          return this.v(x + q[0] * ca, q[1], z + q[0] * sa, e[0] * l * cn, e[1] * l, e[0] * l * sn, (a * Math.max(A[0], B[0], 0.3)) / s, t / s);
        });
        if (o.flat) {
          for (let j = 0; j < seg; j++) {
            const a0 = off + (arc * j) / seg, a1 = off + (arc * (j + 1)) / seg, am = (a0 + a1) / 2, cn = Math.cos(am), sn = Math.sin(am);
            const p = ring(a0, Math.cos(a0), Math.sin(a0), cn, sn), q = ring(a1, Math.cos(a1), Math.sin(a1), cn, sn);
            this.i.push(p[0], p[1], q[1], p[0], q[1], q[0]);
          }
        } else {
          let last = null;
          for (let j = 0; j <= seg; j++) {
            const a = off + (arc * j) / seg, c = Math.cos(a), n = Math.sin(a), cur = ring(a, c, n, c, n);
            if (last) this.i.push(last[0], last[1], cur[1], last[0], cur[1], cur[0]);
            last = cur;
          }
        }
        run += len;
      });
      return this;
    }
    cyl(x, y, z, r0, r1, h, seg = 12, o = {}) {
      const p = [[r0, y], [r1, y + h]];
      if (o.cap !== false) { p.push([0, y + h]); }
      return this.lathe(x, z, p, seg, o);
    }
    /** 점을 따라가는 관: 줄, 나무줄기, 가지 */
    tube(pts, rad, seg = 6, o = {}) {
      const s = o.s || 2, P = pts.map((q) => (q.isVector3 ? q : V3(q[0], q[1], q[2]))), r = typeof rad === "function" ? rad : Array.isArray(rad) ? (t, k) => rad[k] : () => rad;
      let ref = V3(1, 0, 0), run = 0, last = null;
      P.forEach((q, k) => {
        const t = P[Math.min(k + 1, P.length - 1)].clone().sub(P[Math.max(k - 1, 0)]).normalize();
        if (Math.abs(t.dot(ref)) > 0.95) ref = V3(0, 0, 1);
        const a = ref.clone().addScaledVector(t, -ref.dot(t)).normalize(), b = t.clone().cross(a);
        ref = a;
        if (k) run += q.distanceTo(P[k - 1]);
        const R = r(k / (P.length - 1), k), ring = [];
        if (o.color) o.color(this, k / (P.length - 1));
        for (let j = 0; j <= seg; j++) {
          const g = (j / seg) * Math.PI * 2, c = Math.cos(g), n = Math.sin(g), nx = a.x * c + b.x * n, ny = a.y * c + b.y * n, nz = a.z * c + b.z * n;
          ring.push(this.v(q.x + nx * R, q.y + ny * R, q.z + nz * R, nx, ny, nz, ((j / seg) * (o.wrap || 2)), run / s));
        }
        if (last) for (let j = 0; j < seg; j++) this.i.push(last[j], last[j + 1], ring[j + 1], last[j], ring[j + 1], ring[j]);
        last = ring;
      });
      return this;
    }
    /** 단면(sec: [옆, 위] 점들)을 점을 따라 밀어 낸다: 용마루, 난간, 추녀 */
    sweep(pts, sec, o = {}) {
      const s = o.s || 2, P = pts.map((q) => (q.isVector3 ? q : V3(q[0], q[1], q[2]))), up = V3(0, 1, 0), F = P.map((q, k) => {
        const t = P[Math.min(k + 1, P.length - 1)].clone().sub(P[Math.max(k - 1, 0)]).normalize(), r = t.clone().cross(up).normalize();
        return { q, r, u: r.clone().cross(t) };
      });
      const N = sec.length, end = o.open ? N - 1 : N, at = (f, c) => [f.q.x + f.r.x * c[0] + f.u.x * c[1], f.q.y + f.r.y * c[0] + f.u.y * c[1], f.q.z + f.r.z * c[0] + f.u.z * c[1]];
      let run = 0;
      for (let k = 0; k < P.length - 1; k++) {
        const len = P[k].distanceTo(P[k + 1]);
        let side = 0;
        for (let j = 0; j < end; j++) {
          const c = sec[j], d = sec[(j + 1) % N], w = Math.hypot(d[0] - c[0], d[1] - c[1]) || EPS, nr = (d[1] - c[1]) / w, nu = -(d[0] - c[0]) / w;
          const id = [[F[k], c, run, side], [F[k], d, run, side + w], [F[k + 1], d, run + len, side + w], [F[k + 1], c, run + len, side]].map(([f, e, a, b]) => {
            const g = at(f, e);
            return this.v(g[0], g[1], g[2], f.r.x * nr + f.u.x * nu, f.r.y * nr + f.u.y * nu, f.r.z * nr + f.u.z * nu, a / s, b / s);
          });
          this.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
          side += w;
        }
        run += len;
      }
      if (!o.open && o.cap !== false) for (const [f, g] of [[F[0], -1], [F[P.length - 1], 1]]) {
        const t = f.u.clone().cross(f.r).multiplyScalar(g);
        this.poly(sec.map((c) => at(f, c)), [t.x, t.y, t.z], sec.map((c) => [c[0] / s, c[1] / s]));
      }
      return this;
    }
    /** 휘어진 면: f(u, v) → [x, y, z] */
    grid(nu, nv, f, o = {}) {
      const P = [], s = o.s || 2, base = this.p.length / 3, flip = o.flip ? -1 : 1;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i / nu, j / nv));
      const g = (i, j) => P[clamp(j, 0, nv) * (nu + 1) + clamp(i, 0, nu)];
      const lenU = [0], lenV = [0], mj = Math.floor(nv / 2), mi = Math.floor(nu / 2), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      for (let i = 1; i <= nu; i++) lenU.push(lenU[i - 1] + dist(g(i, mj), g(i - 1, mj)));
      for (let j = 1; j <= nv; j++) lenV.push(lenV[j - 1] + dist(g(mi, j), g(mi, j - 1)));
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const a = g(i - 1, j), b = g(i + 1, j), c = g(i, j - 1), d = g(i, j + 1), q = g(i, j);
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2];
        const nx = (uy * vz - uz * vy) * flip, ny = (uz * vx - ux * vz) * flip, nz = (ux * vy - uy * vx) * flip, l = 1 / (Math.hypot(nx, ny, nz) || 1);
        if (o.color) o.color(this, i / nu, j / nv);
        const t = o.uv ? o.uv(i / nu, j / nv) : [lenU[i] / s, lenV[j] / s];
        this.v(q[0], q[1], q[2], nx * l, ny * l, nz * l, t[0], t[1]);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
        flip > 0 ? this.i.push(a, b, d, a, d, c) : this.i.push(a, d, b, a, c, d);
      }
      return this;
    }
    /** 이미 만든 도형을 더한다 */
    add(geo, keepColor) {
      const p = geo.attributes.position, n = geo.attributes.normal, t = geo.attributes.uv, c = keepColor && geo.attributes.color, base = this.p.length / 3, old = this.col;
      for (let k = 0; k < p.count; k++) {
        if (c) this.col = [c.getX(k), c.getY(k), c.getZ(k)];
        this.v(p.getX(k), p.getY(k), p.getZ(k), n.getX(k), n.getY(k), n.getZ(k), t ? t.getX(k) : 0, t ? t.getY(k) : 0);
      }
      this.col = old;
      if (geo.index) for (let k = 0; k < geo.index.count; k++) this.i.push(base + geo.index.getX(k));
      else for (let k = 0; k < p.count; k++) this.i.push(base + k);
      return this;
    }
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(this.t, 2));
      g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
      g.setIndex(this.i);
      return g;
    }
    mesh(parent, cast = true, receive = true) {
      if (!this.i.length) return null;
      const m = new THREE.Mesh(this.geometry(), this.material);
      m.castShadow = cast;
      m.receiveShadow = receive;
      m.matrixAutoUpdate = false;
      if (parent) parent.add(m);
      return m;
    }
  }

  /** 같은 도형을 여러 자리에 한 번에 그린다. list: [x, y, z, ry, s] 또는 Matrix4. dim이면 물에 비친 풍경에는 그리지 않는다 */
  function many(geo, material, list, o = {}) {
    const m = new THREE.InstancedMesh(geo, material, Math.max(1, list.length)), q = new THREE.Quaternion(), e = new THREE.Euler(), M = new THREE.Matrix4();
    m.count = list.length;
    list.forEach((it, k) => {
      if (it.isMatrix4) return m.setMatrixAt(k, it);
      const s = it[4] === undefined ? 1 : it[4];
      q.setFromEuler(e.set(it[5] || 0, it[3] || 0, it[6] || 0, "YXZ"));
      m.setMatrixAt(k, M.compose(V3(it[0], it[1], it[2]), q, Array.isArray(s) ? V3(...s) : V3(s, s, s)));
    });
    m.castShadow = Boolean(o.cast);
    m.receiveShadow = o.receive !== false;
    // 전체를 감싸는 공을 구해 두면, 화면 밖에 있을 때 통째로 건너뛴다
    const all = new THREE.Box3(), one = new THREE.Box3();
    geo.computeBoundingBox();
    for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, M); all.union(one.copy(geo.boundingBox).applyMatrix4(M)); }
    geo.boundingSphere = all.getBoundingSphere(new THREE.Sphere());
    geo.boundingSphere.radius += 0.6; // 바람에 흔들리는 만큼
    m.frustumCulled = true;
    if (o.dim) m.layers.set(1);
    if (o.parent) o.parent.add(m);
    return m;
  }

  /** 두 점 사이에 도형을 눕혀 놓는 행렬(+Z 방향으로 길이 1인 도형) */
  function between(a, b, w = 1, h = 1) {
    const d = b.clone().sub(a), l = d.length(), z = d.multiplyScalar(1 / l), x = V3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
    return new THREE.Matrix4().makeBasis(x.multiplyScalar(w), y.multiplyScalar(h), z.multiplyScalar(l)).setPosition(a);
  }

  /* ---------- 조각: 부피 함수로 불상, 석수, 사람을 빚는다 ---------- */

  const F = {
    ball: (x, y, z, r) => Math.sqrt(x * x + y * y + z * z) - r,
    /** 길쭉한 공(반지름이 축마다 다름) */
    egg(x, y, z, a, b, c) {
      const k0 = Math.sqrt((x * x) / (a * a) + (y * y) / (b * b) + (z * z) / (c * c));
      const k1 = Math.sqrt((x * x) / (a * a * a * a) + (y * y) / (b * b * b * b) + (z * z) / (c * c * c * c));
      return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
    },
    /** 두 점을 잇는 굵기가 변하는 막대 */
    rod(x, y, z, a, b, ra, rb) {
      const px = x - a[0], py = y - a[1], pz = z - a[2], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      const t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz));
      return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t);
    },
    box(x, y, z, a, b, c, r = 0) {
      const qx = Math.abs(x) - a + r, qy = Math.abs(y) - b + r, qz = Math.abs(z) - c + r;
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
    },
    /** 부드럽게 잇기, 부드럽게 파내기 */
    join: (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; },
    cut: (a, b, k) => { const h = Math.max(k - Math.abs(-b - a), 0) / k; return Math.max(a, -b) + h * h * k * 0.25; }
  };

  /**
   * 부피 함수(안쪽이 음수)를 매끈한 면으로 바꾼다.
   * color(x, y, z) → [r, g, b], extra(x, y, z) → 꼭짓점에 붙일 값, uv = 무늬 한 장의 길이
   */
  function sculpt(sdf, lo, hi, cell, o = {}) {
    const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
    const D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k), B = 6, reach = cell * B * 0.87 * 1.9;
    // 면에서 먼 덩어리는 한 번만 재고 건너뛴다
    for (let k0 = 0; k0 < nz; k0 += B) for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
      const far = sdf(lo[0] + (i0 + B / 2) * cell, lo[1] + (j0 + B / 2) * cell, lo[2] + (k0 + B / 2) * cell), skip = Math.abs(far) > reach;
      for (let k = k0; k < Math.min(nz, k0 + B); k++) for (let j = j0; j < Math.min(ny, j0 + B); j++) for (let i = i0; i < Math.min(nx, i0 + B); i++) {
        D[id(i, j, k)] = skip ? far : sdf(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
      }
    }
    const at = new Int32Array(nx * ny * nz).fill(-1), P = [], C = [];
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], d = new Float32Array(8);
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let mask = 0;
      for (let c = 0; c < 8; c++) { d[c] = D[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (d[c] < 0) mask |= 1 << c; }
      if (mask === 0 || mask === 255) continue;
      let x = 0, y = 0, z = 0, n = 0;
      for (const [a, b] of E) {
        if ((d[a] < 0) === (d[b] < 0)) continue;
        const t = d[a] / (d[a] - d[b]);
        x += lerp(a & 1, b & 1, t); y += lerp((a >> 1) & 1, (b >> 1) & 1, t); z += lerp(a >> 2, b >> 2, t); n++;
      }
      at[id(i, j, k)] = P.length / 3;
      P.push(lo[0] + (i + x / n) * cell, lo[1] + (j + y / n) * cell, lo[2] + (k + z / n) * cell);
    }
    const I = [], quad = (a, b, c, e, f) => (f ? I.push(a, b, c, a, c, e) : I.push(a, c, b, a, e, c));
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const s = D[id(i, j, k)] < 0;
      if (s !== D[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], s);
      if (s !== D[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], s);
      if (s !== D[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], s);
    }
    const N = new Float32Array(P.length), T = new Float32Array((P.length / 3) * 2), h = cell * (o.soft || 0.5), s = o.uv || 1;
    for (let k = 0, t = 0; k < P.length; k += 3, t += 2) {
      const x = P[k], y = P[k + 1], z = P[k + 2];
      const a = sdf(x + h, y - h, z - h), b = sdf(x - h, y - h, z + h), c = sdf(x - h, y + h, z - h), e = sdf(x + h, y + h, z + h);
      const n0 = a - b - c + e, n1 = -a - b + c + e, n2 = -a + b - c + e, l = 1 / (Math.hypot(n0, n1, n2) || 1);
      N[k] = n0 * l; N[k + 1] = n1 * l; N[k + 2] = n2 * l;
      const ax = Math.abs(n0), ay = Math.abs(n1), az = Math.abs(n2);
      if (ay > ax && ay > az) { T[t] = x / s; T[t + 1] = z / s; } else if (ax > az) { T[t] = z / s; T[t + 1] = y / s; } else { T[t] = x / s; T[t + 1] = y / s; }
      if (o.color) { const q = o.color(x, y, z, N[k], N[k + 1], N[k + 2]); C.push(q[0], q[1], q[2]); } else C.push(1, 1, 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(T, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(I);
    return g;
  }

  /* ---------- 현판 붓글씨: Yuji Boku 글꼴(SIL Open Font License 1.1)의 획을 옮긴 것 ---------- */
  const GLYPH = {
    "大": "M122 108Q123 110 122 111Q121 113 120 115Q120 115 120 115Q114 118 108 117Q102 117 96 114Q90 111 86 107Q81 96 75 85Q69 74 63 64Q62 64 62 65Q61 65 61 66Q58 76 54 85Q51 93 45 100Q41 106 35 111Q29 115 21 119Q21 118 20 118Q19 118 18 119Q18 119 17 119Q16 119 15 119Q15 118 16 118Q17 118 17 118Q18 118 18 118Q16 117 15 117Q14 118 14 118Q13 118 12 118Q11 118 9 116Q10 116 11 115Q12 115 12 115Q17 112 22 109Q26 105 31 101Q35 98 38 93Q38 93 38 92Q38 91 38 91Q39 89 40 89Q41 88 42 87Q42 86 42 85Q42 84 43 83Q44 81 46 80Q47 78 48 75Q48 75 47 75Q47 75 47 74Q47 73 48 72Q50 70 50 69Q51 66 52 63Q52 59 53 57Q47 57 41 58Q34 59 29 61Q23 59 20 55Q17 51 15 45Q17 44 20 45Q22 46 24 47Q25 48 25 48Q30 48 35 48Q40 47 45 47Q47 47 50 46Q52 46 54 46Q54 44 54 43Q54 41 54 39Q54 37 54 35Q54 33 54 30Q54 30 54 29Q54 29 54 28Q54 27 54 27Q54 25 53 23Q52 22 51 20Q50 18 48 16Q47 13 48 10Q52 10 56 13Q60 15 63 18Q64 19 64 19Q65 20 66 20Q66 22 66 23Q66 25 66 26Q66 30 66 35Q66 39 65 44Q69 45 73 44Q77 44 80 44Q82 44 84 43Q86 43 87 43Q88 42 88 42Q89 41 89 40Q93 40 97 41Q101 42 105 44Q108 46 110 49Q110 50 110 51Q110 51 110 52Q109 52 109 52Q101 52 92 53Q84 54 75 55Q73 55 72 55Q70 55 68 55Q73 63 79 70Q85 78 93 84Q101 91 110 95L110 97Q113 98 116 102Q119 105 122 108Z",
    "雄": "M122 49Q120 50 116 50Q112 51 108 51Q104 51 100 52Q100 53 101 54Q102 55 102 57Q101 57 101 59Q101 60 101 61Q101 62 101 62Q101 63 101 63Q107 62 112 64Q116 66 119 69Q117 71 113 71Q110 71 107 71Q105 71 104 71Q103 72 102 72Q101 73 101 75Q100 78 100 80Q100 81 100 82Q100 83 100 83Q100 83 102 83Q103 83 104 83Q106 83 108 83Q111 84 114 86Q117 87 119 89Q116 90 114 90Q112 91 109 91Q107 91 105 91Q103 91 101 92Q100 93 100 95Q100 97 100 99Q100 101 100 103Q100 104 100 105Q102 106 103 105Q104 105 104 104Q105 104 105 103Q105 103 106 103Q109 104 112 105Q115 106 118 107Q121 109 122 112Q122 113 122 113Q122 113 121 113Q120 113 120 114Q109 113 97 113Q86 113 76 115Q75 119 75 120Q74 122 71 122Q66 116 65 108Q66 108 66 108Q67 108 67 107Q67 102 67 97Q68 92 68 88Q68 81 68 74Q68 67 68 58Q67 58 67 59Q66 60 65 61Q64 61 63 60Q62 60 61 60Q61 59 60 59Q59 59 58 59Q60 56 62 52Q64 48 65 44Q65 44 63 45Q62 46 62 47Q57 47 53 48Q48 49 44 50Q39 58 36 66Q33 74 29 82Q28 82 27 82Q26 84 25 86Q24 88 22 89Q21 91 19 94Q17 96 15 99Q13 102 10 103Q8 105 6 105Q3 104 1 101Q2 101 3 101Q4 101 5 100Q14 90 20 78Q26 66 31 52Q28 51 25 53Q22 54 20 56Q19 56 19 57Q16 56 14 54Q13 52 11 50Q9 48 7 47Q7 46 7 45Q7 45 7 44Q8 44 8 43Q8 43 8 42Q12 44 17 44Q21 44 26 43Q28 42 30 42Q32 42 34 42Q35 39 37 35Q38 30 38 26Q36 24 34 22Q32 20 31 17Q32 16 35 16Q38 16 40 17Q41 18 44 19Q46 21 48 23Q50 24 50 26Q50 28 50 31Q49 33 48 35Q48 36 48 37Q47 38 47 39Q52 39 57 39Q62 40 66 42Q69 38 70 33Q72 27 74 22Q73 20 72 18Q70 16 69 13Q69 12 70 12Q71 11 71 10Q72 10 72 11Q73 11 73 11Q73 12 74 12Q75 13 75 12Q78 13 81 15Q84 16 86 19Q86 23 84 28Q82 33 79 37Q77 41 75 46Q75 46 76 46Q79 46 84 46Q88 45 91 44Q93 40 94 36Q94 32 95 29Q94 27 92 25Q91 22 90 20Q93 19 96 19Q99 20 102 22Q104 23 106 25Q104 29 103 34Q103 40 101 44Q105 43 109 43Q113 44 117 45Q121 46 122 49ZM63 90Q63 96 60 100Q59 100 59 100Q58 100 58 100Q58 101 57 101Q56 101 56 100Q56 99 55 98Q48 100 41 102Q34 103 27 105Q25 103 22 100Q20 97 19 95Q19 95 19 94Q20 94 20 94Q20 94 21 94Q21 94 21 93Q22 93 23 94Q24 94 25 94Q26 95 27 95Q28 95 30 95Q35 88 38 80Q42 72 45 65Q45 63 44 62Q43 60 42 58Q46 56 50 57Q54 59 56 62Q54 68 51 74Q49 79 46 84Q43 89 39 92Q40 93 43 93Q45 92 48 92Q49 91 50 91Q51 91 52 91Q53 89 54 86Q54 83 54 81Q54 79 54 78Q54 76 54 75Q58 78 61 82Q64 86 63 90ZM91 105Q91 102 91 100Q91 98 91 95Q91 94 91 93Q91 93 91 92Q87 92 84 92Q81 93 78 93Q78 93 77 94Q76 94 75 94Q75 94 76 94Q76 95 76 95Q76 98 76 101Q76 103 77 106Q77 106 77 107Q78 106 81 106Q83 106 85 106Q87 106 89 106Q90 106 91 105ZM90 52Q87 52 83 53Q80 53 77 54Q76 56 76 58Q76 61 76 63Q76 64 76 64Q76 65 76 65Q78 66 80 65Q82 65 84 65Q86 65 88 65Q89 65 90 65ZM91 84Q91 83 91 82Q91 80 91 78Q91 75 91 73Q89 73 87 73Q84 73 82 73Q80 73 79 74Q78 74 76 74Q76 77 76 80Q76 83 76 85Q80 84 84 84Q87 85 91 84Z",
    "殿": "M125 112Q125 115 121 116Q118 118 114 118Q110 118 106 116Q102 114 100 109Q100 109 100 110Q100 110 100 110Q97 107 95 104Q94 101 91 98Q89 102 86 106Q83 109 79 113Q76 116 71 117Q68 118 65 119Q62 119 59 118Q59 117 60 117Q60 116 61 116Q58 114 56 111Q54 109 53 105Q52 102 50 99Q49 96 46 94Q42 94 39 95Q35 95 30 96Q31 96 31 97Q32 97 33 98Q34 99 36 100Q37 101 37 103Q36 104 35 105Q34 107 32 108Q30 110 29 111Q25 114 23 116Q21 118 18 119Q17 119 16 118Q15 118 14 117Q17 113 20 109Q24 105 26 102Q25 98 23 96Q21 94 19 92Q16 100 12 107Q8 115 3 119Q2 119 2 118Q2 118 2 117Q2 117 2 117Q2 117 1 117Q0 118 0 118Q0 117 1 116Q2 115 3 115Q3 115 3 115Q3 114 2 114Q2 113 3 114Q3 114 3 114V112Q5 110 6 108Q7 107 7 103Q12 96 14 88Q17 79 19 69Q21 62 21 57Q21 52 18 48Q19 48 20 48Q21 48 21 48Q22 47 22 45Q22 44 22 42Q22 37 20 32Q17 28 14 25Q14 24 15 24Q16 24 17 23Q17 23 16 22Q16 22 16 20Q17 20 18 21Q20 21 21 22Q23 22 25 23Q27 23 29 22Q29 23 30 23Q30 23 31 24Q36 23 44 22Q51 22 58 21Q59 21 59 20Q60 19 61 19Q64 20 67 21Q70 22 72 25Q74 27 74 30Q72 31 70 34Q69 36 68 39Q68 42 67 46Q67 49 66 52Q65 52 65 52Q64 52 63 52Q62 52 61 52Q60 53 59 54Q60 55 60 57Q60 59 60 61Q60 61 60 62Q60 63 60 64Q61 65 62 65Q63 65 65 66Q66 67 67 68Q66 70 65 70Q64 71 62 71Q61 71 59 72Q59 75 58 78Q58 82 57 85Q60 85 63 85Q66 86 68 87Q70 88 70 91Q68 92 65 92Q61 92 58 93Q54 93 51 94Q55 96 58 99Q62 102 64 105Q66 108 67 112Q72 110 75 106Q78 102 81 98Q83 93 86 89Q83 83 79 77Q75 72 72 66Q72 66 73 67Q73 67 74 67Q73 65 70 65Q70 63 69 62Q68 61 67 59Q71 58 74 58Q78 58 81 58Q85 58 89 58Q93 58 97 57Q98 57 98 56Q98 55 99 55Q101 54 103 55Q105 56 106 56Q107 57 107 57Q108 57 108 57Q111 59 113 59Q115 59 116 61Q116 62 115 62Q115 63 114 63Q114 63 114 64Q115 65 114 66Q111 66 109 67Q107 68 105 70Q103 73 101 78Q99 83 98 87Q100 90 103 92Q107 94 111 96Q115 98 118 100Q121 102 123 105Q126 108 125 112ZM124 53Q118 55 112 54Q106 54 100 53Q98 50 97 46Q96 42 96 37Q96 32 96 28Q96 27 96 26Q94 26 91 26Q88 27 86 28Q86 28 86 28Q85 34 84 40Q83 46 80 50Q79 52 76 53Q74 55 71 55Q73 52 74 48Q75 44 76 39Q77 35 78 31Q77 29 75 26Q74 24 72 22Q77 20 83 20Q89 20 96 19Q98 17 100 17Q102 17 104 17Q107 18 111 20Q114 22 116 23Q117 24 117 25Q116 26 116 26Q113 28 111 27Q108 27 106 29Q106 31 106 33Q106 34 105 36Q105 39 105 42Q105 44 107 47Q110 45 113 46Q117 46 120 47Q122 49 124 53ZM58 30Q52 29 45 30Q39 31 33 33Q33 33 32 33Q32 33 31 33Q31 36 31 40Q31 45 30 49Q32 49 35 48Q38 48 41 47Q46 47 50 46Q54 46 57 46Q58 42 58 39Q58 35 58 30ZM95 64Q90 64 86 65Q81 66 77 67Q80 71 83 74Q87 77 90 80Q93 76 93 71Q94 67 95 64ZM50 72Q47 73 45 73Q42 73 40 75Q40 78 39 81Q39 83 39 87Q40 87 42 87Q43 86 44 86Q46 86 47 86Q48 86 49 86Q49 84 49 83Q50 82 50 81Q50 78 50 76Q51 74 50 72ZM51 54Q47 54 43 55Q40 55 37 56Q38 57 39 59Q40 60 41 62Q40 62 39 63Q39 65 39 66Q42 66 45 66Q47 66 49 65Q50 65 50 65Q51 62 51 59Q51 56 51 54ZM32 88Q32 86 32 85Q32 83 32 81Q32 80 32 78Q32 76 31 75H25Q24 79 23 82Q21 85 20 89Q22 89 26 89Q29 88 32 88ZM32 68Q32 67 32 66Q32 66 32 65Q32 63 31 61Q31 59 31 57Q29 57 29 58Q29 59 28 60Q28 62 28 64Q28 66 27 68Z",
    "月": "M108 25Q108 26 106 27Q105 29 103 30Q101 30 99 31Q97 32 96 33Q94 39 93 45Q93 51 93 56Q93 67 94 78Q95 89 96 99Q96 105 95 112Q95 119 90 124Q84 124 78 122Q72 119 67 116L62 115Q63 115 64 115Q64 115 64 115Q63 114 62 113Q60 113 59 113Q57 112 56 110Q56 110 57 110Q57 110 58 109Q58 109 58 109Q58 109 56 109Q55 109 54 108Q56 108 59 108Q63 108 67 108Q71 108 74 108Q77 109 79 109Q81 108 81 106Q81 105 82 103Q82 101 83 100Q83 94 83 86Q83 79 82 71Q82 69 82 68Q82 66 82 64Q82 59 82 54Q82 49 82 44Q82 39 82 34Q82 29 82 24Q82 22 80 23Q72 23 63 24Q54 24 44 26Q44 27 44 29Q44 31 45 33Q45 36 46 39Q46 42 46 44Q49 45 52 44Q55 44 58 43Q63 42 67 42Q71 42 74 43Q78 45 80 49Q71 50 63 50Q55 51 46 52Q45 57 45 60Q45 64 44 68Q50 69 56 68Q62 67 68 66Q72 67 76 69Q80 70 81 74Q72 75 62 76Q52 76 43 78Q40 86 39 93Q37 100 35 106Q34 113 30 119Q29 119 28 119Q27 119 26 120Q27 119 27 119Q27 118 26 118Q26 119 26 118Q25 118 25 119Q26 120 25 120Q25 119 24 120Q24 120 23 120Q23 121 23 121Q22 121 22 120Q23 120 22 120Q22 120 21 120Q20 120 20 121Q23 111 26 102Q29 93 32 85Q31 84 31 82Q32 81 32 79Q33 77 33 75Q33 72 32 71Q34 68 34 65Q34 63 34 59Q34 57 34 54Q34 52 34 49Q34 47 32 47Q32 46 33 46Q34 45 34 45Q35 40 33 36Q31 33 28 30Q25 28 24 25Q22 23 23 20Q24 21 26 21Q28 21 29 22Q32 20 36 19Q40 18 44 18Q46 18 47 18Q48 18 49 18Q59 17 68 17Q78 17 85 15Q86 15 86 15Q86 14 85 14Q87 14 90 14Q93 15 95 16Q98 16 100 17Q101 18 102 18Q104 18 105 19Q106 19 106 20Q107 22 108 23Q108 25 108 25Z",
    "燈": "M127 72Q125 74 122 74Q120 75 118 75Q114 75 110 74Q106 72 104 71Q103 71 103 72Q104 73 103 73Q101 74 99 76Q98 79 97 82Q96 85 96 88Q96 88 96 88Q98 89 99 91Q101 93 100 96Q97 98 95 101Q93 105 92 108Q93 109 94 109Q96 109 97 108Q99 107 99 106Q105 105 111 107Q118 109 121 114Q120 119 113 118Q112 118 110 117Q109 117 107 117Q100 116 91 116Q82 115 74 116Q70 117 65 118Q60 119 55 120Q54 122 52 122Q50 122 48 122Q46 121 44 119Q42 117 40 115Q38 113 37 111Q37 111 37 110Q37 110 37 109Q37 109 38 109Q43 110 46 110Q50 111 53 110Q57 110 62 109Q62 108 60 107Q58 105 57 104Q58 102 57 99Q56 97 55 95Q54 94 54 93Q54 92 54 91Q54 91 55 91Q56 92 56 91Q57 88 57 84Q56 79 55 76Q55 74 55 73Q54 72 54 72Q52 72 51 74Q49 75 48 77Q47 78 45 78Q44 78 43 78Q42 77 41 76Q41 76 40 75Q40 75 39 75Q44 70 48 65Q52 60 57 53Q56 53 56 51Q56 50 56 50Q56 49 57 49Q57 50 58 49Q56 46 53 43Q51 40 49 36Q52 36 55 37Q58 39 60 41Q61 41 61 41Q63 39 65 35Q66 31 68 28Q66 26 64 27Q62 27 60 29Q57 31 56 32Q55 32 52 31Q50 30 49 29Q47 27 47 26Q46 25 45 24Q44 23 43 21Q45 20 47 20Q50 20 53 20Q55 20 56 20Q57 20 58 20Q60 20 63 19Q66 18 67 16Q71 16 75 17Q79 19 83 21Q82 23 82 25Q83 27 85 29Q86 30 88 31Q91 29 94 27Q97 25 98 23Q97 22 96 20Q94 19 94 17Q96 17 99 17Q102 17 105 18Q108 19 109 21Q111 22 111 24Q111 26 109 28Q108 28 106 29Q104 30 102 31Q99 33 97 34Q96 35 93 36Q94 38 96 39Q98 41 100 41Q104 41 107 37Q106 36 106 34Q105 33 105 32Q106 32 108 32Q111 33 114 34Q117 35 119 37Q120 38 120 40Q120 42 117 43Q115 44 111 45Q108 45 106 46Q109 49 112 52Q116 54 119 56Q122 59 124 62Q126 64 126 67Q127 69 127 72ZM47 93Q48 96 48 98Q47 100 46 103Q43 101 40 98Q38 95 37 91Q35 87 33 82Q32 78 30 74Q29 82 26 89Q23 97 18 103Q16 106 14 108Q13 110 10 111Q9 110 7 111Q6 111 5 111Q4 111 4 110Q4 110 4 110Q4 110 3 110Q2 110 1 110Q1 110 1 110Q1 108 2 108Q3 107 4 106Q4 106 4 105Q5 105 5 105Q6 105 6 105Q6 104 6 104Q9 103 10 100Q12 97 15 95Q15 92 15 91Q16 90 18 89Q18 88 18 88Q17 88 17 87Q18 86 18 86Q19 86 19 85Q19 80 21 75Q23 69 23 64Q24 57 23 50Q23 43 21 36Q20 30 18 25Q16 19 16 14Q21 14 23 16Q26 18 28 21Q30 24 32 26Q32 28 32 30Q32 31 32 33Q32 35 32 37Q32 39 32 41Q33 45 32 49Q32 54 31 58Q31 61 31 63Q30 66 31 68Q34 70 37 74Q40 79 43 84Q45 89 47 93ZM98 62Q95 57 92 51Q89 45 86 40Q83 34 78 30Q75 35 72 40Q69 45 67 50Q71 50 75 49Q78 48 79 47Q82 48 84 49Q87 49 89 50Q92 51 93 54Q91 54 90 54Q88 54 86 55Q81 56 75 56Q69 57 64 57Q63 58 62 60Q60 62 59 63Q63 64 68 64Q72 64 77 63Q81 63 84 60Q85 61 85 61Q85 61 86 61Q86 60 87 60Q88 60 89 61Q90 61 92 61Q94 62 95 62Q97 62 98 62ZM86 89Q86 87 86 86Q86 84 86 82Q87 79 86 76Q86 72 85 70Q80 69 75 70Q69 71 65 72Q64 76 65 79Q65 83 65 86Q65 87 65 87Q66 88 66 89Q68 89 70 89Q73 89 76 89Q79 88 81 88Q84 88 86 89ZM52 51Q49 52 47 55Q45 58 42 62Q40 65 36 66Q36 65 35 64Q34 64 33 62Q36 57 38 51Q40 45 37 38Q41 38 44 39Q47 40 50 43Q52 46 52 51ZM88 95Q85 95 81 95Q78 95 75 96Q72 96 70 97Q67 97 65 97Q65 99 66 102Q68 105 68 109Q69 109 70 109Q71 109 72 109Q74 109 76 109Q79 109 82 109Q84 107 86 103Q87 99 88 95ZM19 67Q17 67 15 65Q13 63 11 61Q10 60 10 60Q10 60 9 59Q9 54 8 50Q7 46 5 43Q9 43 12 45Q15 47 18 50Q20 54 21 58Q21 62 19 67Z",
    "齋": "M111 31Q110 32 108 32Q107 32 106 32Q105 32 104 32Q103 32 102 33Q98 31 93 30Q88 30 83 30Q81 30 80 31Q79 31 77 31Q77 31 77 32Q78 32 78 33Q78 33 78 33Q78 34 78 34Q77 37 74 40Q72 42 70 45Q67 48 66 50Q68 54 68 59Q68 64 67 68Q67 69 67 69Q67 70 67 70Q70 70 74 70Q77 70 80 71Q82 71 83 72Q84 73 86 75Q79 76 70 77Q61 77 53 77Q50 77 48 77Q46 76 44 74Q46 73 49 72Q52 72 56 72Q60 72 63 71Q62 69 61 68Q59 66 58 65Q59 62 59 58Q60 54 59 50Q56 48 54 46Q51 43 50 39Q48 36 46 34Q40 34 35 35Q31 36 26 38Q22 37 20 35Q18 33 15 30Q15 30 15 30Q15 29 15 29Q15 28 15 28Q27 28 38 28Q48 27 60 25Q61 24 61 23Q61 21 61 20Q58 19 56 17Q54 15 52 15Q51 14 51 13Q52 13 52 12Q53 12 53 12Q58 11 62 11Q66 10 70 14Q71 16 70 17Q70 19 69 20Q68 21 68 22Q67 23 67 25Q69 24 72 24Q75 24 77 24Q82 24 87 24Q91 24 94 23Q97 23 101 23Q106 24 108 26Q110 27 111 28Q111 30 111 31ZM97 73Q95 77 95 82Q95 86 96 90Q95 95 95 98Q96 102 96 105Q96 107 96 108Q96 109 96 110Q95 112 95 115Q95 119 93 121Q93 122 91 123Q90 123 87 122Q86 118 86 114Q86 110 87 105Q87 101 87 97Q87 93 87 89Q82 87 77 88Q73 88 68 89Q65 89 63 89Q60 90 58 90Q54 90 51 89Q48 88 46 87Q47 85 48 85Q50 85 52 85Q53 85 54 85Q55 85 56 84Q58 84 60 84Q62 84 64 83Q67 83 71 82Q74 82 77 82Q80 82 82 82Q84 83 86 84Q86 82 86 78Q86 75 86 72Q85 70 84 70Q83 69 83 68Q83 68 83 68Q84 67 84 67Q85 67 85 67Q88 67 92 69Q95 70 97 73ZM117 74Q117 77 113 77Q112 77 110 77Q108 77 106 76Q103 75 101 73Q99 72 97 71Q96 67 94 65Q92 62 90 59Q87 61 84 62Q81 64 79 67Q76 66 74 66Q71 65 70 62Q72 62 73 62Q74 61 74 61Q75 56 74 53Q73 50 70 46Q74 46 78 43Q81 40 82 36Q85 35 88 36Q90 38 91 39Q91 41 89 42Q88 42 86 43Q85 44 84 46Q87 48 89 50Q92 52 95 54Q97 56 99 58Q100 59 101 60Q102 60 103 61Q105 62 107 63Q109 65 112 66Q114 67 115 69Q117 71 117 74ZM56 52Q54 55 53 59Q52 62 51 65Q49 68 46 69Q46 68 44 68Q42 68 40 67L41 66Q41 66 40 66Q40 66 39 65Q38 65 36 64Q35 63 36 61Q36 61 38 61Q41 61 42 60Q44 60 45 58Q46 56 46 54Q46 52 44 51Q43 49 39 50Q39 50 39 50Q39 51 39 51Q40 52 40 53Q35 62 28 71Q22 79 13 84Q13 84 12 84Q12 84 11 84Q10 84 10 84Q9 84 8 84Q16 78 22 69Q28 61 33 52Q31 53 28 52Q26 52 24 51Q22 50 22 47Q25 46 29 46Q33 45 36 44Q39 43 41 42Q44 43 47 43Q51 44 53 46Q52 47 53 48Q53 49 54 50Q55 50 55 51Q56 52 56 52ZM45 77Q45 79 45 81Q45 83 45 85Q45 87 45 88Q45 90 44 91Q44 97 42 103Q40 108 39 113Q37 114 36 115Q34 116 34 118Q33 119 31 119Q30 119 29 120Q29 118 29 117Q30 116 31 115Q34 107 36 98Q37 88 38 79Q37 79 37 79Q36 79 36 79Q35 79 35 79Q35 79 34 79Q34 78 33 77Q33 76 33 75Q33 75 33 74Q33 74 33 73Q35 71 37 72Q39 72 41 73Q42 73 42 73Q43 73 43 73Q43 74 44 75Q44 75 44 76Q45 76 45 77ZM66 96Q67 97 67 100Q68 102 68 105Q68 108 67 111Q67 113 65 115Q62 115 61 112Q60 109 60 106Q60 102 60 97Q61 93 61 90Q63 91 64 92Q65 94 66 96ZM70 32Q70 32 69 32Q69 31 68 31Q65 31 60 31Q54 32 49 33Q52 35 56 38Q60 41 63 43Q65 41 67 38Q69 36 70 32ZM54 100Q54 103 53 106Q52 109 50 111Q47 112 46 109Q44 107 44 104Q46 102 48 99Q49 95 51 93Q52 94 53 96Q54 98 54 100ZM84 108Q82 109 81 109Q79 109 78 108Q76 106 75 103Q74 100 74 99Q72 98 72 96Q71 94 71 93Q72 92 72 92Q73 93 74 93Q74 93 75 94Q76 94 77 94Q77 95 77 95Q76 95 76 95Q79 96 80 98Q82 101 83 103Q84 106 84 108ZM86 54Q85 53 84 51Q83 48 82 48Q81 49 81 51Q81 53 81 54Q81 55 81 55Q81 56 81 56Q83 56 84 55Q85 54 86 54Z",
    "梵": "M118 117Q118 118 118 119Q118 119 117 120Q117 120 117 121Q116 121 116 121Q114 121 113 122Q112 123 111 124Q104 124 98 122Q91 120 87 117Q81 113 78 108Q74 103 73 98Q69 99 65 98Q62 97 59 95Q58 94 57 94Q55 93 54 93Q54 89 52 87Q51 95 48 102Q45 110 39 115Q34 121 27 124Q26 124 25 123Q23 123 23 123Q31 115 37 104Q42 93 42 79Q39 79 37 76Q35 74 34 71Q34 71 35 71Q35 70 36 70Q37 70 37 71Q42 68 50 67Q58 65 66 65Q75 64 82 64Q82 62 81 60Q79 59 79 56Q79 56 80 55Q80 54 80 54Q81 53 81 52Q81 51 80 50Q76 52 72 54Q69 57 66 59Q62 62 57 63Q57 61 56 61Q55 60 54 60Q53 60 53 60Q59 56 66 52Q72 47 77 41Q73 41 71 40Q68 39 67 38Q66 37 64 36Q63 36 62 35Q62 35 62 34Q62 34 62 34Q63 33 63 33Q63 33 62 32Q64 32 65 32Q67 32 69 32Q72 32 75 32Q78 33 80 31Q81 29 81 27Q82 25 81 23Q80 19 78 16Q76 13 75 10Q78 9 80 9Q83 10 86 11Q88 13 91 15Q92 15 92 16Q93 17 94 17Q93 19 93 22Q92 25 91 27Q91 30 91 30Q94 27 99 28Q103 29 108 31Q108 32 108 32Q109 33 108 34Q107 35 105 36Q102 36 99 37Q96 37 94 38Q92 38 91 41Q95 43 100 46Q105 49 109 52Q114 55 115 58Q115 59 115 60Q115 61 115 61Q109 61 105 58Q101 56 97 53Q96 51 94 50Q93 49 91 48Q90 52 90 56Q90 60 89 63Q91 65 94 65Q98 65 100 66Q101 67 101 67Q101 68 100 68Q97 70 93 71Q89 73 86 75Q84 77 83 79Q81 82 81 85Q80 89 82 94Q83 99 85 103Q86 104 87 106Q88 107 90 109Q92 110 93 110Q95 111 96 110Q98 110 99 109Q100 109 100 109Q101 108 102 108Q102 107 102 104Q102 101 101 98Q101 95 101 93Q101 90 101 90Q102 92 103 94Q104 95 105 97Q108 99 110 102Q113 105 115 109Q116 113 118 117ZM62 37Q59 38 55 39Q51 40 49 42Q52 44 55 47Q57 50 59 53Q57 54 55 54Q53 54 50 52Q48 51 47 50Q46 52 46 54Q46 56 46 58Q46 59 46 60Q46 61 46 62Q46 64 45 66Q44 68 42 68Q40 68 39 67Q38 66 37 65Q36 62 36 59Q37 56 37 54Q37 54 37 53Q33 55 30 57Q27 60 24 62Q22 65 18 66Q15 68 11 69Q10 68 10 67Q9 66 7 65Q9 63 12 62Q15 60 18 59Q21 56 24 52Q27 48 31 45Q31 44 30 44Q30 44 29 45Q28 45 28 45Q27 46 26 46Q24 45 21 44Q19 42 18 40Q16 38 15 36Q17 35 19 35Q21 35 24 35Q28 36 32 36Q35 35 38 33Q37 30 37 27Q37 24 36 22Q34 21 33 18Q32 15 31 13Q31 12 32 12Q33 11 33 11Q35 12 37 12Q39 12 40 13Q46 15 47 19Q49 22 47 29Q47 29 48 29Q48 29 49 29Q50 29 51 29Q52 29 54 29Q54 30 55 31Q57 31 59 32Q61 32 62 34Q61 34 62 35Q62 36 62 36Q62 37 62 37ZM74 70Q68 71 62 72Q57 72 52 74Q52 75 52 76Q52 78 51 78Q51 80 51 81Q51 82 52 83Q57 83 60 84Q64 85 66 87Q67 88 69 90Q70 91 71 93Q72 94 72 94Q71 88 72 82Q73 76 74 70Z",
    "鐘": "M125 52Q124 55 122 55Q120 55 118 55Q117 55 116 55Q114 55 111 55Q108 55 105 55Q97 55 89 56Q81 56 73 57Q71 57 69 58Q67 59 65 59Q61 60 58 57Q55 55 53 53Q52 54 50 54Q48 55 46 55Q43 55 42 56Q42 57 42 59Q43 60 43 61Q43 62 42 64Q42 65 42 67Q43 66 47 67Q50 67 53 68Q56 70 57 72Q55 73 52 74Q50 74 47 74Q44 74 42 75Q41 79 41 82Q41 86 41 90Q41 93 41 96Q40 99 40 102Q40 103 41 103Q41 103 40 104Q40 104 40 104Q39 105 39 105Q39 105 39 106Q43 105 47 106Q52 106 56 108Q55 110 55 111Q55 112 54 112L49 112Q46 114 42 114Q38 114 35 115Q34 116 33 116Q32 117 31 117Q29 119 27 119Q25 120 23 120Q20 119 18 118Q16 116 15 114Q13 112 10 110Q10 110 10 109Q11 109 11 108Q13 108 16 109Q19 110 21 111Q24 110 27 109Q30 108 34 108Q33 100 33 92Q33 84 33 77Q26 79 22 78Q17 78 14 73Q18 71 23 71Q28 71 32 70Q33 68 32 66Q32 64 32 63Q31 62 31 61Q31 60 31 59Q29 58 26 56Q23 54 21 52Q18 54 17 56Q15 58 13 60Q11 62 7 64Q5 65 3 64Q1 63 0 60Q2 60 3 59Q3 59 4 58Q4 57 6 57Q5 56 6 55Q7 54 9 54Q10 53 11 52Q12 52 12 51L10 51Q13 48 15 46Q16 45 18 43Q19 41 21 37Q22 37 22 38Q22 38 23 38Q22 36 24 34Q25 33 27 30Q28 30 28 29Q29 28 30 28Q31 26 32 23Q33 21 32 19Q31 19 31 18Q30 18 30 17Q29 17 28 15Q27 14 28 13Q34 12 38 13Q43 15 47 18Q50 21 53 25Q56 30 58 34Q55 34 52 33Q49 31 46 30Q44 28 42 25Q40 28 37 31Q34 34 32 38Q30 41 28 44Q25 47 23 50Q28 50 33 49Q38 49 42 46Q46 46 48 48Q51 50 54 51Q54 51 54 52Q53 52 53 52Q58 51 61 50Q65 50 71 50Q70 48 69 44Q69 39 68 36Q65 36 62 35Q60 33 58 31Q58 31 58 31Q57 30 57 30Q57 29 57 29Q57 29 58 29Q58 29 58 28Q65 28 71 28Q76 27 84 27Q85 24 84 21Q82 18 79 18Q79 16 78 15Q76 14 75 14Q75 13 75 13Q75 12 76 12Q76 11 76 11Q77 11 78 11Q78 11 79 11Q82 11 85 11Q88 11 91 12Q93 13 94 16Q94 17 94 19Q93 20 92 22Q92 23 92 24Q91 25 91 26Q93 27 96 27Q98 26 101 25Q102 25 103 25Q104 25 104 24Q108 24 111 26Q114 28 117 30Q118 30 118 31Q119 31 119 31Q117 33 115 33Q112 33 110 33Q109 33 108 33Q107 33 106 33Q106 34 106 34Q107 34 107 35Q107 36 108 36Q108 37 108 38Q107 40 106 42Q105 45 104 47Q105 48 107 48Q108 47 110 47Q111 47 112 47Q114 46 115 47Q118 47 120 49Q123 51 125 52ZM124 114Q124 115 124 116Q123 117 122 117Q121 117 120 117Q120 116 119 116Q113 116 106 116Q99 115 93 116Q88 116 83 116Q78 116 73 117Q71 117 70 118Q68 120 67 120Q64 120 62 119Q59 118 57 117Q54 115 53 114Q52 114 52 114Q54 113 57 112Q59 111 60 110Q63 111 68 110Q72 110 77 109Q79 109 81 109Q83 109 85 109Q85 108 85 107Q85 107 85 106Q85 105 85 105Q85 104 85 104Q84 104 83 104Q82 104 81 104Q79 104 77 104Q76 104 74 104Q71 104 69 103Q67 102 65 99Q66 98 69 98Q73 97 77 97Q81 97 85 97Q85 96 85 96Q85 95 85 94Q85 94 85 93Q85 93 85 92Q84 92 83 92Q82 93 82 93Q76 93 72 93Q67 93 65 89Q64 87 64 85Q65 83 65 82Q65 79 65 77Q65 75 65 73Q64 71 63 70Q62 68 61 67Q60 66 60 64Q60 63 62 62Q63 63 64 62Q66 62 67 62Q68 61 68 61Q69 61 70 61Q73 60 77 60Q80 60 84 60Q85 60 86 60Q86 60 87 60Q90 60 93 60Q96 60 98 59Q99 59 100 59Q100 58 101 58Q102 58 104 57Q105 57 108 58Q108 58 108 58Q108 59 108 59Q109 59 110 59Q110 59 111 59Q112 59 113 59Q113 59 114 59Q116 60 118 62Q120 64 122 66Q121 66 121 66Q120 66 119 67Q119 67 118 68Q117 68 116 68Q115 70 114 74Q114 79 113 83Q112 87 110 90Q110 91 109 91Q109 91 108 91Q106 92 104 92Q102 92 102 91Q100 92 97 92Q95 92 93 92Q92 92 93 93Q93 94 93 95Q93 96 92 97Q93 97 93 97Q94 97 95 96Q95 96 96 96Q97 96 97 96Q102 96 105 98Q108 100 111 102Q109 103 107 103Q105 103 102 103Q100 103 98 103Q95 103 92 103Q92 104 92 104Q92 105 92 106Q92 106 92 107Q92 108 92 108Q92 108 93 109Q94 109 95 109Q98 109 101 109Q105 109 106 107Q110 107 114 108Q118 109 121 111Q124 112 124 114ZM97 34Q94 34 90 34Q86 34 83 34Q81 34 79 35Q77 35 75 35Q74 35 72 35Q71 35 71 35Q74 37 77 40Q79 44 79 49Q83 49 87 49Q90 48 94 48Q96 45 97 41Q98 37 97 34ZM57 85Q56 90 54 94Q52 98 49 101Q48 101 47 100Q45 99 44 99Q44 95 46 92Q48 88 48 85Q48 84 48 84Q48 83 47 82Q47 81 47 79Q46 78 47 77Q54 79 57 85ZM103 65Q101 65 99 65Q98 65 96 65Q95 65 94 65Q93 65 92 65Q93 67 93 68Q93 70 93 72Q95 73 97 75Q98 76 100 77Q99 77 97 78Q95 78 93 79Q93 79 93 79Q93 80 93 80Q93 82 93 83Q93 84 93 85Q95 85 96 85Q97 85 98 85Q99 85 99 85Q100 86 101 85Q102 84 102 80Q103 77 103 73Q103 70 103 67Q103 67 103 66Q103 66 103 65ZM27 104Q23 103 21 100Q19 96 18 92Q17 88 17 83H18Q21 85 23 88Q26 91 27 96Q28 100 27 104ZM84 73Q84 71 84 69Q84 66 83 66Q80 66 78 66Q75 66 72 67Q73 68 74 70Q74 72 74 74Q74 74 75 74Q76 74 76 74Q78 74 80 74Q82 73 84 73ZM85 79Q83 79 82 79Q81 79 80 79Q79 79 77 80Q76 80 74 79L74 86Q74 86 75 86Q76 86 76 86Q78 86 81 86Q83 86 84 86Q85 84 85 79Z",
    "閣": "M119 25Q117 25 115 25Q114 26 113 27Q113 27 112 28Q112 28 111 28Q109 39 110 50Q110 60 111 71Q112 77 113 83Q113 89 113 95Q113 95 113 95Q113 96 113 96Q113 97 112 97Q113 98 113 99Q113 100 113 102Q113 102 113 103Q113 106 112 111Q112 115 110 119Q109 123 106 125Q102 121 97 119Q92 116 87 114Q82 111 78 107Q72 108 67 108Q62 108 56 108Q54 108 53 109Q53 109 52 110Q49 109 47 107Q46 105 46 103Q46 100 46 98Q47 96 47 95Q47 93 47 92Q45 92 44 93Q44 93 43 94Q41 95 39 96Q38 97 35 96Q34 95 34 95Q33 95 32 95Q31 94 31 94Q34 93 38 90Q41 88 45 84Q49 81 52 78Q55 75 57 73Q56 72 54 71Q52 70 50 69Q47 72 43 74Q39 76 35 76Q38 72 42 68Q47 65 50 61Q50 60 50 60Q50 60 50 59Q49 59 49 59Q49 58 49 57Q51 56 53 56Q55 56 57 57Q58 58 59 58Q60 58 60 58Q61 58 63 58Q64 58 66 56Q71 57 75 58Q79 60 82 63Q78 64 74 66Q70 68 68 71Q76 75 83 80Q90 85 95 92Q94 93 91 93Q88 93 85 92Q83 90 81 89Q78 90 78 92Q78 94 77 97Q77 99 77 101Q77 104 75 105Q79 108 85 108Q92 109 98 109Q100 103 101 95Q101 87 101 78Q101 69 101 62Q100 51 99 41Q98 31 97 20Q92 20 86 21Q80 22 76 24Q76 25 76 25Q76 26 76 26Q76 28 76 29Q76 30 76 32Q78 32 80 32Q82 32 85 32Q86 31 88 31Q89 31 91 31Q93 32 94 33Q96 34 98 35Q95 36 91 37Q87 38 83 38Q79 38 76 38Q75 41 75 44Q76 47 76 48Q77 48 79 48Q81 48 82 48Q85 47 88 47Q91 47 94 48Q96 49 98 51Q96 52 93 53Q90 53 86 53Q83 53 79 54Q76 54 73 55Q71 54 69 52Q66 51 64 50Q66 48 66 44Q67 41 67 38Q67 35 65 33Q67 31 67 29Q67 26 66 24Q64 22 63 20Q62 19 62 19Q62 18 61 18H61Q63 17 65 17Q67 17 68 18Q72 17 77 17Q82 16 87 15Q92 15 96 15Q99 13 103 13Q106 13 110 15Q113 17 115 20Q118 22 119 25ZM62 21Q62 23 61 23Q60 24 59 25Q58 25 58 25Q57 25 56 26Q56 30 56 35Q55 40 55 45Q55 50 53 54Q51 54 49 54Q47 55 45 55Q40 56 36 57Q31 58 28 57Q26 66 26 77Q25 87 25 98Q25 108 26 118Q24 119 22 118Q20 117 19 115Q17 114 16 112Q15 111 15 111Q14 110 14 110Q14 108 14 106Q15 104 15 103Q15 98 16 94Q16 90 15 87Q16 85 17 82Q17 79 17 74Q17 70 17 66Q17 64 17 62Q17 60 18 58Q18 52 18 47Q19 41 19 36Q17 33 14 31Q11 28 11 25Q15 22 20 21Q25 20 31 19Q37 19 43 18Q44 18 44 17Q44 16 44 15Q50 14 54 16Q59 18 62 21ZM69 90Q65 90 61 90Q57 90 53 91Q53 92 53 93Q53 94 53 95Q54 97 54 99Q54 101 53 103Q55 103 57 103Q59 103 61 103Q63 102 65 102Q66 102 68 102Q68 100 69 96Q70 93 69 90ZM45 35Q45 35 45 34Q45 32 45 29Q45 25 45 24Q39 24 34 25Q28 26 25 27Q25 28 26 28Q26 29 27 30Q28 31 29 33Q30 34 29 36Q31 36 32 36Q34 35 35 35Q38 34 40 34Q43 34 45 35ZM46 49Q45 48 46 47Q46 45 46 44Q46 43 46 42Q46 40 46 39Q45 39 44 39Q44 39 43 39Q40 40 36 41Q33 41 29 41Q29 43 28 46Q28 49 28 52Q34 52 38 51Q42 49 46 49ZM74 84Q73 82 70 80Q67 77 64 76Q62 78 59 81Q57 83 55 85Q59 85 63 85Q67 84 70 83Q70 83 71 83Q71 83 72 84Q73 84 73 84Q74 84 74 84ZM65 62Q63 63 60 63Q57 63 56 63Q55 64 54 65Q53 66 52 67Q55 67 57 68Q59 68 61 69Q62 68 64 66Q65 65 65 62Z",
    "冥": "M120 44Q119 44 118 44Q118 45 117 45Q117 45 116 44Q114 48 110 51Q106 53 101 53Q99 50 97 49Q95 48 94 45Q93 46 92 48Q92 49 90 49Q89 53 88 58Q87 62 86 66Q85 71 84 75Q83 76 83 74Q81 74 78 74Q75 74 71 74Q70 74 68 74Q67 75 65 75Q65 75 66 76Q66 77 67 78Q67 79 67 80Q67 81 66 81Q66 82 65 82Q69 83 72 83Q75 83 79 83Q81 82 83 82Q85 82 87 82Q88 82 88 81Q88 81 89 81Q91 81 94 82Q97 82 100 83Q103 84 105 85Q108 87 108 88Q109 90 107 93Q96 92 86 91Q77 91 66 92Q61 92 56 92Q51 92 46 93Q41 94 37 95Q33 96 31 98Q27 99 24 97Q20 95 18 92Q16 88 14 85Q16 85 19 85Q22 86 24 87Q26 86 31 86Q35 85 40 85Q45 84 50 84Q55 84 58 83Q58 80 56 78Q55 77 53 75Q53 75 53 75Q51 76 49 76Q48 77 46 76Q44 76 43 74Q41 73 39 71Q40 70 40 69Q40 67 39 66Q39 65 39 65Q39 64 39 64Q38 60 38 57Q39 53 38 50Q38 48 37 46Q35 44 33 43Q32 42 33 42Q33 41 33 41Q34 41 34 40Q35 40 35 39Q36 39 37 39Q39 38 41 38Q44 38 47 37Q50 37 52 38Q59 36 67 36Q74 35 82 36Q89 38 94 41Q97 39 98 36Q100 34 102 31Q101 29 99 28Q98 27 97 26Q93 26 89 26Q85 26 82 26Q77 26 73 26Q69 25 65 26Q59 27 53 27Q47 28 41 28Q36 29 31 31Q28 34 27 39Q26 44 23 47Q24 47 24 48Q24 48 24 49Q23 51 22 55Q22 58 20 61Q20 61 19 61Q18 61 18 61Q17 61 17 61Q15 59 13 57Q11 55 10 53Q8 51 7 49Q9 48 10 47Q12 46 13 44Q14 41 16 37Q17 34 19 31Q19 30 18 30Q18 30 18 29Q17 28 16 27Q15 26 16 23Q17 23 18 24Q20 24 21 24Q23 23 25 23Q27 22 30 22Q33 22 35 22Q38 22 39 21Q40 21 41 21Q43 21 45 21Q47 20 49 20Q51 20 52 21Q57 20 63 19Q69 19 74 19Q79 19 83 19Q87 19 91 18Q92 18 92 18Q92 17 92 17Q98 18 103 20Q109 21 112 26Q112 26 112 26Q111 27 111 27Q110 27 110 27Q112 29 114 32Q116 34 118 37Q119 40 120 44ZM76 42Q68 43 61 43Q55 44 48 45Q47 46 48 47Q48 48 48 49Q48 50 48 51Q48 52 48 53Q52 52 56 52Q59 52 62 51Q64 52 66 52Q69 53 71 54Q73 55 73 58Q70 58 65 58Q61 59 56 59Q51 60 48 60Q49 61 49 64Q49 66 49 69Q50 68 51 68Q53 68 54 68Q59 68 65 68Q70 67 74 68Q76 62 76 55Q76 48 76 42ZM102 118Q100 121 98 121Q96 122 94 121Q91 119 89 116Q87 113 85 111Q82 107 78 103Q75 99 73 93Q81 96 87 98Q92 101 96 106Q100 111 102 118ZM54 105Q51 106 48 109Q45 111 43 114Q40 117 37 119Q35 121 31 122Q28 122 25 119Q25 119 26 118Q26 117 27 118Q31 115 34 112Q37 109 39 106Q40 103 42 101Q42 99 41 98Q40 98 39 97Q40 96 41 96Q42 96 43 96Q44 96 46 96Q47 95 48 94Q48 95 49 95Q49 95 50 95Q52 97 54 99Q55 101 54 105Z",
    "府": "M121 67Q119 69 116 69Q114 69 110 69Q110 69 109 68Q109 68 108 68Q105 68 102 68Q99 68 97 69Q97 70 96 70Q96 71 96 72Q96 73 96 74Q96 76 97 76Q95 80 96 85Q96 90 97 95Q97 96 97 98Q97 99 97 101Q98 107 97 113Q96 119 92 122Q86 121 81 118Q77 115 72 113Q73 111 72 111Q72 110 71 109Q71 109 70 108Q70 108 70 107Q71 107 73 108Q76 108 79 109Q82 109 84 110Q86 108 87 105Q88 102 88 97Q88 93 87 88Q87 86 87 84Q87 82 87 79Q87 76 87 73Q87 70 87 68Q83 67 79 68Q75 68 71 69Q68 69 66 70Q63 70 61 70Q57 70 54 69Q52 67 50 64Q50 64 50 64Q51 64 51 64Q52 64 52 64Q55 63 58 62Q61 61 65 61Q70 60 76 60Q82 61 87 60Q87 52 86 47Q84 41 82 35Q74 35 65 35Q56 36 47 37Q39 38 33 40Q34 41 34 42Q35 42 35 43Q34 53 33 61Q31 69 30 77Q31 77 33 75Q34 73 35 71Q36 69 38 67Q38 66 37 66Q38 65 40 65Q41 60 44 56Q47 52 49 47Q49 46 48 45Q48 44 47 44Q46 42 46 41Q45 40 45 38Q49 38 53 39Q57 41 60 43Q59 47 57 51Q55 55 52 59Q49 63 47 67Q48 68 49 69Q49 69 50 70Q50 71 50 71Q50 72 50 72Q51 85 51 96Q51 108 51 118Q50 119 49 119Q48 120 47 120Q44 118 42 114Q40 110 39 106Q39 104 40 104Q42 104 42 103Q43 96 43 89Q44 81 42 74Q41 75 40 77Q39 79 37 81Q35 82 33 82Q31 82 30 81Q27 88 24 95Q22 102 18 109Q15 115 10 121Q10 121 9 121Q9 121 8 121Q7 121 6 121Q5 121 4 120Q4 118 7 115Q9 113 10 111Q10 111 9 111Q9 111 9 110Q9 109 10 108Q11 106 12 105Q12 105 13 105Q14 105 14 104Q14 103 14 102Q15 101 15 100Q14 99 15 97Q15 96 16 94Q16 95 16 95Q16 96 16 96Q16 96 17 95Q17 94 17 93Q17 92 17 92Q19 86 21 79Q23 71 24 63Q24 62 24 62Q24 61 24 60Q25 56 25 52Q25 48 24 45Q24 42 22 40Q21 38 18 36Q19 34 18 32Q17 30 16 29Q15 29 15 28Q15 28 14 27Q16 27 20 28Q23 28 26 30Q34 29 43 28Q52 28 63 27Q64 27 64 26Q63 25 63 24Q63 24 63 23Q63 22 63 21Q62 19 59 18Q57 17 55 16Q53 15 53 13Q53 13 54 13Q54 13 55 13Q55 13 55 13Q58 11 60 11Q63 11 66 12Q69 13 72 14Q72 14 72 14Q74 17 73 19Q73 20 71 23Q71 23 70 25Q70 26 69 27Q71 27 72 27Q74 27 76 27Q80 28 85 28Q89 28 94 27Q95 27 96 27Q96 26 97 25Q100 26 104 27Q108 28 112 29Q116 30 118 33Q118 35 117 35Q116 36 115 36Q114 36 114 37Q113 37 113 37Q108 36 104 36Q101 35 97 35Q93 35 87 35Q89 37 92 39Q95 40 98 42Q100 44 101 48Q100 49 100 50Q99 50 99 51Q98 53 97 54Q97 56 97 59Q105 58 111 61Q117 63 121 67ZM73 87Q73 87 73 88Q73 90 73 92Q73 94 73 95Q72 98 69 98Q68 98 67 97Q66 96 65 95Q63 92 62 89Q61 86 60 82Q59 79 58 77Q58 77 58 77Q59 77 59 77Q62 77 65 79Q67 81 69 83Q71 85 73 87Z"
  };

  /** 현판: 검은 바탕에 금빛 글씨, 단청 테두리 */
  function plaque(text, o = {}) {
    const n = text.length, w = 256 * n + 128, h = 352, cv = canvas(w, h), c = cv.getContext("2d");
    c.fillStyle = o.frame || "#2f6a58"; c.fillRect(0, 0, w, h);
    [["#d8cfae", 10], ["#8f2f22", 16], ["#d9a441", 30], ["#1a1512", 36]].forEach(([f, b]) => { c.fillStyle = f; c.fillRect(b, b, w - b * 2, h - b * 2); });
    c.fillStyle = o.ink || "#e8c877";
    [...text].forEach((ch, k) => {
      c.save();
      c.translate(64 + k * 256, 46);
      c.scale(2, 2);
      c.fill(new Path2D(GLYPH[ch] || ""));
      c.restore();
    });
    return texture(cv, { repeat: false });
  }

  /** 가운데가 밝고 가장자리로 갈수록 사라지는 빛 */
  function glowTexture() {
    if (TEX.glow) return TEX.glow;
    TEX.glow = texture(paint(128, 128, (x, y, o) => {
      const d = Math.min(1, Math.hypot(x - 63.5, y - 63.5) / 63.5), v = Math.pow(1 - d, 2.6) * 255;
      o[0] = o[1] = o[2] = v;
    }), { repeat: false, data: true });
    return TEX.glow;
  }

  /** 불빛 번짐을 한 번에 그린다. 늘 보는 사람 쪽을 향한다 */
  function glows(count) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.setIndex(q.index);
    g.setAttribute("position", q.attributes.position);
    g.setAttribute("uv", q.attributes.uv);
    const pos = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4), col = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    pos.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("spot", pos);
    g.setAttribute("tone", col);
    g.instanceCount = count;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { map: { value: glowTexture() }, haze: { value: 1 }, uTime: U.uTime },
      vertexShader: `attribute vec4 spot; attribute vec3 tone; varying vec2 vUv; varying vec3 vC; uniform float uTime;
        void main() {
          vUv = uv;
          vec4 p = modelViewMatrix * vec4(spot.xyz, 1.);
          float far = length(p.xyz);
          vC = tone * exp(-far * .0065) * (.94 + .06 * sin(uTime * 5.3 + spot.x * 3.1 + spot.z * 1.7));
          p.xyz += normalize(-p.xyz) * min(.9, far * .3);
          p.xy += position.xy * spot.w;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `uniform sampler2D map; uniform float haze; varying vec2 vUv; varying vec3 vC;
        void main() { gl_FragColor = vec4(vC * texture2D(map, vUv).r * haze, 1.); }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    m.frustumCulled = false;
    m.renderOrder = 6;
    m.userData.set = (k, x, y, z, size, color, power = 1) => {
      pos.setXYZW(k, x, y, z, size);
      col.setXYZ(k, color.r * power, color.g * power, color.b * power);
      pos.needsUpdate = col.needsUpdate = true;
    };
    m.userData.move = (k, x, y, z) => { pos.array[k * 4] = x; pos.array[k * 4 + 1] = y; pos.array[k * 4 + 2] = z; pos.needsUpdate = true; };
    m.userData.size = (k, s) => { pos.array[k * 4 + 3] = s; pos.needsUpdate = true; };
    return m;
  }

  /** 불빛 목록 [x, 높이, z, 세기, 색]으로 바닥 밝기 지도(104x104)를 만든다. 값은 제곱근으로 담아 어두운 곳의 계단을 줄인다 */
  function pool(lamps, shade = []) {
    const n = LOW ? 96 : 128, L = new Float32Array(n * n * 3), C = lamps.map((q) => lin(q[4]));
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) {
      const x = ((i + 0.5) / n - 0.5) * 104, z = ((j + 0.5) / n - 0.5) * 104;
      if (z < -36.5 && Math.abs(x) < 30) continue;
      let r = 0, g = 0, b = 0;
      for (let q = 0; q < lamps.length; q++) {
        const l = lamps[q], dx = x - l[0], dz = z - l[2], h = l[1], d2 = dx * dx + dz * dz + h * h;
        if (d2 > 900) continue;
        const e = (l[3] * h) / (d2 * Math.sqrt(d2));
        r += e * C[q].r; g += e * C[q].g; b += e * C[q].b;
      }
      let m = 1;
      for (const s of shade) m *= 1 - s[3] * Math.exp(-((x - s[0]) ** 2 + (z - s[1]) ** 2) / (s[2] * s[2]));
      L[k] = r * m; L[k + 1] = g * m; L[k + 2] = b * m;
    }
    let top = 0;
    for (const v of L) if (v > top) top = v;
    const d = new Uint8Array(n * n * 4);
    for (let i = 0, k = 0; i < d.length; i += 4, k += 3) { for (let c = 0; c < 3; c++) d[i + c] = Math.round(Math.sqrt(L[k + c] / top) * 255); d[i + 3] = 255; }
    const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    U.uPool.value = t;
    U.uPoolK.value = top;
  }

  function setup(renderer) {
    maxAniso = Math.min(LOW ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
    if (!U.uNoise.value) {
      const a = fbm(256, 4, 6, 1);
      U.uNoise.value = texture(paint(256, 256, (x, y, o, i) => { o[0] = o[1] = o[2] = a[i] * 255; }), { data: true });
      U.uPool.value = texture(paint(2, 2, () => {}), { data: true, repeat: false });
    }
  }

  return { LOW, SOFT, V3, clamp, lerp, smooth, lin, rng, fbm, canvas, paint, texture, normalTexture, tex, mat, std, outdoor, paper, sway, U, Batch, many, between, F, sculpt, plaque, glowTexture, glows, pool, setup };
})();
