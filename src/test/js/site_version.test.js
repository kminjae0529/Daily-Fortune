// 열어 둔 사이에 새 버전이 나온 화면: 스스로 바뀌는지, 하던 일을 지우거나 끝없이 새로 고치지 않는지 본다
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SOURCE = fs.readFileSync(path.join(__dirname, "../../main/resources/static/js/site_version.js"), "utf8");
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

/** 판 번호가 aaa인 화면 하나. server가 답하는 번호를 바꾸면 새로 배포한 것과 같다 */
function page({ server = "aaa", storage = {}, now = 1000000 } = {}) {
  const on = {};
  const site = { server, now, asks: 0, reloads: 0, storage, timers: [] };
  const context = vm.createContext({
    URL, AbortController, clearTimeout() {},
    setTimeout: (run) => site.timers.push(run),
    Date: { now: () => site.now },
    document: { currentScript: { src: "https://site/js/site_version.js?v=aaa" }, hidden: false, addEventListener: (type, run) => { on[type] = run; } },
    window: { addEventListener: (type, run) => { on[type] = run; } },
    sessionStorage: {
      getItem: (key) => { if (!site.storage) throw new Error("막힘"); return site.storage[key] ?? null; },
      setItem: (key, value) => { if (!site.storage) throw new Error("막힘"); site.storage[key] = value; }
    },
    BackStack: { reload: () => { site.reloads++; } },
    fetch: (url, { method, cache, signal }) => {
      site.asks++;
      assert.deepEqual([url, method, cache], ["./", "HEAD", "no-store"]);
      return new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("그만둠")));
        if (site.server === "끊김") reject(new Error("끊김"));
        if (site.server !== "잠듦") resolve({ ok: site.server !== "고장", headers: { get: () => (site.server ? `W/"${site.server}"` : null) } });
      });
    }
  });
  vm.runInContext(SOURCE, context);
  return Object.assign(site, { version: context.window.SiteVersion, document: context.document, on });
}

test("서버의 판 번호가 달라졌을 때만 예전 화면으로 본다", async () => {
  assert.equal(await page().version.isOld(), false);
  assert.equal(await page({ server: "bbb" }).version.isOld(), true);
  for (const server of ["끊김", "고장", ""]) assert.equal(await page({ server }).version.isOld(), false, server);
});

test("서버가 잠들어 대답이 없으면 기다리지 않고, 깨어난 뒤에 다시 묻는다", async () => {
  const p = page({ server: "잠듦" });
  const answer = p.version.isOld();
  p.timers.forEach((run) => run());
  assert.equal(await answer, false);
  p.server = "bbb";
  assert.equal(await p.version.isOld(), true);
  assert.equal(p.asks, 2);
});

test("광장에 들어가다 바뀌면 새 화면에서 한 번만 광장을 이어 연다", async () => {
  const before = page({ server: "bbb" });
  before.version.catchUp(() => true, "plaza");
  await settle();
  assert.equal(before.reloads, 1);
  const after = page({ storage: before.storage, now: before.now + 2000 });
  assert.equal(after.version.takeNext(), "plaza");
  assert.equal(after.version.takeNext(), "");
  assert.equal(page({ storage: { woldeungjae_renewed: JSON.stringify({ at: 1, next: "plaza" }) } }).version.takeNext(), "", "오래전에 남은 것은 쓰지 않는다");
});

test("바꾸지 않겠다고 하면 화면을 그대로 두고, 그렇게 했다고 알린다", async () => {
  const p = page({ server: "bbb" });
  assert.equal(await p.version.catchUp(async () => false, "plaza"), true);
  assert.equal(p.reloads, 0);
  assert.equal(p.version.takeNext(), "");
  p.server = "aaa";
  assert.equal(await p.version.catchUp(() => assert.fail("새 화면이면 묻지 않는다")), false);
});

test("새로 고쳐도 예전 화면이 오면 되풀이하지 않고, 1분 뒤에 다시 바꾼다", async () => {
  const first = page({ server: "bbb" });
  first.version.catchUp(() => true);
  await settle();
  const again = page({ server: "bbb", storage: first.storage, now: first.now + 1000 });
  assert.equal(await again.version.catchUp(() => true), false);
  assert.equal(again.reloads, 0);
  again.now += 60000;
  again.version.catchUp(() => true);
  await settle();
  assert.equal(again.reloads, 1);
});

test("저장을 막아 둔 브라우저에서는 되풀이되는지 알 수 없으므로 바꾸지 않는다", async () => {
  const p = page({ server: "bbb", storage: null });
  assert.equal(await p.version.catchUp(() => true), false);
  assert.equal(p.version.takeNext(), "");
  assert.equal(p.reloads, 0);
});

test("하던 일이 있으면 바꾸지 않고, 돌아왔을 때 다시 확인한다", async () => {
  const p = page({ server: "bbb" });
  let untouched = false;
  p.version.watch(() => untouched);
  assert.equal(p.asks, 0, "브라우저가 적던 내용을 되살리기 전에는 확인하지 않는다");
  p.on.pageshow();
  await settle();
  assert.equal(p.reloads, 0);
  untouched = true;
  p.document.hidden = true;
  p.on.visibilitychange();
  await settle();
  assert.equal(p.reloads, 0, "다른 앱을 보는 동안에는 바꾸지 않는다");
  p.document.hidden = false;
  p.on.visibilitychange();
  await settle();
  assert.equal(p.reloads, 1);
});
