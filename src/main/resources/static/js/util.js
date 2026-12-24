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
