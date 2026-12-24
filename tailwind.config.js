// 화면에서 쓰는 Tailwind 클래스만 모아 css/tailwind.css로 만든다. 만드는 명령은 npm run css
const STATIC = "./src/main/resources/static";

module.exports = {
  content: [`${STATIC}/*.html`, `${STATIC}/js/app.js`, `${STATIC}/js/data/*.js`, `${STATIC}/js/engine/wish_plaza.js`],
  theme: {
    extend: {
      colors: {
        night: { 900: "#0a2126", 800: "#0e2a30", 700: "#17393f", 600: "#204950" },
        line: "#3b5c61", mist: "#b9cbc8", moon: "#f7f1dd", ink: "#231008",
        lamp: { DEFAULT: "#f27a4b", bright: "#ff925f" }, clay: "#6b2c1a",
        glow: "#ffd9a0", peach: "#ffc2a6", jade: "#a5d8bd"
      },
      fontSize: { xs: ["13px", "1.55"], sm: ["15px", "1.6"] }
    }
  }
};
