// 타로 카드의 그림과 글이 빠짐없고, 처음 보는 사람도 읽을 수 있는지. 실행: node --test src/test/js/*.test.js
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const STATIC = path.join(__dirname, "../../main/resources/static");
const window = {};
vm.runInContext(fs.readFileSync(path.join(STATIC, "js/data/tarot.js"), "utf8"), vm.createContext({ window }));

const { CARDS, TOPICS, read } = window.Tarot;
const topics = Object.keys(TOPICS);
const textsOf = (card) => [card.means, card.picture, card.was, card.now, ...topics.flatMap((t) => [...card[t]])];

test("22장 모두 그림과 다섯 가지 글이 있다", () => {
  assert.equal(CARDS.length, 22);
  assert.ok(fs.existsSync(path.join(STATIC, "tarot/back.svg")));
  CARDS.forEach((card, i) => {
    assert.equal(card.id, i);
    assert.ok(fs.existsSync(path.join(STATIC, card.image)), card.image);
    topics.forEach((t) => assert.equal(card[t].length, 5, `${card.nameKr} ${t}`));
    textsOf(card).forEach((text) => assert.ok(text && text.trim() === text, `${card.nameKr}: ${text}`));
  });
});

test("같은 글을 두 번 쓰지 않는다", () => {
  const all = CARDS.flatMap(textsOf);
  assert.deepEqual(all.filter((text, i) => all.indexOf(text) !== i), []);
});

test("겁주는 말, 장담하는 말, 타로를 알아야 아는 말이 없다", () => {
  const hard = /팩트|직시|뼈아픈|파멸|파국|저주|재앙|불행|반드시|무조건|대박|정방향|역방향|아르카나|스프레드|리딩/;
  CARDS.flatMap(textsOf).forEach((text) => assert.doesNotMatch(text, hard));
});

test("어느 카드가 어느 자리에 와도 결론과 풀이가 온전한 문장이다", () => {
  for (const topic of topics) {
    CARDS.forEach((card, i) => {
      const spread = [card, CARDS[(i + 1) % 22], CARDS[(i + 2) % 22]];
      const reading = read(spread, topic);
      assert.match(reading.headline, /(니다|세요)$/);
      assert.match(reading.flow, /^.+ 지나, 지금은 .+니다\.$/);
      assert.match(reading.todo, /(세요|니다)\.$/);
      assert.equal(reading.cards.map((c) => c.position).join(), "과거,현재,미래");
      reading.cards.forEach((c, k) => {
        assert.equal(c.text, spread[k][topic][k]);
        assert.match(c.text, /[다요]\.$/);
        assert.match(c.moodName, /^(좋음|천천히|변화|주의)$/);
      });
    });
  }
});
