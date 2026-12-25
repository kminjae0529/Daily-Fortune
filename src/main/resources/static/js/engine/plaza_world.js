/**
 * 연등광장 풍경: 하늘, 산, 마당, 법당, 석탑과 석등, 연못, 소나무, 날씨.
 * 큰 법당은 두 층짜리 불전(정면 7칸 팔작지붕), 앞마당은 석등을 가운데 두고 석탑 둘이 마주 선 짜임이다.
 */
window.PlazaWorld = (() => {
  const A = window.PlazaArt;
  const { LOW, V3, clamp, lerp, smooth, lin, rng, Batch, many, between, F, U } = A;

  /* 단청 색(바랜 것으로) */
  const RED = "#7d3324", GREEN = "#3f6d5b", PINE = "#2d4f43", BLUE = "#3b5b80", ORANGE = "#b8653a", GOLD = "#c79f4d", WHITE = "#d9d2bf", INK = "#26211e";

  /* 큰 법당의 자리. 부딪힘과 카메라 계산도 이 값을 쓴다 */
  const HALL = { floor: 3.85, front: -35.5, back: -73.5, half: 28.7, cx: 0, cz: -54.5, bays: [-28.7, -20.5, -12.3, -4.1, 4.1, 12.3, 20.5, 28.7], open: 12.3, head: 11.2 };
  const PAGODA = [[-17.5, -13.5], [17.5, -13.5]];
  const LAMP = { x: 0, z: -10 };           // 가운데 석등
  const POND = { x: -18, z: 8, r: 3.75 };  // 동전 연못
  const PINES = [[-26, -4, 11.5, 3], [27, -5, 12.5, 5], [-33, 9, 13, 8], [32.5, 10, 10.5, 13], [-29, 18.5, 10, 21], [41, -36, 13, 34], [-41, -38, 12.5, 55]];
  const POSTS = [16, 3, -9, -21].flatMap((z) => [[-11, z], [11, z]]);
  const HAETAE = [13.7, -21.6];            // 계단 앞 해태 한 쌍(±x, z)
  const MOON = V3(Math.sin(0.52) * Math.cos(0.31), Math.sin(0.31), -Math.cos(0.52) * Math.cos(0.31));

  /** 오늘 밤 달의 모양: 0 그믐·초승 → 0.5 보름 → 1 */
  const moonPhase = (d = new Date()) => { const t = (d.getTime() / 86400000 - 10962.76) / 29.530588853; return t - Math.floor(t); };

  class World {
    constructor(scene, renderer) {
      this.scene = scene;
      this.renderer = renderer;
      this.tick = [];       // 매 장면마다 움직이는 것들
      this.lamps = [];      // 땅에 그려 넣을 불빛 [x, z, 세기, 너비, 색]
      this.frame = 0;       // 몇 번째 장면인지. 물에 비친 풍경은 mirrorEvery 장면에 한 번만 새로 그린다
      this.mirrorEvery = LOW ? 3 : 2;
      this.root = new THREE.Group();
      scene.add(this.root);
    }

    /* ========== 하늘 ========== */
    sky() {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), new THREE.ShaderMaterial({
        uniforms: { uTime: U.uTime, uNoise: U.uNoise, uCloud: { value: 0 }, uMoon: { value: MOON }, uFull: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) } },
        vertexShader: "varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
        fragmentShader: `
          varying vec3 vD;
          uniform float uTime, uCloud, uFull;
          uniform vec3 uMoon, uTint;
          uniform sampler2D uNoise;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          void main() {
            vec3 d = normalize(vD);
            float h = max(d.y, 0.), m = max(dot(d, uMoon), 0.), low = pow(1. - h, 7.);
            vec3 c = mix(vec3(.030, .044, .080), vec3(.0045, .0085, .024), pow(h, .5));
            c += vec3(.026, .015, .008) * low;
            c += uFull * (vec3(.030, .037, .052) * pow(m, 26.) + vec3(.16, .17, .18) * pow(m, 420.)) * (1. - uCloud * .6);
            vec2 p = d.xz / (d.y + .16);
            float n = texture2D(uNoise, p * .046 + uTime * vec2(.0011, .0004)).r * .62 + texture2D(uNoise, p * .125 - uTime * .0016).r * .38;
            float cover = smoothstep(.60 - uCloud * .5, .98 - uCloud * .42, n) * smoothstep(.0, .16, d.y);
            vec3 cl = vec3(.022, .028, .042) + uFull * vec3(.11, .12, .14) * pow(m, 7.) * (1. - uCloud * .55) + vec3(.02, .013, .008) * low;
            c = mix(c, cl * (.75 + .5 * n), cover * (.55 + uCloud * .4)) * uTint;
            gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - .5) * .0012, 1.);
            #include <tonemapping_fragment>
            #include <encodings_fragment>
          }`,
        side: THREE.BackSide, depthWrite: false, fog: false
      }));
      dome.renderOrder = 9; // 하늘은 다른 것에 가려지지 않은 곳에만 칠한다
      dome.frustumCulled = false;
      this.dome = dome;
      this.root.add(dome);

      // 별: 밝은 별은 드물고 어두운 별이 많다. 북쪽 하늘에는 북두칠성이 걸린다
      const r = rng(5), N = LOW ? 900 : 1700, P = [], S = [], C = [];
      const put = (d, size, tone) => { P.push(d.x * 860, d.y * 860, d.z * 860); S.push(size); C.push(...tone); };
      for (let i = 0; i < N; i++) {
        const y = Math.pow(r(), 0.8) * 0.98 + 0.02, a = r() * 6.2832, q = Math.sqrt(1 - y * y), mag = Math.pow(r(), 9), t = r();
        put(V3(Math.cos(a) * q, y, Math.sin(a) * q), 1 + mag * 2.6 + r() * 0.35, t < 0.2 ? [1, 0.84, 0.68] : t < 0.6 ? [0.95, 0.96, 1] : [0.78, 0.86, 1]);
      }
      [[0, 0], [5.4, 1.1], [9.4, -1.6], [13.6, -3.6], [16.2, -8.4], [23, -7.2], [22.4, -1.2]].forEach(([x, y], k) => {
        const az = -0.62 + x * 0.0185, el = 0.62 + y * 0.0185;
        put(V3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)), k === 3 ? 2.2 : 3.1, [0.9, 0.94, 1]);
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute("size", new THREE.Float32BufferAttribute(S, 1));
      g.setAttribute("tone", new THREE.Float32BufferAttribute(C, 3));
      this.stars = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { uTime: U.uTime, uCloud: dome.material.uniforms.uCloud, uMoon: { value: MOON }, uPx: { value: 1 } },
        vertexShader: `attribute float size; attribute vec3 tone; uniform float uTime, uCloud, uPx; uniform vec3 uMoon; varying vec3 vC;
          void main() {
            vec3 d = normalize(position);
            float tw = .78 + .22 * sin(uTime * (1.3 + size) + position.x * 7.) * (1.4 - d.y);
            vC = tone * tw * smoothstep(.02, .3, d.y) * (1. - smoothstep(.5, 1., uCloud * 1.4)) * (1. - .8 * smoothstep(.93, .995, dot(d, uMoon))) * min(1., size * .42);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            gl_PointSize = size * uPx * 1.25;
          }`,
        fragmentShader: "varying vec3 vC; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * pow(max(0., 1. - d), 1.6) * 1.5, 1.); }",
        blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
      }));
      this.stars.renderOrder = -19;
      this.stars.frustumCulled = false;
      this.root.add(this.stars);

      // 달: 바다(어두운 무늬)와 광조를 그리고 오늘 밤의 위상만큼만 밝힌다
      const n = 256, a = A.fbm(n, 8, 6, 77), phase = moonPhase(), sun = Math.cos(phase * Math.PI * 2);
      const maria = [[-0.32, 0.42, 0.27], [0.1, 0.4, 0.19], [0.32, 0.14, 0.24], [0.6, 0.3, 0.11], [-0.55, 0.05, 0.3], [-0.22, -0.36, 0.22], [0.55, -0.1, 0.17], [0.38, -0.27, 0.13], [-0.55, -0.32, 0.14], [0.0, 0.72, 0.12]];
      const cv = A.paint(n, n, (px, py, o, i) => {
        const x = (px - 127.5) / 122, y = (127.5 - py) / 122, d = Math.hypot(x, y);
        let v = 0.92 + (a[i] - 0.5) * 0.3;
        for (const [mx, my, mr] of maria) v -= 0.34 * smooth(mr * 1.35, mr * 0.45, Math.hypot(x - mx, y - my) + (a[i] - 0.5) * 0.22);
        const ty = Math.hypot(x + 0.12, y + 0.72);
        v += 0.2 * smooth(0.1, 0, ty) + 0.07 * smooth(0.9, 0.1, ty) * Math.pow(Math.abs(Math.sin(Math.atan2(y + 0.72, x + 0.12) * 5.5)), 9);
        const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
        // 햇빛이 닿는 쪽: 보름 전에는 오른쪽, 보름 뒤에는 왼쪽이 밝다
        const lit = smooth(-0.05, 0.14, (phase < 0.5 ? x : -x) * Math.sqrt(Math.max(0, 1 - sun * sun)) - z * sun);
        v = clamp(v, 0.3, 1.15) * (0.72 + 0.28 * z) * lerp(0.035, 1, lit);
        const e = smooth(1.0, 0.975, d);
        o[0] = 255 * Math.min(1, v); o[1] = 250 * Math.min(1, v); o[2] = 236 * Math.min(1, v); o[3] = 255 * e;
      });
      this.moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: A.texture(cv, { repeat: false }), transparent: true, fog: false, depthWrite: false, color: new THREE.Color(2.6, 2.6, 2.6) }));
      this.moon.scale.setScalar(38);
      this.moon.position.copy(MOON).multiplyScalar(850);
      this.moon.lookAt(0, 0, 0);
      this.moon.renderOrder = -18;
      this.root.add(this.moon);
      this.full = 0.25 + 0.75 * Math.pow((1 - sun) / 2, 0.8);
      dome.material.uniforms.uFull.value = this.full;
    }

    /* ========== 빛 ========== */
    lights() {
      const L = (this.light = {});
      L.sky = new THREE.HemisphereLight(lin("#7f9ad0"), lin("#6b5138"), 0.62);
      L.moon = new THREE.DirectionalLight(lin("#b4c8f2"), 1.05);
      L.moon.position.set(52, 62, -34);
      L.moon.castShadow = true;
      const s = L.moon.shadow, m = LOW ? 1024 : 2048;
      s.mapSize.set(m, m);
      Object.assign(s.camera, { left: -44, right: 44, top: 40, bottom: -40, near: 5, far: 190 });
      s.bias = -0.0006;
      s.normalBias = 0.05;
      const lamp = (hex, i, d, x, y, z) => { const p = new THREE.PointLight(lin(hex), i, d, 2); p.position.set(x, y, z); this.root.add(p); return p; };
      L.south = lamp("#ffc48c", 80, 40, 0, 7.6, 10.5);
      L.north = lamp("#ffc48c", 80, 40, 0, 7.6, -8);
      L.front = lamp("#ffcd96", 165, 46, 0, 6.2, -26.5);   // 법당 정면을 비추는 바닥 조명
      if (!LOW) { L.west = lamp("#ffcd96", 170, 34, -21, 5.6, -27); L.east = lamp("#ffcd96", 170, 34, 21, 5.6, -27); }
      L.nave = lamp("#ffb670", 150, 40, 0, 11, -46);
      L.altar = lamp("#ffbe74", 170, 34, 0, 9.4, -59.5);
      this.root.add(L.sky, L.moon, L.moon.target);

      // 쇠붙이와 젖은 돌에 비칠 주변 풍경을 작게 만들어 둔다
      const pm = new THREE.PMREMGenerator(this.renderer);
      const env = (sky, mid, ground, lights) => {
        const s2 = new THREE.Scene(), top = lin(sky), hor = lin(mid), low = lin(ground);
        const g = new THREE.SphereGeometry(40, 24, 16), c = [];
        for (let i = 0; i < g.attributes.position.count; i++) {
          const y = g.attributes.position.getY(i) / 40, q = y > 0 ? hor.clone().lerp(top, Math.pow(y, 0.6)) : hor.clone().lerp(low, Math.pow(-y, 0.4));
          c.push(q.r, q.g, q.b);
        }
        g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
        s2.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
        lights.forEach(([hex, k, w, h, d, x, y, z]) => {
          const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: lin(hex).multiplyScalar(k) }));
          b.position.set(x, y, z);
          s2.add(b);
        });
        return pm.fromScene(s2, 0.03, 0.1, 100).texture;
      };
      const row = (x) => [-1, 0, 1].map((k) => ["#ffb265", 5, 1.6, 1.6, 7, x, 9, k * 11]);
      this.envOut = env("#141f3a", "#2c3850", "#2c231a", [...row(-10), ...row(10), ["#dfe8ff", 26, 3, 3, 3, 18, 14, -30], ["#ffb566", 3, 24, 9, 1, 0, 4, -34]]);
      this.envIn = env("#2a1710", "#5a3420", "#24140c", [["#ffcf8a", 16, 5, 2, 5, -9, 16, -6], ["#ffcf8a", 16, 5, 2, 5, 9, 16, -6], ["#ffc27a", 9, 12, 1, 3, 0, 13, 14], ["#ffd9a0", 14, 1, 3, 1, -13, 2, 10], ["#ffd9a0", 14, 1, 3, 1, 13, 2, 10], ["#30415f", 2.2, 22, 13, 1, 0, 6, 34]]);
      this.scene.environment = this.envOut;
      ["lacquer", "wall", "floor", "gold", "brass"].forEach((n) => { A.mat(n).envMap = this.envIn; });
      pm.dispose();
    }

    /** 집 안처럼 물에 비칠 일이 없는 것은 1번 층에 두어, 물에 비친 풍경을 그릴 때 뺀다 */
    dim(make) {
      const n = this.root.children.length;
      make();
      this.root.children.slice(n).forEach((o) => o.traverse((q) => { if (!q.isLight) q.layers.set(1); }));
    }

    /** 앞을 가리는 것부터 그리도록 차례를 매긴다(작을수록 먼저). 가려진 곳은 색을 칠하지 않아 가볍고, 보이는 모습은 같다 */
    order(k, make) {
      const n = this.root.children.length, list = [];
      make();
      this.root.children.slice(n).forEach((o) => o.traverse((q) => { if (q.material && !q.renderOrder && ![].concat(q.material)[0].transparent) { q.renderOrder = k; list.push(q); } }));
      return list;
    }

    /* ========== 날씨 ========== */
    /** 비, 튀는 빗방울, 처마 낙숫물, 눈송이. 보는 사람 둘레에서만 내리고 처마 밑과 집 안에는 내리지 않는다 */
    weather() {
      const wx = (this.wx = { type: "", now: null, goal: null, eye: { value: V3() }, px: { value: 800 }, rain: { value: 0 }, snow: { value: 0 }, drip: { value: 0 } });
      const both = { uTime: U.uTime, uEye: wx.eye, uPx: wx.px }, r = rng(9), seeds = (n) => new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => r()), 4);
      const UNDER = `
        uniform float uTime, uPx; uniform vec3 uEye; attribute vec4 seed; varying float vA;
        bool under(vec3 p) {
          float x = abs(p.x);
          return (p.z < -28.1 && x < 36.1 && p.y < 14.9) || (x > 30.3 && x < 50. && p.z > -28.2 && p.z < -7.8 && p.y < 8.8) || (p.z > 43.3 && x < 12.3 && p.y < 8.);
        }`;
      // 한 줄기: 떨어지는 쪽으로 길고 화면을 보는 얇은 띠
      const streak = `
        void draw(vec3 p, vec3 way, float len, float wide) {
          vec4 a = viewMatrix * vec4(p, 1.), b = viewMatrix * vec4(p - way * len, 1.);
          vec2 s = b.xy - a.xy; s = normalize(vec2(-s.y, s.x) + 1e-5);
          vec4 m = mix(a, b, position.y);
          m.xy += s * position.x * max(wide, -a.z / uPx * .62);
          gl_Position = projectionMatrix * m;
        }`;
      const quads = (n, vertex, u) => {
        const g = new THREE.InstancedBufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
        g.setIndex([0, 1, 2, 0, 2, 3]);
        g.setAttribute("seed", seeds(n));
        g.instanceCount = n;
        return this.fallMesh(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...both, ...u }, vertexShader: UNDER + streak + vertex, fragmentShader: "varying float vA; void main() { gl_FragColor = vec4(vec3(.62, .70, .82) * vA, 1.); }", blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide })));
      };
      const points = (n, vertex, fragment, u, o) => {
        const g = new THREE.BufferGeometry(), s = seeds(n);
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
        g.setAttribute("seed", new THREE.BufferAttribute(s.array, 4));
        return this.fallMesh(new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...both, ...u }, vertexShader: UNDER + vertex, fragmentShader: "varying float vA; " + fragment, transparent: true, depthWrite: false, ...o })));
      };
      wx.streaks = quads(LOW ? 900 : 2000, `
        uniform float uRain;
        void main() {
          vec3 box = vec3(38., 24., 38.), way = normalize(vec3(-.09, -1., .05)), p = seed.xyz * box + way * (20. + seed.w * 7.) * uTime;
          p = mod(p - uEye, box) - box * .5 + uEye; p.y += 4.;
          float d = distance(p, uEye);
          vA = .26 * smoothstep(.9, 4., d) * (1. - smoothstep(13., 19., d)) * step(seed.w, uRain) * (.6 + .4 * seed.x);
          if (p.y < .1 || vA <= 0. || under(p)) { gl_Position = vec4(0., 0., 9., 1.); return; }
          draw(p, way, .5 + seed.w * .45, .0045);
        }`, { uRain: wx.rain });
      wx.drops = quads(LOW ? 40 : 88, `
        uniform float uDrip;
        void main() {
          float k = floor(seed.x * 88.), T = uTime / (1.5 + seed.y * 1.7) + seed.z * 9., t = fract(T) * (1.5 + seed.y * 1.7), n = floor(T), x = (k / 88. - .5) * 70.;
          vec3 p = vec3(x + (fract(n * .618 + seed.w) - .5) * .7, 14.75 + 2.1 * pow(abs(x) / 36., 3.2) - 7.5 * t * t, -28.1 + .1 * seed.w);
          vA = .5 * step(seed.w, uDrip) * step(t, 1.3);
          if (p.y < (abs(x) < 9.6 ? 2.9 : 2.5) || vA <= 0.) { gl_Position = vec4(0., 0., 9., 1.); return; }
          draw(p, vec3(0., -1., 0.), .05 + t * .32, .009);
        }`, { uDrip: wx.drip });
      wx.splash = points(LOW ? 220 : 520, `
        uniform float uRain;
        void main() {
          float T = uTime * (1.7 + seed.w) + seed.z * 17., n = floor(T), f = fract(T);
          vec2 q = fract(seed.xy + n * vec2(.6180, .7549)) * 30.;
          q = mod(q - uEye.xz, 30.) - 15. + uEye.xz;
          float x = abs(q.x), y = .03;
          if (q.y < -21.91 && x < 9.6) y = .41 + .347 * floor((-21.91 - q.y) / .84);
          vec3 p = vec3(q.x, y, q.y);
          vec4 m = viewMatrix * vec4(p, 1.);
          vA = .42 * pow(1. - f, 1.6) * step(seed.w, uRain) * (1. - smoothstep(9., 15., -m.z));
          if (vA <= .003 || under(p) || (q.y > 21.9 && q.y < 42.2 && x > 3.3) || (q.y < -21.9 && x > 9.6)) { gl_Position = vec4(0., 0., 9., 1.); return; }
          gl_Position = projectionMatrix * m;
          gl_PointSize = clamp((.05 + .16 * f) * uPx / -m.z, 2., 40.);
        }`, "void main() { vec2 c = (gl_PointCoord - .5) * vec2(2., 4.6); float d = length(c); gl_FragColor = vec4(vec3(.62, .70, .82) * vA * smoothstep(.32, 0., abs(d - .66)), 1.); }", { uRain: wx.rain }, { blending: THREE.AdditiveBlending });
      wx.flakes = points(LOW ? 1300 : 3000, `
        uniform float uSnowing;
        void main() {
          vec3 box = vec3(42., 24., 42.), p = seed.xyz * box;
          p.y -= (1.0 + seed.w * .8) * uTime;
          p.x += .7 * sin(uTime * .55 + seed.w * 41.) - uTime * .32;
          p.z += .7 * cos(uTime * .43 + seed.x * 33.);
          p = mod(p - uEye, box) - box * .5 + uEye; p.y += 4.;
          vec4 m = viewMatrix * vec4(p, 1.);
          float d = -m.z;
          vA = smoothstep(.7, 2.2, d) * (1. - smoothstep(15., 21., d)) * step(seed.w, uSnowing);
          if (p.y < .03 || vA <= 0. || under(p)) { gl_Position = vec4(0., 0., 9., 1.); return; }
          gl_Position = projectionMatrix * m;
          gl_PointSize = clamp((.04 + .05 * fract(seed.w * 7.3)) * uPx / d, 1.3, 26.);
        }`, "void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(.80, .85, .93, vA * .9 * smoothstep(1., .35, d)); }", { uSnowing: wx.snow }, {});
    }

    /** 늘 카메라 둘레에 있으니 화면 밖 판정과 물에 비치는 그림에서 뺀다 */
    fallMesh(m) {
      m.frustumCulled = false;
      m.renderOrder = 7;
      m.visible = false;
      this.scene.add(m);
      (this.noMirror = this.noMirror || []).push(m);
      return m;
    }

    /** 날씨를 바꾼다. 하늘과 빛과 안개는 몇 초에 걸쳐 따라온다 */
    setWeather(type) {
      const mood = {
        clear: { cloud: 0.06, moon: 1.05, sky: 0.62, fog: 0.0042, haze: "#1a2436", rain: 0, snow: 0, ridge: 1 },
        cloudy: { cloud: 0.88, moon: 0.22, sky: 0.7, fog: 0.0062, haze: "#1e2732", rain: 0, snow: 0, ridge: 1.05 },
        rain: { cloud: 1, moon: 0.05, sky: 0.74, fog: 0.0098, haze: "#1b242e", rain: 1, snow: 0, ridge: 0.95 },
        snow: { cloud: 0.94, moon: 0.32, sky: 0.95, fog: 0.0105, haze: "#2b3442", rain: 0, snow: 1, ridge: 1.5 }
      }[type];
      const wx = this.wx;
      wx.type = type;
      wx.goal = { ...mood, haze: new THREE.Color(mood.haze) };
      if (!wx.now) { wx.now = { ...wx.goal, haze: wx.goal.haze.clone() }; }
    }

    /** 한 장면만큼 날씨를 옮긴다. eye는 카메라 자리, px는 1칸 거리에서 1칸 크기의 화소 수 */
    stepWeather(dt, eye, px) {
      const wx = this.wx, a = wx.now, b = wx.goal, k = 1 - Math.exp(-dt * 0.9), fog = this.scene.fog, sky = this.dome.material.uniforms, L = this.light;
      for (const n of ["cloud", "moon", "sky", "fog", "rain", "snow", "ridge"]) a[n] += (b[n] - a[n]) * k;
      a.haze.lerp(b.haze, k);
      fog.color.copy(a.haze);
      fog.density = a.fog;
      sky.uCloud.value = a.cloud;
      L.moon.intensity = a.moon * (0.7 + 0.3 * this.full);
      L.sky.intensity = a.sky;
      this.moon.material.opacity = 1 - 0.94 * smooth(0.25, 0.9, a.cloud);
      this.ridges.forEach((m) => m.material.color.setScalar(a.ridge));
      if (this.glow) this.glow.material.uniforms.haze.value = 1 + 0.45 * Math.max(a.rain, a.snow);
      wx.eye.value.copy(eye);
      wx.px.value = px;
      wx.rain.value = a.rain < 0.02 ? 0 : a.rain;
      wx.snow.value = a.snow < 0.02 ? 0 : a.snow;
      wx.drip.value = clamp(U.uWet.value * 1.1 - 0.05);
      wx.streaks.visible = wx.splash.visible = wx.rain.value > 0;
      wx.flakes.visible = wx.snow.value > 0;
      wx.drops.visible = wx.drip.value > 0.02;
      if (this.pondWater) this.pondWater.material.uniforms.uRain.value = wx.rain.value;
    }

    /* ========== 먼 산과 둘레 숲 ========== */
    mountains() {
      const ridge = (R, base, amp, seed, near, far, rough) => {
        const n = 360, r = rng(seed), w = Array.from({ length: 9 }, (_, k) => [k + 2 + Math.floor(r() * 3), r() * 6.28, 1 / (1 + k * 0.62)]), P = [], C = [], I = [], a = lin(near), b = lin(far);
        for (let i = 0; i <= n; i++) {
          const t = (i / n) * Math.PI * 2;
          let h = w.reduce((s, [f, p, g]) => s + Math.sin(t * f + p) * g, 0) / 3.2;
          h = base + amp * (0.5 + 0.5 * h) + (Math.sin(t * 171 + seed) + Math.sin(t * 263)) * rough + r() * rough;
          // 남쪽은 골짜기로 열려 있어 낮다
          h *= 0.72 + 0.28 * smooth(0.9, -0.5, Math.cos(t));
          for (const [k, c] of [[-0.35, b], [0.35, b], [1, a]]) { P.push(Math.sin(t) * R, h * k, Math.cos(t) * R); C.push(c.r, c.g, c.b); }
          if (i) { const q = i * 3; for (const k of [0, 1]) I.push(q - 3 + k, q + k, q + k + 1, q - 3 + k, q + k + 1, q - 2 + k); }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
        g.setIndex(I);
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
        m.frustumCulled = false;
        this.root.add(m);
        return m;
      };
      this.ridges = [ridge(760, 92, 74, 3, "#1b2437", "#222c41", 0.3), ridge(560, 52, 50, 8, "#131b2b", "#1c2638", 0.5), ridge(380, 24, 27, 14, "#0c121d", "#161f2f", 0.9)];
      this.ridges.forEach((m, k) => { m.renderOrder = 8 - k; });
    }

    /** 담장 밖 비탈 */
    hillAt(x, z) {
      if (Math.abs(x) < 40.5 && z > 14 && z < 50) return -2.2; // 연못 자리는 물 아래로 비워 둔다
      const dx = Math.max(Math.abs(x) - 49, 0), dn = Math.max(-82 - z, 0), ds = Math.max(z - 60, 0), d = Math.hypot(dx, dn, ds * 0.4);
      if (d <= 0) return -0.12;
      const n = Math.sin(x * 0.041 + 1.7) * Math.cos(z * 0.037) + Math.sin(x * 0.017 - z * 0.023 + 0.6);
      return smooth(0, 78, d) * (24 + n * 8) * (1 - 0.72 * smooth(20, 110, z)) - 0.12 * smooth(2, 0, d);
    }

    hills() {
      const b = new Batch(A.outdoor(A.std({ ...A.tex("soil"), roughness: 1, vertexColors: true, envMapIntensity: 0.5 }), { key: "far-hill", fragHead: "#define HILL\n" })), n = LOW ? 60 : 92, half = 230;
      b.grid(n, n, (u, v) => { const x = (u - 0.5) * 2 * half, z = (v - 0.5) * 2 * half - 14; return [x, this.hillAt(x, z), z]; }, { s: 7, flip: true, color: (q, u, v) => q.tint((Math.floor(u * 37) + Math.floor(v * 29)) % 3 ? "#5b4a34" : "#4d4a33") });
      b.mesh(this.root, false, true);
    }

    /* ========== 소나무 ========== */
    /** 굽은 줄기에 구름처럼 층진 솔잎. trunk, leaf 두 덩어리에 더한다 */
    pine(trunk, leaf, x, y, z, h, seed, o = {}) {
      const r = rng(seed * 97 + 11), lean = (r() - 0.5) * 0.34, turn = r() * 6.28, wob = 0.05 + r() * 0.05;
      const spine = (t) => V3(x + Math.cos(turn) * h * (lean * t + Math.sin(t * 5.2 + seed) * wob), y + h * t, z + Math.sin(turn) * h * (lean * t * 0.6 + Math.cos(t * 4.4 + seed) * wob - wob));
      const bark = (b, t) => { const lo = lin("#6d5e54"), hi = lin("#b0633a"), k = smooth(0.18, 0.62, t); b.col = [lerp(lo.r, hi.r, k), lerp(lo.g, hi.g, k), lerp(lo.b, hi.b, k)]; };
      const R = h * (o.thin || 0.034), pts = Array.from({ length: 15 }, (_, k) => spine((k / 14) * 0.97 - 0.01));
      trunk.tube(pts, (t) => R * (1.12 - t * 0.86) + R * 0.9 * Math.pow(1 - Math.min(1, t * 9), 2), LOW ? 7 : 10, { s: 1.6, wrap: 2, color: bark });
      const pads = [], count = 7 + Math.floor(r() * 3);
      for (let k = 0; k < count; k++) {
        const t = lerp(0.46, 0.93, k / (count - 1)), a = turn + k * 2.4 + r() * 0.7, len = h * (0.36 - 0.24 * Math.pow((t - 0.42) / 0.55, 1.4)) * (0.8 + r() * 0.4), p0 = spine(t);
        const p2 = V3(p0.x + Math.cos(a) * len, p0.y + h * 0.03 + r() * h * 0.04, p0.z + Math.sin(a) * len), p1 = p0.clone().lerp(p2, 0.5).add(V3(0, h * 0.022 + r() * 0.2, 0));
        trunk.tube([p0, p1, p2], (q) => R * (0.44 - 0.3 * q) * (1.15 - t * 0.45), 5, { s: 1.6, wrap: 1, color: (b) => bark(b, 0.8) });
        const size = h * (0.15 + r() * 0.05) * (1.12 - t * 0.35);
        pads.push([p2.x, p2.y + size * 0.1, p2.z, size, size * 0.3], [lerp(p1.x, p2.x, 0.3) + (r() - 0.5) * size, p1.y + size * 0.3, lerp(p1.z, p2.z, 0.3) + (r() - 0.5) * size, size * 0.72, size * 0.24]);
      }
      const top = spine(0.98);
      pads.push([top.x, top.y + h * 0.01, top.z, h * 0.135, h * 0.062], [top.x + (r() - 0.5) * 1.2, top.y - h * 0.05, top.z + (r() - 0.5) * 1.2, h * 0.12, h * 0.05]);
      const cards = LOW ? 46 : 84;
      pads.forEach(([cx, cy, cz, rx, ry]) => {
        const shade = 0.82 + r() * 0.3, n0 = Math.round(cards * clamp(rx / (h * 0.15), 0.5, 1.2));
        for (let k = 0; k < n0; k++) {
          const a = r() * 6.2832, q = Math.pow(r(), 0.55), up = r() < 0.74, dx = Math.cos(a) * q, dz = Math.sin(a) * q, dy = (up ? 1 : -0.55) * Math.sqrt(Math.max(0, 1 - q * q)) + (r() - 0.5) * 0.25;
          const edge = 1 + (r() - 0.35) * 0.26, px = cx + dx * rx * edge, py = cy + dy * ry, pz = cz + dz * rx * edge, s = h * (0.034 + r() * 0.018) * (1.15 - q * 0.25);
          // 가지는 바깥 위쪽을 보며 비스듬히 선다
          const n = V3(dx * 0.9 + (r() - 0.5) * 1.1, 0.55 + dy * 0.5 + (r() - 0.5) * 0.8, dz * 0.9 + (r() - 0.5) * 1.1).normalize(), v = V3(dx * 0.6 + (r() - 0.5) * 0.7, 0.9, dz * 0.6 + (r() - 0.5) * 0.7), u = v.clone().cross(n).normalize();
          v.copy(n).cross(u);
          const N = V3(dx * 0.7, dy * 0.75 + 0.35, dz * 0.7).normalize(), k2 = shade * (0.34 + 0.66 * smooth(-0.7, 0.8, dy)) * (0.82 + r() * 0.36);
          leaf.col = [k2, k2, k2];
          const id = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => leaf.v(px + (u.x * i + v.x * j) * s, py + (u.y * i + v.y * j) * s, pz + (u.z * i + v.z * j) * s, N.x, N.y, N.z, (i + 1) / 2, (j + 1) / 2));
          leaf.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
        }
      });
    }

    leafMaterial() {
      if (this.leafMat) return this.leafMat;
      const map = A.tex("needles").map;
      this.leafMat = A.outdoor(A.std({ map, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 0.92, vertexColors: true, envMapIntensity: 0.7 }), { key: "leaf", fragHead: "#define LEAF\n" });
      this.leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.36, side: THREE.DoubleSide });
      return this.leafMat;
    }

    pines() {
      const trunk = new Batch("bark"), leaf = new Batch(this.leafMaterial());
      PINES.forEach(([x, z, h, s]) => { this.pine(trunk, leaf, x, 0, z, h, s); });
      trunk.mesh(this.root);
      const l = leaf.mesh(this.root);
      l.customDepthMaterial = this.leafDepth;

      // 숲: 소나무 세 그루를 사진처럼 찍어 담장 밖에 여러 그루 세운다
      const r = rng(66), kinds = [4, 17, 29].map((seed) => {
        const t = new Batch("bark"), f = new Batch(this.leafMaterial()), g = new THREE.Scene();
        this.pine(t, f, 0, 0, 0, 14.4, seed, { thin: 0.022 });
        t.mesh(g, false, false); f.mesh(g, false, false);
        g.add(new THREE.HemisphereLight(0xffffff, 0x777777, 2.6));
        const sun = new THREE.DirectionalLight(0xffffff, 1.6);
        sun.position.set(6, 9, 4);
        g.add(sun);
        const cam = new THREE.OrthographicCamera(-8, 8, 16, 0, 0.1, 60);
        cam.position.set(0, 0, 30);
        const rt = new THREE.WebGLRenderTarget(LOW ? 256 : 512, LOW ? 256 : 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), R = this.renderer, old = [R.toneMapping, R.outputEncoding];
        R.toneMapping = THREE.NoToneMapping;
        R.outputEncoding = THREE.LinearEncoding;
        R.setRenderTarget(rt);
        R.setClearColor(lin("#42583a"), 0);
        R.clear();
        R.render(g, cam);
        R.setRenderTarget(null);
        [R.toneMapping, R.outputEncoding] = old;
        g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
        return rt.texture;
      });
      const spots = [[], [], []];
      let guard = 0;
      const want = LOW ? 230 : 430;
      for (let n = 0; n < want && guard < 6000; guard++) {
        const x = (r() - 0.5) * 330, z = -200 + r() * 330, out = Math.max(Math.abs(x) - 50, -84 - z, z - 62);
        if (out < 0 || (Math.abs(x) < 16 && z > 40)) continue;
        if (r() > 1.25 - out / 90) continue;
        n++;
        const s = 0.8 + r() * 0.75;
        spots[n % 3].push([x, this.hillAt(x, z) - 0.3, z, r() * 3.14, [s * (r() > 0.5 ? 1 : -1), s, s]]);
      }
      kinds.forEach((map, k) => {
        const g = new Batch(null);
        for (const a of [0, Math.PI / 2]) {
          g.at(0, 0, 0, a);
          const id = [[-8, 0, 0, 0], [8, 0, 1, 0], [8, 16, 1, 1], [-8, 16, 0, 1]].map(([x, y, u, v]) => g.v(x, y, 0, 0, 0.75, 0.66, u, v));
          g.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
        }
        const m = A.outdoor(A.std({ map, color: new THREE.Color(0.5, 0.56, 0.62), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.6 }), { key: "far", fragHead: "#define LEAF\n#define FAR\n" });
        many(g.geometry(), m, spots[k], { parent: this.root, receive: false }).renderOrder = 4;
      });
    }

    /* ========== 기와지붕 ========== */
    /**
     * 처마가 네 귀에서 들리고 밖으로 휘는 한식 지붕.
     * a, b = 처마까지의 가로/세로 절반, g = 합각이 서는 자리, y0 = 처마 높이, top = 용마루 높이
     * wall = [벽 절반 가로, 벽 절반 세로, 도리 높이]. skirt이면 위층 벽에 닿는 아래층 지붕이다
     */
    roof(o) {
      const { a, b, g, y0, top, wall, lift = 1.9, push = 0.55, k = 0.4, ov = 0.9, pitch = 0.62, skirt = false, sides = [1, -1], back = true } = o;
      const T = o.tile, W = o.wood, zg = b - (a - g), sh = (b - zg) / b, H = top - y0, r = pitch * 0.27;
      const prof = (s) => y0 + H * ((1 - k) * s + k * s * s);
      const bend = (u, q) => [Math.pow(u, 3.2) * Math.pow(1 - q, 1.5), Math.pow(u, 3) * (1 - q) * (1 - q)];
      const front = (x, z, d) => {
        const s = (b - z) / b, q = Math.min(1, s / sh), w = z > zg ? g + (z - zg) : g + ov, [e, f] = bend(Math.min(1, Math.abs(x) / w), q);
        return [x + Math.sign(x) * push * f, prof(s) + lift * e, (z + push * f) * d];
      };
      const flank = (z, x, d) => {
        const q = clamp((a - x) / (a - g)), w = Math.max(0.01, zg + (x - g)), [e, f] = bend(Math.min(1, Math.abs(z) / w), q);
        return [(x + push * f) * d, prof(q * sh) + lift * e, z + Math.sign(z) * push * f];
      };
      const faces = back ? [1, -1] : [1];
      // 1. 암키와 바닥면
      T.tint("#8d929c", 0.62);
      for (const d of faces) {
        T.grid(30, 8, (u, v) => { const z = lerp(b, zg, v), w = g + (z - zg); return front((u * 2 - 1) * w, z, d); }, { s: 2.4, flip: d < 0 });
        if (!skirt) T.grid(14, 9, (u, v) => front((u * 2 - 1) * (g + ov), lerp(zg, 0, v), d), { s: 2.4, flip: d < 0 });
      }
      for (const d of sides) T.grid(22, 8, (u, v) => { const x = lerp(a, g, v); return flank((1 - u * 2) * (zg + (x - g)), x, d); }, { s: 2.4, flip: d < 0 });

      // 2. 수키와 줄: 반원 관이 처마에서 용마루까지 이어지고 끝에 막새가 붙는다
      const column = (f, z0, z1, n) => {
        const P = [], N = LOW ? [[1, 0], [0, 1], [-1, 0]] : [[1, 0], [0.62, 0.78], [-0.62, 0.78], [-1, 0]];
        for (let j = 0; j <= n; j++) { const z = lerp(z0, z1, j / n), p = f(0, z), q = f(0.05, z), m = f(0, lerp(z0, z1, Math.min(1, j / n + 0.04))), e = f(0, lerp(z0, z1, Math.max(0, j / n - 0.04))); P.push([p, q, [m[0] - e[0], m[1] - e[1], m[2] - e[2]]]); }
        let last = null, run = 0;
        P.forEach(([p, q, t], j) => {
          const s = V3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), al = V3(...t).normalize(), n3 = s.clone().cross(al).normalize();
          if (n3.y < 0) n3.negate();
          if (j) run += Math.hypot(p[0] - P[j - 1][0][0], p[1] - P[j - 1][0][1], p[2] - P[j - 1][0][2]);
          const ring = N.map(([c, h], i) => {
            const at = [p[0] + s.x * c * r + n3.x * h * r, p[1] + s.y * c * r + n3.y * h * r + 0.02, p[2] + s.z * c * r + n3.z * h * r];
            return { at, id: T.v(at[0], at[1], at[2], s.x * c + n3.x * h, s.y * c + n3.y * h, s.z * c + n3.z * h, i * 0.12, run / 2.4) };
          });
          if (last) for (let i = 0; i < ring.length - 1; i++) {
            const o0 = last[i].at, B1 = V3(last[i + 1].at[0] - o0[0], last[i + 1].at[1] - o0[1], last[i + 1].at[2] - o0[2]), C1 = V3(ring[i].at[0] - o0[0], ring[i].at[1] - o0[1], ring[i].at[2] - o0[2]), nn = B1.cross(C1);
            const a0 = last[i].id, a1 = last[i + 1].id, b0 = ring[i].id, b1 = ring[i + 1].id;
            nn.dot(n3) + nn.dot(s) * N[i][0] > 0 ? T.i.push(a0, a1, b1, a0, b1, b0) : T.i.push(a0, b1, a1, a0, b0, b1);
          }
          if (!j) { // 막새
            const c = [p[0] + n3.x * r * 0.25, p[1] + n3.y * r * 0.25, p[2] + n3.z * r * 0.25], out = al.clone().negate(), R = r * 1.12, pts = [], uv = [];
            for (let i = 0; i < (LOW ? 6 : 8); i++) { const g2 = (i / (LOW ? 6 : 8)) * 6.2832; pts.push([c[0] + (s.x * Math.cos(g2) + n3.x * Math.sin(g2)) * R + out.x * 0.05, c[1] + (s.y * Math.cos(g2) + n3.y * Math.sin(g2)) * R + out.y * 0.05, c[2] + (s.z * Math.cos(g2) + n3.z * Math.sin(g2)) * R + out.z * 0.05]); uv.push([0.1 + Math.cos(g2) * 0.05, 0.1 + Math.sin(g2) * 0.05]); }
            T.poly(pts, [out.x, out.y, out.z], uv);
          }
          last = ring;
        });
      };
      T.tint("#a3a8b3", 0.8);
      const n = Math.floor((a * 2) / pitch), m = Math.floor((b * 2) / pitch), seg = o.seg || (LOW ? 4 : 7);
      for (let i = 0; i <= n; i++) {
        const x = -a + pitch * 0.5 + i * pitch, w = Math.abs(x);
        if (w > a - 0.25) continue;
        const end = w <= (skirt ? g : g + ov - 0.2) ? (skirt ? zg : 0.12) : zg + Math.max(0, w - g);
        if (b - end < 0.35) continue;
        for (const d of faces) column((e, z) => front(x + e, z, d), b, end, Math.max(2, Math.round(seg * ((b - end) / b) + 1)));
      }
      for (let i = 0; i <= m; i++) {
        const z = -b + pitch * 0.5 + i * pitch, w = Math.abs(z);
        if (w > b - 0.25 || (!back && z < -b * 0.35)) continue;
        const end = w <= zg ? g : g + (w - zg);
        if (a - end < 0.35) continue;
        for (const d of sides) column((e, x) => flank(z + e, x, d), a, end, Math.max(2, Math.round(seg * 0.6)));
      }

      // 3. 처마 끝(평고대)과 처마 밑 개판
      const eave = [];
      const edge = (f, half, d, flip) => {
        const line = (u) => f((u * 2 - 1) * half);
        T.tint("#7f848f", 0.6).grid(36, 1, (u, v) => { const p = line(u); return [p[0], p[1] - v * 0.16, p[2]]; }, { flip });
        W.tint(RED, 0.9).grid(36, 1, (u, v) => { const p = line(u), n2 = d(-0.12 - v * 0.02); return [p[0] + n2[0], p[1] - 0.16 - v * 0.26, p[2] + n2[1]]; }, { flip });
        eave.push([line, d]);
      };
      for (const d of faces) edge((x) => front(clamp(x, -a, a), b, d), a, (q) => [0, q * d], d > 0);
      for (const d of sides) edge((z) => flank(clamp(z, -b, b), a, d), b, (q) => [q * d, 0], d < 0);

      const [wx, wz, wy] = wall, plate = (p, alongX, d) => (alongX ? V3(clamp(p[0], -wx, wx), wy, wz * d) : V3(wx * d, wy, clamp(p[2], -wz, wz)));
      const soffit = (line, alongX, d) => W.tint("#6a3a2b", 0.62).grid(36, 2, (u, v) => { const p = line(u), q = plate(p, alongX, d); return [lerp(p[0], q.x, v), lerp(p[1] - 0.4, q.y + 0.24, v), lerp(p[2], q.z, v)]; }, { flip: alongX ? d > 0 : d < 0, s: 3 });
      let at = 0;
      const rafters = [], flying = [];
      const lay = (line, alongX, d, half, half2) => {
        soffit(line, alongX, d);
        const step = 0.86, cnt = Math.floor((half * 2) / step);
        for (let i = 0; i <= cnt; i++) {
          const u = (i + 0.5) / (cnt + 1), p = line(u), q = plate(p, alongX, d), out = V3(p[0], p[1] - 0.62, p[2]);
          if (!back && out.z < -b * 0.35) continue;
          const over = alongX ? Math.abs(p[0]) - wx : Math.abs(p[2]) - wz;
          if (over > (alongX ? a - wx : b - wz) * 0.9) continue;
          const dir = out.clone().sub(q), l = dir.length();
          dir.multiplyScalar(1 / l);
          rafters.push(between(q.clone().addScaledVector(dir, -0.4), q.clone().addScaledVector(dir, l * 0.78)));
          flying.push(between(q.clone().addScaledVector(dir, l * 0.55).add(V3(0, 0.2, 0)), out.clone().addScaledVector(dir, -0.16).add(V3(0, 0.13, 0))));
        }
      };
      for (const d of faces) lay(eave[at++][0], true, d, a);
      for (const d of sides) lay(eave[at++][0], false, d, b);

      // 4. 마루: 추녀마루, 내림마루, 용마루와 취두
      const M = (w, h) => [[-w, -0.25], [w, -0.25], [w, h * 0.3], [w * 0.8, h * 0.34], [w * 0.8, h * 0.64], [w * 0.92, h * 0.68], [w * 0.5, h], [-w * 0.5, h], [-w * 0.92, h * 0.68], [-w * 0.8, h * 0.64], [-w * 0.8, h * 0.34], [-w, h * 0.3]];
      T.tint("#8a8f9b", 0.72);
      for (const d of faces) for (const e of [1, -1]) {
        const hip = Array.from({ length: 9 }, (_, i) => { const t = i / 8, z = lerp(zg - (skirt ? 0 : 0.3), b - 0.1, t), p = front((g + (z - zg)) * e * 0.999, z, d); return [p[0], p[1] + 0.1 + 0.34 * Math.pow(t, 6), p[2]]; });
        T.sweep(hip, M(0.27, 0.62), { s: 1.6 });
        // 잡상: 추녀마루 끝에 줄지어 앉은 작은 짐승들
        if (o.beasts) for (let i = 0; i < 5; i++) {
          const t = 0.72 + i * 0.05, z = lerp(zg, b, t), p = front((g + (z - zg)) * e * 0.999, z, d);
          T.lathe(p[0], p[2], [[0.13, p[1] + 0.68], [0.17, p[1] + 0.8], [0.12, p[1] + 1.0], [0.13, p[1] + 1.1], [0.05, p[1] + 1.24], [0, p[1] + 1.26]], 6);
        }
        if (!skirt) T.sweep(Array.from({ length: 8 }, (_, i) => { const p = front((g + ov - 0.4) * e, lerp(0.5, zg + 0.35, i / 7), d); return [p[0], p[1] + 0.12 + (i === 7 ? 0.1 : 0), p[2]]; }), M(0.28, 0.72), { s: 1.6 });
      }
      if (skirt) {
        const y = prof(sh) + 0.05, sec = M(0.24, 0.6);
        for (const d of faces) T.sweep([[-g, y, zg * d], [g, y, zg * d]], sec, { s: 1.6 });
        for (const d of sides) T.sweep([[g * d, y, -zg], [g * d, y, zg]], sec, { s: 1.6 });
      } else {
        const L = g + ov - 0.35, ry = (x) => top + 0.1 + 0.55 * Math.pow(Math.abs(x) / L, 2.6), h = o.crest || 1.25;
        T.sweep(Array.from({ length: 17 }, (_, i) => { const x = lerp(-L, L, i / 16); return [x, ry(x), 0]; }), M(0.34, h), { s: 1.6 });
        T.tint("#8f949e", 0.78);
        for (const e of [1, -1]) { // 취두
          const X = (L - 0.12) * e, Y = ry(L), s = h * 1.12, out = [[-0.62, -0.2], [0.34, -0.2], [0.4, 0.9], [0.16, 1.42], [-0.26, 1.72], [-0.7, 1.6], [-0.42, 1.36], [-0.3, 1.06], [-0.62, 0.72]].map(([u, v]) => [X + u * e * s, Y + v * s]);
          for (const q of [1, -1]) T.poly(out.map(([x, y]) => [x, y, 0.3 * q]), [0, 0, q], out.map(([x, y]) => [x / 2, y / 2]));
          out.forEach((p, i) => { const q = out[(i + 1) % out.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; T.poly([[p[0], p[1], -0.3], [q[0], q[1], -0.3], [q[0], q[1], 0.3], [p[0], p[1], 0.3]], [((q[1] - p[1]) / l) * e, (-(q[0] - p[0]) / l) * e, 0], [[0, 0], [0.3, 0], [0.3, 0.3], [0, 0.3]]); });
        }
        // 합각 벽과 박공널
        for (const e of sides) {
          const X = (g + 0.12) * e, base = prof(sh) - 0.1;
          (o.gable || W).tint(o.gableTone || "#5b2f24", 0.9).grid(16, 5, (u, v) => { const z = (u * 2 - 1) * zg, y1 = prof((b - Math.abs(z)) / b) - 0.12; return [X, lerp(base, Math.max(base, y1), v), z]; }, { flip: e > 0, s: 1.4 });
          for (const d of [1, -1]) W.tint(RED, 0.75).sweep(Array.from({ length: 7 }, (_, i) => { const p = front((g + ov + 0.02) * e, lerp(0, zg + 0.1, i / 6), d); return [p[0], p[1] - 0.42, p[2]]; }), [[-0.07, -0.42], [0.07, -0.42], [0.07, 0.4], [-0.07, 0.4]], { s: 2 });
        }
      }
      return { rafters, flying, front, flank, prof, zg };
    }

    /** 서까래와 부연: 초록 몸통, 끝에는 흰·붉은·푸른 띠와 연꽃 */
    rafterMeshes(list, flying, parent) {
      const part = (seg, off, r, tip) => {
        const b = new Batch("paint"), n = seg, ring = (z0, z1, hex, k = 1) => {
          b.tint(hex, k);
          for (let j = 0; j < n; j++) {
            const a0 = off + (j / n) * 6.2832, a1 = off + ((j + 1) / n) * 6.2832, am = (a0 + a1) / 2;
            if (Math.sin(am) > 0.9) continue; // 윗면은 지붕널에 가려 보이지 않는다
            b.poly([[Math.cos(a0) * r, Math.sin(a0) * r, z0], [Math.cos(a1) * r, Math.sin(a1) * r, z0], [Math.cos(a1) * r, Math.sin(a1) * r, z1], [Math.cos(a0) * r, Math.sin(a0) * r, z1]], [Math.cos(am), Math.sin(am), 0], [[0, z0], [0.2, z0], [0.2, z1], [0, z1]]);
          }
        };
        if (LOW) { ring(0, 0.86, GREEN, 0.92); ring(0.86, 0.935, ORANGE); ring(0.935, 1, BLUE); }
        else { ring(0, 0.84, GREEN, 0.92); ring(0.84, 0.875, WHITE); ring(0.875, 0.93, ORANGE); ring(0.93, 0.945, WHITE); ring(0.945, 1, BLUE); }
        const cap = (r0, r1, hex) => { b.tint(hex); for (let j = 0; j < n; j++) { const a0 = off + (j / n) * 6.2832, a1 = off + ((j + 1) / n) * 6.2832, q = [[r1, a0], [r1, a1], [r0, a1], [r0, a0]].slice(0, r0 ? 4 : 3).map(([g, a]) => [Math.cos(a) * g * r, Math.sin(a) * g * r, 1]); b.poly(q, [0, 0, 1], q.map(() => [0.5, 0.5])); } };
        tip.forEach(([r0, r1, hex]) => cap(r0, r1, hex));
        return b.geometry();
      };
      many(LOW ? part(5, 0, 0.17, [[0, 0.7, "#a8402e"], [0.7, 1, WHITE]]) : part(6, 0, 0.17, [[0, 0.3, GOLD], [0.3, 0.75, "#a8402e"], [0.75, 1, WHITE]]), A.mat("paint"), list, { parent, dim: true });
      many(part(4, Math.PI / 4, 0.17, [[0, 0.5, "#a8402e"], [0.5, 1, WHITE]]), A.mat("paint"), flying, { parent, dim: true });
    }

    /** 공포: 기둥 위에서 처마를 받치는 짜임. 앞으로 세 번 내민다. 폰에서는 가려지는 안쪽 부재를 뺀다 */
    bracketGeometry() {
      const b = new Batch("paint"), up = "#9b3d2b";
      // 옆으로 뻗은 첨차: 끝 아래쪽을 둥글게 접는다
      const arm = (y, z, half, h, t) => {
        const P = [[-half, y + h], [-half, y + h * 0.45], [-half * 0.72, y], [half * 0.72, y], [half, y + h * 0.45], [half, y + h]];
        b.tint(GREEN, 1.05);
        for (const d of LOW ? [1] : [1, -1]) b.poly(P.map(([x, q]) => [x, q, z + (t / 2) * d]), [0, 0, d], P.map(([x, q]) => [x / 2, q / 2]));
        b.tint(up);
        b.poly([[-half * 0.72, y, z - t / 2], [half * 0.72, y, z - t / 2], [half * 0.72, y, z + t / 2], [-half * 0.72, y, z + t / 2]], [0, -1, 0], [[0, 0], [1, 0], [1, 0.1], [0, 0.1]]);
        b.tint(WHITE, 0.9);
        for (const e of [1, -1]) { b.poly([[half * e, y + h * 0.45, z - t / 2], [half * e, y + h * 0.45, z + t / 2], [half * e, y + h, z + t / 2], [half * e, y + h, z - t / 2]], [e, 0, 0], [[0, 0], [0.1, 0], [0.1, 0.2], [0, 0.2]]); b.poly([[half * e, y + h * 0.45, z - t / 2], [half * e, y + h * 0.45, z + t / 2], [half * 0.72 * e, y, z + t / 2], [half * 0.72 * e, y, z - t / 2]], [0.6 * e, -0.8, 0], [[0, 0], [0.1, 0], [0.1, 0.2], [0, 0.2]]); }
      };
      // 앞으로 내민 살미: 끝이 소 혀처럼 위로 들린다
      const tongue = (y, z1, h, t) => {
        const P = [[-0.1, y], [z1 - 0.5, y], [z1 - 0.12, y + h * 0.34], [z1 + 0.2, y + h * 1.1], [z1 - 0.16, y + h * 0.86], [z1 - 0.34, y + h], [-0.1, y + h]];
        b.tint(GREEN, 0.95);
        for (const d of [1, -1]) { b.poly([P[0], P[1], P[5], P[6]].map(([z, q]) => [(t / 2) * d, q, z]), [d, 0, 0], [[0, 0], [1, 0], [1, 0.2], [0, 0.2]]); b.poly([P[1], P[2], P[4], P[5]].map(([z, q]) => [(t / 2) * d, q, z]), [d, 0, 0], [[0, 0], [1, 0], [1, 0.2], [0, 0.2]]); b.poly([P[2], P[3], P[4]].map(([z, q]) => [(t / 2) * d, q, z]), [d, 0, 0], [[0, 0], [1, 0], [1, 0.2]]); }
        b.tint(up, 1.1);
        for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 4]]) { const p = P[i], q = P[j], l = Math.hypot(q[0] - p[0], q[1] - p[1]); b.poly([[-t / 2, p[1], p[0]], [t / 2, p[1], p[0]], [t / 2, q[1], q[0]], [-t / 2, q[1], q[0]]], [0, -(q[0] - p[0]) / l || 0.01, (q[1] - p[1]) / l], [[0, 0], [0.1, 0], [0.1, 0.2], [0, 0.2]]); }
      };
      const cube = (x, y, z, s = 0.27) => { b.tint(ORANGE, 0.95).box(x, y + 0.1, z, s, 0.2, s, { skip: "-y+y" }); };
      b.tint(ORANGE).box(0, 0.16, 0, 0.66, 0.32, 0.66, LOW ? {} : { b: 0.05 });
      const step = 0.56, h = 0.27, t = 0.2;
      for (let q = 0; q < 3; q++) {
        const y = 0.32 + q * 0.5;
        tongue(y, step * (q + 1) + 0.3, h, t);
        for (let j = LOW ? q : 0; j <= q; j++) { const half = j === q ? 0.62 : 0.92; arm(y, step * j, half, h, t); if (!LOW) for (const x of [-half + 0.15, half - 0.15, 0]) cube(x, y + h, step * j); }
        if (!LOW) cube(0, y + h, step * (q + 1));
      }
      arm(1.82, step * 3, 0.62, h, t);
      return b.geometry();
    }

    /* ========== 단청과 창호 그림 ========== */
    dancheong() {
      if (this.danMat) return this.danMat;
      const cv = A.canvas(1024, 128), c = cv.getContext("2d"), n = A.fbm(256, 8, 5, 140);
      c.fillStyle = GREEN; c.fillRect(0, 0, 1024, 128);
      const half = (dir) => {
        c.save();
        if (dir < 0) { c.translate(1024, 0); c.scale(-1, 1); }
        c.beginPath(); c.rect(0, 0, 330, 128); c.clip();
        // 휘: 색띠가 연꽃을 감싸며 겹겹이 번진다
        const ring = [["#7a2c20", 176], [WHITE, 160], [GOLD, 154], [ORANGE, 140], [WHITE, 124], ["#5b86a8", 118], [BLUE, 106], [WHITE, 90], ["#6f9c80", 85]];
        for (const cx of [104]) ring.forEach(([f, r]) => { c.fillStyle = f; c.beginPath(); c.ellipse(cx, 64, r * 0.98, r, 0, 0, 6.2832); c.fill(); });
        for (const y of [0, 128]) [[ORANGE, 40], [WHITE, 29], ["#7a2c20", 24], [GOLD, 11]].forEach(([f, r]) => { c.fillStyle = f; c.beginPath(); c.arc(214, y, r, 0, 6.2832); c.fill(); });
        // 연꽃
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * 6.2832;
          c.save(); c.translate(104 + Math.cos(a) * 38, 64 + Math.sin(a) * 38); c.rotate(a);
          c.fillStyle = WHITE; c.beginPath(); c.ellipse(0, 0, 25, 14, 0, 0, 6.2832); c.fill();
          c.fillStyle = "#b8493a"; c.beginPath(); c.ellipse(-1, 0, 20, 10, 0, 0, 6.2832); c.fill();
          c.fillStyle = "#d98a72"; c.beginPath(); c.ellipse(-7, 0, 11, 6, 0, 0, 6.2832); c.fill();
          c.restore();
        }
        [["#2f5a4b", 19], [WHITE, 14], [GOLD, 11], ["#7a2c20", 4]].forEach(([f, r]) => { c.fillStyle = f; c.beginPath(); c.arc(104, 64, r, 0, 6.2832); c.fill(); });
        [[INK, 0, 9], [WHITE, 9, 5], [ORANGE, 14, 9], [WHITE, 23, 4], [BLUE, 27, 8]].forEach(([f, x, w]) => { c.fillStyle = f; c.fillRect(x, 0, w, 128); });
        c.restore();
      };
      half(1); half(-1);
      for (const y of [0, 117]) { c.fillStyle = INK; c.fillRect(0, y, 1024, 11); c.fillStyle = WHITE; c.fillRect(0, y ? 113 : 11, 1024, 4); }
      const im = c.getImageData(0, 0, 1024, 128), d = im.data; // 바랜 자국
      for (let i = 0, k = 0; i < d.length; i += 4, k++) { const v = 0.66 + n[((k >> 10) * 2 % 256) * 256 + (k % 256)] * 0.5; d[i] *= v; d[i + 1] *= v; d[i + 2] *= v; }
      c.putImageData(im, 0, 0);
      this.danMat = A.outdoor(A.std({ map: A.texture(cv, { repeat: false }), roughness: 0.78, vertexColors: true }), { key: "dan" });
      return this.danMat;
    }

    /** 띠살문: 창호지로 안의 불빛이 비친다 */
    doorMaterial() {
      if (this.doorMat) return this.doorMat;
      const w = 256, h = 1024, a = A.fbm(256, 8, 4, 150), draw = (lit) => {
        const cv = A.canvas(w, h), c = cv.getContext("2d");
        const g = c.createLinearGradient(0, 60, 0, 760);
        lit ? [[0, "#8d5a26"], [0.35, "#e0a050"], [0.75, "#f2bb68"], [1, "#c98a42"]].forEach(([t, f]) => g.addColorStop(t, f)) : g.addColorStop(0, "#d8c7a0");
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        const wood = lit ? "#000000" : "#5e2c1f", bar = (x, y, bw, bh) => c.fillRect(x, y, bw, bh);
        c.fillStyle = wood;
        for (let x = 36; x < w - 24; x += 20.5) bar(x, 40, 6, 730);
        for (const [y0, k] of [[56, 6], [352, 7], [672, 5]]) for (let i = 0; i < k; i++) bar(24, y0 + i * 18, w - 48, 6);
        for (const y of [0, 770, 984]) bar(0, y, w, 40);
        bar(0, 0, 26, h); bar(w - 26, 0, 26, h);
        if (lit) { bar(0, 770, w, h - 770); return cv; }
        // 아래 궁판: 연꽃 그림
        c.fillStyle = "#3b6655"; bar(34, 818, w - 68, 158);
        for (let k = -3; k <= 3; k++) { c.save(); c.translate(128, 930); c.rotate(k * 0.36); c.fillStyle = "#d8b9a6"; c.beginPath(); c.ellipse(0, -46, 15, 42, 0, 0, 6.2832); c.fill(); c.fillStyle = "#a84a3a"; c.beginPath(); c.ellipse(0, -42, 11, 35, 0, 0, 6.2832); c.fill(); c.restore(); }
        c.strokeStyle = "#c79f4d"; c.lineWidth = 4; c.strokeRect(38, 822, w - 76, 150);
        const im = c.getImageData(0, 0, w, h), d = im.data;
        for (let i = 0, k = 0; i < d.length; i += 4, k++) { const v = 0.72 + a[((k >> 8) % 256) * 256 + (k % 256)] * 0.42; d[i] *= v; d[i + 1] *= v; d[i + 2] *= v; }
        c.putImageData(im, 0, 0);
        return cv;
      };
      const cv = draw(false), px = cv.getContext("2d").getImageData(0, 0, w, h).data, ht = new Float32Array(w * h);
      for (let i = 0; i < ht.length; i++) ht[i] = px[i * 4 + 1] < 90 ? 1 : 0;
      this.doorMat = A.outdoor(A.std({ map: A.texture(cv, { repeat: false }), emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.85, emissiveMap: A.texture(draw(true), { repeat: false }), normalMap: A.normalTexture(ht, w, h, 1.1, false), roughness: 0.8, vertexColors: true }), { key: "door", glow: "totalEmissiveRadiance *= smoothstep(.55, 1., vColor.r);" });
      return this.doorMat;
    }

    /** 현판 하나 */
    sign(text, x, y, z, h, tilt = 0.2, ry = 0, parent = this.root) {
      const w = (h * (256 * text.length + 128)) / 352, g = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), A.std({ map: A.plaque(text), roughness: 0.6 }));
      const back = new Batch("paint");
      back.tint("#33241c").box(0, 0, -0.1, w + 0.06, h + 0.06, 0.18);
      back.mesh(g);
      g.add(face);
      g.position.set(x, y, z);
      g.rotation.set(tilt, ry, 0, "YXZ");
      parent.add(g);
      return g;
    }
  }

  return { World, HALL, PAGODA, LAMP, POND, PINES, POSTS, HAETAE, MOON, color: { RED, GREEN, PINE, BLUE, ORANGE, GOLD, WHITE, INK } };
})();
