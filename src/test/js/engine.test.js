// 실행: node --test src/test/js/*.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "../../main/resources/static/js");
const window = {};
const ctx = vm.createContext({ window, console, Date, Math });
["util.js", "engine/manseryeok.bundle.js", "data/gapja60.js", "data/sinsal.js",
 "engine/calendar.js", "engine/saju.js", "engine/fortune.js"].forEach(f =>
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f }));

const { SajuEngine, FortuneEngine, CalendarEngine } = window;
const stem = c => CalendarEngine.HEAVENLY_STEMS.find(s => s.char === c);
const branch = c => CalendarEngine.EARTHLY_BRANCHES.find(b => b.char === c);
const base = { name: "t", gender: "male", calendarType: "solar", birthYear: 1996, birthMonth: 5, birthDay: 15, birthHour: 12, birthMinute: 30 };
const saju = o => SajuEngine.calculateSaju({ ...base, ...o });

test("같은 천간은 비견이다", () => {
  assert.equal(SajuEngine.getTenGod(stem("임"), stem("임")), "비견(比肩)");
});

test("자·오·사·해의 십신은 지장간 정기를 따른다", () => {
  const gap = c => SajuEngine.getTenGod(stem("갑"), branch(c));
  assert.equal(gap("자"), "정인(正印)");
  assert.equal(gap("오"), "상관(傷官)");
  assert.equal(gap("사"), "식신(食神)");
  assert.equal(gap("해"), "편인(偏印)");
  assert.equal(gap("인"), "비견(比肩)");
});

test("천간 신(辛)과 지지 신(申)을 혼동하지 않는다", () => {
  assert.equal(SajuEngine.getTenGod(stem("신"), branch("신")), "겁재(劫財)");
});

test("만세력 라이브러리와 60갑자 전체의 지지 정기 음양이 일치한다", () => {
  for (const b of CalendarEngine.EARTHLY_BRANCHES) {
    const main = stem(SajuEngine.JIJANGGAN_DATA[b.char].jeong);
    for (const s of CalendarEngine.HEAVENLY_STEMS) {
      assert.equal(SajuEngine.getTenGod(s, b), SajuEngine.getTenGod(s, main), `${s.char}-${b.char}`);
    }
  }
});

const day = d => FortuneEngine.calculateDailyFortune(saju(), new Date(2026, 11, d)); // 일간 임(壬)

test("일간과 같은 천간의 날은 비견 풀이가 나온다", () => {
  const f = day(4); // 임자일
  assert.equal(f.todayTenGod, "비견(比肩)");
  assert.match(f.theme, /주체성/);
});

test("겁재 날은 재물 가산점을 받지 않고, 재성 날은 받는다", () => {
  const offset = f => f.scores.money - f.totalScore;
  assert.ok(day(5).todayTenGod.startsWith("겁재") && offset(day(5)) < 0);
  assert.ok(day(8).todayTenGod.startsWith("편재") && offset(day(8)) > 0);
});

test("상관 날은 직업운(관성) 가산점을 받지 않는다", () => {
  const f = day(7);
  assert.ok(f.todayTenGod.startsWith("상관"));
  assert.ok(f.scores.career - f.totalScore <= 4);
});

test("신강·신약 지수와 시주가 결과에 들어 있다", () => {
  const s = saju();
  assert.equal(typeof s.strengthScore, "number");
  assert.ok(s.strengthDesc);
  assert.equal(s.pillars.hour.gan.char + s.pillars.hour.ji.char, "병오");
});

test("존재하지 않는 날짜는 안내 문구가 있는 오류를 던진다", () => {
  assert.throws(() => saju({ birthMonth: 2, birthDay: 31 }), /유효하지 않은/);
  assert.throws(() => saju({ calendarType: "lunar", isLeap: true }), /윤5월이 존재하지 않/);
});

test("escapeHtml은 태그와 속성 탈출을 막는다", () => {
  assert.equal(window.escapeHtml(`<img src=x onerror="a('b')">&`), "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;");
  assert.equal(window.escapeHtml(null), "");
});

test("소원 번호는 안전한 정수다", () => {
  assert.ok(Number.isSafeInteger(window.createWishId()));
});

test("app.js는 엔진이 만들지 않는 필드를 읽지 않는다", () => {
  const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  const s = saju();
  const known = new Set(Object.keys(s));
  const used = [...app.matchAll(/\bs\.(\w+)/g)].map(m => m[1])
    .filter(k => ["pillars", "sinsal", "sinsals", "strengthScore", "strengthDesc", "dominantElement", "deficientElement", "elementAnalysis"].includes(k));
  for (const k of used) assert.ok(known.has(k), `s.${k}`);
  for (const m of app.matchAll(/pillars\.(\w+)/g)) assert.ok(["year", "month", "day", "hour"].includes(m[1]), m[0]);
});
