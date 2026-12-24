/**
 * 폰의 뒤로 가기로 창을 닫거나 이전 화면으로 돌아가게 한다.
 *
 * 화면 위에 무언가 열리면 open()으로 알린다. 열린 개수만큼 브라우저 기록을 쌓아 두었다가
 * 뒤로 가기를 누르면 맨 위에 열린 것부터 닫고, 버튼으로 닫았을 때는 쌓아 둔 기록을 도로 뺀다.
 */
window.BackStack = {
  layers: [],
  rewinding: false, // 우리가 history.go()를 부르고 popstate를 기다리는 동안 true

  /** 지금 서 있는 기록이 처음보다 몇 칸 위인지 */
  depth() {
    return (history.state && history.state.layer) || 0;
  },

  /** isOpen: 아직 열려 있는지, close: 뒤로 가기를 눌렀을 때 닫는 방법 */
  open(name, isOpen, close) {
    this.layers = this.layers.filter((l) => l.name !== name);
    this.layers.push({ name, isOpen, close });
    this.sync();
  },

  /** 닫혔을 때도 부른다. 한 창을 닫고 바로 다른 창을 여는 경우가 있어 잠깐 모았다가 한 번에 맞춘다 */
  sync() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.match(), 0);
  },

  match() {
    if (this.rewinding) return;
    this.layers = this.layers.filter((l) => l.isOpen());
    const extra = this.depth() - this.layers.length;
    if (extra > 0) {
      this.rewinding = true;
      history.go(-extra);
      return;
    }
    for (let i = this.depth() + 1; i <= this.layers.length; i++) history.pushState({ layer: i }, "");
  },

  /** 새로 고침. 그냥 부르면 방금 닫은 창의 기록을 빼는 일이 뒤따라와 새로 고침을 취소시킨다 */
  reload() {
    this.rewinding = true;
    location.reload();
  },

  onPop() {
    if (this.rewinding) {
      this.rewinding = false; // 우리가 되감은 것이라 닫을 것이 없다
    } else {
      this.layers = this.layers.filter((l) => l.isOpen());
      while (this.layers.length > this.depth()) this.layers.pop().close();
    }
    this.sync();
  }
};

window.addEventListener("popstate", () => window.BackStack.onPop());
history.scrollRestoration = "manual"; // 스크롤 위치는 화면을 옮기는 App.goScreen이 맡는다
window.BackStack.sync(); // 새로 고침을 하면 쌓아 둔 기록만 남아 있으므로 처음 자리로 맞춘다
