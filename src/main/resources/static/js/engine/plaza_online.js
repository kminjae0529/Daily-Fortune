/**
 * 연등광장에 함께 있는 사람들: 다른 기기나 탭에서 들어온 분들의 모습과 이름표, 한 줄 대화.
 * 내 모습을 알리고 남의 모습을 받는 일을 서버가 정해 준 간격마다 되풀이한다.
 * 열쇠(key)는 화면을 열 때마다 새로 짓고 어디에도 저장하지 않는다. 그래서 탭을 복제해도 두 사람으로 보이고, 남이 나인 척할 수 없다.
 */
window.PlazaOnline = (() => {
  const { LOW, V3, clamp, lerp, smooth } = window.PlazaArt;
  const { Person, ROBES, DYES, ROBE_IDS, robeLook } = window.PlazaPeople;

  const NAME_KEY = "woldeungjae_plaza_custom_name", LOOK_KEY = "woldeungjae_plaza_look"; // app.js의 DEVICE_KEYS에도 있다
  const NAME_MAX = 15;
  const NEAR = 6;                         // 인사할 수 있는 거리
  const BUBBLE_MS = 8500;                 // 머리 위 말풍선
  const TALK_MS = 10 * 60000;             // 지난 말을 보여 주는 시간. 서버도 이만큼만 둔다
  const AWAY_MS = 2 * 60000;              // 다른 탭을 이만큼 보고 있으면 광장에서 나간다
  const DRAWN = LOW ? 20 : 36;            // 가까운 사람부터 이만큼만 그린다
  const DOING = ["palms", "bow", "greet", "toss", "release"]; // 걷기와 점프 말고 알려 오는 몸짓
  const NICK = ["달빛 별빛 새벽 첫눈 노을 바람 솔숲 안개 은하 매화 연꽃 단풍", "여우 두루미 다람쥐 고양이 거북이 토끼 사슴 올빼미 수달 까치 나그네 나비"].map((s) => s.split(" "));

  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const nickname = () => `${pick(NICK[0])} ${pick(NICK[1])}`;
  const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (n) => n.toString(36).padStart(2, "0")).join("");
  const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const saved = (key) => { try { return localStorage.getItem(key) || ""; } catch (e) { return ""; } };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch (e) {} };
  const byId = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const write = (e, text) => { if (e.textContent !== text) e.textContent = text; };
  const clockOf = (at) => new Date(at).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });

  /**
   * 한 사람의 움직임. 소식은 띄엄띄엄 오므로 조금 늦춰 두 소식 사이를 이어 그린다. 그러면 걸음이 끊기지 않는다.
   * 때는 보낸 화면의 시계(clock)로 잰다. 늦출 시간(delay)에는 두 기기의 시계 차이도 함께 들어 있다.
   */
  class Track {
    constructor(step, now, every) {
      this.list = [step];
      this.waits = [now - step.clock + every]; // 소식마다, 다음 소식이 올 때까지 버텨야 했던 시간
      this.delay = this.waits[0];
    }
    push(step, now, every) {
      const last = this.list[this.list.length - 1], wait = now - last.clock;
      if (step.clock <= last.clock) return;
      if (wait > Math.max(...this.waits) + 2500) { Object.assign(this, new Track(step, now, every)); return; } // 한참 끊겼으면 처음부터 다시
      this.waits.push(wait);
      if (this.waits.length > 10) this.waits.shift();
      this.list.push(step);
    }
    /** 지금 보여 줄 모습. ms는 앞 장면과의 사이 */
    at(now, ms) {
      const L = this.list, last = L[L.length - 1], over = this.delay - Math.max(...this.waits) - 40;
      const still = L[0].act === "idle" && (!L[1] || (L[0].x === L[1].x && L[0].z === L[1].z && L[1].act === "idle"));
      // 늦출 시간은 티 나지 않게 조금씩 고친다. 서 있을 때는 얼른 고친다
      if (over > 0) this.delay -= Math.min(over, ms * (still ? 8 : over > 1200 ? 1.5 : 0.15));
      else this.delay += Math.min(-over, ms * (still ? 0.9 : 0.35));
      if (now - this.delay > last.clock) this.delay = now - last.clock; // 새 소식이 늦으면 마지막 자리에서 기다린다
      const t = now - this.delay;
      while (L[1] && L[1].clock <= t) L.shift();
      const [a, b] = L;
      if (!b) return a;
      const gap = b.clock - a.clock, k = clamp((t - a.clock) / gap);
      if (Math.hypot(b.x - a.x, b.z - a.z) > 2 + gap * 0.009) return a; // 걸어서 갈 수 없는 거리면 다음 자리로 바로 옮긴다
      const phase = b.act === a.act && b.phase > a.phase ? lerp(a.phase, b.phase, k) : a.phase + (t - a.clock) / 1000;
      return { ...a, x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), turn: a.turn + angle(b.turn - a.turn) * k, phase };
    }
  }

  class Crowd {
    constructor(plaza) {
      this.plaza = plaza;
      this.key = newKey();
      this.people = new Map();    // 번호 → 다른 사람
      this.gone = new Map();      // 나간 사람의 번호 → 나간 때. 잠깐 끊겼다 돌아온 사람을 새 손님으로 알리지 않는다
      this.talk = [];
      this.since = 0;             // 마지막으로 받은 말의 시각
      this.count = 1;
      this.state = "joining";     // joining 들어가는 중, in 함께 있음, lost 끊김, full 자리 없음
      this.turn = 0;
      this.clock = 0;
      this.line = Promise.resolve();
      this.name = this.asked = saved(NAME_KEY).trim().slice(0, NAME_MAX);
      this.look = saved(LOOK_KEY);
      if (!this.asked) this.rename(nickname());
      if (!ROBE_IDS.includes(this.look)) save(LOOK_KEY, this.look = pick(ROBE_IDS));
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) this.awayTimer = setTimeout(() => this.leave(), AWAY_MS);
        else this.comeBack();
      });
      window.addEventListener("pagehide", () => this.leave());
      window.addEventListener("pageshow", () => this.comeBack());
    }

    rename(name) {
      this.name = this.asked = name;
      save(NAME_KEY, name);
    }

    /* ---------- 드나들기와 소식 주고받기 ---------- */
    start() {
      if (!this.labels) {
        this.labels = byId("wishPlazaLabels");
        this.box = byId("wishPlazaTalk");
        this.mine = { tag: el("div", "pz-tag"), bubble: el("div", "pz-bubble mine hidden"), words: "" };
        this.mine.tag.append(this.mine.bubble);
        this.labels.append(this.mine.tag);
      }
      this.speak(this.mine, "");
      Object.assign(this, { on: true, away: false, fresh: true, state: "joining", okAt: performance.now(), rest: 0, told: null });
      this.showState();
      this.loop(++this.turn);
    }

    stop() {
      if (!this.on) return;
      this.leave();
      this.on = false;
      this.turn++;
      this.clear();
    }

    leave() {
      if (!this.on || this.away) return;
      this.away = true;
      if (this.sending) this.sending.abort();
      try {
        if (navigator.sendBeacon && navigator.sendBeacon("/api/plaza/leave", this.key)) return;
      } catch (e) {}
      fetch("/api/plaza/leave", { method: "POST", body: this.key, keepalive: true }).catch(() => {});
    }

    comeBack() {
      clearTimeout(this.awayTimer);
      if (!this.on || !this.away) return;
      this.away = false;
      this.tell();
    }

    async loop(turn) {
      while (this.on && turn === this.turn) {
        this.sentAt = performance.now();
        this.wake = null;
        this.again = false;
        if (!this.away) await this.step(turn);
        const rest = this.away ? 1e9 : Math.max(0, (this.again ? 120 : this.rest) - (performance.now() - this.sentAt));
        await new Promise((next) => { this.wake = next; this.timer = setTimeout(next, rest); });
      }
    }

    /** 다음 차례를 기다리지 않고 바로 알린다 */
    tell() {
      this.again = true;
      if (!this.wake) return;
      clearTimeout(this.timer);
      this.timer = setTimeout(this.wake, Math.max(0, 120 - (performance.now() - this.sentAt)));
    }

    async step(turn) {
      const { status, message, data } = await this.send("presence", () => this.me());
      if (turn !== this.turn || this.away) return;
      if (data) return this.take(data);
      const quiet = performance.now() - this.okAt;
      this.rest = 1500;
      if (status === 400 && !this.renamed) { // 저장해 둔 이름을 받아 주지 않으면 새 별명으로 들어간다
        this.renamed = true;
        this.rename(nickname());
        this.plaza.showToast(message);
      } else if (status === 503 && message) {
        if (this.state !== "full") this.plaza.showToast(message);
        this.state = "full";
        this.rest = 6000;
        this.clear();
      } else if (quiet > 6000) {
        this.state = "lost";
        this.rest = 3000;
        if (quiet > 15000) this.clear();
      }
      this.showState();
    }

    /** 서버와는 한 번에 하나씩 차례로 주고받는다. 그래야 늦게 온 옛 대답이 새 모습을 덮지 않는다 */
    send(path, make) {
      return (this.line = this.line.then(async () => {
        if (this.away) return { status: 0 }; // 나간 뒤에 보내면 광장에 허깨비가 남는다
        const stop = this.sending = new AbortController(), timer = setTimeout(() => stop.abort(), 10000);
        try {
          const r = await fetch("/api/plaza/" + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(make()), signal: stop.signal });
          const answer = await r.json(); // 서버가 꺼져 있으면 JSON이 아니다
          return { status: r.status, message: answer.message, data: r.ok && answer.data };
        } catch (e) {
          return { status: 0 };
        } finally {
          clearTimeout(timer);
        }
      }));
    }

    /** 서버에 알릴 내 모습 */
    me() {
      const P = this.plaza, p = P.player, act = P.me.act, turn = angle(p.rotationY), to = p.isGreeting && p.greetTargetUser && p.greetTargetUser.isRemote ? p.greetTargetUser.id : undefined;
      this.clock = Math.max(this.clock + 1, Math.round(document.hidden ? performance.now() : P.frameAt)); // 이 자리에 선 장면의 때
      this.told = { act, turn, hops: p.hops, at: performance.now() };
      return {
        key: this.key, name: this.asked, look: this.look, since: this.since, clock: this.clock, act,
        x: +p.x.toFixed(2), z: +p.z.toFixed(2), turn: +turn.toFixed(2), phase: act === "bow" ? +p.prayPhase.toFixed(2) : 0, hops: p.hops, greetTo: to, greetNo: to && p.greetNo
      };
    }

    take(data) {
      const P = this.plaza, now = performance.now(), here = new Set(), first = this.fresh || data.me !== this.id || now - this.okAt > 10000;
      Object.assign(this, { id: data.me, name: data.name, count: data.onlineCount, rest: data.nextMs, state: "in", okAt: now, fresh: false });
      if (first) this.calmUntil = now + 3000; // 막 들어왔거나, 끊겼다 이어졌거나, 서버가 새로 켜졌을 때는 드나듦을 알리지 않는다
      const news = now > this.calmUntil && data.onlineCount <= 12;
      for (const p of data.people) {
        here.add(p.id);
        let o = this.people.get(p.id);
        if (o) o.track.push(p, now, this.rest);
        else {
          o = this.welcome(p, now);
          if (news && !(now - this.gone.get(p.id) < 5 * 60000)) P.showToast(`${p.name} 님이 연등광장에 들어왔습니다`);
        }
        o.look = p.look;
        if (o.name !== p.name) { o.nameEl.textContent = o.name = p.name; o.size = null; }
      }
      for (const o of [...this.people.values()]) {
        if (here.has(o.id)) continue;
        this.farewell(o, now);
        if (news) P.showToast(`${o.name} 님이 광장을 나갔습니다`);
      }
      data.talk.forEach((line) => this.hear(line, data.serverTimeMs - line.at));
      this.forgetTalk(data.serverTimeMs);
      // 걷는 법 안내가 지나간 다음에 알린다
      if (first && this.people.size) setTimeout(() => { if (this.on && this.people.size) P.showToast(`지금 다른 분 ${this.people.size}명이 광장에 함께 있습니다`); }, 4200);
      this.showState();
      this.renderWindow();
    }

    welcome(p, now) {
      const o = { id: p.id, name: p.name, isRemote: true, track: new Track(p, now, this.rest), x: p.x, z: p.z, y: this.plaza.getGroundElevation(p.x, p.z), rotY: p.turn, v: 0, hops: p.hops, air: null, act: "idle", person: null, words: "" };
      const name = el("div", "pz-name");
      o.tag = el("div", "pz-tag");
      o.bubble = el("div", "pz-bubble hidden");
      o.nameEl = el("span", "", p.name);
      name.append(el("i", "pz-dot"), o.nameEl);
      o.tag.append(o.bubble, name);
      o.tag.style.display = "none";
      this.labels.append(o.tag);
      this.people.set(p.id, o);
      this.chosenUntil = 0;
      return o;
    }

    farewell(o, now) {
      this.undress(o);
      o.tag.remove();
      this.people.delete(o.id);
      this.gone.set(o.id, now);
      if (this.gone.size > 200) this.gone.delete(this.gone.keys().next().value);
    }

    clear() {
      for (const o of [...this.people.values()]) this.farewell(o, performance.now());
      this.count = 1;
      this.renderWindow();
    }

    /* ---------- 모습 그리기 ---------- */
    dress(o) {
      const P = this.plaza, n = [...o.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
      o.worn = o.look;
      o.person = new Person(robeLook(o.look) || robeLook(ROBE_IDS[n % ROBE_IDS.length]), P.scene);
      o.person.seed = n % 97; // 같은 옷이라도 숨 쉬고 둘러보는 때가 다르게
      o.person.clock = n % 53;
      o.person.ground = (x, z) => P.getGroundElevation(x, z);
      o.lantern = P.world.handLotus();
      o.person.body.add(o.lantern);
    }

    undress(o) {
      if (o.person) o.person.dispose();
      o.person = o.lantern = null;
    }

    /** 그려져 있는 사람들 */
    drawn() {
      return [...this.people.values()].filter((o) => o.person);
    }

    /** 가까운 사람부터 정해진 수만큼 고른다. 경계에 선 사람이 깜빡이지 않게, 그려진 사람은 조금 더 멀어질 때까지 둔다 */
    choose() {
      const p = this.plaza.player, far = (o) => Math.hypot(o.x - p.x, o.z - p.z) - (o.person ? 3 : 0);
      [...this.people.values()].sort((a, b) => far(a) - far(b)).forEach((o, k) => {
        o.chosen = k < DRAWN;
        if (!o.chosen || o.worn !== o.look) this.undress(o);
      });
    }

    update(dt) {
      const P = this.plaza, p = P.player, now = P.frameAt, wet = P.weather.type === "rain", told = this.told;
      if (!this.people.size) return;
      // 걷기 시작하거나 멈추고, 크게 돌고, 뛰어오르고, 인사할 때는 기다리지 않고 바로 알린다
      if (told && (told.act !== P.me.act || told.hops !== p.hops || (p.isMoving && now - told.at > 200 && Math.abs(angle(p.rotationY - told.turn)) > 0.7))) this.tell();
      if (!(now < this.chosenUntil)) { this.chosenUntil = now + 500; this.choose(); }

      let room = 2; // 여럿이 한꺼번에 들어와도 화면이 멈칫하지 않게 한 장면에 둘씩 그리기 시작한다
      for (const o of this.people.values()) {
        const s = o.track.at(now, dt * 1000), x0 = o.x, z0 = o.z, jumped = Math.hypot(s.x - x0, s.z - z0) > 4, k = jumped ? 1 : 1 - Math.exp(-dt * 16);
        o.x = lerp(x0, s.x, k); o.z = lerp(z0, s.z, k);
        o.v += ((jumped ? 0 : Math.hypot(o.x - x0, o.z - z0) / Math.max(dt, 0.001)) - o.v) * (1 - Math.exp(-dt * 12));
        const ground = P.getGroundElevation(o.x, o.z);
        if (s.hops !== o.hops) { o.hops = s.hops; if (o.air === null) o.air = P.JUMP; }
        if (o.air === null) o.y += (ground - o.y) * (jumped ? 1 : 1 - Math.exp(-dt * 13));
        else {
          o.y += o.air * dt; o.air -= P.GRAVITY * dt;
          if (o.y <= ground && o.air < 0) { o.y = ground; o.air = null; }
        }
        const toMe = s.greetTo && s.greetTo === this.id, busy = o.air === null && DOING.includes(s.act);
        o.rotY += angle((toMe ? Math.atan2(p.x - o.x, p.z - o.z) : s.turn) - o.rotY) * (1 - Math.exp(-dt * 13));
        if (toMe && s.greetNo !== o.greetNo) { o.greetNo = s.greetNo; this.greeted(o, now); }
        o.act = o.air !== null ? "jump" : busy ? s.act : o.v > 0.25 ? "walk" : "idle";
        o.praying = o.act === "bow";
        if (!o.person && o.chosen && room-- > 0) this.dress(o);
        if (!o.person) continue;

        const who = o.person;
        who.bowP = (s.phase % P.BOW_SEC) / P.BOW_SEC;
        who.air = clamp((o.y - ground) / 0.5);
        who.v = o.v;
        who.wantL = busy ? 0 : 1;
        who.wantR = !busy && wet && !P.isPointIndoors(o.x, o.z) ? 1 : 0;
        who.play(o.act, o.act === "jump" || o.act === "toss" ? 0.12 : o.act === "bow" ? 0.6 : 0.3);
        P.placePerson(who, o.x, o.y, o.z, o.rotY);
        who.update(dt);
        P.swingLantern(o.lantern, who, o.v);
      }
    }

    greeted(o, now) {
      if (now - o.greetedAt < 6000) return; // 잇따라 인사해도 종은 한 번만 울린다
      o.greetedAt = now;
      this.plaza.playTempleBellSound();
      this.plaza.showBlessing("🙇", `${o.name} 님이 90도로 인사했습니다`, "인사 버튼이나 G 키로 답례해 보세요", 5000);
    }

    /** 이름표와 말풍선을 머리 위에 맞춘다. 겹치면 뒤에 선 사람 것을 위로 올린다 */
    updateLabels(dt) {
      if (!this.labels) return;
      const P = this.plaza, cam = P.camera, eye = cam.position, now = performance.now(), W = window.innerWidth, H = window.innerHeight, v = this.vec || (this.vec = V3()), shown = [], put = [];
      cam.updateMatrixWorld();
      const look = (o, who, reach) => {
        const far = Math.hypot(who.x - eye.x, who.y + 3.15 - eye.y, who.z - eye.z);
        v.set(who.x, who.y + 3.15, who.z).project(cam);
        const x = (v.x * 0.5 + 0.5) * W, y = (0.5 - v.y * 0.5) * H;
        if (far < reach && Math.abs(v.z) <= 1 && x > -120 && x < W + 120 && y > -80 && y < H + 80) shown.push({ o, x, y, far, fade: smooth(reach, reach * 0.72, far) });
        else o.tag.style.display = "none";
      };
      for (const o of this.people.values()) {
        if (o.words && now > o.wordsEnd) this.speak(o, "");
        if (o.person && o.person.thin.value < 0.72) look(o, o, 48);
        else o.tag.style.display = "none";
      }
      if (this.mine.words && now > this.mine.wordsEnd) this.speak(this.mine, "");
      if (this.mine.words) look(this.mine, P.player, 32);
      else this.mine.tag.style.display = "none";

      for (const s of shown.sort((a, b) => a.far - b.far)) {
        const o = s.o, fresh = o.tag.style.display === "none";
        o.tag.style.display = "";
        if (!o.size) o.size = [o.tag.offsetWidth, o.tag.offsetHeight];
        const [w, h] = o.size;
        if (s.x > 0 && s.x < W) s.x = clamp(s.x, w / 2 + 6, Math.max(w / 2 + 6, W - w / 2 - 6)); // 화면 안에 선 사람의 말은 잘리지 않게
        s.y = Math.max(s.y, h + 62);
        let y = s.y;
        for (let k = 0; k < put.length; k++) {
          const q = put[k];
          if (Math.abs(s.x - q.x) * 2 < w + q.w + 8 && y > q.top - 6 && y - h < q.y + 6) { y = q.top - 6; k = -1; }
        }
        put.push({ x: s.x, y, w, top: y - h });
        o.lift = fresh ? s.y - y : o.lift + (s.y - y - o.lift) * (1 - Math.exp(-dt * 12));
        o.tag.style.opacity = clamp(s.fade, 0.15, 1);
        o.tag.style.transform = `translate(${s.x.toFixed(1)}px, ${(s.y - o.lift).toFixed(1)}px) translate(-50%, -100%)`;
      }
    }

    /** 머리 위에 말을 띄우거나(words) 지운다("") */
    speak(o, words, end) {
      Object.assign(o, { words, wordsEnd: end, size: null });
      o.bubble.textContent = words;
      o.bubble.classList.toggle("hidden", !words);
    }

    /* ---------- 한 줄 대화 ---------- */
    async say(event) {
      event.preventDefault();
      const input = byId("wishPlazaChatInput"), btn = byId("wishPlazaChatSendBtn"), text = input.value.trim();
      if (!text || btn.disabled) return;
      btn.disabled = true;
      const turn = this.turn, { message, data } = await this.send("chat", () => ({ text, me: this.me() }));
      btn.disabled = false;
      if (turn !== this.turn) return;
      if (!data) return this.plaza.showToast(message || "말을 전하지 못했습니다. 인터넷 연결을 확인하고 다시 보내 주세요.");
      if (input.value.trim() === text) input.value = "";
      input.blur();
      this.take(data);
    }

    /** 새로 나온 말을 기록 칸에 적고, 방금 한 말이면 말한 사람 머리 위에 띄운다. age는 말한 지 지난 시간 */
    hear(line, age) {
      if (line.at <= this.since) return;
      this.since = line.at;
      this.talk.push(line);
      const who = line.id === this.id ? this.mine : this.people.get(line.id);
      if (who && age < BUBBLE_MS) this.speak(who, line.text, performance.now() + BUBBLE_MS - age);
      const box = this.box;
      if (age < 30000) { // 좁은 화면에서는 방금 한 말만 보이고 잠시 뒤에 접힌다
        box.classList.remove("quiet");
        clearTimeout(this.quietTimer);
        this.quietTimer = setTimeout(() => box.classList.add("quiet"), 12000);
      }
      box.ariaLive = age < 30000 ? "polite" : "off"; // 들어서자마자 지난 말을 모두 소리 내어 읽지 않게
      const atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 30;
      box.append(this.talkLine(line));
      if (atEnd) box.scrollTop = box.scrollHeight; // 지난 말을 올려다보는 중이면 그대로 둔다
    }

    talkLine(line, withTime) {
      const li = el("li"), who = el("b", line.id === this.id ? "me" : "", line.name);
      li.append(who, " ", line.text);
      if (withTime) li.append(" ", el("small", "", clockOf(line.at)));
      return li;
    }

    forgetTalk(now) {
      this.talk = this.talk.filter((line) => now - line.at < TALK_MS).slice(-50);
      while (this.box.children.length > this.talk.length) this.box.firstChild.remove();
    }

    showState() {
      const n = this.talk.length;
      write(byId("wishPlazaOnlineText"), { in: `접속 ${this.count}명`, joining: "들어가는 중", lost: "다시 잇는 중", full: "자리를 기다리는 중" }[this.state]);
      write(byId("wishPlazaTalkCount"), n ? `💬 ${n}` : "");
      byId("wishPlazaOnlineHud").classList.toggle("off", this.state !== "in");
      write(byId("wishPlazaNameBtn"), this.name);
    }

    /* ---------- 함께 있는 사람들 창 ---------- */
    openWindow() {
      const P = this.plaza, id = "onlinePlayersModal";
      P.openWindow(id, `
        ${P.windowHead(id, "함께 있는 분들")}
        <p class="pz-note">다른 기기나 탭에서 연등광장에 들어온 분들입니다. 다가가 인사하거나 대화창으로 말을 건네 보세요.</p>
        <ul class="pz-online-list"></ul>
        <p class="pz-note pz-alone">지금은 혼자 거닐고 있습니다. 누가 들어오면 여기와 광장에 바로 나타납니다.</p>
        <h4>지난 10분 동안 나눈 말</h4>
        <ol class="pz-talk-all"></ol>
        <p class="pz-note">머리 위에 이름이 없는 다섯 분은 광장을 지키는 가상의 도반입니다.</p>`);
      this.window = byId(id);
      this.rows = new Map([["", this.addRow(() => this.openMe())]]);
      write(this.rows.get("").btn, "이름과 옷 바꾸기");
      this.renderWindow();
    }

    addRow(onclick) {
      const li = el("li", "pz-online-item"), who = el("div", "pz-online-who"), texts = el("div"), row = { li, name: el("strong"), where: el("small"), btn: el("button", "pz-btn") };
      texts.append(row.name, row.where);
      who.append(el("i", "pz-dot"), texts);
      li.append(who, row.btn);
      row.btn.type = "button";
      row.btn.onclick = () => { this.plaza.closeSubModal("onlinePlayersModal"); onclick(); };
      this.window.querySelector(".pz-online-list").append(li);
      return row;
    }

    /** 창이 열려 있는 동안 달라진 것만 고친다. 줄을 새로 만들지 않아야 누르던 버튼과 키보드 초점이 그대로 남는다 */
    renderWindow() {
      if (!this.window || !this.window.hasAttribute("open")) return;
      const P = this.plaza, p = P.player, where = (o) => (P.inHall(o.x, o.z) ? "법당 안" : "마당"), far = (o) => Math.hypot(o.x - p.x, o.z - p.z);
      write(this.window.querySelector("h3"), `함께 있는 분들 (${this.count}명)`);
      write(this.rows.get("").name, `${this.name} (나)`);
      write(this.rows.get("").where, where(p));
      for (const [id, row] of this.rows) {
        if (!id || this.people.has(id)) continue;
        if (row.li.contains(document.activeElement)) this.window.focus();
        row.li.remove();
        this.rows.delete(id);
      }
      [...this.people.values()].filter((o) => !this.rows.has(o.id)).sort((a, b) => far(a) - far(b)).forEach((o) => this.rows.set(o.id, this.addRow(() => P.meet(o))));
      for (const o of this.people.values()) {
        const row = this.rows.get(o.id), d = far(o), near = d <= NEAR;
        write(row.name, o.name);
        write(row.where, `${where(o)} · ${d < 1.5 ? "바로 옆" : `약 ${Math.round(d)}m`}${o.praying ? " · 절을 올리는 중" : ""}`);
        write(row.btn, near ? "인사하기" : "다가가기");
        row.btn.classList.toggle("primary", near);
        row.btn.setAttribute("aria-label", `${o.name} 님에게 ${row.btn.textContent}`);
      }
      this.window.querySelector(".pz-alone").classList.toggle("hidden", this.people.size > 0);
      const list = this.window.querySelector(".pz-talk-all"), last = this.talk.length ? this.talk[this.talk.length - 1].at : 0;
      if (list.dataset.last === String(last)) return;
      list.dataset.last = last;
      list.replaceChildren(...(last ? this.talk.map((line) => this.talkLine(line, true)) : [el("li", "", "아직 나눈 말이 없습니다.")]));
      list.scrollTop = list.scrollHeight;
    }

    /* ---------- 내 이름과 옷 ---------- */
    openMe() {
      const P = this.plaza, id = "plazaNicknameModal", radio = (group, value, on, label, inner) => `<label><input type="radio" name="${group}" value="${value}" ${on ? "checked" : ""} class="sr-only" aria-label="${label}">${inner}</label>`;
      P.openWindow(id, `
        ${P.windowHead(id, "이름과 옷 바꾸기")}
        <p class="pz-note">광장에 있는 모두에게 보입니다. 실명이나 연락처는 적지 않는 것이 좋습니다.</p>
        <form class="form-stack" onsubmit="WishPlaza.crowd.saveMe(event)">
          <label><span class="field-label">이름</span><input type="text" name="nick" class="field" maxlength="${NAME_MAX}" value="${escapeHtml(this.asked)}" autocomplete="off" required></label>
          <fieldset><legend class="field-label">차림</legend><div class="seg-row" style="--n: 4">${Object.keys(ROBES).map((k) => radio("shape", k, this.look[0] === k, ROBES[k].name, `<span>${ROBES[k].name}</span>`)).join("")}</div></fieldset>
          <fieldset><legend class="field-label">빛깔</legend><div class="seg-row pz-dyes" style="--n: ${window.innerWidth < 640 ? 4 : 8}">${DYES.map(([name, main, trim], k) => radio("dye", k + 1, this.look[1] === String(k + 1), name, `<span style="background: ${main}; border-color: ${trim}" title="${name}"></span>`)).join("")}</div></fieldset>
          <p class="pz-notice hidden" role="alert"></p>
          <div class="pz-row">
            <button type="button" class="btn-line" onclick="WishPlaza.closeSubModal('${id}')">취소</button>
            <button type="submit" class="cta">저장하기</button>
          </div>
        </form>`);
    }

    async saveMe(event) {
      event.preventDefault();
      const turn = this.turn, form = event.target, F = form.elements, btn = form.querySelector("[type=submit]"), bad = form.querySelector("[role=alert]"), name = F.nick.value.trim(), look = F.shape.value + F.dye.value;
      if (!name || btn.disabled) return;
      bad.classList.add("hidden");
      btn.disabled = true;
      const { message, data } = await this.send("presence", () => ({ ...this.me(), name, look })); // 이름을 받아 주는지 서버에 물어본다
      btn.disabled = false;
      if (turn !== this.turn) return;
      if (!data) {
        bad.textContent = message || "바꾸지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.";
        bad.classList.remove("hidden");
        return;
      }
      this.rename(name);
      save(LOOK_KEY, this.look = look);
      this.take(data);
      this.plaza.wear(look);
      this.plaza.closeSubModal("plazaNicknameModal");
      this.plaza.showToast(data.name === name ? "이름과 옷을 바꿨습니다" : `같은 이름이 있어 “${data.name}”으로 보입니다`);
    }
  }

  return { Crowd, Track, NEAR };
})();
