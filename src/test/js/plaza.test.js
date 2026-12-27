// 연등광장: 남의 걸음을 이어 그리는 계산(plaza_online.js의 Track)과 길 찾기(plaza_path.js)
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const load = (file, window) => vm.runInContext(fs.readFileSync(path.join(__dirname, "../../main/resources/static/js/engine", file), "utf8"), vm.createContext({ window }));
const lerp = (a, b, k) => a + (b - a) * k;
const page = {
  PlazaArt: { LOW: false, V3: () => ({}), clamp: (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp, smooth: () => 0 },
  PlazaPeople: { ROBES: {}, DYES: [], ROBE_IDS: [] }
};
load("plaza_online.js", page);
load("plaza_path.js", page);
const { Track } = page.PlazaOnline;
const { Finder } = page.PlazaPath;

/**
 * 한 사람이 speed(m/s)로 걷는 동안 400ms쯤마다 소식이 오고, 보는 화면은 1초에 60번 그린다.
 * lag(k)는 k번째 소식이 늦은 시간, skew는 두 기기의 시계 차이. 장면마다 보인 자리를 돌려준다
 */
function watch({ speed = 3.5, lag = () => 40, skew = 0, sec = 12, walk = () => true }) {
  let x = 0, count = 0, track = null;
  const news = [], shown = [];
  for (let now = 0; now < sec * 1000; now += 1000 / 60) {
    if (walk(now)) x += speed / 60;
    if (now >= count * 400) {
      news.push({ at: now + lag(count++), step: { clock: Math.round(now + skew), x, z: 0, turn: 0, act: walk(now) ? "walk" : "idle", phase: 0 } });
    }
    while (news.length && news[0].at <= now) {
      const { step } = news.shift();
      if (track) track.push(step, now, 400);
      else track = new Track(step, now, 400);
    }
    if (track) shown.push({ now, real: x, ...track.at(now, 1000 / 60) });
  }
  return shown;
}
const speeds = (shown) => shown.slice(6).map((s, k) => Math.abs(s.x - shown[k].x) / ((s.now - shown[k].now) / 1000));

test("소식이 띄엄띄엄 와도 걸음이 멈칫하거나 튀지 않는다", () => {
  const late = [30, 140, 60, 210, 45, 90, 170, 35];
  for (const skew of [0, 86400000, -5000]) {
    const v = speeds(watch({ skew, lag: (k) => late[k % late.length] }).filter((s) => s.now > 4000));
    assert.ok(Math.min(...v) > 2.4 && Math.max(...v) < 4.6, `시계 차이 ${skew}: 초속 ${Math.min(...v).toFixed(2)}~${Math.max(...v).toFixed(2)}m`);
  }
});

test("소식이 점점 늦어져도 뚝뚝 끊기지 않는다", () => {
  const late = [30, 90, 150, 210, 270];
  const shown = watch({ sec: 5, lag: (k) => late[k % late.length] }).filter((s) => s.now > 500);
  const stops = shown.filter((s, k) => k && s.x === shown[k - 1].x).length;
  assert.ok(stops <= 3, `멈춘 장면 ${stops}개`);
});

test("소식 하나가 크게 늦어도 밀린 걸음을 한꺼번에 건너뛰지 않는다", () => {
  const fastest = Math.max(...speeds(watch({ sec: 14, lag: (k) => (k === 5 ? 900 : 40) })));
  assert.ok(fastest < 4.6, `초속 ${fastest.toFixed(1)}m`);
});

test("멈추면 그 자리에 선다", () => {
  const last = watch({ sec: 8, walk: (now) => now < 4000 }).pop();
  assert.ok(Math.abs(last.x - last.real) < 0.01, `${last.x} / ${last.real}`);
  assert.equal(last.act, "idle");
});

test("한동안 소식이 끊겼다 이어지면 밀린 걸음을 되감지 않고 지금 모습으로 이어진다", () => {
  const step = (clock, x) => ({ clock, x, z: 0, turn: 0, act: "walk", phase: 0 });
  const track = new Track(step(0, 0), 50, 400);
  track.push(step(400, 1.4), 450, 400);
  assert.ok(track.at(600, 16).x < 1.4);
  track.push(step(20000, 30), 20050, 400);
  assert.equal(track.at(20060, 16).x, 30);
});

test("늦게 온 옛 소식은 버린다", () => {
  const step = (clock, x) => ({ clock, x, z: 0, turn: 0, act: "idle", phase: 0 });
  const track = new Track(step(1000, 5), 1000, 400);
  track.push(step(600, 1), 1100, 400);
  track.push(step(1000, 1), 1100, 400);
  assert.equal(track.list.length, 1);
});

test("걸어서 갈 수 없는 거리는 가로질러 미끄러지지 않고 옮겨 간다", () => {
  const step = (clock, z) => ({ clock, x: 0, z, turn: 0, act: "idle", phase: 0 });
  const track = new Track(step(0, 17), 0, 400);
  track.push(step(400, -57), 400, 400);
  const seen = new Set();
  for (let now = 400; now < 2000; now += 16) seen.add(track.at(now, 16).z);
  assert.deepEqual([...seen], [17, -57]);
});

test("몸을 돌릴 때는 가까운 쪽으로 돈다", () => {
  const step = (clock, turn) => ({ clock, x: 0, z: 0, turn, act: "idle", phase: 0 });
  const track = new Track(step(0, 3), 0, 400);
  track.push(step(400, -3), 400, 400);
  for (let now = 400; now < 900; now += 16) assert.ok(Math.abs(track.at(now, 16).turn) >= 3);
});

/** 네모난 벽들 사이의 길 찾기 */
function finder(walls) {
  const free = (x, z) => Math.abs(x) < 40 && z > -70 && z < 44 && !walls.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
  const clear = (x0, z0, x1, z1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.2);
    return Array.from({ length: n }, (_, k) => free(lerp(x0, x1, (k + 1) / n), lerp(z0, z1, (k + 1) / n))).every(Boolean);
  };
  return { clear, find: (...ends) => new Finder(free, clear).find(...ends) };
}

test("벽이 있으면 돌아가는 길을 찾는다", () => {
  const { clear, find } = finder([[-20, 10, -1, 1]]);
  const { way, reached } = find(0, 10, 0, -10);
  assert.ok(reached);
  assert.deepEqual([...way.at(-1)], [0, -10]);
  let at = [0, 10], long = 0;
  for (const next of way) {
    assert.ok(clear(...at, ...next), `${at} → ${next}`);
    long += Math.hypot(next[0] - at[0], next[1] - at[1]);
    at = next;
  }
  assert.ok(long > 28 && long < 33, `${long.toFixed(1)}m`); // 오른쪽 끝(10m)을 돌면 약 29m
});

test("앞이 트여 있으면 곧장 간다", () => {
  const { way } = finder([]).find(0, 17, 5, -30);
  assert.deepEqual(way.map((p) => [...p]), [[5, -30]]);
});

test("갈 수 없는 곳이면 가장 가까운 데까지 가고, 둘레가 모두 막힌 곳은 찾지 않는다", () => {
  const { find } = finder([[-6, 6, -6, -5], [-6, 6, 5, 6], [-6, -5, -6, 6], [5, 6, -6, 6]]); // 사방이 벽인 방
  const { way, reached } = find(0, 20, 0, 0);
  assert.equal(reached, false);
  assert.ok(Math.hypot(...way.at(-1)) < 8);
  assert.equal(finder([[-20, 20, -20, 20]]).find(0, 40, 0, 0), null);
});
