/**
 * 공용 유틸리티
 * 사용자가 입력한 값(이름, 소원, 질문 등)을 innerHTML에 넣을 때는 반드시 escapeHtml을 거친다.
 */
window.escapeHtml = function (value) {
  return String(value === undefined || value === null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
};

/** 다른 사람의 소원과 겹치지 않는 소원 번호 (시각 기반, 안전한 정수 범위) */
window.createWishId = function () {
  return Date.now() * 1000 + Math.floor(Math.random() * 1000);
};

/** 창 열기. 초점은 창 자체에 둔다(닫기 버튼에 두면 열 때마다 테두리가 뜬다). */
window.openDialog = function (dialog) {
  if (dialog.open) return;
  if (!dialog.showModal) { // 2022년 이전의 사파리: 화면 가운데에 띄우고 닫는 일을 직접 한다
    dialog.close = () => dialog.removeAttribute("open");
    dialog.style.cssText = "position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: 100; height: fit-content; max-height: 100%; overflow: auto; box-shadow: 0 0 0 100vmax rgba(5, 18, 21, .78)";
    return dialog.setAttribute("open", "");
  }
  dialog.tabIndex = -1;
  dialog.showModal();
  dialog.focus();
  BackStack.open(dialog.id, () => dialog.open && dialog.isConnected, () => dialog.close());
  dialog.addEventListener("close", () => BackStack.sync(), { once: true });
};

/** 짧게 알리거나 확인을 묻는 창. 확인 버튼을 누르면 true, 다른 방법으로 닫으면 false를 준다 */
window.ask = function ({ title, text, ok = "확인", cancel = "" }) {
  if (!window.HTMLDialogElement) { // 2022년 이전의 사파리
    if (cancel) return Promise.resolve(confirm(`${title}\n\n${text}`));
    alert(`${title}\n\n${text}`);
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.id = "askDialog";
    dialog.className = "custom-modal";
    dialog.innerHTML = `
      <form method="dialog" class="pz-box form-stack">
        <div class="pz-head"><h3>${escapeHtml(title)}</h3></div>
        <p class="pz-note">${escapeHtml(text)}</p>
        <div class="pz-row">
          ${cancel ? `<button value="" class="btn-line">${escapeHtml(cancel)}</button>` : ""}
          <button value="ok" class="cta">${escapeHtml(ok)}</button>
        </div>
      </form>`;
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "ok");
    });
    document.body.appendChild(dialog);
    openDialog(dialog);
  });
};
