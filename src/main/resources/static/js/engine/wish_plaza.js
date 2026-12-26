/**
 * 월등재 연등광장: 겨울밤 산사를 걸으며 소원을 걸고, 읽고, 응원하는 곳.
 * 풍경은 plaza_world.js와 plaza_temple.js, 등과 불꽃은 plaza_lantern.js, 사람은 plaza_people.js가 만든다.
 * 이 파일은 움직임과 시점, 날씨, 소원을 맡는다.
 */
(() => {
  const { LOW, SOFT, V3, clamp, lerp, smooth, lin, U } = window.PlazaArt;
  const { World, HALL, PAGODA, LAMP, POND, PINES, POSTS, HAETAE, wishColor } = window.PlazaWorld;
  const { Person, LOOKS, clearCache: clearPeopleCache } = window.PlazaPeople;

  const WALK = 3.5, RUN = 6.6, JUMP = 6.6, GRAVITY = 20;
  const CUSHION = -57.2;       // 방석 앞에 서는 자리
  const BOW_SEC = 4.6;         // 절 한 번
  const GREET_SEC = 2.5;       // 마주 보고 허리 숙이는 인사
  const COIN_AT = 0.42;        // 동전이 손을 떠나는 때
  const SKY_MAX = 18;          // 하늘에 떠 있는 소원 풍등
  const PRESENCE_MS = 650;     // 실시간 접속자 위치 동기화 간격(ms)
  const CHAT_BUBBLE_MS = 8500; // 머리 위 말풍선 유지 시간(ms)
  const LOOK_KEYS = ["me", "seoyeon", "jihun", "haneul", "minsu", "sua"];

  const hashString = (str) => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  /* 걸을 수 없는 자리. 네모 [x0, x1, z0, z1]와 둥근 자리 [x, z, 반지름] */
  const BOXES = [
    [LAMP.x - 1.55, LAMP.x + 1.55, LAMP.z - 1.55, LAMP.z + 1.55],
    ...PAGODA.map(([x, z]) => [x - 3.05, x + 3.05, z - 3.05, z + 3.05]),
    ...[1, -1].map((s) => [s * HAETAE[0] - 1.15, s * HAETAE[0] + 1.15, HAETAE[1] - 1.55, HAETAE[1] + 1.55]),
    [31.6, 60, -60, -9.4], [-60, -31.6, -60, -9.4],                          // 범종각과 명부전, 그 뒤
    [-60, -HALL.half + 0.5, -80, -35.2], [HALL.half - 0.5, 60, -80, -35.2],  // 법당 옆벽
    [-60, -HALL.open, -36.0, -35.0], [HALL.open, 60, -36.0, -35.0],          // 법당 앞벽
    [-11.0, 11.0, -80, -63.3], [-6.8, 6.8, -62.6, -60.8],                    // 불단과 공양상
    [-60, 60, -80, -72.0],
    [-60, -26.95, -45.5, -35.5], [26.95, 60, -45.5, -35.5],                  // 소원판
    [20.6, 24.4, -62.4, -57.6], [-24.2, -20.6, -61.6, -58.4]                 // 법고와 목탁
  ];
  const ROUNDS = [
    ...POSTS.map(([x, z]) => [x, z, 0.44]),
    ...PINES.map(([x, z, h]) => [x, z, h * 0.062]),
    ...[-4.1, 4.1].map((x) => [x, HALL.front, 0.66]),
    ...[1, -1].flatMap((s) => [-43.1, -50.7, -58.3, -65.9].map((z) => [s * 12.3, z, 0.92])),
    [POND.x, POND.z, POND.r + 0.75], [POND.x - 3.9, POND.z + 3.5, 0.2], [-26.7, 0.5, 1.0], [-25.6, -0.2, 1.1], [-24.5, -0.9, 1.0],
    [-41.2, 20, 0.6], [-41.9, 14.5, 0.6], [-40.6, 17.4, 0.6], [41.4, 21, 0.6], [41.9, 16.2, 0.6], [-30.4, 19.3, 0.6], [38.6, 2.6, 0.6], [40.4, 0.4, 0.6], [-39.2, 1.4, 0.6], [29.6, -6.8, 0.6], [-24.4, 19.9, 0.6]
  ];

  /* 광장에 온 사람들. zone은 거니는 곳 */
  const VISITORS = [
    { id: "visitor_1", name: "김서연", look: "seoyeon", zone: "courtyard", x: 3.2, z: 8.6, speed: 2.15, reply: "반갑습니다! 오늘도 평안하고 좋은 일만 가득하시길 바랍니다" },
    { id: "visitor_2", name: "박지훈", look: "jihun", zone: "courtyard", x: -3.4, z: 3.8, speed: 2.3, reply: "안녕하세요! 간절히 품은 소원이 꼭 이루어지길 응원합니다" },
    { id: "visitor_3", name: "이하늘", look: "haneul", zone: "temple", x: 5.4, z: -48.0, speed: 1.75, cushion: 3.2, wait: 6, reply: "법당에서 뵙게 되어 반갑습니다. 부처님 가피가 함께하길 기원합니다" },
    { id: "visitor_4", name: "정민수", look: "minsu", zone: "courtyard", x: 6.6, z: -4.5, speed: 2.25, reply: "연등이 참 아름답네요! 걸음마다 행운이 함께하시길 기원합니다" },
    { id: "visitor_5", name: "최수아", look: "sua", zone: "temple", x: -5.2, z: -45.5, speed: 2.1, cushion: -3.2, wait: 15, reply: "평온한 산사에서 만나 반갑습니다. 간절한 기도가 꼭 닿기를 바랍니다" }
  ];

  /* 머무는 자리: [x, z, 바라보는 x, z, 하는 일] */
  const SPOTS = {
    courtyard: [
      [0, -6.9, 0, -10, "palms"], [-3.2, -9.4, 0, -10, "palms"], [3.3, -10.6, 0, -10, "palms"],
      [-17.5, -8.9, -17.5, -13.5, "palms"], [17.5, -8.9, 17.5, -13.5, "palms"], [13.2, -12.6, 17.5, -13.5, "gaze"],
      [-3.4, 12.6, -8, 10.4, "gaze"], [3.6, 7.0, 8, 5, "photo"], [-3.7, 1.2, -8, -1, "photo"], [3.5, -3.6, 8, -5, "gaze"], [-3.5, -14.2, -8, -16, "gaze"], [3.6, 14.2, 8, 12, "gaze"],
      [1.6, 15.8, 0, -40, "photo"], [-1.8, 5.2, 0, -40, "gaze"], [2.0, -17.4, 0, -40, "photo"],
      [-12.9, 9.6, -18, 8, "look"], [-13.4, 5.2, -18, 8, "warm"], [9.6, -17.4, 13.7, -21.6, "photo"],
      [28.4, -12.6, 40, -18, "gaze"], [-28.6, -13.0, -40, -18, "palms"], [-23.0, 1.4, -25.6, -0.2, "look"], [21.8, 2.0, 27, -5, "gaze"], [1.4, 25.4, 9, 28, "gaze"]
    ],
    temple: [
      [0, -52.6, 0, -66, "palms"], [-6.6, -52.2, 0, -66, "gaze"], [6.8, -51.2, 0, -66, "palms"], [-20.8, -42.6, -28, -41.2, "look"], [21.0, -40.2, 28, -40.2, "look"],
      [19.4, -54.6, 22.4, -60, "gaze"], [-19.2, -55.6, -22.4, -60, "look"], [-2.0, -39.0, 0, 10, "warm"], [7.6, -40.4, 8, 10, "gaze"], [15.6, -62.6, 8, -66, "palms"]
    ]
  };

  const turnTo = (from, to, k) => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + d * k; };
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  class WishPlaza3DEngine {
    constructor() {
      this.container = null;
      this.canvas = null;
      this.renderer = null;
      this.scene = null;
      this.camera = null;
      this.world = null;
      this.clock = null;
      this.isRunning = false;
      this.animFrameId = null;
      this.keys = { up: false, down: false, left: false, right: false };
      this.cameraOrbit = { azimuth: 0, elevation: 0.09, distance: 10.5, isDragging: false, prevMouseX: 0, prevMouseY: 0 };
      this.cameraGoal = null;     // 절하거나 등을 올릴 때 천천히 맞추는 시점
      this.zoom = 1;              // 벽에 막히면 카메라가 다가온다
      this.player = {
        x: 0, y: 0, z: 17, vy: 0, isGrounded: true, speed: 0, held: 0, targetX: null, targetZ: null, stuck: 0,
        rotationY: Math.PI, isMoving: false, isPraying: false, prayPhase: 0, bowIndex: 0, isGreeting: false, greetTimer: 0, greetTargetUser: null, greetTargetId: null, greetSeq: 0, busy: 0,
        name: "월등재 도반", look: "me"
      };
      this.clientId = "";
      this.remotePlayers = new Map();
      this.onlineCount = 1;
      this.presenceTimer = null;
      this.presenceInFlight = false;
      this.presenceDirty = false;
      this.hasSyncedPresenceOnce = false;
      this.hasSpawnedOnce = false;
      this.labelsEl = null;
      this.myTagEl = null;
      this.myBubbleEl = null;
      this.myBubbleExpiresAt = 0;
      this.projVec = V3();
      this.lanterns = [];         // 줄에 건 연꽃등과 하늘의 풍등
      this.lanternIds = "";
      this.otherUsers = [];
      this.nearbyOtherUser = null;
      this.nearbyLantern = null;
      this.isNearShrine = this.isNearBuddhaAltar = this.isNearWishBoard = this.isNearOtherWishBoard = this.isNearCoinPond = false;
      this.fireworks = [];
      this.launching = [];        // 하늘로 올라가는 소원 풍등
      this.focusLaunch = null;
      this.timeline = [];         // 조금 뒤에 할 일 {delay, fn}
      this.fxList = [];           // 날아가는 동전 따위 {update(dt) → 끝났나}
      this.sessionMyWishes = [];  // 이번 접속에서 내가 건 소원
      this.coinCooldownUntil = 0;
      this.coinHole = { x: POND.x, y: 0.97, z: POND.z };
      this.weather = { mode: "auto", type: "clear", liveType: "clear", liveLabel: "서울 날씨 불러오는 중", tempC: null, snowAccumulation: 0, lastPlayerIndoor: false, lastHudUpdate: 0, fetchedOnce: false };
      this.plazaFulfillments = [];
      this.plazaPollTimer = null;
      this.fulfillmentPanelEl = null;
      this.fulfillmentPanelDismissed = false;
      this.weatherHudEl = this.blessingEl = this.hintEl = null;
      this.audioCtx = null;
    }

    /* ==========================================================================
       들어오고 나가기
       ========================================================================== */
    /** 광장을 짓는다. 단계마다 onStep(0~1)을 부르며 화면에 숨 쉴 틈을 준다. 다시 들어오면 지어 둔 광장을 그대로 쓴다 */
    async init(containerId = "wishPlazaSection", onStep = () => {}) {
      this.container = document.getElementById(containerId);
      this.canvas = document.getElementById("wishPlazaCanvas");
      if (!this.container || !this.canvas) return;
      if (!this.building) {
        this.building = this.build(onStep).catch((e) => {
          this.forget();
          throw e;
        });
      }
      await this.building;
      this.initLanterns();
      this.refreshMyWishBoard();
    }

    /** 지어 둔 광장을 버린다. 다음에 들어올 때 새 화면에 처음부터 다시 짓는다 */
    forget() {
      this.clearRemotePlayers();
      if (this.myTagEl && this.myTagEl.parentNode) this.myTagEl.parentNode.removeChild(this.myTagEl);
      this.myTagEl = this.myBubbleEl = null;
      if (typeof clearPeopleCache === "function") clearPeopleCache();
      const old = this.renderer, fresh = this.canvas.cloneNode();
      this.building = this.scene = this.world = this.renderer = this.slots = this.glowList = this.boardIds = this.focusLaunch = this.cameraGoal = null;
      [this.lanterns, this.launching, this.timeline, this.fxList, this.fireworks] = [[], [], [], [], []];
      this.lanternIds = "";
      this.canvas.replaceWith(fresh);
      this.canvas = fresh;
      if (old) old.dispose();
    }

    async build(onStep) {
      if (!this.renderer) {
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !SOFT, powerPreference: "high-performance" });
        const R = this.renderer;
        R.shadowMap.enabled = true;
        R.shadowMap.type = LOW ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
        R.shadowMap.autoUpdate = false;
        R.outputEncoding = THREE.sRGBEncoding;
        R.toneMapping = THREE.ACESFilmicToneMapping;
        R.toneMappingExposure = 1;
        R.physicallyCorrectLights = true;
        this.ratio = SOFT ? 0.7 : Math.min(window.devicePixelRatio || 1, LOW ? 1.6 : 1.75);
        // 다른 앱을 오래 쓰다 돌아오면 폰이 그래픽을 거두어 가기도 한다
        this.canvas.addEventListener("webglcontextlost", (e) => {
          if (e.target !== this.canvas) return;
          const open = this.isRunning;
          if (open) window.App.closeWishPlaza();
          this.forget();
          if (!open) return;
          ask({ title: "광장을 이어서 보여드리지 못했습니다", text: "기기의 그래픽 기능이 멈췄습니다. 다른 탭이나 앱을 닫고 광장을 다시 열어 주세요." });
        });
      }
      const R = this.renderer, scene = new THREE.Scene(), pause = () => new Promise((next) => setTimeout(next, 0));
      scene.fog = new THREE.FogExp2(0x1a2436, 0.0042);
      this.camera = new THREE.PerspectiveCamera(50, 1, 0.12, 1200);
      this.camera.layers.enable(1);
      this.setSize();
      window.PlazaArt.setup(R);
      const w = this.world = new World(scene, R);

      // 소원지는 사이트 글꼴로 쓴다. 글꼴이 늦으면 기다리지 않는다
      const fonts = document.fonts ? Promise.race([Promise.all(['700 30px "Gowun Batang"', '400 16px "Gowun Batang"'].map((f) => document.fonts.load(f, "소원"))), new Promise((next) => setTimeout(next, 1500))]).catch(() => {}) : null;

      const steps = [
        () => { w.sky(); w.lights(); w.mountains(); }, () => { w.order(5, () => w.hills()); w.order(1, () => w.ground()); }, () => w.order(2, () => w.pines()), () => w.hall(), () => { w.indoor = w.order(3, () => w.dim(() => w.interior())); },
        () => { w.stoneLamp(); w.pagodas(); w.haetae(); }, () => { w.pond(); w.coinPond(); }, () => w.wings(), () => { w.shrubs(); w.details(); w.strings(); },
        async () => { await fonts; w.fleets(); w.floats(); w.eaves(); w.dim(() => w.boards()); w.finishLights(); w.weather(); },
        () => this.buildPeople(scene)
      ];
      for (let k = 0; k < steps.length; k++) {
        await steps[k]();
        onStep((k + 1) / (steps.length + 2));
        await pause();
      }
      this.slots = w.wishSlots();
      this.puffs = this.buildBreath(scene);
      this.star = this.buildShootingStar(scene);
      this.buildSmoke(scene);
      this.scene = scene;
      this.clock = new THREE.Clock();
      this.applyWeatherType(this.weather.type);
      this.initLanterns();
      this.refreshMyWishBoard();
      this.refreshOtherWishBoard();
      this.bindEvents();

      // 첫 장면을 미리 한 번 그려, 들어섰을 때 멈칫하지 않게 한다
      this.update(0.001, 0);
      R.shadowMap.needsUpdate = true;
      R.compile(scene, this.camera);
      onStep((steps.length + 1) / (steps.length + 2));
      await pause();
      R.render(scene, this.camera);
      onStep(1);
      await pause();
    }

    start() {
      this.isRunning = true;
      this.container.classList.remove("hidden");
      this.resize();
      this.ensureClientIdentity();
      if (!this.hasSpawnedOnce) {
        this.hasSpawnedOnce = true;
        // 동시에 입장한 접속자들이 한 점에 겹치지 않도록 마당 입구에 살짝 흩어져 선다
        for (let k = 0; k < 10; k++) {
          const sx = (Math.random() - 0.5) * 4.8;
          const sz = 15.6 + (Math.random() - 0.5) * 2.4;
          if (!this.checkCollision(sx, sz, 0.55)) {
            this.player.x = sx;
            this.player.z = sz;
            this.player.y = this.getGroundElevation(sx, sz);
            this.snapCamera();
            break;
          }
        }
      }
      this.ensureOverlayUI();
      this.ensureWeatherHUD();
      this.updateOnlineHud();
      if (!this.weather.fetchedOnce) this.fetchSeoulWeather();
      this.refreshMyWishBoard();
      this.refreshOtherWishBoard();
      this.startPlazaServerSync();
      this.startPresenceSync();
      this.updateHudCount();
      this.clock.start();
      this.frame = 0;
      this.loop();
    }

    close() {
      this.isRunning = false;
      this.stopPlazaServerSync();
      this.stopPresenceSync();
      this.sendLeaveBeacon();
      this.clearRemotePlayers();
      if (this.myTagEl) this.myTagEl.style.display = "none";
      if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
      Object.keys(this.keys).forEach((k) => { this.keys[k] = false; });
      if (this.container) this.container.classList.add("hidden");
    }

    setSize() {
      const w = window.innerWidth, h = window.innerHeight, c = this.camera;
      this.renderer.setPixelRatio(this.ratio);
      this.renderer.setSize(w, h);
      c.aspect = w / h;
      c.fov = lerp(66, 50, clamp((c.aspect - 0.5) / 0.9)); // 세로 화면은 넓게 본다
      c.updateProjectionMatrix();
      if (this.world && this.world.stars) this.world.stars.material.uniforms.uPx.value = (this.ratio * h) / 760;
    }

    resize() {
      if (this.renderer && this.camera) this.setSize();
    }

    loop() {
      if (!this.isRunning) return;
      const gap = this.clock.getDelta(), dt = Math.min(gap, 0.1);
      this.update(dt, this.clock.elapsedTime);
      // 달은 제자리에 있으므로 폰에서는 그림자를 처음 한 번만 그리고, 컴퓨터에서는 걷는 사람을 따라 두 장면에 한 번 그린다
      this.world.frame = ++this.frame;
      this.renderer.shadowMap.needsUpdate = LOW ? this.frame === 1 : this.frame % 2 === 0;
      this.renderer.render(this.scene, this.camera);
      this.keepSmooth(gap);
      this.animFrameId = requestAnimationFrame(() => this.loop());
    }

    /** 느린 기기에서는 화면을 조금 덜 촘촘하게 그려 끊기지 않게 한다. gap은 앞 장면과의 사이(초) */
    keepSmooth(gap) {
      const s = this.pace || (this.pace = { n: 0, t: -1 }); // 들어선 뒤 1초는 재지 않는다
      s.t += Math.min(gap, 0.5); // 다른 창에 다녀온 긴 틈은 짧게 친다
      if (s.t <= 0 || (++s.n < 45 && s.t < 2)) return;
      const fps = s.n / s.t, slow = fps < 15, least = slow ? 0.6 : LOW ? 0.85 : 0.7, mirror = this.world.mirrorEvery;
      Object.assign(s, { n: 0, t: -0.3 });
      if (fps > 33) return;
      this.world.mirrorEvery = 4; // 물에 비친 풍경은 네 장면에 한 번
      if ((mirror === 4 || slow) && this.ratio > least) { this.ratio = Math.max(least, this.ratio * (slow ? 0.7 : 0.84)); this.setSize(); }
    }

    /* ==========================================================================
       걷기와 부딪힘
       ========================================================================== */
    checkCollision(px, pz, radius = 0.5) {
      const X = Math.abs(px);
      if (X > 43.6 - radius || pz > 44.9 - radius) return true;
      // 연못은 다리로만 건넌다
      if (pz > 21.6 - radius && X < 33.2 + radius && X > (pz > 42.4 ? 3.75 : 3.3) - radius) return true;
      // 계단 양옆 꽃밭과 기단
      if (pz < -23.6 && pz > HALL.front && X > (pz > -31.4 ? 9.6 : 31.2) - radius) return true;
      for (const [a, b, c, d] of BOXES) if (px > a - radius && px < b + radius && pz > c - radius && pz < d + radius) return true;
      for (const [x, z, r] of ROUNDS) if (Math.hypot(px - x, pz - z) < r + radius) return true;
      return false;
    }

    /** 발밑 높이: 다리, 문 앞 디딤돌, 돌계단 11단, 법당 마루 */
    getGroundElevation(px, pz) {
      const X = Math.abs(px);
      if (pz >= 22 && pz <= 42 && X <= 3.5) return 0.35 + Math.sin(((pz - 22) / 20) * Math.PI) * 0.55;
      if (pz > 42 && X <= 3.95) return 0.35;
      if (pz <= -21.91 && pz > -31.29 && X <= 9.7) return 0.38 + 0.347 * clamp(Math.floor((-21.91 - pz) / 0.84), 0, 10);
      if (pz <= -31.29 && X <= 32) return HALL.floor;
      return 0;
    }

    /** 처마 밑이나 법당 안인가(비와 눈이 닿지 않는 곳) */
    isPointIndoors(px, pz) {
      return pz <= -28.3 && Math.abs(px) <= 34;
    }

    inHall(px, pz) {
      return pz < HALL.front && Math.abs(px) < HALL.half;
    }

    /** 곧장 걸어갈 수 있는 길인가 */
    isClear(x0, z0, x1, z1, radius = 0.6) {
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.45);
      for (let k = 1; k <= n; k++) if (this.checkCollision(lerp(x0, x1, k / n), lerp(z0, z1, k / n), radius)) return false;
      return true;
    }

    jump() {
      const p = this.player;
      if (!p.isGrounded || p.isPraying || p.isGreeting || p.busy > 0) return;
      p.vy = JUMP;
      p.isGrounded = false;
    }

    /** 벽에 닿으면 벽을 따라 미끄러지고, 석등이나 사람처럼 좁은 것은 옆으로 비켜 돈다. 실제로 옮긴 거리를 돌려준다 */
    slide(who, vx, vz, dt, radius = 0.5) {
      const v = Math.hypot(vx, vz), n = Math.max(1, Math.ceil((v * dt) / 0.15)), step = (v * dt) / n, ux = vx / v, uz = vz / v, x0 = who.x, z0 = who.z;
      const free = (x, z) => !this.checkCollision(x, z, radius) && !this.bumps(who, x, z);
      const go = (x, z) => free(x, z) && ((who.x = x), (who.z = z), true);
      const opens = (s) => [0.7, 1.4, 2.1].some((w) => free(who.x - uz * s * w, who.z + ux * s * w) && free(who.x - uz * s * w + ux * 0.8, who.z + ux * s * w + uz * 0.8));
      for (let k = 0; k < n && v > 0; k++) {
        if (go(who.x + ux * step, who.z + uz * step)) continue;
        if (Math.abs(ux) > 0.35 && go(who.x + ux * step, who.z)) continue;
        if (Math.abs(uz) > 0.35 && go(who.x, who.z + uz * step)) continue;
        const s = who.side || 1, side = opens(s) ? s : opens(-s) ? -s : 0;
        if (!side) break;
        who.side = side;
        if (!go(who.x - uz * side * step, who.z + ux * side * step)) break;
      }
      return Math.hypot(who.x - x0, who.z - z0);
    }

    /** 다른 사람에게 다가가 부딪히는가(이미 겹쳤다면 멀어지는 쪽은 놓아준다) */
    bumps(who, x, z) {
      return [this.player, ...this.otherUsers].some((o) => {
        if (o === who || Math.abs(o.y - who.y) > 1.5) return false;
        const d = Math.hypot(o.x - x, o.z - z);
        return d < 0.9 && d < Math.hypot(o.x - who.x, o.z - who.z);
      });
    }

    movePlayer(dt) {
      const p = this.player, k = this.keys, a = this.cameraOrbit.azimuth;
      let dx = 0, dz = 0, near = 99;
      const still = p.isPraying || p.isGreeting || p.busy > 0;
      if (!still) {
        const f = (k.up ? 1 : 0) - (k.down ? 1 : 0), s = (k.right ? 1 : 0) - (k.left ? 1 : 0);
        dx = -Math.sin(a) * f + Math.cos(a) * s;
        dz = -Math.cos(a) * f - Math.sin(a) * s;
        if (f || s) p.targetX = p.targetZ = null;
        else if (p.targetX !== null) {
          dx = p.targetX - p.x; dz = p.targetZ - p.z;
          near = Math.hypot(dx, dz);
          if (near < 0.25) { p.targetX = p.targetZ = null; dx = dz = 0; }
        }
      }
      const l = Math.hypot(dx, dz), go = l > 0.001;
      // 걷다가 계속 가면 걸음이 빨라진다. 도착할 때는 늦춘다
      p.held = go ? p.held + dt : 0;
      const want = go ? Math.min(lerp(WALK, RUN, smooth(0.9, 2.2, p.held)), near * 2.6 + 0.8) : 0;
      p.speed += clamp(want - p.speed, -dt * 20, dt * 13);
      if (go) p.rotationY = turnTo(p.rotationY, Math.atan2(dx, dz), 1 - Math.exp(-dt * 9));
      if (p.speed > 0.05 && !still) {
        const ux = go ? dx / l : Math.sin(p.rotationY), uz = go ? dz / l : Math.cos(p.rotationY), moved = this.slide(p, ux * p.speed, uz * p.speed, dt);
        if (moved < p.speed * dt * 0.3) p.speed = Math.min(p.speed, 1.2);
        // 가려던 곳이 막혀 있으면 그만둔다
        p.stuck = p.targetX !== null && moved < p.speed * dt * 0.5 ? p.stuck + dt : 0;
        if (p.stuck > 0.5) p.targetX = p.targetZ = null;
      }
      p.isMoving = p.speed > 0.25 && !still;

      const ground = this.getGroundElevation(p.x, p.z);
      if (!p.isGrounded) {
        p.y += p.vy * dt;
        p.vy -= GRAVITY * dt;
        if (p.y <= ground) { p.y = ground; p.vy = 0; p.isGrounded = true; }
      } else p.y += (ground - p.y) * (1 - Math.exp(-dt * 13)); // 계단에서 툭툭 튀지 않게
      if (Math.abs(p.y - ground) < 0.004) p.y = ground;
    }

    /* ==========================================================================
       사람들
       ========================================================================== */
    buildPeople(scene) {
      const floor = (x, z) => this.getGroundElevation(x, z);
      const me = this.me = new Person(LOOKS.me, scene, true);
      me.ground = floor;
      this.playerGroup = me.root;
      this.handLantern = this.world.handLotus();
      me.body.add(this.handLantern);
      if (!LOW) { this.handLight = new THREE.PointLight(lin("#ffc4a0"), 9, 8, 2); scene.add(this.handLight); }

      this.otherUsers = VISITORS.map((v, k) => {
        const person = new Person(LOOKS[v.look], scene);
        person.ground = floor;
        const u = { ...v, y: floor(v.x, v.z), rotY: Math.random() * 6.28, person, v: 0, state: "stay", act: "idle", timer: 0, wait: 1.5 + k * 1.3, bowWait: v.wait || 0, greetCooldown: 3 + k * 1.5, greetTimer: 0, isGreeting: false, isBowing: false, blocked: 0 };
        return u;
      });
      this.otherUsers.forEach((u) => this.placePerson(u.person, u.x, u.y, u.z, u.rotY));
    }

    placePerson(person, x, y, z, ry) {
      person.root.position.set(x, y, z);
      person.root.rotation.y = ry;
    }

    /** 다음에 머물 자리를 고른다: 곧장 갈 수 있고, 다른 사람이 없고, 지금 자리와 떨어진 곳 */
    planVisitor(u) {
      const spots = SPOTS[u.zone], raining = this.weather.type === "rain";
      for (let k = 0; k < 30; k++) {
        const [x0, z0, fx, fz, act] = pick(spots), x = x0 + (Math.random() - 0.5) * 0.9, z = z0 + (Math.random() - 0.5) * 0.9;
        if (Math.hypot(x - u.x, z - u.z) < 3 || !this.isClear(u.x, u.z, x, z)) continue;
        if ([this.player, ...this.otherUsers].some((o) => o !== u && Math.hypot((o.goal ? o.goal.x : o.x) - x, (o.goal ? o.goal.z : o.z) - z) < 2.4)) continue;
        u.goal = { x, z, face: Math.atan2(fx - x, fz - z), act: act === "look" || (raining && u.zone === "courtyard") ? "idle" : act };
        u.state = "walk";
        u.timer = u.blocked = 0;
        return;
      }
      u.state = "stay"; u.act = "idle"; u.timer = 0; u.wait = 2;
    }

    startNpcMutualGreeting(a, b) {
      for (const [u, o] of [[a, b], [b, a]]) {
        u.state = "greeting"; u.isGreeting = true; u.greetTimer = 0; u.v = 0; u.goal = null;
        u.face = Math.atan2(o.x - u.x, o.z - u.z);
        u.greetCooldown = 26 + Math.random() * 20;
      }
    }

    updateOtherUsers(dt) {
      const all = this.otherUsers, raining = this.weather.type === "rain";
      // 가까이 마주친 두 사람은 서로 허리 숙여 인사한다
      const free = (u) => (u.state === "walk" || u.state === "stay") && u.greetCooldown <= 0;
      all.forEach((a, k) => all.slice(k + 1).forEach((b) => {
        if (!free(a) || !free(b) || a.zone !== b.zone) return;
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d < 3.6 && d > 2.1) this.startNpcMutualGreeting(a, b);
      }));

      all.forEach((u) => {
        const p = u.person;
        u.greetCooldown -= dt; u.bowWait -= dt; u.timer += dt;
        let act = "idle", want = 0;
        if (u.state === "greeting") {
          u.greetTimer += dt;
          act = "greet";
          u.rotY = turnTo(u.rotY, u.face, 1 - Math.exp(-dt * 7));
          if (u.greetTimer >= GREET_SEC) { u.isGreeting = false; u.state = "stay"; u.act = "idle"; u.timer = 0; u.wait = 1 + Math.random() * 1.5; }
        } else if (u.state === "bowing") {
          act = "bow";
          u.rotY = turnTo(u.rotY, Math.PI, 1 - Math.exp(-dt * 6));
          u.bowPhase += dt;
          p.bowP = (u.bowPhase % BOW_SEC) / BOW_SEC;
          if (u.bowPhase >= BOW_SEC * 3) { u.isBowing = false; u.state = "stay"; u.act = "palms"; u.timer = 0; u.wait = 3; u.bowWait = 40 + Math.random() * 30; }
        } else if (u.state === "walk") {
          const g = u.goal, dx = g.x - u.x, dz = g.z - u.z, d = Math.hypot(dx, dz);
          if (d < 0.22) {
            u.v = 0; u.timer = 0;
            if (g.bow) { u.state = "bowing"; u.isBowing = true; u.bowPhase = 0; }
            else { u.state = "stay"; u.act = g.act; u.face = g.face; u.wait = 5 + Math.random() * 6; }
          } else {
            want = Math.min(u.speed, d * 2 + 0.4);
            act = "walk";
            const to = Math.atan2(dx, dz), off = Math.abs(Math.atan2(Math.sin(to - u.rotY), Math.cos(to - u.rotY)));
            u.rotY = turnTo(u.rotY, to, 1 - Math.exp(-dt * 5));
            if (off > 0.9) want = Math.min(want, 0.7); // 먼저 돌아선 다음 걷는다
          }
        } else {
          act = u.act;
          if (u.face !== undefined) u.rotY = turnTo(u.rotY, u.face, 1 - Math.exp(-dt * 4));
          if (u.timer > u.wait) {
            // 법당 사람은 때가 되면 제 방석으로 가 절을 올린다
            if (u.cushion && u.bowWait <= 0 && this.isClear(u.x, u.z, u.cushion, CUSHION, 0.5)) { u.goal = { x: u.cushion, z: CUSHION, bow: true }; u.state = "walk"; u.blocked = 0; }
            else this.planVisitor(u);
          }
        }
        u.v += clamp(want - u.v, -dt * 9, dt * 5);
        if (u.v > 0.05 && u.state === "walk") {
          const g = u.goal, d = Math.hypot(g.x - u.x, g.z - u.z), moved = this.slide(u, ((g.x - u.x) / d) * u.v, ((g.z - u.z) / d) * u.v, dt, 0.45);
          u.blocked = moved < u.v * dt * 0.4 ? u.blocked + dt : 0;
          if (u.blocked > 0.15) act = "idle";
          if (u.blocked > 1.4) { u.v = 0; u.state = "stay"; u.act = "idle"; u.timer = 0; u.wait = 0.5; }
        }
        u.y += (this.getGroundElevation(u.x, u.z) - u.y) * (1 - Math.exp(-dt * 13));
        const covered = this.isPointIndoors(u.x, u.z);
        p.wantR = raining && !covered && u.state !== "greeting" && u.state !== "bowing" ? 1 : 0;
        if (p.wantR && act !== "walk") act = act === "gaze" ? "gaze" : "idle";
        p.v = u.v;
        p.play(act, act === "bow" || act === "photo" ? 0.7 : 0.45);
        this.placePerson(p, u.x, u.y, u.z, u.rotY);
        p.update(dt);
      });
    }

    /** 가까이 있는 사람과 마주 보고 90도로 인사한다 */
    greetOtherUser(target) {
      const p = this.player;
      if (p.isPraying || p.isGreeting || p.busy > 0) return;
      const u = target || this.nearbyOtherUser;
      if (!u) return this.showToast("인사할 분에게 조금 더 가까이 다가가 주세요");
      if (u.isBowing || u.praying) return this.showToast(`${u.name} 님이 절을 올리고 있습니다. 잠시 뒤에 인사해 주세요`);
      if (Math.hypot(u.x - p.x, u.z - p.z) > 6.5) return this.showToast(`${u.name} 님에게 조금 더 가까이 다가가 주세요`);

      if (u.isRemote) {
        Object.assign(p, {
          isGreeting: true,
          greetTimer: 0,
          greetTargetUser: u,
          greetTargetId: u.id,
          greetSeq: (p.greetSeq || 0) + 1,
          targetX: null,
          targetZ: null,
          speed: 0
        });
        u.localGreetTimer = GREET_SEC;
        this.pushPresence(true);
        this.playTempleBellSound();
        this.showBlessing("🙇", `${u.name} 님께 90도로 인사했습니다`, "접속 중인 도반님에게도 따뜻한 인사가 전해졌어요", 4500);
        return;
      }

      Object.assign(p, { isGreeting: true, greetTimer: 0, greetTargetUser: u, targetX: null, targetZ: null, speed: 0 });
      Object.assign(u, { state: "greeting", isGreeting: true, greetTimer: 0, greetCooldown: 14, goal: null, v: 0, face: Math.atan2(p.x - u.x, p.z - u.z) });
      this.playTempleBellSound();
      this.showBlessing("🙇", `${u.name} 님과 서로 90도로 인사했습니다`, `“${u.reply}”`, 4500);
    }

    updateGreeting(dt) {
      const p = this.player, u = p.greetTargetUser;
      if (!u || (u.isRemote && !this.remotePlayers.has(u.id))) {
        p.isGreeting = false;
        p.greetTargetUser = null;
        return;
      }
      p.greetTimer += dt;
      p.rotationY = turnTo(p.rotationY, Math.atan2(u.x - p.x, u.z - p.z), 1 - Math.exp(-dt * 8));
      // 머리가 닿지 않게 한 걸음씩 물러난다 (실제 접속자 좌표는 상대 기기가 관리하므로 내 캐릭터만 물러난다)
      const d = Math.hypot(u.x - p.x, u.z - p.z) || 1;
      if (d < 2.7 && p.greetTimer < 0.8) {
        const movers = u.isRemote ? [[p, -1]] : [[p, -1], [u, 1]];
        for (const [o, s] of movers) this.slide(o, (s * (u.x - p.x) / d) * 1.3, (s * (u.z - p.z) / d) * 1.3, dt, 0.5);
      }
      if (p.greetTimer >= GREET_SEC) { p.isGreeting = false; p.greetTargetUser = null; }
    }

    /* ==========================================================================
       실시간 접속자 동기화: 다른 기기·탭에서 들어온 이용자 아바타·이름표·말풍선·인사
       ========================================================================== */
    ensureClientIdentity() {
      let id = "";
      try {
        id = sessionStorage.getItem("woldeungjae_plaza_client_id") || "";
        if (!id) {
          id = (window.crypto && typeof window.crypto.randomUUID === "function")
            ? window.crypto.randomUUID()
            : `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
          sessionStorage.setItem("woldeungjae_plaza_client_id", id);
        }
      } catch (e) {
        id = this.clientId || `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      }
      this.clientId = id;

      const h = hashString(id);
      this.player.look = LOOK_KEYS[h % LOOK_KEYS.length];

      let savedName = "";
      try {
        savedName = sessionStorage.getItem("woldeungjae_plaza_name")
          || localStorage.getItem("woldeungjae_plaza_custom_name")
          || "";
      } catch (e) {}
      const accountName = window.App && window.App.currentAccount && window.App.currentAccount.name;
      const defaultName = `도반 ${100 + (h % 900)}`;
      this.player.name = (savedName || accountName || defaultName).trim().slice(0, 20) || defaultName;
      try {
        if (!sessionStorage.getItem("woldeungjae_plaza_name")) {
          sessionStorage.setItem("woldeungjae_plaza_name", this.player.name);
        }
      } catch (e) {}
      this.syncNameButton();
    }

    syncNameButton() {
      const btn = document.getElementById("wishPlazaNameBtn");
      if (btn) btn.textContent = this.player.name || "월등재 도반";
    }

    startPresenceSync() {
      this.stopPresenceSync();
      this.hasSyncedPresenceOnce = false;
      this.pushPresence(true);
      this.presenceTimer = setInterval(() => {
        if (this.isRunning) this.pushPresence(false);
      }, PRESENCE_MS);
    }

    stopPresenceSync() {
      if (this.presenceTimer) {
        clearInterval(this.presenceTimer);
        this.presenceTimer = null;
      }
      this.presenceInFlight = false;
      this.presenceDirty = false;
    }

    buildPresencePayload(overrideName) {
      const p = this.player;
      return {
        clientId: this.clientId,
        name: overrideName !== undefined ? overrideName : (p.name || "월등재 도반"),
        look: p.look || "me",
        x: Number(p.x.toFixed(2)),
        y: Number(p.y.toFixed(2)),
        z: Number(p.z.toFixed(2)),
        rotationY: Number(p.rotationY.toFixed(3)),
        moving: Boolean(p.isMoving),
        speed: Number((p.speed || 0).toFixed(2)),
        praying: Boolean(p.isPraying),
        bowPhase: Number((this.me ? (this.me.bowP || 0) : 0).toFixed(3)),
        greeting: Boolean(p.isGreeting),
        greetTargetId: p.greetTargetId || null,
        greetSeq: p.greetSeq || 0
      };
    }

    pushPresence(force = false) {
      if (!this.isRunning || !this.clientId) return;
      if (this.presenceInFlight) {
        if (force) this.presenceDirty = true;
        return;
      }
      this.presenceInFlight = true;
      fetch("/api/plaza/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(this.buildPresencePayload())
      })
        .then((r) => r.json())
        .then((res) => {
          if (!this.isRunning || !res || !res.success || !res.data) return;
          this.applyRemotePlayers(res.data.players || [], res.data.serverTimeMs || Date.now());
        })
        .catch(() => {})
        .finally(() => {
          this.presenceInFlight = false;
          if (this.presenceDirty && this.isRunning) {
            this.presenceDirty = false;
            this.pushPresence(true);
          }
        });
    }

    sendLeaveBeacon() {
      if (!this.clientId) return;
      const url = "/api/plaza/presence/" + encodeURIComponent(this.clientId) + "/leave";
      try {
        if (navigator.sendBeacon && navigator.sendBeacon(url)) return;
      } catch (e) {}
      fetch(url, { method: "POST", keepalive: true }).catch(() => {});
    }

    applyRemotePlayers(players, serverTimeMs) {
      if (!this.scene || !Array.isArray(players)) return;
      const nowPerf = performance.now();
      const srvNow = Number(serverTimeMs) || Date.now();
      const seen = new Set();

      for (const p of players) {
        if (!p || !p.clientId || p.clientId === this.clientId) continue;
        seen.add(p.clientId);

        let rp = this.remotePlayers.get(p.clientId);
        const isNew = !rp;
        if (isNew) {
          rp = this.spawnRemotePlayer(p);
          if (!rp) continue;
          if (this.hasSyncedPresenceOnce) {
            this.showToast(`✨ ${rp.name} 님이 연등광장에 들어왔습니다`);
          }
        }

        rp.name = p.name || "월등재 도반";
        rp.tx = Number.isFinite(p.x) ? p.x : rp.x;
        rp.ty = Number.isFinite(p.y) ? p.y : rp.y;
        rp.tz = Number.isFinite(p.z) ? p.z : rp.z;
        rp.tRotY = Number.isFinite(p.rotationY) ? p.rotationY : rp.rotY;
        rp.moving = Boolean(p.moving);
        rp.speed = Number(p.speed) || 0;
        rp.praying = Boolean(p.praying);
        rp.bowPhase = Number(p.bowPhase) || 0;
        rp.greeting = Boolean(p.greeting);
        if (rp.nameTextEl && rp.nameTextEl.textContent !== rp.name) {
          rp.nameTextEl.textContent = rp.name;
        }

        // 서버 시각 기준으로 남은 말풍선 시간을 계산한다(기기 간 시계 오차 무관)
        if (p.chatText && Number(p.chatSeq) > 0) {
          const seq = Number(p.chatSeq);
          if (seq !== rp.chatSeq) {
            rp.chatSeq = seq;
            rp.chatText = p.chatText;
            const age = Math.max(0, srvNow - (Number(p.chatAtMs) || srvNow));
            rp.chatExpiresAt = nowPerf + Math.max(2500, CHAT_BUBBLE_MS - age);
            if (rp.bubbleEl) {
              rp.bubbleEl.textContent = p.chatText;
              rp.bubbleEl.classList.remove("hidden");
            }
          }
        } else if (rp.bubbleEl && nowPerf > rp.chatExpiresAt) {
          rp.bubbleEl.classList.add("hidden");
        }

        // 상대 도반이 나에게 90도 인사를 보냈을 때(시퀀스 1회만 울림)
        const gSeq = Number(p.greetSeq) || 0;
        if (p.greetTargetId === this.clientId && gSeq > rp.lastHandledGreetSeq) {
          rp.lastHandledGreetSeq = gSeq;
          // 처음 들어왔을 때 예전에 남은 인사까지 울리지 않도록, 최근 6초 이내 인사만 알림
          const greetAge = Math.max(0, srvNow - (Number(p.greetAtMs) || srvNow));
          if (!isNew || greetAge < 6000) {
            rp.localGreetTimer = Math.max(rp.localGreetTimer || 0, GREET_SEC);
            this.playTempleBellSound();
            this.showBlessing("🙇", `${rp.name} 님이 90도로 인사했습니다`, "G 키나 인사 버튼으로 따뜻하게 답례해 보세요", 5000);
          }
        }
      }

      // 접속을 끊거나 시간 초과된 이용자 아바타 정리
      for (const id of Array.from(this.remotePlayers.keys())) {
        if (!seen.has(id)) this.despawnRemotePlayer(id);
      }

      this.onlineCount = this.remotePlayers.size + 1;
      this.updateOnlineHud();

      if (!this.hasSyncedPresenceOnce) {
        this.hasSyncedPresenceOnce = true;
        if (this.remotePlayers.size > 0) {
          this.showToast(`🟢 지금 ${this.remotePlayers.size}명의 다른 도반이 광장에 함께 있어요`);
        }
      }

      const onlineModal = document.getElementById("onlinePlayersModal");
      if (onlineModal && onlineModal.open) {
        this.renderOnlinePlayersModalBody(onlineModal);
      }
    }

    spawnRemotePlayer(p) {
      if (!this.scene || !this.world) return null;
      const lookKey = LOOKS[p.look] ? p.look : LOOK_KEYS[hashString(p.clientId) % LOOK_KEYS.length];
      const person = new Person(LOOKS[lookKey], this.scene, false);
      person.ground = (x, z) => this.getGroundElevation(x, z);

      // 실제 접속자는 손에 연꽃등을 들어 NPC와 한눈에 구분된다
      const handLantern = this.world.handLotus();
      person.body.add(handLantern);

      const x = Number.isFinite(p.x) ? p.x : 0;
      const z = Number.isFinite(p.z) ? p.z : 17;
      const y = Number.isFinite(p.y) ? p.y : this.getGroundElevation(x, z);
      const rotY = Number.isFinite(p.rotationY) ? p.rotationY : Math.PI;
      this.placePerson(person, x, y, z, rotY);

      const tagEl = document.createElement("div");
      tagEl.className = "pz-tag";
      tagEl.style.display = "none";

      const bubbleEl = document.createElement("div");
      bubbleEl.className = "pz-bubble hidden";

      const nameEl = document.createElement("div");
      nameEl.className = "pz-name";
      const dotEl = document.createElement("span");
      dotEl.className = "pz-dot";
      const nameTextEl = document.createElement("span");
      nameTextEl.textContent = p.name || "월등재 도반";
      nameEl.append(dotEl, nameTextEl);
      tagEl.append(bubbleEl, nameEl);

      if (this.labelsEl) this.labelsEl.appendChild(tagEl);

      const rp = {
        id: p.clientId,
        name: p.name || "월등재 도반",
        look: lookKey,
        isRemote: true,
        person,
        handLantern,
        x, y, z, rotY,
        tx: x, ty: y, tz: z, tRotY: rotY,
        v: 0,
        moving: Boolean(p.moving),
        speed: Number(p.speed) || 0,
        praying: Boolean(p.praying),
        bowPhase: Number(p.bowPhase) || 0,
        greeting: Boolean(p.greeting),
        localGreetTimer: 0,
        chatText: "",
        chatSeq: 0,
        chatExpiresAt: 0,
        lastHandledGreetSeq: 0,
        tagEl,
        bubbleEl,
        nameTextEl
      };
      this.remotePlayers.set(p.clientId, rp);
      return rp;
    }

    despawnRemotePlayer(id) {
      const rp = this.remotePlayers.get(id);
      if (!rp) return;
      if (this.scene && rp.person && rp.person.root) {
        this.scene.remove(rp.person.root);
      }
      if (rp.person && rp.person.mesh && rp.person.mesh.material) {
        rp.person.mesh.material.dispose();
      }
      if (rp.tagEl && rp.tagEl.parentNode) {
        rp.tagEl.parentNode.removeChild(rp.tagEl);
      }
      this.remotePlayers.delete(id);
    }

    clearRemotePlayers() {
      for (const id of Array.from(this.remotePlayers.keys())) {
        this.despawnRemotePlayer(id);
      }
      this.onlineCount = 1;
      this.updateOnlineHud();
    }

    updateRemotePlayers(dt) {
      if (this.remotePlayers.size === 0) return;
      const raining = this.weather.type === "rain";
      const kPos = 1 - Math.exp(-dt * 8.5);
      const kRot = 1 - Math.exp(-dt * 10);
      const safeDt = Math.max(dt, 0.001);

      for (const rp of this.remotePlayers.values()) {
        const prevX = rp.x, prevZ = rp.z;
        const dist = Math.hypot(rp.tx - rp.x, rp.tz - rp.z);
        if (dist > 12) {
          rp.x = rp.tx; rp.y = rp.ty; rp.z = rp.tz;
        } else {
          rp.x += (rp.tx - rp.x) * kPos;
          rp.z += (rp.tz - rp.z) * kPos;
          const groundY = this.getGroundElevation(rp.x, rp.z);
          const wantY = Math.max(rp.ty, groundY);
          rp.y += (wantY - rp.y) * (1 - Math.exp(-dt * 12));
        }

        if (rp.localGreetTimer > 0) {
          rp.localGreetTimer = Math.max(0, rp.localGreetTimer - dt);
          const faceMe = Math.atan2(this.player.x - rp.x, this.player.z - rp.z);
          rp.rotY = turnTo(rp.rotY, faceMe, kRot);
        } else {
          rp.rotY = turnTo(rp.rotY, rp.tRotY, kRot);
        }

        const movedSpeed = Math.hypot(rp.x - prevX, rp.z - prevZ) / safeDt;
        const targetV = dist > 0.08 ? Math.max(movedSpeed, rp.moving ? Math.min(rp.speed || WALK, RUN) : 0) : 0;
        rp.v += (targetV - rp.v) * (1 - Math.exp(-dt * 10));

        const person = rp.person;
        let act = "idle";
        if (rp.praying) {
          act = "bow";
          person.bowP = rp.bowPhase;
        } else if (rp.greeting || rp.localGreetTimer > 0) {
          act = "greet";
        } else if (rp.v > 0.25) {
          act = "walk";
        }

        const handsBusy = act === "bow" || act === "greet";
        const covered = this.isPointIndoors(rp.x, rp.z);
        person.wantL = handsBusy ? 0 : 1;
        person.wantR = !handsBusy && raining && !covered ? 1 : 0;
        person.v = rp.v;
        person.play(act, act === "bow" ? 0.5 : 0.3);
        this.placePerson(person, rp.x, rp.y, rp.z, rp.rotY);
        person.update(dt);

        // 손에 든 연꽃등 흔들림 동기화
        const g = rp.handLantern;
        if (g) {
          const hl = person.holdL;
          g.visible = hl > 0.03 && person.thin.value < 0.5;
          if (g.visible) {
            g.position.copy(person.bones[5].position);
            g.rotation.y = 0.75;
            g.scale.setScalar(0.3 + 0.7 * hl);
            const s = g.userData.swing;
            if (s) {
              const step = person.phase * Math.PI * 4, w = clamp(rp.v / 3);
              s.rotation.set(0.07 * Math.sin(this.time * 1.7 + person.seed) + 0.13 * w * Math.sin(step) - rp.v * 0.03, 0, 0.05 * Math.sin(this.time * 1.3 + person.seed) + 0.08 * w * Math.sin(step / 2));
            }
          }
        }
      }
    }

    updateRemoteLabels() {
      if (!this.labelsEl || !this.camera || !this.canvas) return;
      const now = performance.now();
      const width = this.canvas.clientWidth || window.innerWidth;
      const height = this.canvas.clientHeight || window.innerHeight;
      if (width <= 0 || height <= 0) return;

      // 현재 프레임의 최신 카메라 위치로 투영해 이름표 떨림을 없앤다
      this.camera.updateMatrixWorld();
      const camPos = this.camera.position;

      const projectTag = (el, x, y, z, maxDist, hide) => {
        if (!el) return;
        const dist = Math.hypot(x - camPos.x, y - camPos.y, z - camPos.z);
        if (hide || dist > maxDist) {
          el.style.display = "none";
          return;
        }
        this.projVec.set(x, y, z).project(this.camera);
        if (this.projVec.z < -1 || this.projVec.z > 1) {
          el.style.display = "none";
          return;
        }
        const sx = (this.projVec.x * 0.5 + 0.5) * width;
        const sy = (-this.projVec.y * 0.5 + 0.5) * height;
        if (sx < -120 || sx > width + 120 || sy < -80 || sy > height + 80) {
          el.style.display = "none";
          return;
        }
        el.style.display = "flex";
        el.style.opacity = String(clamp(smooth(maxDist, maxDist * 0.72, dist), 0.15, 1));
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      };

      for (const rp of this.remotePlayers.values()) {
        if (rp.bubbleEl && !rp.bubbleEl.classList.contains("hidden") && now > rp.chatExpiresAt) {
          rp.bubbleEl.classList.add("hidden");
        }
        projectTag(rp.tagEl, rp.x, rp.y + 3.05, rp.z, 48, rp.person.thin.value > 0.72);
      }

      if (this.myTagEl && this.myBubbleEl) {
        const showMine = now < this.myBubbleExpiresAt;
        this.myBubbleEl.classList.toggle("hidden", !showMine);
        projectTag(this.myTagEl, this.player.x, this.player.y + 3.05, this.player.z, 32, !showMine);
      }
    }

    showMyBubble(text) {
      if (!this.myBubbleEl) return;
      this.myBubbleEl.textContent = text;
      this.myBubbleEl.classList.remove("hidden");
      this.myBubbleExpiresAt = performance.now() + CHAT_BUBBLE_MS;
    }

    async submitPlazaChat(event) {
      if (event) event.preventDefault();
      const input = document.getElementById("wishPlazaChatInput");
      const btn = document.getElementById("wishPlazaChatSendBtn");
      if (!input) return;
      const text = input.value.trim();
      if (!text) return;
      if (btn) btn.disabled = true;
      try {
        const res = await fetch("/api/plaza/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: this.clientId,
            name: this.player.name || "월등재 도반",
            look: this.player.look || "me",
            text
          })
        });
        const data = await res.json();
        if (!res.ok || !data || !data.success) {
          this.showToast("⚠️ " + ((data && data.message) || "말풍선을 띄우지 못했습니다."));
          return;
        }
        input.value = "";
        input.blur();
        this.showMyBubble(text);
        if (data.data && Array.isArray(data.data.players)) {
          this.applyRemotePlayers(data.data.players, data.data.serverTimeMs || Date.now());
        }
      } catch (e) {
        this.showToast("⚠️ 네트워크 상태를 확인한 뒤 다시 보내 주세요.");
      } finally {
        if (btn) btn.disabled = false;
      }
    }

    updateOnlineHud() {
      const textEl = document.getElementById("wishPlazaOnlineText");
      if (textEl) textEl.textContent = `접속 ${this.onlineCount}명`;
    }

    openOnlinePlayersModal() {
      const id = "onlinePlayersModal";
      this.openWindow(id, "");
      const dialog = document.getElementById(id);
      if (dialog) this.renderOnlinePlayersModalBody(dialog);
    }

    renderOnlinePlayersModalBody(dialog) {
      const id = "onlinePlayersModal";
      const p = this.player;
      const remotes = Array.from(this.remotePlayers.values())
        .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));

      const myWhere = this.inHall(p.x, p.z) ? "법당 안" : "마당";
      const remoteRows = remotes.map((rp) => {
        const d = Math.round(Math.hypot(rp.x - p.x, rp.z - p.z));
        const where = this.inHall(rp.x, rp.z) ? "법당 안" : "마당";
        const actionBtn = d <= 6
          ? `<button type="button" class="pz-btn primary" data-client-id="${escapeHtml(rp.id)}" onclick="WishPlaza.closeSubModal('${id}');WishPlaza.greetRemoteById(this.dataset.clientId)">🙇 인사하기</button>`
          : `<button type="button" class="pz-btn" data-client-id="${escapeHtml(rp.id)}" onclick="WishPlaza.closeSubModal('${id}');WishPlaza.walkToRemotePlayer(this.dataset.clientId)">다가가기</button>`;
        return `
          <div class="pz-online-item">
            <div class="pz-online-who">
              <span class="pz-dot" aria-hidden="true"></span>
              <div>
                <strong>${escapeHtml(rp.name)}</strong>
                <small>${where} · 약 ${d}m 거리${rp.praying ? " · 삼배 중" : ""}</small>
              </div>
            </div>
            ${actionBtn}
          </div>`;
      }).join("");

      dialog.innerHTML = `
        ${this.windowHead(id, `지금 광장에 함께 있는 도반 (${this.onlineCount}명)`)}
        <p class="pz-note">다른 기기나 탭에서 연등광장에 들어온 실제 접속자들입니다. 가까이 다가가 인사하거나 아래 대화창으로 말을 건넬 수 있어요.</p>
        <div class="pz-online-list">
          <div class="pz-online-item">
            <div class="pz-online-who">
              <span class="pz-dot" aria-hidden="true"></span>
              <div>
                <strong>${escapeHtml(p.name)} (나)</strong>
                <small>${myWhere}</small>
              </div>
            </div>
            <button type="button" class="pz-btn" onclick="WishPlaza.closeSubModal('${id}');WishPlaza.openNicknameModal()">이름 변경</button>
          </div>
          ${remoteRows || `<p class="pz-note">지금은 나 혼자 광장을 거닐고 있어요. 다른 분이 들어오면 이곳과 3D 광장에 바로 나타납니다.</p>`}
        </div>
        <p class="pz-note">실제 접속자 외에도 산사를 지키는 NPC 도반 5명이 함께 거닐고 있습니다.</p>
        <button type="button" class="btn-line" onclick="WishPlaza.closeSubModal('${id}')">광장으로 돌아가기</button>
      `;
    }

    greetRemoteById(clientId) {
      const rp = this.remotePlayers.get(clientId);
      if (rp) this.greetOtherUser(rp);
    }

    walkToRemotePlayer(clientId) {
      const rp = this.remotePlayers.get(clientId);
      if (!rp) return this.showToast("해당 도반님이 광장을 떠났습니다.");
      const p = this.player;
      const dx = rp.x - p.x, dz = rp.z - p.z, d = Math.hypot(dx, dz) || 1;
      const stopDist = Math.min(2.6, d * 0.5);
      p.targetX = rp.x - (dx / d) * stopDist;
      p.targetZ = rp.z - (dz / d) * stopDist;
      p.stuck = 0;
      this.showToast(`🚶 ${rp.name} 님 쪽으로 걸어갑니다`);
    }

    openNicknameModal() {
      const id = "plazaNicknameModal";
      this.openWindow(id, `
        ${this.windowHead(id, "광장 이름 바꾸기")}
        <p class="pz-note">광장에 함께 있는 다른 도반들에게 보이는 이름입니다.</p>
        <form class="form-stack" onsubmit="WishPlaza.saveNickname(event)">
          <input type="text" id="plazaNicknameInput" class="field" maxlength="15" value="${escapeHtml(this.player.name)}" placeholder="이름을 적어주세요" aria-label="광장 이름" required>
          <p id="plazaNicknameError" class="pz-note hidden" role="alert"></p>
          <div class="pz-row">
            <button type="button" class="btn-line" onclick="WishPlaza.closeSubModal('${id}')">취소</button>
            <button type="submit" id="plazaNicknameSubmit" class="cta">저장하기</button>
          </div>
        </form>
      `);
      const input = document.getElementById("plazaNicknameInput");
      if (input) { input.focus(); input.select(); }
    }

    async saveNickname(event) {
      if (event) event.preventDefault();
      const input = document.getElementById("plazaNicknameInput");
      const errEl = document.getElementById("plazaNicknameError");
      const submitBtn = document.getElementById("plazaNicknameSubmit");
      if (!input) return;
      const nextName = input.value.trim();
      if (!nextName) return;
      if (submitBtn) submitBtn.disabled = true;
      if (errEl) { errEl.textContent = ""; errEl.classList.add("hidden"); }
      try {
        const res = await fetch("/api/plaza/presence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(this.buildPresencePayload(nextName))
        });
        const data = await res.json();
        if (!res.ok || !data || !data.success) {
          if (errEl) {
            errEl.textContent = (data && data.message) || "사용할 수 없는 이름입니다.";
            errEl.classList.remove("hidden");
          }
          return;
        }
        this.player.name = (data.data && data.data.me && data.data.me.name) || nextName;
        try {
          sessionStorage.setItem("woldeungjae_plaza_name", this.player.name);
          localStorage.setItem("woldeungjae_plaza_custom_name", this.player.name);
        } catch (e) {}
        this.syncNameButton();
        if (data.data && Array.isArray(data.data.players)) {
          this.applyRemotePlayers(data.data.players, data.data.serverTimeMs || Date.now());
        }
        this.closeSubModal("plazaNicknameModal");
        this.showToast(`✨ 광장 이름을 “${this.player.name}”으로 바꿨습니다`);
      } catch (e) {
        if (errEl) {
          errEl.textContent = "인터넷 연결을 확인한 뒤 다시 시도해 주세요.";
          errEl.classList.remove("hidden");
        }
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    }

    /* ==========================================================================
       불단 앞 삼배
       ========================================================================== */
    offerPrayerAtBuddha() {
      const p = this.player;
      if (p.isPraying || p.isGreeting || p.busy > 0) return;
      Object.assign(p, { isPraying: true, prayPhase: 0, bowIndex: 0, targetX: null, targetZ: null, speed: 0, toMat: true, isGrounded: true, vy: 0 });
      // 불단 가까이에 있으면 방석까지 걸어가고, 멀리 있으면 방석 앞에서 시작한다
      if (!this.inHall(p.x, p.z) || Math.hypot(p.x, p.z - CUSHION) > 10 || !this.isClear(p.x, p.z, 0, CUSHION, 0.4)) {
        Object.assign(p, { x: 0, y: HALL.floor, z: CUSHION, rotationY: Math.PI });
        this.snapCamera();
      }
      this.cameraGoal = { azimuth: 0.5, elevation: 0.1, distance: 8.4 };
      this.pushPresence(true);
    }

    updatePrayer(dt) {
      const p = this.player;
      if (p.toMat) {
        const dx = -p.x, dz = CUSHION - p.z, d = Math.hypot(dx, dz);
        if (d > 0.12) {
          const v = Math.min(2.6, d * 3 + 0.3);
          p.speed = v;
          p.x += (dx / d) * Math.min(d, v * dt); p.z += (dz / d) * Math.min(d, v * dt);
          p.rotationY = turnTo(p.rotationY, d > 0.7 ? Math.atan2(dx, dz) : Math.PI, 1 - Math.exp(-dt * 8));
          return "walk";
        }
        p.speed = 0;
        p.rotationY = turnTo(p.rotationY, Math.PI, 1 - Math.exp(-dt * 7));
        if (Math.abs(Math.sin(p.rotationY - Math.PI)) > 0.06) return "palms";
        p.toMat = false;
      }
      const n = Math.floor(p.prayPhase / BOW_SEC);
      if (n >= 3) {
        p.isPraying = false;
        this.pushPresence(true);
        this.showToast("정성스레 삼배를 올렸습니다. 만복이 깃드시길 바랍니다");
        openDialog(document.getElementById("buddhaBlessingModal"));
        return "palms";
      }
      if (n + 1 !== p.bowIndex) {
        p.bowIndex = n + 1;
        this.playTempleBellSound();
        this.showToast(["첫 번째 절. 마음의 번뇌를 내려놓습니다", "두 번째 절. 지혜와 자비의 빛을 구합니다", "세 번째 절. 간절한 소원이 이루어지기를 발원합니다"][n]);
      }
      this.me.bowP = (p.prayPhase % BOW_SEC) / BOW_SEC;
      p.prayPhase += dt;
      return "bow";
    }

    /** 내 몸짓을 지금 하는 일에 맞춘다 */
    animatePlayer(dt) {
      const p = this.player, me = this.me;
      let act = "idle";
      p.busy = Math.max(0, p.busy - dt);
      if (p.isPraying) act = this.updatePrayer(dt);
      else if (p.isGreeting) { act = "greet"; this.updateGreeting(dt); }
      else if (p.busy > 0) {
        act = p.doing;
        if (act === "toss") p.rotationY = turnTo(p.rotationY, p.faceTo, 1 - Math.exp(-dt * 12)); // 던지는 쪽으로 몸을 돌린다
      }
      else if (!p.isGrounded) act = "jump";
      else if (p.isMoving) act = "walk";
      me.air = clamp((p.y - this.getGroundElevation(p.x, p.z)) / 0.5);
      me.v = p.speed;
      const hands = p.isPraying || p.isGreeting || p.busy > 0, wet = this.weather.type === "rain" && !this.isPointIndoors(p.x, p.z);
      me.wantL = hands ? 0 : 1;
      me.wantR = !hands && wet ? 1 : 0;
      me.play(act, act === "jump" ? 0.12 : act === "toss" ? 0.12 : act === "bow" ? 0.6 : 0.3);
      this.placePerson(me, p.x, p.y, p.z, p.rotationY);
      me.update(dt);

      // 막대 끝에서 흔들리는 연꽃등
      const g = this.handLantern, k = me.holdL, s = g.userData.swing;
      g.visible = k > 0.03;
      if (g.visible) {
        g.position.copy(me.bones[5].position);
        g.rotation.y = 0.75;
        g.scale.setScalar(0.3 + 0.7 * k);
        const step = me.phase * Math.PI * 4, w = clamp(p.speed / 3);
        s.rotation.set(0.07 * Math.sin(this.time * 1.7) + 0.13 * w * Math.sin(step) - p.speed * 0.03, 0, 0.05 * Math.sin(this.time * 1.3) + 0.08 * w * Math.sin(step / 2));
      }
      if (this.handLight) {
        g.updateMatrixWorld(true);
        this.handLight.position.set(0, -0.6, 0.2).applyMatrix4(s.matrixWorld);
        this.handLight.intensity = 9 * k;
      }
    }

    /* ==========================================================================
       소원 등: 줄에 건 연꽃등과 하늘의 풍등
       ========================================================================== */
    /** 하늘에서 떠 있을 자리. 법당 지붕에 걸리지 않게 띄운다 */
    skyPosForIndex(i) {
      const a = i * 2.399 + 0.6, r = 13 + (i % 6) * 6.4, x = Math.cos(a) * r * 1.15, z = -14 + Math.sin(a) * r;
      const y = 19 + ((i * 5) % 7) * 3.1;
      return { x, y: z < -26 && Math.abs(x) < 38 ? Math.max(y, 33 + (i % 5) * 3) : y, z };
    }

    lanternOf(wish, more) {
      return { id: wish.id, category: wish.category, author: wish.author, text: wish.text, cheers: wish.cheers || 0, date: wish.date || "", isDefaultLight: false, isSky: false, seed: Math.random() * 6.28, center: V3(), ...more };
    }

    /** 걸린 소원에 맞춰 등을 달고 내린다. 이미 있는 등은 제자리를 지킨다 */
    initLanterns() {
      const W = this.world;
      if (!W || !this.slots) return;
      let wishes = [];
      try {
        const saved = JSON.parse(localStorage.getItem("chunmyung_community_wishes") || "null");
        if (Array.isArray(saved)) wishes = saved;
      } catch (e) {}
      this.lanternIds = wishes.map((w) => w.id).join();
      const order = new Map(wishes.map((w, k) => [w.id, k])), room = this.slots.length;
      this.lanterns = this.lanterns.filter((l) => {
        const k = l.isDefaultLight ? undefined : order.get(l.id);
        if (k !== undefined && k < (l.isSky ? SKY_MAX : room)) {
          Object.assign(l, { cheers: wishes[k].cheers || 0, author: wishes[k].author, text: wishes[k].text });
          return true;
        }
        this.takeDown(l);
        return false;
      });
      const notes = W.kit.notes, up = new Set(this.lanterns.filter((l) => l.isSky).map((l) => l.id)), hung = new Map(this.lanterns.filter((l) => !l.isSky).map((l) => [l.id, l]));
      const open = this.slots.filter((s) => !this.lanterns.some((l) => l.slot === s));
      const hang = (l, hex, cell) => {
        const s = l.slot;
        l.item = W.lotus.take(hex, cell === null ? null : notes.cell(cell));
        l.group = l.item.group;
        l.group.position.set(s.x, s.y, s.z);
        l.center.set(s.x, s.y - 1.15, s.z);
        this.lanterns.push(l);
      };
      wishes.slice(0, room).forEach((w) => {
        if (hung.has(w.id) || !open.length) return;
        const slot = open.shift(), l = this.lanternOf(w, { slot });
        notes.write(slot.slotIndex, w.text, w.author);
        hang(l, wishColor(w.category), slot.slotIndex);
        hung.set(w.id, l);
      });
      // 남은 자리에는 절에서 단 흰 연등
      open.forEach((slot) => hang(this.lanternOf({ id: 9000 + slot.slotIndex, category: "절에서 단 연등", author: "월등재", text: "절 마당을 밝히려고 달아 둔 등입니다. 소원을 적으면 새 풍등이 하늘로 올라가 축복을 전해요." }, { slot, isDefaultLight: true }), "#ffe2c0", null));
      wishes.slice(0, SKY_MAX).forEach((w, k) => {
        if (up.has(w.id) || this.launching.some((o) => o.wish.id === w.id) || !hung.has(w.id)) return;
        const item = W.skies.take("#ff9f4a", notes.cell(hung.get(w.id).slot.slotIndex));
        if (item) this.lanterns.push(this.lanternOf(w, { isSky: true, item, group: item.group, home: V3(...Object.values(this.skyPosForIndex(k))), glow: this.takeGlow() }));
      });
      // 하늘로 올린 등의 글은 줄에 건 등과 같은 소원지를 쓴다
      this.lanterns.forEach((l) => { if (l.isSky && hung.has(l.id)) W.skies.page(l.item, notes.cell(hung.get(l.id).slot.slotIndex)); });
      this.updateHudCount();
    }

    takeDown(l) {
      (l.isSky ? this.world.skies : this.world.lotus).drop(l.item);
      if (l.glow !== undefined) this.freeGlow(l.glow);
    }

    /* 풍등이 번지는 빛 */
    takeGlow() {
      if (!this.glowList) this.glowList = Array.from({ length: 40 }, (_, k) => this.world.glowFree + k);
      return this.glowList.pop();
    }
    freeGlow(k) {
      this.world.glow.userData.set(k, 0, -50, 0, 0, lin("#000000"));
      this.glowList.push(k);
    }

    updateLanterns(dt, t) {
      const glow = this.world.glow.userData, warm = this.warm || (this.warm = lin("#ff9a45"));
      this.lanterns.forEach((l) => {
        const g = l.group, s = l.seed;
        if (l.isSky) {
          const h = l.home;
          g.position.set(h.x + Math.sin(t * 0.11 + s) * 3.2 * (l.settle || 1), h.y + Math.sin(t * 0.31 + s) * 0.7, h.z + Math.cos(t * 0.09 + s) * 3.2 * (l.settle || 1));
          g.rotation.set(0.05 * Math.sin(t * 0.7 + s), s + t * 0.05, 0.05 * Math.cos(t * 0.6 + s));
          l.center.copy(g.position);
          glow.set(l.glow, g.position.x, g.position.y - 0.3, g.position.z, 5.4, warm, 0.3 + 0.03 * Math.sin(t * 7 + s * 9));
        } else {
          g.rotation.set(0.035 * Math.sin(t * 1.1 + s), 0.28 * Math.sin(t * 0.33 + s) * (l.isDefaultLight ? 2 : 1), 0.035 * Math.cos(t * 0.9 + s * 1.7));
        }
      });
      this.world.lotus.sync();
      this.world.skies.sync();
    }

    /** 소원 하나를 하늘로 올린다. 창이 열려 있으면 닫힐 때까지 기다린다 */
    addPlayerNewLantern(newWish, fromMyBoard = false) {
      this.sessionMyWishes.unshift(newWish);
      this.refreshMyWishBoard();
      this.refreshOtherWishBoard();
      const o = { wish: newWish, fromMyBoard, wait: true, t: 0, targetY: 25 + Math.random() * 3, phase: Math.random() * 6.28 };
      this.launching.push(o);
      this.focusLaunch = o;
      this.showToast("소원이 이루어졌다면, 다시 와서 알려주세요!");
    }

    beginLaunch(o) {
      const p = this.player, W = this.world, notes = W.kit.notes, cell = 28 + ((this.launchCount = (this.launchCount || 0) + 1) % 3);
      if (p.isPraying || p.isGreeting || p.busy > 0 || !p.isGrounded || this.fading) return;
      const go = () => {
        notes.write(cell, o.wish.text, o.wish.author);
        o.item = W.skies.take("#ffa050", notes.cell(cell));
        if (!o.item) { // 하늘이 꽉 찼으면 가장 오래된 등을 내린다
          const old = this.lanterns.filter((l) => l.isSky).pop();
          this.lanterns.splice(this.lanterns.indexOf(old), 1);
          this.takeDown(old);
          o.item = W.skies.take("#ffa050", notes.cell(cell));
        }
        o.group = o.item.group;
        o.group.scale.setScalar(0.01);
        o.glow = this.takeGlow();
        o.wait = false;
        Object.assign(p, { targetX: null, targetZ: null, speed: 0, busy: 4.5, doing: "release" });
        // 마당에서는 법당 지붕 위로, 법당 가까이에서는 연못 쪽 트인 하늘로 흘러간다
        o.way = p.z > 1 ? -1 : 1;
        this.cameraGoal = { azimuth: o.way < 0 ? 0 : Math.PI, elevation: 0.0, distance: Math.max(9.5, Math.min(this.cameraOrbit.distance, 12)) };
        this.playTempleBellSound();
      };
      // 법당 안에서 건 소원은 마당으로 나가 올리고 제자리로 돌아온다
      if (this.isPointIndoors(p.x, p.z)) {
        const c = this.cameraOrbit;
        o.back = { p: { x: p.x, y: p.y, z: p.z, rotationY: p.rotationY }, c: { azimuth: c.azimuth, elevation: c.elevation, distance: c.distance } };
        this.fade(() => {
          Object.assign(p, { x: 0, y: 0, z: 6.5, rotationY: Math.PI });
          Object.assign(c, { azimuth: 0, elevation: 0.02, distance: 11 });
          this.snapCamera();
          go();
        });
      } else go();
    }

    /** 화면을 잠깐 어둡게 했다가 장면을 바꾼다 */
    fade(change) {
      const s = this.canvas.style;
      this.fading = true;
      s.transition = "opacity .35s";
      s.opacity = 0;
      this.timeline.push({ delay: 0.4, fn: () => { this.fading = false; change(); s.opacity = 1; } });
    }

    updateLaunch(dt, t) {
      for (let i = this.launching.length - 1; i >= 0; i--) {
        const o = this.launching[i], g = o.group, p = this.player;
        if (o.wait) {
          if (!document.querySelector("dialog[open]")) this.beginLaunch(o);
          continue;
        }
        o.t += dt;
        if (o.t < 2.15) {
          // 두 손으로 받쳐 들었다가 머리 위로 올린다
          p.rotationY = turnTo(p.rotationY, o.way < 0 ? Math.PI : 0, 1 - Math.exp(-dt * 6));
          const a = this.me.handAt(1, V3()), b = this.me.handAt(-1, V3());
          g.position.copy(a).add(b).multiplyScalar(0.5);
          g.position.y += 0.4;
          g.rotation.y = o.way < 0 ? 0 : Math.PI;
          g.scale.setScalar(0.62 * smooth(0.15, 0.8, o.t) + 0.01);
          o.vy = 0.5;
        } else {
          o.vy = Math.min(4.5, 0.5 + (o.t - 2.15) * 0.62);
          const y = (g.position.y += o.vy * dt);
          // 줄에 건 등에 닿지 않게 가운데 길 위로 흘러가며 오른다
          const lane = y < 10.5 && Math.abs(g.position.x) < 14 && g.position.z > -22 && g.position.z < 19 ? clamp(g.position.x, -3.4, 3.4) : g.position.x;
          g.position.x += (lane - g.position.x) * (1 - Math.exp(-dt * 1.4)) + Math.sin(o.t * 0.6 + o.phase) * 0.28 * dt;
          g.position.z = Math.max(-21, g.position.z + o.way * o.vy * 0.85 * dt);
          g.rotation.set(0.05 * Math.sin(o.t * 0.9), (o.way < 0 ? 0 : Math.PI) + 0.12 * Math.sin(o.t * 0.4), 0.05 * Math.cos(o.t * 0.8));
          g.scale.setScalar(Math.min(1.1, g.scale.x + dt * 0.16));
        }
        this.world.glow.userData.set(o.glow, g.position.x, g.position.y - 0.3, g.position.z, 2.2 + 3.4 * g.scale.x, lin("#ffa050"), 0.34 * g.scale.x);
        if (g.position.y >= o.targetY) {
          this.launching.splice(i, 1);
          this.burstLaunchedLantern(o);
        }
      }
    }

    /** 풍등이 하늘에 닿으면 바로 그 뒤에서 불꽃이 터지고, 풍등은 다른 소원들 곁에 머문다 */
    burstLaunchedLantern(o) {
      const at = o.group.position.clone(), way = at.clone().sub(this.camera.position).normalize(), side = V3(-way.z, 0, way.x).normalize(), over = side.clone().cross(way).normalize();
      if (over.y < 0) over.negate();
      this.lanterns.push(this.lanternOf(o.wish, { isSky: true, item: o.item, group: o.group, glow: o.glow, home: at.clone(), settle: 0.4, seed: 0 }));
      [[24, 0, 1, "#ffd48a", 210, 15], [34, -14, -5, "#ff93a8", 140, 12.5], [32, 13, -3, "#9ccbff", 140, 12.5], [30, -7, 8, "#b6edc4", 130, 12], [40, 4, 11, "#fff0cc", 170, 14, true]].forEach(([d, x, y, hex, count, speed, willow], k) => {
        const c = at.clone().addScaledVector(way, d).addScaledVector(side, x).addScaledVector(over, y);
        this.timeline.push({ delay: k * 0.55, fn: () => this.spawnFirework(c, hex, count, speed, willow) });
        this.timeline.push({ delay: k * 0.55 + 0.22, fn: () => this.playFireworkSound() }); // 소리는 빛보다 늦게 닿는다
      });
      this.timeline.push({
        delay: 0.9,
        fn: () => this.showBlessing("🎆", "당신의 소원이 하늘에 닿았어요", pick([
          "좋은 일만 있을 거예요. 소원이 이루어졌다면, 다시 와서 알려주세요",
          "당신의 소원, 하늘이 꼭 들어줄 거예요. 이루어지면 다시 와서 알려주세요",
          "곧 환하게 웃는 날이 올 거예요. 소원이 이루어졌다면 다시 찾아와 알려주세요",
          "걸음마다 행운이 함께할 거예요. 소원이 이루어지면 다시 와서 기쁨을 나눠주세요"
        ]), 6500)
      });
      this.timeline.push({ delay: 3.4, fn: () => { this.initLanterns(); this.refreshMyWishBoard(); this.refreshOtherWishBoard(); } });
      this.timeline.push({
        delay: 5.2,
        fn: () => {
          const end = () => { if (this.focusLaunch === o) this.focusLaunch = null; };
          if (!o.back) return end();
          this.fade(() => { Object.assign(this.player, o.back.p); Object.assign(this.cameraOrbit, o.back.c); this.cameraGoal = null; end(); this.snapCamera(); });
        }
      });
    }

    spawnFirework(pos, hex, count = 150, speed = 12, willow = false) {
      this.fireworks.push(this.world.firework(pos.x, pos.y, pos.z, hex, { count, speed, willow, life: willow ? 4.4 : 3.3 }));
      this.world.flash = Math.min(1, (this.world.flash || 0) + count / 260); // 불꽃이 마당을 잠깐 밝힌다
    }

    /** 응원하거나 동전이 들어갔을 때 작은 불티가 흩어진다 */
    spawnCheerSparkles(pos) {
      this.fireworks.push(this.world.firework(pos.x, pos.y + 0.3, pos.z, "#ffd38a", { count: 34, speed: 1.7, life: 1.3 }));
    }

    updateSkyEffects(dt) {
      this.fireworks = this.fireworks.filter((f) => { if (!f.step(dt)) return true; f.end(); return false; });
      const due = this.timeline.filter((e) => (e.delay -= dt) <= 0);
      this.timeline = this.timeline.filter((e) => e.delay > 0);
      due.forEach((e) => { try { e.fn(); } catch (err) { console.warn(err); } });
      this.fxList = this.fxList.filter((f) => !f.update(dt));
    }

    /* ==========================================================================
       소리
       ========================================================================== */
    ensureAudio() {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!this.audioCtx) this.audioCtx = new AC();
        if (this.audioCtx.state === "suspended") this.audioCtx.resume();
        return this.audioCtx;
      } catch (e) {
        return null;
      }
    }

    playFireworkSound() {
      const ctx = this.ensureAudio();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.4);
        og.gain.setValueAtTime(0.5, now);
        og.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.connect(og);
        og.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.5);

        const len = Math.floor(ctx.sampleRate * 0.7);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const decay = Math.pow(1 - i / len, 2.2);
          data[i] = (Math.random() * 2 - 1) * decay * (Math.random() > 0.55 ? 1 : 0.25);
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 900;
        const ng = ctx.createGain();
        ng.gain.value = 0.32;
        src.connect(hp);
        hp.connect(ng);
        ng.connect(ctx.destination);
        src.start(now + 0.03);
      } catch (e) {}
    }

    playCoinChime() {
      const ctx = this.ensureAudio();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        [[1760, 0, 0.9], [2349, 0.14, 1.2], [1175, 0.3, 1.6]].forEach(([f, d, len]) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = "sine";
          o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, now + d);
          g.gain.exponentialRampToValueAtTime(0.28, now + d + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, now + d + len);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(now + d);
          o.stop(now + d + len + 0.05);
        });
      } catch (e) {}
    }

    playSplashSound() {
      const ctx = this.ensureAudio();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.setValueAtTime(700, now);
        o.frequency.exponentialRampToValueAtTime(180, now + 0.2);
        g.gain.setValueAtTime(0.22, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now);
        o.stop(now + 0.3);
      } catch (e) {}
    }

    /** 동전이 돌에 부딪는 소리 */
    playClink() {
      const ctx = this.ensureAudio();
      if (!ctx) return;
      [[3100, 0.16], [4700, 0.1], [7300, 0.05]].forEach(([f, g]) => this.ring(ctx, f * (0.97 + Math.random() * 0.06), g, 0.22));
    }

    /** 범종 소리: 배음이 조금씩 어긋난 두 소리가 겹쳐 길게 울렁인다 */
    playTempleBellSound() {
      const ctx = this.ensureAudio();
      if (!ctx) return;
      [[131, 0.2, 7], [131.9, 0.17, 7], [262, 0.13, 5.2], [314, 0.1, 4.2], [315.3, 0.08, 4.2], [398, 0.06, 3], [541, 0.045, 2], [788, 0.03, 1.2], [1130, 0.02, 0.6]].forEach(([f, g, d]) => this.ring(ctx, f, g, d));
    }

    ring(ctx, f, power, sec) {
      try {
        const o = ctx.createOscillator(), g = ctx.createGain(), now = ctx.currentTime;
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(power, now + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, now + sec);
        o.connect(g).connect(ctx.destination);
        o.start(now);
        o.stop(now + sec + 0.05);
      } catch (e) {}
    }

    /* ==========================================================================
       소원 보내고 받기: 광장 서버와 4초마다 맞춘다
       ========================================================================== */
    /** 광장 서버에 보내고 결과를 돌려준다. 받아 주지 않으면 까닭을 알리고 null을 준다(적은 글은 그대로 둔다) */
    async send(failTitle, method, path, body) {
      // 답을 기다리는 동안 다시 눌러 두 번 보내지 않게 한다
      const buttons = document.querySelectorAll("dialog[open] .cta:enabled, dialog[open] .pz-btn:enabled");
      buttons.forEach((b) => { b.disabled = true; });
      let reason = "인터넷 연결을 확인하고 다시 눌러 주세요.";
      try {
        const res = await fetch("/api/plaza/" + path, {
          method,
          headers: { "Content-Type": "application/json" },
          body: body && JSON.stringify(body)
        });
        const result = await res.json();
        if (result.success) return result.data;
        reason = result.message || reason;
      } catch (e) {
        console.warn("광장 서버에 보내지 못했습니다:", e);
      } finally {
        buttons.forEach((b) => { b.disabled = false; });
      }
      await ask({ title: failTitle, text: reason });
      return null;
    }

    /** 소원 걸기. 서버가 받아 준 소원만 이 기기의 두 소원함에 담고 등불로 띄운다 */
    async hangWish(wish, fromMyBoard = false) {
      const saved = await this.send("소원을 걸지 못했습니다", "POST", "wishes", wish);
      if (!saved) return null;
      for (const [key, max] of [["chunmyung_wishes", 40], ["chunmyung_community_wishes", 60]]) {
        try {
          const list = JSON.parse(localStorage.getItem(key) || "[]").filter((w) => w.id !== saved.id);
          localStorage.setItem(key, JSON.stringify([saved, ...list].slice(0, max)));
        } catch (e) {}
      }
      if (window.App) {
        window.App.initCommunityWishes();
        if (!window.App.communityWishes.some((w) => w.id === saved.id)) window.App.communityWishes.unshift(saved);
        window.App.renderHomeCommunityWishes(0);
      }
      this.addPlayerNewLantern(saved, fromMyBoard);
      this.fetchPlazaServerState();
      return saved;
    }

    startPlazaServerSync() {
      this.ensureFulfillmentPlazaPanel();
      this.fetchPlazaServerState();
      if (this.plazaPollTimer) clearInterval(this.plazaPollTimer);
      this.plazaPollTimer = setInterval(() => {
        if (this.isRunning) {
          this.fetchPlazaServerState();
        }
      }, 4000);
    }

    stopPlazaServerSync() {
      if (this.plazaPollTimer) {
        clearInterval(this.plazaPollTimer);
        this.plazaPollTimer = null;
      }
    }

    fetchPlazaServerState() {
      if (!this.isRunning) return;
      fetch("/api/plaza/state")
        .then((r) => r.json())
        .then((res) => {
          if (!res || !res.success || !res.data) return;
          const serverWishes = res.data.wishes || [];
          const serverFulfillments = res.data.fulfillments || [];

          // 서버 목록을 기준으로 한다. 서버에 없는 소원은 내 것만 남긴다(남의 소원은 작성자가 지운 것이다).
          if (serverWishes.length > 0) {
            try {
              const mine = new Set(this.loadMyWishes().map((w) => w.id));
              const onServer = new Set(serverWishes.map((w) => w.id));
              const localOnly = this.loadOtherWishes().filter((w) => mine.has(w.id) && !onServer.has(w.id));
              const merged = [...serverWishes, ...localOnly];
              localStorage.setItem("chunmyung_community_wishes", JSON.stringify(merged.slice(0, 60)));
              if (window.App) {
                window.App.communityWishes = merged;
              }
              // 누가 소원을 걸거나 지우면 하늘의 연등도 바꾼다(내 소원이 올라가는 중에는 기다린다)
              const ids = merged.slice(0, 60).map((w) => w.id).join();
              if (!this.focusLaunch && ids !== this.lanternIds) this.initLanterns();
            } catch (e) {}
            this.syncCheers(serverWishes);
            this.refreshOtherWishBoard();
          }

          // 새로운 성취 소식이 도착했는지 확인
          if (serverFulfillments.length > this.plazaFulfillments.length) {
            this.fulfillmentPanelDismissed = false;
            const newest = serverFulfillments[0];
            this.celebrate();
            this.showBlessing(
              "🎊",
              "[연등광장 소원 성취] " + newest.author + " 도반님의 소원이 이루어졌습니다!",
              "\"" + newest.fulfillmentStory + "\"",
              6000
            );
          }
          this.plazaFulfillments = serverFulfillments;
          this.renderFulfillmentPlazaPanel();
          if (Array.isArray(res.data.players)) {
            this.applyRemotePlayers(res.data.players, res.data.serverTimeMs || Date.now());
          }
        })
        .catch(() => {});
    }

    /* 다른 사람이 보낸 응원 수를 떠 있는 연등과 내 소원함에 반영 */
    syncCheers(serverWishes) {
      const cheers = new Map(serverWishes.map((w) => [w.id, w.cheers]));
      const apply = (w) => {
        if (!cheers.has(w.id) || cheers.get(w.id) === w.cheers) return false;
        w.cheers = cheers.get(w.id);
        return true;
      };
      this.lanterns.forEach(apply);
      this.sessionMyWishes.forEach(apply);
      try {
        const mine = JSON.parse(localStorage.getItem("chunmyung_wishes") || "[]");
        if (mine.filter(apply).length > 0) {
          localStorage.setItem("chunmyung_wishes", JSON.stringify(mine));
          this.refreshMyWishBoard();
        }
      } catch (e) {}
    }

    /** 기쁜 소식이 있을 때 마당 위 하늘에 불꽃을 올린다. 법당 안에 있으면 열린 문 너머로 보인다 */
    celebrate() {
      const p = this.player, indoor = this.inHall(p.x, p.z), a = this.cameraOrbit.azimuth, way = indoor ? [0, 1] : [-Math.sin(a), -Math.cos(a)];
      const x0 = indoor ? 0 : this.camera.position.x, z0 = indoor ? -30 : this.camera.position.z;
      [[0, 46, 24, "#ffd48a", 200, 14], [0.5, 54, 30, "#ff93a8", 130, 12], [1.0, 50, 27, "#b6edc4", 130, 12]].forEach(([delay, far, y, hex, count, speed], k) => {
        const side = [0, -13, 12][k];
        this.timeline.push({ delay, fn: () => this.spawnFirework({ x: x0 + way[0] * far - way[1] * side, y: y + (indoor ? -14 : 0), z: z0 + way[1] * far + way[0] * side }, hex, count, speed) });
        this.timeline.push({ delay: delay + 0.25, fn: () => this.playFireworkSound() });
      });
    }

    /* ==========================================================================
       이루어진 소원 소식과 축하
       ========================================================================== */
    ensureFulfillmentPlazaPanel() {
      this.fulfillmentPanelEl = document.getElementById("wishPlazaFulfillmentPanel");
      this.renderFulfillmentPlazaPanel();
    }

    getMyCongratsMap() {
      try {
        const obj = JSON.parse(localStorage.getItem("chunmyung_congrats_counts") || "{}");
        return (obj && typeof obj === "object" && !Array.isArray(obj)) ? obj : {};
      } catch (e) {
        return {};
      }
    }

    renderFulfillmentPlazaPanel() {
      if (!this.fulfillmentPanelEl) return;
      const list = (this.plazaFulfillments || []).slice(0, 2);

      // 이루어진 소원이 있을 때만 보여준다
      const hide = list.length === 0 || this.fulfillmentPanelDismissed;
      this.fulfillmentPanelEl.classList.toggle("hidden", !!hide);
      if (hide) return;

      const countsMap = this.getMyCongratsMap();
      const MAX_PER_USER = 3;
      this.fulfillmentPanelEl.innerHTML = `
        <div class="pz-head">
          <h3>소원이 이루어졌어요</h3>
          <button type="button" class="pz-close" aria-label="닫기" onclick="WishPlaza.fulfillmentPanelDismissed=true;WishPlaza.renderFulfillmentPlazaPanel();">✕</button>
        </div>
        ${list.map((f) => {
          const mine = Number(countsMap[f.id] || 0);
          const full = mine >= MAX_PER_USER;
          return `
            <div class="pz-card done">
              <div class="pz-meta"><span>${escapeHtml(f.category || "소원 성취")} · ${escapeHtml(f.author)}</span><span>${escapeHtml(f.date)}</span></div>
              <p>${escapeHtml(f.fulfillmentStory)}</p>
              <div class="pz-meta">
                <span>축하 ${Number(f.congratsCount) || 1}번</span>
                <button type="button" class="pz-btn ${full ? "on" : "primary"}" onclick="WishPlaza.congratulateFulfillment(${Number(f.id)})">${full ? "축하했어요" : `축하하기 ${mine}/${MAX_PER_USER}`}</button>
              </div>
            </div>`;
        }).join("")}
      `;
    }

    congratulateFulfillment(fulfillId) {
      const MAX_PER_USER = 3;
      const countsMap = this.getMyCongratsMap();
      const currentMyCnt = Number(countsMap[fulfillId] || 0);

      if (currentMyCnt >= MAX_PER_USER) {
        this.showToast("🙏 축하는 한 분께 세 번까지 보낼 수 있어요.");
        return;
      }

      fetch("/api/plaza/fulfillments/" + fulfillId + "/congratulate", {
        method: "POST"
      })
        .then((r) => r.json())
        .then((res) => {
          if (!res || !res.success || !res.data) {
            this.showToast((res && res.message) || "🙏 축하는 한 분께 세 번까지 보낼 수 있어요.");
            countsMap[fulfillId] = MAX_PER_USER;
            try { localStorage.setItem("chunmyung_congrats_counts", JSON.stringify(countsMap)); } catch (e) {}
            this.renderFulfillmentPlazaPanel();
            return;
          }
          const updated = res.data;
          const nextMyCnt = Math.min(MAX_PER_USER, currentMyCnt + 1);
          countsMap[fulfillId] = nextMyCnt;
          try {
            localStorage.setItem("chunmyung_congrats_counts", JSON.stringify(countsMap));
          } catch (e) {}

          const idx = this.plazaFulfillments.findIndex((f) => f.id === fulfillId);
          if (idx !== -1) this.plazaFulfillments[idx] = updated;
          this.renderFulfillmentPlazaPanel();

          this.playTempleBellSound();
          this.celebrate();
          this.showToast("👏 " + updated.author + " 님의 소원 성취를 축하했습니다.");
        })
        .catch(() => {});
    }

    /** 내 소원 지우기. 서버에서 지운 다음 이 기기의 목록과 광장의 등, 소원판에서도 내린다 */
    async deleteMyWish(wishId) {
      const id = Number(wishId);
      if (!await this.send("소원을 지우지 못했습니다", "DELETE", `wishes/${id}`)) return;
      const rest = (list) => list.filter((w) => Number(w.id) !== id), app = window.App;
      this.sessionMyWishes = rest(this.sessionMyWishes);
      for (const key of ["chunmyung_wishes", "chunmyung_community_wishes"]) {
        try { localStorage.setItem(key, JSON.stringify(rest(JSON.parse(localStorage.getItem(key) || "[]")))); } catch (e) {}
      }
      this.plazaFulfillments = this.plazaFulfillments.filter((f) => f.wishId !== id);
      this.renderFulfillmentPlazaPanel();
      this.initLanterns();
      this.refreshMyWishBoard();
      this.refreshOtherWishBoard();
      this.fetchPlazaServerState();
      if (Array.isArray(app.communityWishes)) app.communityWishes = rest(app.communityWishes);
      app.renderWishHistory();
      app.renderWishPlaza();
      app.renderHomeCommunityWishes(0);
      const mine = document.getElementById("myWishBoardModal");
      if (mine && mine.open) this.openMyWishModal();
      this.showToast("소원을 지웠습니다.");
    }

    async reportWishFulfilled(wishId, storyText) {
      const story = (storyText || "").trim();
      if (!story) {
        alert("소원이 어떻게 이루어졌는지 한 줄 적어주세요.");
        return;
      }
      const target = this.loadMyWishes().find((w) => w.id === wishId) || {};
      const news = await this.send("소식을 전하지 못했습니다", "POST", "fulfillments", {
        wishId,
        author: target.author || this.player.name || "월등재 도반",
        category: target.category,
        wishText: target.text,
        fulfillmentStory: story
      });
      if (!news) return;

      for (const key of ["chunmyung_wishes", "chunmyung_community_wishes"]) {
        try {
          const list = JSON.parse(localStorage.getItem(key) || "[]");
          list.filter((w) => w.id === wishId).forEach((w) => Object.assign(w, { fulfilled: true, fulfillmentStory: story }));
          localStorage.setItem(key, JSON.stringify(list));
        } catch (e) {}
      }
      this.fulfillmentPanelDismissed = false;
      this.plazaFulfillments.unshift(news);
      this.renderFulfillmentPlazaPanel();
      if (document.getElementById("myWishBoardModal").open) this.openMyWishModal();

      this.celebrate();
      this.showBlessing(
        "🎊",
        "이루어진 소식을 광장에 전했습니다",
        "광장에 있는 도반들이 축하를 보내드릴 거예요",
        6200
      );
    }

    /* ==========================================================================
       소원판과 소원함: 법당 서쪽 벽은 내 소원, 동쪽 벽은 모두의 소원
       ========================================================================== */
    loadMyWishes() {
      let list = [];
      try {
        list = JSON.parse(localStorage.getItem("chunmyung_wishes") || "[]");
        if (!Array.isArray(list)) list = [];
      } catch (e) {
        list = [];
      }
      for (const s of this.sessionMyWishes) {
        if (!list.some((w) => w.id === s.id)) list.unshift(s);
      }
      return list;
    }

    loadOtherWishes() {
      let list = [];
      try {
        list = JSON.parse(localStorage.getItem("chunmyung_community_wishes") || "[]");
        if (!Array.isArray(list)) list = [];
      } catch (e) {
        list = [];
      }
      if (list.length === 0 && window.App && Array.isArray(window.App.communityWishes)) {
        list = window.App.communityWishes;
      }
      return list;
    }

    refreshMyWishBoard() {
      this.fillBoard(0, this.loadMyWishes());
    }

    refreshOtherWishBoard() {
      this.fillBoard(1, this.loadOtherWishes());
    }

    /** 소원지를 다시 쓰는 일은 무거우니 걸린 소원이 바뀌었을 때만 한다 */
    fillBoard(side, wishes) {
      const shown = wishes.slice(0, 16), now = shown.map((w) => `${w.id}${w.fulfilled ? "*" : ""}`).join(), was = this.boardIds || (this.boardIds = []);
      if (!this.world || !this.world.boardNotes || was[side] === now) return;
      was[side] = now;
      this.world.fillBoard(side, shown);
    }

    /* 타 이용자 소원함 클릭/상호작용 시: "타 이용자의 소원을 보시겠습니까 ?" 예 / 아니요 (나가기 시 사주화면이 아닌 연등광장으로 복귀!) */
    openWindow(id, html, wide) {
      let dialog = document.getElementById(id);
      if (!dialog) {
        dialog = document.createElement("dialog");
        dialog.id = id;
        dialog.className = "pz-window" + (wide ? " wide" : "");
        dialog.onclick = (e) => {
          if (e.target === dialog) this.closeSubModal(id);
        };
        document.body.appendChild(dialog);
      }
      dialog.innerHTML = html;
      openDialog(dialog);
    }

    windowHead(id, title) {
      return `
        <div class="pz-head">
          <h3>${title}</h3>
          <button type="button" class="pz-close" aria-label="닫기" onclick="WishPlaza.closeSubModal('${id}')">✕</button>
        </div>`;
    }

    promptViewOtherWishes() {
      const id = "otherWishConfirmModal";
      this.openWindow(id, `
        ${this.windowHead(id, "다른 사람들의 소원을 볼까요?")}
        <p class="pz-note">광장에 온 분들이 걸어 둔 소원입니다. 마음에 닿는 소원에 응원을 보내보세요.</p>
        <div class="pz-row">
          <button type="button" class="btn-line" onclick="WishPlaza.closeSubModal('${id}')">아니요</button>
          <button type="button" class="cta" onclick="WishPlaza.closeSubModal('${id}');WishPlaza.openOtherWishesListModal(0)">볼게요</button>
        </div>
      `);
    }

    /* 다른 사람들의 소원함 (한 쪽에 8개씩) */
    openOtherWishesListModal(offset = 0) {
      const allWishes = this.loadOtherWishes();
      const limit = 8;
      const total = allWishes.length;
      const maxOffset = Math.max(0, Math.floor(Math.max(0, total - 1) / limit) * limit);
      const safeOffset = Math.max(0, Math.min(offset, maxOffset));
      this.otherWishOffset = safeOffset;
      const slice = allWishes.slice(safeOffset, safeOffset + limit);

      let cheeredIds = [];
      try {
        cheeredIds = JSON.parse(localStorage.getItem("chunmyung_cheered_wish_ids") || "[]");
      } catch (e) {}

      const id = "otherWishesListModal";
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const currentPage = Math.floor(safeOffset / limit) + 1;
      const cards = slice.map((w) => {
        const cheered = cheeredIds.includes(w.id);
        return `
          <div class="pz-card${w.fulfilled ? " done" : ""}">
            <div class="pz-meta"><span>${escapeHtml(w.category || "소원")} · ${escapeHtml(w.author || "익명의 도반")}</span><span>${escapeHtml(w.date)}</span></div>
            <p>${escapeHtml(w.text)}</p>
            ${w.fulfilled ? `<p class="pz-done">🎊 이루어졌어요. ${escapeHtml(w.fulfillmentStory || "")}</p>` : ""}
            <div class="pz-meta">
              <span>응원 ${Number(w.cheers) || 1}</span>
              <button type="button" class="pz-btn${cheered ? " on" : ""}" onclick="WishPlaza.cheerOtherWishFromPlaza(${Number(w.id)})">${cheered ? "응원했어요" : "응원하기"}</button>
            </div>
          </div>`;
      }).join("");
      const pageBtn = (label, off, state) =>
        `<button type="button" class="pz-btn${state === "on" ? " primary" : ""}" ${state === "off" ? "disabled" : ""} onclick="WishPlaza.openOtherWishesListModal(${off})">${label}</button>`;
      const pages = Array.from({ length: totalPages }, (_, p) =>
        pageBtn(p + 1, p * limit, p + 1 === currentPage ? "on" : "")).join("");

      this.openWindow(id, `
        ${this.windowHead(id, "다른 사람들의 소원함")}
        <p class="pz-note">${total === 0 ? "아직 걸린 소원이 없습니다." : `모두 ${total}개 가운데 ${safeOffset + 1}–${safeOffset + slice.length}번째 소원입니다.`}</p>
        <div class="pz-grid">${cards}</div>
        ${totalPages > 1 ? `
          <div class="pz-pages">
            ${pageBtn("이전", Math.max(0, safeOffset - limit), safeOffset === 0 ? "off" : "")}
            ${pages}
            ${pageBtn("다음", Math.min(maxOffset, safeOffset + limit), safeOffset >= maxOffset ? "off" : "")}
          </div>` : ""}
        <button type="button" class="btn-line" onclick="WishPlaza.closeSubModal('${id}')">광장으로 돌아가기</button>
      `, true);
    }

    cheerOtherWishFromPlaza(wishId) {
      if (window.App && typeof window.App.cheerWish === "function") {
        window.App.cheerWish(wishId);
      } else {
        this.cheerLantern(wishId);
      }
      this.openOtherWishesListModal(this.otherWishOffset || 0);
    }

    closeSubModal(modalId) {
      const el = document.getElementById(modalId);
      if (el) {
        if (typeof el.close === "function") el.close();
        else el.removeAttribute("open");
      }
      // 창을 닫아도 광장에 그대로 머문다
      if (this.container && this.container.classList.contains("hidden")) {
        this.container.classList.remove("hidden");
      }
      if (this.canvas) this.canvas.focus();
    }

    /* 내 소원함에서 소원 걸기: 다른 사람들의 소원함에도 함께 걸린다 */
    async submitWishFromMyBoard() {
      const catEl = document.getElementById("myBoardWishCategory");
      const authorEl = document.getElementById("myBoardWishAuthor");
      const textEl = document.getElementById("myBoardWishText");

      const category = (catEl && catEl.value) || "🌿 건강·장수";
      const author = ((authorEl && authorEl.value) || "").trim() || this.player.name || "월등재 도반";
      const text = ((textEl && textEl.value) || "").trim();

      if (!text) {
        alert("소원을 한 줄 적어주세요.");
        if (textEl) textEl.focus();
        return;
      }

      const saved = await this.hangWish({ id: createWishId(), category, author, text }, true);
      if (!saved) return;
      if (document.getElementById("myWishBoardModal").open) this.openMyWishModal();
      this.showBlessing(
        "📜",
        "소원을 걸었습니다",
        "소원이 이루어졌다면, 다시 와서 알려주세요 ✨",
        6000
      );
    }

    openMyWishModal() {
      const id = "myWishBoardModal";
      const wishes = this.loadMyWishes();
      const author = (window.App && window.App.currentAccount && window.App.currentAccount.name) || this.player.name || "월등재 도반";
      const categories = ["🌿 건강·장수", "🎓 시험·합격", "💰 재물·번창", "💖 애정·인연", "🏡 가족·화목", "🕊️ 마음·평안"];
      const list = wishes.map((w) => {
        const wid = Number(w.id);
        return `
          <div class="pz-card${w.fulfilled ? " done" : ""}">
            <div class="pz-meta"><span>${escapeHtml(w.category || "소원")} · ${escapeHtml(w.author || author)}</span><span>${escapeHtml(w.date)}</span></div>
            <p>${escapeHtml(w.text)}</p>
            ${w.fulfilled
              ? `<p class="pz-done">🎊 이루어졌어요. ${escapeHtml(w.fulfillmentStory || "")}</p>`
              : `<div class="pz-row">
                  <input type="text" id="fulfillInput-${wid}" class="field" maxlength="120" aria-label="이루어진 소식" placeholder="이루어졌다면 소식을 적어주세요">
                  <button type="button" class="pz-btn" onclick="WishPlaza.reportWishFulfilled(${wid}, document.getElementById('fulfillInput-${wid}').value)">알리기</button>
                </div>`}
            <div class="pz-meta">
              <span>응원 ${Number(w.cheers) || 0}</span>
              <button type="button" class="pz-btn" onclick="WishPlaza.deleteMyWish(${wid})">지우기</button>
            </div>
          </div>`;
      }).join("");

      this.openWindow(id, `
        ${this.windowHead(id, "내 소원함")}
        <p class="pz-note">여기에 건 소원은 광장에 온 다른 분들도 읽고 응원할 수 있어요.</p>
        <p class="pz-notice">🙏 소원이 이루어졌다면, 다시 와서 알려주세요</p>
        <div class="pz-card form-stack">
          <div class="time-row">
            <select id="myBoardWishCategory" class="field" aria-label="소원 분야">${categories.map((c) => `<option>${c}</option>`).join("")}</select>
            <input type="text" id="myBoardWishAuthor" class="field" maxlength="15" value="${escapeHtml(author)}" aria-label="이름" placeholder="이름">
          </div>
          <textarea id="myBoardWishText" class="field" rows="3" maxlength="120" aria-label="소원" placeholder="바라는 일을 적어주세요"></textarea>
          <button type="button" class="cta" onclick="WishPlaza.submitWishFromMyBoard()">소원 걸기</button>
        </div>
        <h4>${wishes.length ? `내가 건 소원 ${wishes.length}개` : "아직 건 소원이 없습니다"}</h4>
        ${list}
        <button type="button" class="btn-line" onclick="WishPlaza.closeSubModal('${id}')">광장으로 돌아가기</button>
      `);
    }

    showWishDetailModal(lantern) {
      const dialog = document.getElementById("wishCardDetailModal");
      if (!dialog) return;

      const titleEl = document.getElementById("wishDetailTitle");
      const authorEl = document.getElementById("wishDetailAuthor");
      const dateEl = document.getElementById("wishDetailDate");
      const textEl = document.getElementById("wishDetailText");
      const cheerCountEl = document.getElementById("wishDetailCheerCount");
      const cheerBtn = document.getElementById("wishDetailCheerBtn");
      const cheerRow = document.getElementById("wishDetailCheerRow");

      if (titleEl) titleEl.textContent = lantern.category;
      if (authorEl) authorEl.textContent = lantern.author;
      if (dateEl) dateEl.textContent = lantern.date;
      if (textEl) textEl.textContent = lantern.text;
      if (cheerCountEl) cheerCountEl.textContent = lantern.cheers;
      // 절에서 달아 둔 등에는 응원 대신 소원 띄우기를 권한다
      if (cheerRow) cheerRow.classList.toggle("hidden", lantern.isDefaultLight);

      if (lantern.isDefaultLight) {
        this.renderCheerButton("내 소원 띄우기", "primary");
        if (cheerBtn) cheerBtn.onclick = () => {
          dialog.close();
          this.openPlazaLaunchModal();
        };
      } else {
        let cheeredIds = [];
        try {
          cheeredIds = JSON.parse(localStorage.getItem("chunmyung_cheered_wish_ids") || "[]");
        } catch (e) {}
        if (cheeredIds.includes(lantern.id)) this.renderCheerButton("응원했어요", "on");
        else this.renderCheerButton("응원 보내기", "primary");
        if (cheerBtn) cheerBtn.onclick = () => this.cheerLantern(lantern.id);
      }

      openDialog(dialog);
    }

    cheerLantern(wishId) {
      const lantern = this.lanterns.find((l) => l.id === wishId);
      if (!lantern) return;

      // 응원은 소원마다 한 번만
      try {
        if (JSON.parse(localStorage.getItem("chunmyung_cheered_wish_ids") || "[]").includes(wishId)) {
          this.showToast("❤️ 이미 응원한 소원입니다.");
          return;
        }
      } catch (e) {}

      lantern.cheers = (lantern.cheers || 0) + 1;
      fetch(`/api/plaza/wishes/${wishId}/cheer`, { method: "POST" }).catch(() => {});

      try {
        let cheeredIds = JSON.parse(localStorage.getItem("chunmyung_cheered_wish_ids") || "[]");
        cheeredIds.push(wishId);
        localStorage.setItem("chunmyung_cheered_wish_ids", JSON.stringify(cheeredIds));
      } catch (e) {}

      const countEl = document.getElementById("wishDetailCheerCount");
      if (countEl) countEl.textContent = lantern.cheers;
      this.renderCheerButton("응원했어요", "on");

      this.spawnCheerSparkles(lantern.group.position);
      this.showToast("🙏 도반님의 소원에 따뜻한 응원을 보냈습니다!");
    }

    renderCheerButton(label, tone) {
      const btn = document.getElementById("wishDetailCheerBtn");
      if (!btn) return;
      btn.textContent = label;
      btn.className = "pz-btn " + tone;
    }

    openPlazaLaunchModal() {
      const dialog = document.getElementById("plazaLaunchModal");
      if (!dialog) return;
      openDialog(dialog);
    }

    showWeeklyTopModal() {
      const dialog = document.getElementById("wishWeeklyTopModal");
      if (!dialog) return;

      // Pick top wish among actual user wishes
      const userWishes = this.lanterns.filter((w) => !w.isDefaultLight);
      const topWish = userWishes.length > 0
        ? userWishes.reduce((max, w) => (w.cheers > max.cheers ? w : max), userWishes[0])
        : null;

      const titleEl = document.getElementById("weeklyTopDetailTitle");
      const textEl = document.getElementById("weeklyTopDetailText");
      const countEl = document.getElementById("weeklyTopDetailCount");

      if (titleEl) titleEl.textContent = topWish ? `${topWish.category} · ${topWish.author} 님` : "아직 응원받은 소원이 없습니다";
      if (textEl) textEl.textContent = topWish ? topWish.text : "첫 번째 소원 연등을 띄워 도반들의 응원을 받아보세요.";
      if (countEl) {
        countEl.textContent = topWish ? topWish.cheers : "";
        countEl.parentElement.classList.toggle("hidden", !topWish);
      }

      openDialog(dialog);
    }

    /* ==========================================================================
       화면 글: 축복 문구, 알림, 개수, 나가기
       ========================================================================== */
    ensureOverlayUI() {
      this.blessingEl = document.getElementById("wishPlazaBlessing");
      this.hintEl = document.getElementById("wishPlazaHint");
      this.labelsEl = document.getElementById("wishPlazaLabels");
      if (this.labelsEl && !this.myTagEl) {
        const tagEl = document.createElement("div");
        tagEl.className = "pz-tag";
        tagEl.style.display = "none";
        const bubbleEl = document.createElement("div");
        bubbleEl.className = "pz-bubble mine hidden";
        tagEl.appendChild(bubbleEl);
        this.labelsEl.appendChild(tagEl);
        this.myTagEl = tagEl;
        this.myBubbleEl = bubbleEl;
      }
    }

    showBlessing(icon, title, message, ms = 5200) {
      const el = this.blessingEl;
      if (!el) return;
      const small = document.createElement("small"), strong = document.createElement("strong");
      small.textContent = `${icon} ${title}`;
      strong.textContent = message;
      el.replaceChildren(small, strong);
      el.classList.add("on");
      clearTimeout(this.blessTimer);
      this.blessTimer = setTimeout(() => el.classList.remove("on"), ms);
    }

    updateHudCount() {
      const countEl = document.getElementById("wishPlazaTotalCount");
      const ropeWishCount = this.lanterns.filter((l) => !l.isDefaultLight && !l.isSky).length;
      const skyWishCount = this.lanterns.filter((l) => l.isSky).length;
      if (countEl) countEl.textContent = Math.max(ropeWishCount, skyWishCount);
    }

    showToast(msg) {
      const toast = document.getElementById("wishPlazaToast");
      if (!toast) return;

      toast.textContent = msg;
      toast.classList.remove("opacity-0", "pointer-events-none");
      toast.classList.add("opacity-100");

      if (this.toastTimeout) clearTimeout(this.toastTimeout);
      this.toastTimeout = setTimeout(() => {
        toast.classList.remove("opacity-100");
        toast.classList.add("opacity-0", "pointer-events-none");
      }, 3800);
    }

    promptExit() {
      const exitModal = document.getElementById("wishPlazaExitConfirmModal");
      if (!exitModal) return;
      openDialog(exitModal);
    }

    cancelExit() {
      const exitModal = document.getElementById("wishPlazaExitConfirmModal");
      if (exitModal) exitModal.close();
      if (this.canvas) this.canvas.focus();
    }

    confirmExit() {
      const exitModal = document.getElementById("wishPlazaExitConfirmModal");
      if (exitModal) exitModal.close();
      if (window.App && typeof window.App.closeWishPlaza === "function") {
        window.App.closeWishPlaza();
      } else {
        this.close();
      }
    }

    /* ==========================================================================
       지금 서울 날씨
       ========================================================================== */
    async fetchSeoulWeather() {
      this.weather.fetchedOnce = true;
      try {
        const url = "https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.9780&current=weather_code,temperature_2m,precipitation,rain,snowfall&timezone=Asia/Seoul";
        const res = await fetch(url);
        if (!res.ok) throw new Error("weather fetch failed");
        const data = await res.json();
        const cur = data && data.current ? data.current : {};
        const code = Number(cur.weather_code || 0);
        const temp = typeof cur.temperature_2m === "number" ? Math.round(cur.temperature_2m) : null;
        const snowfall = Number(cur.snowfall || 0);
        const rain = Number(cur.rain || 0);
        const precip = Number(cur.precipitation || 0);

        let type = "clear";
        if (snowfall > 0 || [71, 73, 75, 77, 85, 86].includes(code)) {
          type = "snow";
        } else if (rain > 0 || precip > 0 || [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code)) {
          type = "rain";
        } else if ([2, 3, 45, 48].includes(code)) {
          type = "cloudy";
        }

        this.weather.liveType = type;
        this.weather.tempC = temp;
        const labelMap = { clear: "맑음", cloudy: "흐림", rain: "비", snow: "눈" };
        this.weather.liveLabel = `서울 ${labelMap[type]}${temp !== null ? " " + temp + "°C" : ""}`;

        if (this.weather.mode === "auto") {
          this.applyWeatherType(type, false);
        } else {
          this.updateWeatherHUD();
        }
      } catch (e) {
        this.weather.liveType = "clear";
        this.weather.liveLabel = "서울 맑음";
        if (this.weather.mode === "auto") {
          this.applyWeatherType("clear", false);
        } else {
          this.updateWeatherHUD();
        }
      }
    }

    setWeatherMode(mode) {
      this.weather.mode = mode;
      const nextType = mode === "auto" ? this.weather.liveType : mode;
      this.applyWeatherType(nextType, true);
    }

    ensureWeatherHUD() {
      this.weatherHudEl = document.getElementById("wishPlazaWeatherHud");
      this.updateWeatherHUD();
    }

    updateWeatherHUD() {
      if (!this.weatherHudEl) return;
      const iconMap = { clear: "🌙", cloudy: "☁️", rain: "🌧️", snow: "❄️" };
      const nameMap = { clear: "맑음", cloudy: "흐림", rain: "비", snow: "눈" };
      const curIcon = iconMap[this.weather.type] || "🌙";
      const snowPct = Math.round((this.weather.snowAccumulation || 0) * 100);
      const statusText =
        this.weather.mode === "auto"
          ? `${curIcon} ${this.weather.liveLabel}`
          : `${curIcon} ${nameMap[this.weather.type]} 체험`;
      const detail =
        this.weather.type === "snow" && snowPct > 0
          ? ` · 쌓인 눈 ${snowPct}%`
          : this.weather.type === "rain"
          ? this.isPointIndoors(this.player.x, this.player.z) ? " · 우산 접음" : " · 우산 씀"
          : "";
      const chip = (mode, label) =>
        `<button type="button" class="${this.weather.mode === mode ? "on" : ""}" onclick="WishPlaza.setWeatherMode('${mode}')">${label}</button>`;

      this.weatherHudEl.innerHTML =
        `<span>${statusText}${detail}</span>` +
        chip("auto", "지금") + chip("clear", "맑음") + chip("rain", "비") + chip("snow", "눈");
    }

    /* ==========================================================================
       작은 것들: 향 연기, 촛불, 입김, 별똥별
       ========================================================================== */
    buildSmoke(scene) {
      // 향로에서 가늘게 올라와 풀어지는 연기 한 줄기
      const at = this.world.incense, g = new THREE.PlaneGeometry(1, 1, 1, 24).translate(0, 0.5, 0);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { uTime: U.uTime, uNoise: U.uNoise },
        vertexShader: `uniform float uTime; varying vec2 vUv;
          void main() {
            vUv = uv; float h = uv.y;
            vec4 p = modelViewMatrix * vec4(0., h * 3.6, 0., 1.);
            float bend = h * h * (.22 * sin(uTime * .5 + h * 4.) + .12 * sin(uTime * .9 - h * 9.));
            p.x += bend + position.x * (.05 + h * h * .62);
            gl_Position = projectionMatrix * p;
          }`,
        fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec2 vUv;
          void main() {
            float h = vUv.y, x = (vUv.x - .5) * 2.;
            float n = texture2D(uNoise, vec2(vUv.x * .5 + sin(h * 5. + uTime * .3) * .05, h * .7 - uTime * .07)).r;
            float a = smoothstep(1., .1, abs(x + (n - .5) * 1.4)) * smoothstep(0., .04, h) * pow(1. - h, 1.4) * (.35 + n);
            gl_FragColor = vec4(vec3(.62, .52, .40) * a * .2, 1.);
          }`,
        blending: THREE.AdditiveBlending, transparent: true, depthWrite: false
      }));
      m.position.copy(at);
      m.renderOrder = 5;
      scene.add(m);
    }

    /** 추운 날 입에서 나오는 김 */
    buildBreath(scene) {
      const n = 24, g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3), life = new THREE.BufferAttribute(new Float32Array(n).fill(9), 1);
      g.setAttribute("position", pos);
      g.setAttribute("life", life);
      const m = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { uPx: this.world.wx.px },
        vertexShader: "attribute float life; uniform float uPx; varying float vA; void main() { vec4 p = modelViewMatrix * vec4(position, 1.); vA = life > 1. ? 0. : .10 * smoothstep(0., .15, life) * (1. - life); gl_Position = projectionMatrix * p; gl_PointSize = vA > 0. ? (.16 + life * .5) * uPx / -p.z : 0.; }",
        fragmentShader: "varying float vA; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.72, .74, .80), vA * smoothstep(1., 0., d)); }",
        transparent: true, depthWrite: false
      }));
      m.frustumCulled = false;
      m.renderOrder = 7;
      scene.add(m);
      return { pos, life, way: Array.from({ length: n }, () => V3()), next: 0 };
    }

    updateBreath(dt) {
      const B = this.puffs, cold = this.weather.tempC === null || this.weather.tempC <= 6;
      for (let k = 0; k < B.life.count; k++) {
        const a = B.life.getX(k);
        if (a > 1) continue;
        B.life.setX(k, a + dt / 1.5);
        B.pos.setXYZ(k, B.pos.getX(k) + B.way[k].x * dt, B.pos.getY(k) + B.way[k].y * dt, B.pos.getZ(k) + B.way[k].z * dt);
        B.way[k].multiplyScalar(1 - dt * 1.1);
      }
      if (cold) [this.me, ...this.otherUsers.map((u) => u.person), ...Array.from(this.remotePlayers.values(), (u) => u.person)].forEach((p) => {
        p.puff = (p.puff === undefined ? p.seed % 3 : p.puff) - dt;
        if (p.puff > 0 || this.inHall(p.root.position.x, p.root.position.z)) return;
        p.puff = 3.1 + Math.random() * 1.4 - Math.min(1.2, p.v * 0.2);
        for (let j = 0; j < 2; j++) {
          const k = (B.next = (B.next + 1) % B.life.count), head = p.bones[2], a = p.root.rotation.y, mouth = V3(0, 0.2, 0.33).applyQuaternion(head.quaternion).add(head.position).applyMatrix4(p.body.matrixWorld);
          B.pos.setXYZ(k, mouth.x, mouth.y, mouth.z);
          B.life.setX(k, j * -0.16);
          B.way[k].set(Math.sin(a) * (0.34 + p.v * 0.6), 0.12 + Math.random() * 0.08, Math.cos(a) * (0.34 + p.v * 0.6));
        }
      });
      B.pos.needsUpdate = B.life.needsUpdate = true;
    }

    /** 맑은 밤에 가끔 스치는 별똥별 하나 */
    buildShootingStar(scene) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0.5, 0, 0, -0.5, 0, 1, 0, 0], 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0, 0, 0], 3));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      return { mesh: m, t: 0, wait: 9, at: V3(), way: V3() };
    }

    updateShootingStar(dt) {
      const s = this.star, m = s.mesh;
      if (!m.visible) {
        s.wait -= dt;
        if (s.wait > 0) return;
        s.wait = 14 + Math.random() * 16;
        if (this.weather.type !== "clear") return;
        const a = Math.PI + (Math.random() - 0.5) * 2.4, side = Math.random() < 0.5 ? 1 : -1;
        s.at.set(Math.sin(a) * 420, 190 + Math.random() * 120, Math.cos(a) * 420);
        s.way.set(Math.cos(a) * side, -0.42 - Math.random() * 0.3, -Math.sin(a) * side).normalize();
        s.t = 0;
        m.visible = true;
      }
      s.t += dt / 0.75;
      if (s.t >= 1) { m.visible = false; return; }
      const out = s.at.clone().normalize(), up = out.clone().cross(s.way).normalize(), long = 46 * Math.sin(Math.PI * Math.min(1, s.t * 1.15));
      m.matrixAutoUpdate = false;
      m.matrix.makeBasis(s.way.clone().multiplyScalar(-Math.max(1, long)), up.multiplyScalar(1.1), out).setPosition(s.at.clone().addScaledVector(s.way, s.t * 130));
      m.material.color.setScalar(1.5 * Math.sin(Math.PI * s.t));
    }

    /* ==========================================================================
       동전 연못: 동전이 실제로 떨어진 자리가 돌그릇 구멍 안이어야 성공
       ========================================================================== */
    throwCoin(clickedPoint) {
      const p = this.player, hole = this.coinHole, now = performance.now();
      if (p.isPraying || p.isGreeting || p.busy > 0 || !p.isGrounded || now < this.coinCooldownUntil) return;
      const dx = hole.x - p.x, dz = hole.z - p.z, d = Math.hypot(dx, dz);
      if (d > 11.5) return this.showToast("🪙 연못에 조금 더 가까이 다가가 주세요");
      this.coinCooldownUntil = now + 1400;

      let x, z;
      if (clickedPoint && Number.isFinite(clickedPoint.x) && Number.isFinite(clickedPoint.z)) {
        // 누른 자리를 노린다. 손은 조금 떨린다
        const r = Math.random() * 0.14, a = Math.random() * Math.PI * 2;
        x = clickedPoint.x + Math.cos(a) * r;
        z = clickedPoint.z + Math.sin(a) * r;
      } else {
        // C 키: 바라보는 쪽으로 던진다. 구멍을 거의 바라보고 있으면 구멍을 노린다
        const to = Math.atan2(dx, dz), off = Math.atan2(Math.sin(to - p.rotationY), Math.cos(to - p.rotationY)), a = Math.abs(off) < 0.55 ? to + off * 0.35 : p.rotationY;
        const far = d + (Math.random() - 0.5) * 0.55, side = (Math.random() - 0.5) * 0.38;
        x = p.x + Math.sin(a) * far + Math.cos(a) * side;
        z = p.z + Math.cos(a) * far - Math.sin(a) * side;
      }
      Object.assign(p, { targetX: null, targetZ: null, speed: 0, busy: 1.1, doing: "toss", faceTo: Math.atan2(x - p.x, z - p.z) });
      this.timeline.push({ delay: COIN_AT, fn: () => this.flyCoin(x, z, d) });
    }

    flyCoin(x, z, d) {
      const hole = this.coinHole, off = Math.hypot(x - hole.x, z - hole.z);
      // 구멍 안쪽 0.25칸에 들어와야 쏙 들어간다. 그 밖의 바위는 맞고 튕긴다
      const holeIn = off <= 0.25, onRock = !holeIn && off <= 1.18, inPond = off < POND.r - 0.2;
      const from = this.me.handAt(-1, V3()), y1 = holeIn || onRock ? 0.99 : inPond ? 0.36 : this.getGroundElevation(x, z) + 0.03;
      if (!this.coinShape) this.coinShape = new THREE.CylinderGeometry(0.085, 0.085, 0.016, 20);
      const coin = new THREE.Mesh(this.coinShape, this.world.coinMat);
      coin.castShadow = true;
      this.scene.add(coin);
      const dur = 0.62 + d * 0.022, arc = 1.1 + d * 0.13, bx = off > 0.001 ? (x - hole.x) / off : 1, bz = off > 0.001 ? (z - hole.z) / off : 0;
      let t = 0, stage = "fly";
      const end = (how, at) => { this.scene.remove(coin); this.onCoinLanded(how, at, off); return true; };
      this.fxList.push({
        update: (dt) => {
          t += dt;
          if (stage === "fly") {
            const u = Math.min(1, t / dur);
            coin.position.set(lerp(from.x, x, u), lerp(from.y, y1, u) + Math.sin(Math.PI * u) * arc, lerp(from.z, z, u));
            coin.rotation.x += dt * 21;
            coin.rotation.z += dt * 4;
            if (u < 1) return false;
            t = 0;
            if (holeIn) { stage = "sink"; coin.rotation.set(0.5, 0, 0.3); return false; }
            if (onRock) { stage = "bounce"; this.playClink(); return false; }
            return end("water_miss", { x, z });
          }
          if (stage === "sink") {
            const u = Math.min(1, t / 0.5);
            coin.position.y = 0.99 - u * u * 0.32;
            coin.rotation.z += dt * 5;
            return u >= 1 && end("hole_in", { x, z });
          }
          const u = Math.min(1, t / 0.42), out = Math.max(1.35 - off, 0.4) * u;
          coin.position.set(x + bx * out, 0.99 + Math.sin(Math.PI * u) * 0.38 - u * u * 0.63, z + bz * out);
          coin.rotation.x += dt * 26;
          return u >= 1 && end("rim_miss", { x: coin.position.x, z: coin.position.z });
        }
      });
    }

    /** 물에 번지는 잔물결 두 겹 */
    spawnRipple(x, z, y = 0.375) {
      if (!this.rippleShape) {
        this.rippleShape = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
        this.rippleMat = new THREE.ShaderMaterial({
          uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
          fragmentShader: "uniform float t; varying vec2 vUv; void main() { float d = length(vUv - .5) * 2., a = 0.; for (int k = 0; k < 3; k++) { float r = t * 1.05 - float(k) * .17; a += r > 0. ? smoothstep(.05, 0., abs(d - r)) * (1. - float(k) * .28) : 0.; } gl_FragColor = vec4(vec3(.75, .62, .45) * a * pow(1. - t, 1.5) * step(d, 1.) * .5, 1.); }"
        });
      }
      const m = new THREE.Mesh(this.rippleShape, this.rippleMat.clone());
      m.position.set(x, y, z);
      m.scale.setScalar(2.6);
      m.renderOrder = 3;
      this.scene.add(m);
      let t = 0;
      this.fxList.push({ update: (dt) => { t += dt / 1.7; m.material.uniforms.t.value = Math.min(1, t); if (t < 1) return false; this.scene.remove(m); m.material.dispose(); return true; } });
    }

    onCoinLanded(outcome, land, off) {
      if (outcome === "hole_in") {
        let wins = 1;
        try {
          wins = (parseInt(localStorage.getItem("chunmyung_coin_wins"), 10) || 0) + 1;
          localStorage.setItem("chunmyung_coin_wins", String(wins));
        } catch (e) {}
        this.playCoinChime();
        this.spawnCheerSparkles({ x: this.coinHole.x, y: 1.0, z: this.coinHole.z });
        this.showBlessing("🪙", `쏙! 동전이 구멍에 들어갔어요 (지금까지 ${wins}번)`, pick([
          "오늘 던진 동전 한 닢이 큰 행운이 되어 돌아올 거예요",
          "하는 일마다 술술 풀리는 하루가 될 거예요",
          "당신 곁에 좋은 사람들이 가득 모여들 거예요",
          "지금의 고단함은 곧 환한 웃음으로 바뀔 거예요",
          "뜻밖의 기쁜 소식이 찾아올 거예요",
          "건강하고 평안한 날들이 이어질 거예요",
          "바라는 일이 하나씩 이루어질 거예요",
          "재물운이 가득 차오르는 한 해가 될 거예요",
          "당신은 사랑받기에 충분한 사람이에요",
          "좋은 일만 가득할 거예요. 언제나 응원합니다!"
        ]), 5600);
        return;
      }
      if (Math.hypot(land.x - this.coinHole.x, land.z - this.coinHole.z) < POND.r) { this.playSplashSound(); this.spawnRipple(land.x, land.z); }
      else this.playClink();
      this.showToast(outcome === "rim_miss"
        ? `🪨 구멍 옆 바위에 맞고 튕겼어요. ${Math.max(1, Math.round((off - 0.25) * 65))}cm만 더 안쪽이었으면 들어갔어요`
        : `💦 퐁당! 구멍에서 ${(off * 0.65).toFixed(1)}m 떨어진 곳에 빠졌어요. 가운데 돌그릇의 구멍을 노려보세요`);
    }

    /* ==========================================================================
       다가가면 뜨는 안내, 조작
       ========================================================================== */
    updateHints() {
      const { x, y, z, isPraying } = this.player, touch = window.matchMedia("(pointer: coarse)").matches;
      this.isNearWishBoard = z < -34 && Math.hypot(x + 26.5, z + 40.5) < 6.5;
      this.isNearOtherWishBoard = z < -34 && Math.hypot(x - 26.5, z + 40.5) < 6.5;
      this.isNearCoinPond = Math.hypot(x - POND.x, z - POND.z) < 11.5;
      this.isNearShrine = Math.hypot(x - LAMP.x, z - LAMP.z) < 5.4;
      this.isNearBuddhaAltar = z < -33.5 && Math.hypot(x, z + 57.5) < 6.8;
      const nearest = (list, far, at) => list.reduce((best, o) => { const p = at(o), d = Math.hypot(p.x - x, p.z - z); return d < best[1] ? [o, d] : best; }, [null, far])[0];
      const nearRemote = nearest(Array.from(this.remotePlayers.values()).filter((u) => Math.abs(u.y - y) < 1.8), 5.8, (u) => u);
      const nearNpc = nearest(this.otherUsers.filter((u) => Math.abs(u.y - y) < 1.5), 5.4, (u) => u);
      this.nearbyOtherUser = nearRemote || nearNpc;
      this.nearbyLantern = z > -24 ? nearest(this.lanterns.filter((l) => !l.isSky), 3.4, (l) => l.center) : null;

      const show = (id, on) => { const el = document.getElementById(id); if (el) el.classList.toggle("hidden", !on); };
      show("wishPlazaBuddhaPrompt", this.isNearBuddhaAltar && !isPraying);
      show("mobilePrayerBtn", this.isNearBuddhaAltar);
      if (!this.hintEl) return;
      const key = (k, thing) => (touch ? `${thing} 누르면` : `${thing} 클릭하거나 ${k} 키를 누르면`);
      let text = "";
      if (isPraying || this.focusLaunch) text = "";
      else if (this.nearbyOtherUser) text = this.nearbyOtherUser.isRemote
        ? `🙇 ${touch ? "인사 버튼을" : "G 키를"} 누르거나 클릭하면 ${this.nearbyOtherUser.name} 님(접속 중)과 인사합니다`
        : `🙇 ${touch ? "인사 버튼을" : "G 키를"} 누르면 ${this.nearbyOtherUser.name} 님과 인사합니다`;
      else if (this.isNearWishBoard) text = `📜 ${key("E", "소원판을")} 내 소원함이 열립니다`;
      else if (this.isNearOtherWishBoard) text = `🏮 ${key("E", "소원판을")} 다른 사람들의 소원함이 열립니다`;
      else if (this.isNearCoinPond && !this.nearbyLantern) text = `🪙 가운데 돌그릇의 구멍을 ${touch ? "눌러" : "클릭하거나 C 키를 눌러"} 동전을 던져보세요`;
      else if (this.isNearShrine) text = `👑 ${key("E", "석등을")} 응원을 가장 많이 받은 소원을 볼 수 있습니다`;
      else if (this.nearbyLantern) text = `🏮 ${key("E", "연등을")} ${this.nearbyLantern.isDefaultLight ? "등에 담긴 이야기를" : `${this.nearbyLantern.author} 님의 소원을`} 읽을 수 있습니다`;
      if (this.hintEl.textContent !== text) this.hintEl.textContent = text;
      this.hintEl.classList.toggle("hidden", !text);
    }

    bindEvents() {
      this.bindCanvas();
      if (this.bound) return;
      this.bound = true;
      const move = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right" };
      const act = { Space: () => this.jump(), KeyG: () => this.greetOtherUser(), KeyC: () => this.throwCoin(), KeyE: () => this.interactWithNearby(), Escape: () => this.promptExit() };
      window.addEventListener("keydown", (e) => {
        if (!this.isRunning) return;
        // 창이 열려 있을 때 ESC를 누르면 그 창만 닫고 광장에 머문다
        const opened = [...document.querySelectorAll("dialog[open]")].pop();
        if (e.code === "Escape" && opened) {
          e.preventDefault();
          e.stopPropagation();
          return this.closeSubModal(opened.id);
        }
        const chatInput = document.getElementById("wishPlazaChatInput");
        if (e.code === "Escape" && chatInput && document.activeElement === chatInput) {
          e.preventDefault();
          e.stopPropagation();
          chatInput.blur();
          return;
        }
        // 글을 쓰는 동안에는 글쇠를 가로채지 않는다
        if (opened || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "")) return;
        if (e.code === "Enter" && chatInput && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
          e.preventDefault();
          chatInput.focus();
          return;
        }
        if (move[e.code]) { this.keys[move[e.code]] = true; if (e.code.startsWith("Arrow")) e.preventDefault(); }
        else if (act[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { if (!e.repeat) act[e.code](); e.preventDefault(); }
      }, true);
      window.addEventListener("keyup", (e) => { if (move[e.code]) this.keys[move[e.code]] = false; });
      window.addEventListener("blur", () => Object.keys(this.keys).forEach((k) => { this.keys[k] = false; }));
      window.addEventListener("resize", () => { if (this.isRunning) this.resize(); });
      window.addEventListener("pagehide", () => { if (this.isRunning) this.sendLeaveBeacon(); });
      window.addEventListener("beforeunload", () => { if (this.isRunning) this.sendLeaveBeacon(); });

      const orbit = this.cameraOrbit;
      window.addEventListener("mousemove", (e) => {
        if (!this.isRunning || !orbit.isDragging) return;
        const dx = e.clientX - orbit.prevMouseX, dy = e.clientY - orbit.prevMouseY;
        orbit.prevMouseX = e.clientX; orbit.prevMouseY = e.clientY;
        this.dragged += Math.hypot(dx, dy);
        this.look(dx, dy, 0.0055);
      });
      window.addEventListener("mouseup", () => { orbit.isDragging = false; this.canvas.style.cursor = "grab"; });
    }

    look(dx, dy, k) {
      const orbit = this.cameraOrbit;
      this.cameraGoal = null; // 직접 돌리면 자동 시점을 놓는다
      orbit.azimuth -= dx * k;
      orbit.elevation = clamp(orbit.elevation + dy * k * 0.85, -0.5, 1.35);
    }

    /** 화면을 끌고 누르는 일 */
    bindCanvas() {
      const el = this.canvas, orbit = this.cameraOrbit;
      const zoom = (d) => { this.cameraGoal = null; orbit.distance = clamp(orbit.distance + d, 4.5, 26); };
      el.style.cursor = "grab";
      el.addEventListener("mousedown", (e) => {
        orbit.isDragging = true;
        orbit.prevMouseX = e.clientX; orbit.prevMouseY = e.clientY;
        this.dragged = 0;
        el.style.cursor = "grabbing";
      });
      el.addEventListener("click", (e) => { if (this.isRunning && !(this.dragged > 6)) this.tap(e.clientX, e.clientY); });
      el.addEventListener("wheel", (e) => { if (this.isRunning) { e.preventDefault(); zoom(clamp(e.deltaY, -120, 120) * 0.012); } }, { passive: false });

      // 한 손가락으로 둘러보고, 두 손가락으로 당기고 민다
      let last = null;
      const read = (e) => { const a = e.touches[0], b = e.touches[1]; return { x: a.clientX, y: a.clientY, wide: b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0 }; };
      el.addEventListener("touchstart", (e) => { last = read(e); this.dragged = 0; }, { passive: true });
      el.addEventListener("touchmove", (e) => {
        if (!this.isRunning || !last) return;
        e.preventDefault();
        const now = read(e), dx = now.x - last.x, dy = now.y - last.y;
        this.dragged += Math.hypot(dx, dy) + (now.wide ? 9 : 0);
        if (now.wide && last.wide) zoom((last.wide - now.wide) * 0.03);
        else if (!now.wide && !last.wide) this.look(dx, dy, 0.0075);
        last = now;
      }, { passive: false });
      el.addEventListener("touchend", (e) => { last = e.touches.length ? read(e) : null; });
    }

    /** 화면에서 누른 것을 찾아 할 일을 한다. 가장 가까이 있는 것이 이긴다 */
    tap(cx, cy) {
      const box = this.canvas.getBoundingClientRect(), p = this.player;
      if (p.isPraying || p.busy > 0) return;
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(((cx - box.left) / box.width) * 2 - 1, 1 - ((cy - box.top) / box.height) * 2), this.camera);
      const o = ray.ray.origin, d = ray.ray.direction, at = V3(), found = [];
      const hit = (far, fn) => { if (far > 0 && far < 400) found.push([far, fn]); };
      const solid = (x0, x1, y0, y1, z0, z1, fn) => { const q = ray.ray.intersectBox(new THREE.Box3(V3(x0, y0, z0), V3(x1, y1, z1)), at); if (q) hit(q.distanceTo(o), fn && (() => fn(q.clone()))); };

      if (this.inHall(p.x, p.z)) {
        solid(-7.5, 7.5, HALL.floor, 14, -70, -60.8, () => this.offerPrayerAtBuddha());
        solid(-28.4, -26.9, HALL.floor + 0.4, 11, -45.6, -35.6, () => this.openMyWishModal());
        solid(26.9, 28.4, HALL.floor + 0.4, 11, -45.6, -35.6, () => this.promptViewOtherWishes());
      }
      this.otherUsers.forEach((u) => solid(u.x - 0.5, u.x + 0.5, u.y, u.y + 2.75, u.z - 0.5, u.z + 0.5, () => this.greetOtherUser(u)));
      this.remotePlayers.forEach((u) => solid(u.x - 0.55, u.x + 0.55, u.y, u.y + 2.85, u.z - 0.55, u.z + 0.55, () => this.greetOtherUser(u)));
      solid(LAMP.x - 0.9, LAMP.x + 0.9, 0.2, 5.6, LAMP.z - 0.9, LAMP.z + 0.9, () => this.showWeeklyTopModal());
      // 등이 겹쳐 보이면 누른 자리에 가운데가 가장 가까운 등을 고른다
      const lamp = this.lanterns.map((l) => [l, ray.ray.distanceToPoint(l.center) / (l.isSky ? 1.5 : 0.95) + l.center.distanceTo(o) * 0.004]).filter(([, off]) => off < 1.2).sort((a, b) => a[1] - b[1])[0];
      if (lamp) hit(lamp[0].center.distanceTo(o) - 1, () => this.showWishDetailModal(lamp[0]));
      // 동전 연못: 바위 윗면이나 물낯에서 누른 자리를 찾는다
      const onLevel = (y) => { const t = (y - o.y) / d.y; return t > 0 ? [t, o.x + d.x * t, o.z + d.z * t] : [Infinity, 0, 0]; };
      const top = onLevel(0.97), water = onLevel(0.36), offTop = Math.hypot(top[1] - POND.x, top[2] - POND.z);
      const [t, x, z] = offTop < 1.18 ? top : water;
      if (Math.hypot(x - POND.x, z - POND.z) < POND.r) hit(t, () => this.throwCoin({ x, z }));
      // 땅: 발밑 높이를 따라가며 처음 닿는 곳
      for (let k = 1, s = 0.4; k < 420; k++, s += 0.12 + s * 0.012) {
        const q = [o.x + d.x * s, o.y + d.y * s, o.z + d.z * s];
        if (q[1] > this.getGroundElevation(q[0], q[2])) continue;
        hit(s, () => { if (!p.isGreeting) { p.targetX = q[0]; p.targetZ = q[2]; p.stuck = 0; } });
        break;
      }
      found.sort((a, b) => a[0] - b[0]);
      if (found.length && found[0][1]) found[0][1]();
    }

    interactWithNearby() {
      if (this.isNearWishBoard) this.openMyWishModal();
      else if (this.isNearOtherWishBoard) this.promptViewOtherWishes();
      else if (this.isNearBuddhaAltar) this.offerPrayerAtBuddha();
      else if (this.isNearShrine) this.showWeeklyTopModal();
      else if (this.nearbyLantern) this.showWishDetailModal(this.nearbyLantern);
      else this.showToast("연등이나 석등, 소원판에 조금 더 가까이 다가가 주세요");
    }

    /* ==========================================================================
       날씨: 지금 서울 하늘을 따른다
       ========================================================================== */
    applyWeatherType(type, announce = false) {
      this.weather.type = type;
      if (!this.world) return;
      this.world.setWeather(type);
      this.updateWeatherHUD();
      if (!announce) return;
      this.showToast({
        clear: "🌙 구름이 걷히고 달이 보입니다",
        cloudy: "☁️ 구름 낀 밤입니다",
        rain: "☔ 비가 내립니다. 밖에서는 우산을 쓰고, 법당에 들어가면 접습니다",
        snow: "❄️ 눈이 내립니다. 마당과 지붕, 소나무에 천천히 쌓입니다"
      }[type]);
    }

    updateWeather(dt, t) {
      const w = this.weather, type = w.type, px = (this.canvas.height / 2) / Math.tan((this.camera.fov * Math.PI) / 360);
      w.snowAccumulation = clamp(w.snowAccumulation + dt * (type === "snow" ? 0.08 : -0.25));
      U.uSnow.value = smooth(0, 1, w.snowAccumulation);
      U.uWet.value = clamp(U.uWet.value + dt * (type === "rain" ? 0.2 : type === "snow" ? -0.02 : -0.05));
      this.world.stepWeather(dt, this.camera.position, px);

      const indoor = this.isPointIndoors(this.player.x, this.player.z);
      if (indoor !== w.lastPlayerIndoor) {
        w.lastPlayerIndoor = indoor;
        if (type === "rain") this.showToast(indoor ? "🏯 처마 밑에 들어와 우산을 접었습니다" : "☔ 비가 내려 우산을 펼쳤습니다");
        this.updateWeatherHUD();
      } else if (type === "snow" && t - w.lastHudUpdate > 0.7) {
        w.lastHudUpdate = t;
        this.updateWeatherHUD();
      }
    }

    /* ==========================================================================
       시점
       ========================================================================== */
    /** 사람에서 카메라까지 걸리는 것 없는 거리 */
    cameraRoom(from, way, want) {
      const inside = this.inHall(from.x, from.z);
      for (let s = 1.2; s < want; s += 0.3) {
        const x = from.x + way.x * s, y = from.y + way.y * s, z = from.z + way.z * s, X = Math.abs(x);
        const wall = inside
          ? X > HALL.half - 0.6 || z < -71.4 || (z > -36.6 && X > 11.4) || (y < 9.6 && z < -62.8 && X < 11.4) || [-43.1, -50.7, -58.3, -65.9].some((c) => Math.hypot(X - 12.3, z - c) < 1.0)
          : (z < -34.6 && X < 30 && y < 26 && !(X < 11.6 && y < 10.6)) || (z < -30 && X < 36 && y > 13.6 && y < 27) || (X > 31.6 && X < 48.5 && z < -9.6 && z > -26.4 && y < 13) || PAGODA.some(([a, b]) => y < 10 && Math.abs(x - a) < 2.3 && Math.abs(z - b) < 2.3) || (y < 5.6 && Math.hypot(x, z + 10) < 1.1);
        if (wall) return Math.max(1.2, s - 0.45);
      }
      return want;
    }

    placeCamera(dt) {
      const p = this.player, c = this.cameraOrbit, g = this.cameraGoal, e = 1 - Math.exp(-dt * 1.8);
      if (g) {
        c.azimuth = turnTo(c.azimuth, g.azimuth, e);
        c.elevation += (g.elevation - c.elevation) * e;
        c.distance += (g.distance - c.distance) * e;
      }
      if (g && !p.isPraying && !this.focusLaunch) this.cameraGoal = null;
      // 카메라는 사람을 조금 늦게 따라간다
      const eye = this.eye || (this.eye = V3(p.x, p.y, p.z)), k = 1 - Math.exp(-dt * 7), low = p.isPraying ? 0.55 : 1;
      if (Math.hypot(eye.x - p.x, eye.z - p.z) > 9) eye.set(p.x, p.y, p.z);
      eye.x += (p.x - eye.x) * k; eye.z += (p.z - eye.z) * k; eye.y += (p.y - eye.y) * (1 - Math.exp(-dt * 5));
      const from = V3(eye.x, eye.y + 2.55 * low, eye.z), cos = Math.cos(c.elevation), way = V3(Math.sin(c.azimuth) * cos, Math.sin(c.elevation), Math.cos(c.azimuth) * cos);
      const room = this.cameraRoom(from, way, c.distance);
      this.reach = this.reach === undefined ? room : this.reach + (room - this.reach) * (room < this.reach ? 1 - Math.exp(-dt * 14) : 1 - Math.exp(-dt * 3));
      const at = from.clone().addScaledVector(way, this.reach);
      // 땅속으로 들어가지 않게, 낮출수록 올려다보게 한다. 계단 위에 서면 돌바닥에 가리지 않게 더 높이 뜬다
      const ground = this.getGroundElevation(at.x, at.z), above = 0.42 + 1.75 * smooth(0.5, 2.6, ground - p.y), sunk = Math.max(0, ground + 0.42 - at.y);
      this.lift = this.lift === undefined ? Math.max(0, ground + above - at.y) : this.lift + (Math.max(0, ground + above - at.y) - this.lift) * (1 - Math.exp(-dt * 9));
      at.y = Math.max(at.y + this.lift, ground + 0.3);
      if (this.inHall(p.x, p.z)) at.y = Math.min(at.y, 14.4);
      this.camera.position.copy(at);

      const aim = from.clone().add(V3(0, 0.55 + Math.min(sunk, ground > p.y + 0.5 ? 0 : 99) * 1.6 + (1 - low) * 0.3, 0));
      if (this.focusLaunch && this.focusLaunch.group) {
        // 올라가는 풍등을 눈으로 따라간다
        const o = this.focusLaunch, w = smooth(1.6, 4.2, o.t) * 0.82;
        aim.lerp(o.group.position, w);
      }
      const look = this.lookTarget || (this.lookTarget = aim.clone());
      if (look.distanceTo(aim) > 60) look.copy(aim);
      look.lerp(aim, 1 - Math.exp(-dt * (this.focusLaunch ? 2.6 : 9)));
      this.camera.lookAt(look);
    }

    /** 카메라 바로 앞에 서거나 나를 가리는 사람은 옅게 보인다 */
    clearView(dt) {
      const c = this.camera.position, p = this.player, lx = p.x - c.x, lz = p.z - c.z, far = Math.hypot(lx, lz) || 1, k = 1 - Math.exp(-dt * 8);
      const thin = (person, want) => { person.thin.value += (want - person.thin.value) * k; };
      thin(this.me, smooth(2, 1.1, far) * smooth(p.y + 4.2, p.y + 3.2, c.y));
      [...this.otherUsers, ...this.remotePlayers.values()].forEach((u) => {
        const dx = u.x - c.x, dz = u.z - c.z, along = (dx * lx + dz * lz) / far, off = Math.abs(dx * lz - dz * lx) / far;
        const near = smooth(2.8, 1.7, Math.hypot(dx, dz)), hide = !p.isGreeting && along > 0 && along < far - 0.8 ? smooth(0.95, 0.5, off) * 0.88 : 0;
        thin(u.person, Math.max(near, hide) * smooth(u.y + 4.2, u.y + 3.2, c.y)); // 위에서 내려다볼 때는 그대로 둔다
      });
    }

    /** 장면이 바뀌었으니 카메라를 바로 옮긴다 */
    snapCamera() {
      this.eye = this.lookTarget = null;
      this.reach = this.lift = undefined;
    }

    /* ==========================================================================
       한 장면
       ========================================================================== */
    update(dt, t) {
      const W = this.world;
      this.time = t;
      U.uTime.value = t;
      this.movePlayer(dt);
      this.animatePlayer(dt);
      this.updateOtherUsers(dt);
      this.updateRemotePlayers(dt);
      this.placeCamera(dt);
      this.clearView(dt);
      this.updateRemoteLabels();
      this.updateWeather(dt, t);
      this.updateLaunch(dt, t);
      this.updateLanterns(dt, t);
      this.updateSkyEffects(dt);
      this.updateBreath(dt);
      this.updateShootingStar(dt);
      this.updateHints();
      W.tick.forEach((fn) => fn(t));
      // 법당 안에 들어서면 안쪽부터 그린다
      const eye = this.camera.position, inside = this.inHall(eye.x, eye.z);
      if (inside !== Boolean(W.inside)) { W.inside = inside; W.indoor.forEach((m) => { m.renderOrder = inside ? -1 : 3; }); }
      // 불꽃이 터지면 마당이 잠깐 환해진다
      W.flash = Math.max(0, (W.flash || 0) - dt * 1.4);
      W.light.sky.intensity += W.flash * 0.9;
    }
  }

  window.WishPlaza = new WishPlaza3DEngine();
})();
