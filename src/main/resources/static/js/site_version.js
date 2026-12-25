/**
 * 사이트를 열어 둔 사이에 새 버전이 배포되면 새 화면으로 바꾼다.
 *
 * 서버는 화면 파일 전체의 판 번호를 파일 주소(?v=)와 첫 화면의 ETag에 똑같이 적는다. 둘이 다르면 새 버전이 나온 것이다.
 * 그대로 두면 열어 둔 탭에는 예전 화면이 계속 나오고, 예전 파일과 새 파일이 섞이면 광장이 아예 열리지 않는다.
 */
window.SiteVersion = {
  KEY: "woldeungjae_renewed",
  MINUTE: 60000,
  page: new URL(document.currentScript.src).searchParams.get("v"), // 지금 화면의 판 번호

  /** 지금 화면이 예전 것인지 서버에 묻는다. 인터넷이 끊겼거나 서버가 잠들어 3초 안에 대답이 없으면 지금 화면을 그대로 쓴다 */
  async isOld() {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 3000);
    try {
      const home = await fetch("./", { method: "HEAD", cache: "no-store", signal: stop.signal });
      const latest = /"(\w+)"/.exec(home.headers.get("ETag"));
      return Boolean(home.ok && this.page && latest) && latest[1] !== this.page;
    } catch (e) {
      return false;
    } finally {
      clearTimeout(timer);
    }
  },

  /**
   * 예전 화면이면 새로 고쳐 새 화면으로 바꾼다. canLeave는 지금 바꿔도 되는지, next는 다시 열린 뒤 곧바로 이어 갈 곳이다.
   * 예전 화면을 그대로 두기로 했을 때만 true를 주고, 바꿀 때는 이 화면이 사라질 때까지 돌아오지 않는다.
   * 배포가 바뀌는 동안에는 새로 고쳐도 예전 화면이 올 수 있으므로, 되풀이하지 않게 1분에 한 번만 바꾼다.
   */
  async catchUp(canLeave, next = "") {
    const note = this.read();
    if (!note || Date.now() - note.at < this.MINUTE || !await this.isOld()) return false;
    if (!await canLeave()) return true;
    if (!this.write({ at: Date.now(), next })) return false;
    BackStack.reload();
    return new Promise(() => {});
  },

  /** 새 화면으로 바뀐 뒤 이어 갈 곳. 한 번만 알려 준다 */
  takeNext() {
    const note = this.read();
    if (!note || !note.next) return "";
    this.write({ at: note.at, next: "" });
    return Date.now() - note.at < this.MINUTE ? note.next : "";
  },

  /**
   * 예전 화면이 나올 수 있는 때마다 확인해, 하던 일이 없으면 바로 바꾼다: 다른 앱에 갔다가 돌아왔을 때, 브라우저가 간직해 둔 화면을 다시 열었을 때.
   * pageshow는 브라우저가 적던 내용을 되살린 뒤에 온다. 그보다 먼저 확인하면 빈 화면인 줄 알고 지우게 된다.
   */
  watch(isUntouched) {
    const look = () => { if (!document.hidden) this.catchUp(isUntouched); };
    document.addEventListener("visibilitychange", look);
    window.addEventListener("pageshow", look);
  },

  /** 이 탭에서 마지막으로 바꾼 때(at)와 이어 갈 곳(next). 저장을 막아 둔 브라우저에서는 되풀이되는지 알 수 없어 null을 준다 */
  read() {
    try {
      return JSON.parse(sessionStorage.getItem(this.KEY)) || { at: 0, next: "" };
    } catch (e) {
      return null;
    }
  },

  write(note) {
    try {
      sessionStorage.setItem(this.KEY, JSON.stringify(note));
      return true;
    } catch (e) {
      return false;
    }
  }
};
