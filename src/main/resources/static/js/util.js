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
  if (!dialog.showModal) return dialog.setAttribute("open", "");
  dialog.tabIndex = -1;
  dialog.showModal();
  dialog.focus();
};
