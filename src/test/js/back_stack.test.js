// 폰의 뒤로 가기: 브라우저 기록(history)을 흉내 내어, 연 순서대로 닫히고 기록이 남지 않는지 본다
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const SOURCE = fs.readFileSync(path.join(__dirname, "../../main/resources/static/js/back_stack.js"), "utf8");
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

/** 새 화면 하나. 기록은 배열이고, 진짜 브라우저처럼 이동은 조금 뒤에 일어난다 */
function browser(state = null) {
  let popstate = null;
  let at = 0;
  const entries = [state];
  const history = {
    get state() { return entries[at]; },
    get length() { return entries.length; },
    pushState(next) { entries.splice(++at, Infinity, next); },
    go(step) {
      setTimeout(() => {
        at = Math.max(0, at + step);
        popstate();
      }, 1);
    }
  };
  const window = { addEventListener: (type, listener) => { popstate = listener; } };
  const reloads = [];
  const location = { reload: () => reloads.push(at) };
  vm.runInContext(SOURCE, vm.createContext({ window, history, location, setTimeout, clearTimeout }));

  const opened = [];
  return {
    opened, reloads, stack: window.BackStack,
    at: () => at,
    open(name) {
      opened.push(name);
      window.BackStack.open(name, () => opened.includes(name), () => opened.splice(opened.indexOf(name), 1));
    },
    close(name) {
      opened.splice(opened.indexOf(name), 1);
      window.BackStack.sync();
    },
    async back(step = 1) {
      history.go(-step);
      await settle();
    }
  };
}

test("뒤로 가기는 맨 위에 열린 것부터 하나씩 닫는다", async () => {
  const b = browser();
  for (const name of ["결과", "보관함", "확인"]) {
    b.open(name);
    await settle();
  }
  assert.equal(b.at(), 3);
  await b.back();
  assert.deepEqual(b.opened, ["결과", "보관함"]);
  await b.back();
  await b.back();
  assert.deepEqual(b.opened, []);
  assert.equal(b.at(), 0);
});

test("버튼으로 닫으면 쌓아 둔 기록도 빠져서, 다음 뒤로 가기가 헛돌지 않는다", async () => {
  const b = browser();
  b.open("결과");
  await settle();
  b.open("보관함");
  await settle();
  b.close("보관함");
  await settle();
  assert.equal(b.at(), 1);
  await b.back();
  assert.deepEqual(b.opened, []);
  assert.equal(b.at(), 0);
});

test("한 창을 닫으며 바로 다른 창을 열어도 자리가 맞는다", async () => {
  const b = browser();
  b.open("소원 창");
  await settle();
  b.close("소원 창");
  b.open("광장");
  await settle();
  assert.equal(b.at(), 1);
  await b.back();
  assert.deepEqual(b.opened, []);
});

test("한꺼번에 두 칸을 돌아가면 둘 다 닫힌다", async () => {
  const b = browser();
  b.open("결과");
  await settle();
  b.open("타로");
  await settle();
  await b.back(2);
  assert.deepEqual(b.opened, []);
  assert.equal(b.at(), 0);
});

test("창을 닫자마자 새로 고치면, 기록을 빼느라 새로 고침이 취소되지 않는다", async () => {
  const b = browser();
  b.open("알림");
  await settle();
  b.opened.pop();
  b.stack.reload();
  b.stack.sync();
  await settle();
  assert.deepEqual(b.reloads, [1]);
  assert.equal(b.at(), 1); // 남은 기록은 새로 열린 화면이 처음 자리로 맞춘다
});
