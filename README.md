# 🏮 월등재(月燈齋)

> **달빛 아래 펼쳐보는 오늘의 운세.** 사주·타로·꿈해몽을 보고, 3D 사찰 연등광장에서 소원을 띄우는 풀스택 웹 서비스입니다.

![Java](https://img.shields.io/badge/Java-21%20LTS-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1.2-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8.x-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-r128-black?style=for-the-badge&logo=threedotjs&logoColor=white)
[![Tests](https://img.shields.io/github/actions/workflow/status/kminjae0529/Daily-Fortune/tests.yml?branch=main&style=for-the-badge&label=Tests)](https://github.com/kminjae0529/Daily-Fortune/actions/workflows/tests.yml)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-woldeungjae.onrender.com-F27A4B?style=for-the-badge)](https://woldeungjae.onrender.com)

**🌐 바로 써 보기 → [woldeungjae.onrender.com](https://woldeungjae.onrender.com)**<br />
로그인 없이 바로 쓸 수 있습니다. 무료 서버라 한동안 접속이 없으면 잠들며, 다시 깨어나는 데 1~2분 걸릴 수 있습니다.

<p align="center">
  <a href="assets/demo.mp4"><img src="assets/demo.gif" alt="월등재 데모: 오늘의 운세, 타로, 폰 화면, 3D 연등광장에서 다른 사람과 이야기하고 소원 띄우기" width="720" /></a>
  <br />
  <a href="assets/demo.mp4"><b>🎥 전체 영상 보기</b></a> (1분 50초, 소리 있음)
  <br />
  <sub>설명은 AI 음성입니다. 영상 속 이름과 소원, 함께 걷는 사람은 시연용입니다.</sub>
</p>

---

## 📑 목차

1. [📌 프로젝트 소개](#1--프로젝트-소개)
2. [🎬 주요 화면](#2--주요-화면)
3. [🏮 3D 연등광장](#3--3d-연등광장)
4. [📥 결과 저장과 공유](#4--결과-저장과-공유)
5. [🔮 타로 · 꿈해몽 · 마음 날씨 · AI 도사](#5--타로--꿈해몽--마음-날씨--ai-도사)
6. [🔒 기본으로 꺼 둔 기능 (계정 · 관리자)](#6--기본으로-꺼-둔-기능-계정--관리자)
7. [🛠 기술 스택](#7--기술-스택)
8. [🏗 구조와 핵심 구현](#8--구조와-핵심-구현)
9. [🔄 요청 흐름](#9--요청-흐름)
10. [🗄 데이터베이스](#10--데이터베이스)
11. [📡 API](#11--api)
12. [📁 폴더 구조](#12--폴더-구조)
13. [💻 환경 설정](#13--환경-설정)
14. [🚀 실행 · 테스트 · 배포](#14--실행--테스트--배포)
15. [📝 변경 기록과 알려진 한계](#15--변경-기록과-알려진-한계)

---

## 1. 📌 프로젝트 소개

월등재는 생년월일로 사주와 오늘의 운세를 풀어 주고, 하루 끝에 소원을 남길 수 있는 3D 사찰 광장을 함께 둔 웹 서비스입니다. 만세력 계산, 화면, 3D 엔진, 서버, 데이터베이스를 한 저장소에 담았습니다.

| 메뉴 | 할 수 있는 일 |
| :--- | :--- |
| 📅 **오늘** | 오늘의 일진과 내 사주를 맞대어 총점, 재물·애정·건강·직업운, 시간대별 흐름, 행운의 색·숫자·방위·음식을 보여 주고 **왜 그렇게 풀었는지** 설명합니다 |
| 📜 **사주** | 네 기둥 여덟 글자, 10년 대운, 오행 균형과 용신, 8대 신살, 재물과 일 전략을 봅니다. 상대방을 넣으면 **궁합**까지 봅니다 |
| 🃏 **타로** | 실제 타로 카드 22장 가운데 세 장을 직접 골라 과거·현재·미래를 봅니다. **결론 한 줄과 해볼 일**을 먼저 보여 주고, 카드마다 무슨 뜻인지 쉬운 말로 풉니다 (연애, 일과 진로, 돈, 마음) |
| 🌙 **꿈해몽** | 대표적인 꿈 22가지를 낱말과 분류로 찾아봅니다 |
| 🧘 **힐링** | 지금 기분을 다섯 가지 날씨로 고르면 어울리는 차·색·할 일을 권합니다 |
| 🏮 **연등광장** | 3D 사찰을 걸어 다니며 소원 연등을 띄우고, **같은 시간에 들어온 사람들**과 인사하고 이야기합니다 |
| 💬 **AI 도사** | 내 사주를 바탕으로 재물·연애·진로·꿈을 묻고 답을 듣습니다 |
| 🗂 **보관함** | 내가 본 사주 기록을 다시 보고, 하나씩 또는 한 번에 지웁니다 |

### 특징

- **꼼꼼한 날짜 계산**: 양력·음력·윤달을 모두 받고, 태어난 시간을 몰라도 볼 수 있습니다. 서울 시각(30분)·서머타임 보정과 밤 11시~1시의 날짜 기준도 고를 수 있습니다.
- **로그인 없이도 내 기록은 나만**: 방문자마다 추측할 수 없는 익명 쿠키를 주고, 보관함과 상담 기록은 그 쿠키의 주인에게만 보여 줍니다. 언제든 스스로 모두 지울 수 있고, 1년이 지난 기록은 자동으로 지웁니다. ([개인정보 안내](https://woldeungjae.onrender.com/privacy.html))
- **다시 적지 않아도 되는 입력**: 켠 사람에 한해 이름과 생년월일을 서버가 아닌 그 기기에만 기억합니다.
- **설치 없는 3D**: 그림이나 3D 모델 파일 없이 코드로 지은 한국 산사가 브라우저에서 바로 열립니다. 폰에서는 화면 버튼으로 걷고, 느린 기기에서는 화질을 스스로 낮춥니다.
- **함께 걷는 광장**: 다른 기기에서 들어온 사람의 걸음과 절, 인사가 바로 보이고 한 줄씩 이야기를 나눕니다. 자리와 대화는 서버 메모리에만 잠깐 두고 저장하지 않습니다.
- **폰과 PC 모두**: 폰은 아래 고정 메뉴, PC는 위 메뉴로 바뀝니다. 폰의 뒤로 가기는 열린 창을 닫거나 이전 화면으로 돌아갑니다.
- **가벼운 첫 화면**: 글꼴을 빼면 처음에는 약 220KB만 받습니다. 3D 파일(약 300KB)은 연등광장에 들어갈 때, 타로 그림은 카드를 고를 때 그 카드만(한 장에 약 45KB) 받습니다.
- **자동 테스트**: 만세력 계산과 개인정보 보호 규칙, 타로 글, 광장의 규칙을 테스트 199개로 지키고, GitHub에 올릴 때마다 자동으로 돌립니다.

### ⚡ 빠른 실행

Java 21만 있으면 됩니다. 데이터베이스를 따로 설치하지 않아도 되는 데모 모드로 켭니다.

```bash
git clone https://github.com/kminjae0529/Daily-Fortune.git
```

```bash
cd Daily-Fortune && ./mvnw spring-boot:run -Dspring-boot.run.profiles=demo
```

켜지면 `http://localhost:8085` 를 엽니다. Windows에서는 `./mvnw` 대신 `mvnw.cmd`를 씁니다. 처음 한 번은 Maven과 라이브러리를 내려받으므로 인터넷이 필요합니다.

---

## 2. 🎬 주요 화면

폰 화면 기준이며, 누르면 크게 볼 수 있습니다. 이름과 생년월일은 예시입니다.

**첫 화면 · 오늘의 운세 · 사주 여덟 글자 · 앞으로의 방향**

<p align="center">
  <a href="assets/screens/01-home.jpg"><img src="assets/screens/01-home.jpg" width="144" alt="첫 화면: 달 위에 오늘의 간지와 음력 날짜, 아래에 입력 칸" /></a>
  <a href="assets/screens/02-daily.jpg"><img src="assets/screens/02-daily.jpg" width="144" alt="오늘의 운세: 오늘의 지수와 네 가지 운" /></a>
  <a href="assets/screens/03-saju.jpg"><img src="assets/screens/03-saju.jpg" width="144" alt="사주 원국: 네 기둥 여덟 글자" /></a>
  <a href="assets/screens/04-daeun.jpg"><img src="assets/screens/04-daeun.jpg" width="144" alt="앞으로의 방향: 어울리는 진로와 실천 전략" /></a>
</p>

**오행 균형 · 궁합 · 타로 결과 · 꿈해몽**

<p align="center">
  <a href="assets/screens/05-element.jpg"><img src="assets/screens/05-element.jpg" width="144" alt="오행 균형: 다섯 기운의 비율과 체질 풀이" /></a>
  <a href="assets/screens/06-match.jpg"><img src="assets/screens/06-match.jpg" width="144" alt="궁합: 두 사람의 점수와 조언" /></a>
  <a href="assets/screens/07-tarot.jpg"><img src="assets/screens/07-tarot.jpg" width="144" alt="타로 결과: 뒤집은 카드 세 장과 결론, 해볼 일" /></a>
  <a href="assets/screens/08-dream.jpg"><img src="assets/screens/08-dream.jpg" width="144" alt="꿈해몽: 돼지를 검색한 결과" /></a>
</p>

**마음 날씨 · AI 도사 · 3D 연등광장 · 소원 띄우기**

<p align="center">
  <a href="assets/screens/09-mood.jpg"><img src="assets/screens/09-mood.jpg" width="144" alt="마음 날씨: 비를 골랐을 때의 처방" /></a>
  <a href="assets/screens/10-ai.jpg"><img src="assets/screens/10-ai.jpg" width="144" alt="AI 도사: 재물운 질문에 대한 답" /></a>
  <a href="assets/screens/11-plaza.jpg"><img src="assets/screens/11-plaza.jpg" width="144" alt="연등광장: 연등이 걸린 산사 마당에서 함께 들어온 사람들과 이야기하는 모습" /></a>
  <a href="assets/screens/12-wish.jpg"><img src="assets/screens/12-wish.jpg" width="144" alt="소원 띄우기: 풍등이 하늘에 닿아 터지는 불꽃과 축복 글" /></a>
</p>

---

## 3. 🏮 3D 연등광장

Three.js로 만든 겨울밤의 산사입니다. 돌다리를 건너 오색 연등이 걸린 마당과 석등, 석탑 두 기를 지나 대웅전 불단 앞까지 걸어 다닐 수 있습니다. 방문자가 남긴 소원은 줄에 건 연꽃등과 밤하늘의 풍등에 담기고, 화면은 4초마다 서버의 소원 목록과 맞춰집니다.

### 조작법

| 하고 싶은 일 | PC | 폰 |
| :--- | :--- | :--- |
| 걷기 | `W` `A` `S` `D`, 방향키, 바닥 클릭 | 화면의 방향 버튼, 바닥 누르기 |
| 둘러보기 | 마우스 드래그, 휠로 거리 조절 | 화면 밀기, 두 손가락으로 거리 조절 |
| 소원 읽기 · 소원함 열기 | 연등·소원판 클릭 또는 가까이에서 `E` | 연등·소원판 누르기 |
| 불단에서 삼배 | 불단 앞에서 `E` | 불단 앞에 나타나는 버튼 |
| 인사 · 동전 · 점프 | `G` · `C` · `Space` | 인사 · 동전 · 점프 버튼 |
| 사람에게 다가가기 | 사람 클릭 (멀면 걸어가고, 가까우면 인사) | 사람 누르기 |
| 말 건네기 | `Enter` 또는 대화창 | 대화창 |
| 이름과 옷 바꾸기 | 대화창 왼쪽의 내 이름 | 대화창 왼쪽의 내 이름 |
| 함께 있는 사람들 · 지난 말 보기 | 오른쪽 위 `접속 N명` | 오른쪽 위 `접속 N명` |
| 나가기 | `ESC` 또는 나가기 버튼 (한 번 더 확인) | 나가기 버튼 (한 번 더 확인) |

### 광장에서 할 수 있는 일

- **소원 띄우기**: 소원을 적으면 캐릭터가 두 손으로 풍등을 올려 보내고, 풍등이 하늘에 닿으면 불꽃 다섯 발과 축복 글이 이어집니다. 그 뒤로는 다른 방문자에게도 보입니다. 한 사람이 10분에 5개, 하루 20개까지 걸 수 있고, 홈페이지 주소·연락처·광고·욕설이 든 글은 받지 않습니다.
- **내 소원함 · 다른 사람들의 소원함**: 법당 안 서쪽과 동쪽 벽의 소원판에 소원지로 걸립니다. 다른 사람의 소원은 한 쪽에 8개씩 넘겨 보며, 응원은 소원마다 한 번 보낼 수 있습니다. 소원은 적은 사람만 지울 수 있습니다.
- **성취 소식**: 이루어진 소원을 알리면 광장에 축하판이 뜹니다. 축하는 소식마다 한 사람이 세 번까지 보냅니다.
- **대웅전 삼배**: 돌계단 11단을 올라 폭 37m·깊이 25m 법당에 들어가면, 불단 앞 방석에서 합장·무릎 꿇기·엎드리기·일어서기로 이어지는 절을 세 번 올립니다.
- **동전 연못**: 던진 동전이 구멍 한가운데서 약 16cm 안에 떨어져야 들어갑니다. 옆 바위에 맞으면 튕겨 나가고, 멀리 떨어지면 물에 빠집니다.
- **날씨**: 서울의 실제 날씨([Open-Meteo](https://open-meteo.com))를 따라가며 맑음·비·눈을 직접 고를 수도 있습니다. 비가 오면 우산을 쓰고(처마 밑과 실내에서는 접음) 젖은 땅에 불빛이 비치며, 눈은 마당과 지붕, 소나무에 쌓입니다. 달은 오늘 밤의 모양으로 뜹니다.
- **함께 있는 사람들**: 다른 기기나 탭에서 들어온 사람이 한복을 입고 머리 위에 이름을 단 채 거닙니다. 처음 들어오면 "달빛 여우" 같은 별명과 한복이 저절로 정해지고, 차림 네 가지와 빛깔 여덟 가지로 바꿀 수 있습니다. 가까이에서 인사하면 상대방 화면에도 알림이 뜨고, 대화창에 적은 말은 머리 위와 기록 칸에 나타납니다. 한 번에 60명까지 함께 있을 수 있습니다.
- **도반 다섯 명**: 겨울옷을 입고 마당과 법당을 거닐며 서로 인사하고, 사진을 찍고, 방석에서 절하는 캐릭터입니다. 실제 접속자가 아니며, 머리 위에 이름이 없습니다.

### 어떻게 만들었나

```mermaid
flowchart LR
    Input["입력<br/>키보드 · 마우스 · 터치"] --> Move["이동과 충돌<br/>10cm씩 나눠 X·Z축을 따로 검사"]
    Move --> Height["지면 높이<br/>마당 · 돌다리 · 계단 11단 · 법당 마루"]
    Height --> Scene["장면<br/>사찰 · 연등 · 도반 · 날씨 · 불꽃"]
    Server["서버<br/>/api/plaza/state"] -- "4초마다" --> Scene
    Scene <-- "0.4~1.5초마다" --> Crowd["함께 있는 사람들<br/>/api/plaza/presence"]
    Weather["Open-Meteo<br/>서울 날씨"] --> Scene
    Scene --> Draw["Three.js 화면 출력"]
    Scene --> Sound["Web Audio API<br/>종 · 불꽃 · 동전 · 물소리 합성"]
```

- 벽에 비스듬히 부딪히면 멈추지 않고 벽을 따라 미끄러집니다. 한 번에 움직이는 거리를 약 10cm로 쪼개므로 빠르게 달려도 벽을 뚫지 않습니다.
- 연등이나 사람을 누르면 길을 찾아(A*) 석등과 기둥, 벽을 돌아서 걸어갑니다. 다가가던 사람이 움직이면 길을 다시 찾습니다.
- 다른 사람의 자리는 0.4초마다 오지만, 조금 늦춰 두 소식 사이를 이어 그리므로 걸음이 끊기지 않습니다. 늦추는 시간은 인터넷 빠르기에 맞춰 스스로 정합니다.
- 가까운 사람부터 폰은 20명, PC는 36명까지 그립니다. 옷감과 몸의 모양은 함께 쓰고 색만 달리해, 사람이 드나들어도 메모리가 늘지 않습니다.
- 계단의 실제 모양과 높이 계산에 같은 식을 써서 발이 계단에 묻히지 않습니다.
- 마당 기둥 8개를 잇는 12개의 줄에 오색 연등 176개와 연꽃등 28개가 걸립니다. 방문자의 소원은 연꽃등에 소원지로 달리고, 최근 18개는 하늘의 풍등으로도 떠 있습니다.
- 나뭇결, 화강암, 기와, 한지, 단청 무늬까지 모두 코드로 그립니다. 같은 모양은 한 번에 그려서, 삼각형 약 80만 개를 120번 안팎의 그리기로 처리합니다.
- 연등 수백 개의 빛은 바닥에 미리 그려 넣은 불빛과 번짐으로 나타내고, 실제 조명은 몇 개만 씁니다. 화면이 끊기면 화질을 한 단계씩 낮춥니다.
- 대웅전 현판 글씨는 [Yuji Boku](https://github.com/Kinutafontfactory/Yuji) 글꼴(SIL Open Font License 1.1)의 획을 옮긴 것입니다.
- 소리는 음원 파일 없이 브라우저에서 합성합니다.

---

## 4. 📥 결과 저장과 공유

| 버튼 | 결과 |
| :--- | :--- |
| **공유하기** | 폰에서는 공유 창을 열고, 지원하지 않는 브라우저에서는 주소를 복사합니다 |
| **요약 복사** | 총운과 핵심 풀이를 글로 복사합니다 |
| **파일로 저장** | 인터넷 없이도 열리는 HTML 파일 하나로 내려받습니다 |

저장한 파일(`월등재_사주운세_인터랙티브_서책_이름_날짜.html`)에는 오늘의 운세, 사주 원국, 오행과 용신, 8대 신살, 미래와 재물 전략, 타로 결과(카드 그림 포함), AI 도사 상담록까지 일곱 개 탭이 있습니다. 탭별로 보거나 한 번에 펼쳐 볼 수 있습니다.

---

## 5. 🔮 타로 · 꿈해몽 · 마음 날씨 · AI 도사

**타로**: 메이저 아르카나 22장을 섞어 뒤집어 놓고, 주제를 정한 뒤 과거·현재·미래 카드를 한 장씩 고릅니다. 결과는 타로를 처음 보는 사람도 바로 알 수 있게 다음 차례로 보여 줍니다.

1. **결론 한 줄**: "편안하고 깊은 사랑이 찾아옵니다"처럼 물어본 주제에 맞춘 한 문장입니다.
2. **해볼 일**: 오늘부터 할 수 있는 작은 일 한 가지입니다.
3. **한 장씩 풀이**: 카드마다 자리(과거·현재·미래)와 뜻, 주제에 맞춘 풀이입니다. 카드를 누르면 크게 보면서 그림이 무엇을 뜻하는지 읽을 수 있습니다.

풀이는 카드 22장마다 네 주제와 세 자리에 맞춰 따로 썼습니다. "좋음 · 천천히 · 변화 · 주의" 표시로 흐름을 한눈에 볼 수 있고, 이름만 보면 놀라기 쉬운 '죽음' 카드에는 실제 죽음을 뜻하지 않는다는 안내를 붙였습니다.

> **카드 그림**: 1910년에 인쇄된 라이더 웨이트 스미스 타로 원본입니다. 파멜라 콜먼 스미스(1878~1951)가 그렸고 저작권 보호 기간이 끝났습니다. 위키미디어 공용의 스캔 그림([RWS Tarot 1910](https://commons.wikimedia.org/wiki/File:RWS_Tarot_1910_-_00_The_Fool.png))을 반듯하게 펴고 크기를 줄여 썼습니다. 카드 뒷면은 직접 그렸습니다.

**꿈해몽**: 여섯 분류, 22가지 꿈입니다. "돼지", "이빨"처럼 낱말을 적는 대로 걸러지고, `도사에게 더 묻기`를 누르면 그 꿈이 AI 도사의 질문 칸으로 넘어갑니다.

| 재물·횡재 | 길조·태몽 | 신체·건강 | 자연·환경 | 시험·성공 | 주의·경계 |
| :---: | :---: | :---: | :---: | :---: | :---: |
| 5가지 | 5가지 | 4가지 | 4가지 | 2가지 | 2가지 |

**마음 날씨**: 맑음(활기)·구름(평온)·비(울적)·번개(분노)·안개(불안) 가운데 하나를 고르면 마음 상태 풀이, 차와 음식, 색, 작은 실천, 하루의 다짐을 권합니다.

**AI 도사**: 질문에서 뜻을 알아내어(꿈·재물·연애·진로·오늘·오행·신살과 대운·이용 안내·그 밖의 고민) 내 일주·용신·오늘의 점수를 넣은 답을 만듭니다. 외부 AI 모델을 부르지 않는 **규칙 기반** 상담이라 API 키와 비용이 들지 않습니다.

---

## 6. 🔒 기본으로 꺼 둔 기능 (계정 · 관리자)

회원가입·로그인과 관리자 화면은 코드가 들어 있지만 **기본으로 꺼져 있습니다.** 실제 문자 발송 업체를 아직 연결하지 않았기 때문입니다. 모든 풀이는 로그인 없이 무료로 볼 수 있고, 아래 API는 다음과 같이 답합니다.

```json
{ "success": false, "message": "현재 준비 중인 기능입니다.", "data": null }
```

| 기능 | 켜는 설정 | 해당 API | 켜기 전에 필요한 일 |
| :--- | :--- | :--- | :--- |
| 회원가입 · 로그인 | `ACCOUNT_FEATURE_ENABLED=true` | `/api/auth/**` | 문자 발송 업체 연결 |
| 관리자 화면 | `ACCOUNT_FEATURE_ENABLED=true` + `ADMIN_ID`, `ADMIN_PASSWORD` | `/api/admin/**` | 관리자 아이디와 비밀번호를 환경변수로 지정 |

켰을 때 지키는 규칙은 다음과 같습니다.

- 비밀번호는 `PBKDF2WithHmacSHA256`(65,536회 반복, 계정마다 다른 16바이트 솔트)으로만 저장합니다.
- 비밀번호를 5번 틀리면 경고 상태가 되고 인증번호를 만들며, 10번 틀리면 계정을 잠급니다. 인증번호는 5분 동안만 유효합니다.
- 인증번호는 응답이나 로그에 남기지 않습니다.
- 관리자 아이디와 비밀번호를 둘 다 지정하지 않으면 관리자 계정을 만들지 않습니다.

---

## 7. 🛠 기술 스택

| 영역 | 기술 | 버전 | 쓰임 |
| :---: | :--- | :---: | :--- |
| 언어 | Java | 21 LTS | 서버 |
| 서버 | Spring Boot (Spring MVC, 내장 Tomcat) | 4.1.2 | REST API, 정적 파일 제공 |
| 데이터 | Spring Data JPA (Hibernate) · Spring JDBC | 4.1.2 (7.4) · 7.0 | 저장은 JPA, 여러 표를 합치는 조회는 `JdbcTemplate` |
| DB | MySQL / H2 | 8.x / 2.4 | 기본 실행은 MySQL, 데모 모드는 메모리 H2. MySQL과 호환되는 TiDB 7.5·8.5에서도 확인했습니다 |
| API 문서 | springdoc-openapi (Swagger UI) | 3.2.0 | 로컬 기본 실행에서만 열림 |
| 화면 | HTML · CSS · JavaScript (프레임워크 없음) | ES6+ | 한 페이지 화면, 미리 만들어 둔 Tailwind CSS 3.4와 직접 쓴 `style.css` |
| 3D · 소리 | Three.js · Web Audio API | r128 · 브라우저 내장 | 연등광장 |
| 글꼴 · 아이콘 | 고운바탕, IBM Plex Sans KR · [Lucide](https://lucide.dev) | 웹 글꼴 · 화면에 넣은 SVG | 화면 디자인. 글꼴을 받지 못하면 기기의 글꼴로 보입니다 |
| 테스트 | JUnit 6 + MockMvc · Node.js 테스트 러너 | | 서버 규칙 160개, 만세력 계산과 화면 동작, 타로 글, 광장의 움직임 39개 |
| 배포 | Docker · Render · GitHub Actions | | `Dockerfile`, `render.yaml`, 올릴 때마다 자동 테스트 |

---

## 8. 🏗 구조와 핵심 구현

사주와 운세는 **브라우저에서 계산**하고, 서버는 기록을 저장하고 돌려주는 일과 AI 도사, 연등광장을 맡습니다.

```mermaid
flowchart LR
    subgraph Browser["🌙 브라우저"]
        App["app.js<br/>화면과 메뉴"]
        Engine["만세력 엔진<br/>calendar · saju · fortune"]
        Data["자료<br/>60갑자 · 신살 · 타로 · 꿈 · 마음"]
        Plaza["wish_plaza.js · plaza_*.js<br/>3D 연등광장"]
        App --> Engine --> Data
        App --> Plaza
    end

    subgraph Server["🍃 Spring Boot"]
        Gate["FeatureGateInterceptor<br/>꺼 둔 기능 막기"]
        Visitor["VisitorIdentity<br/>익명 방문자 쿠키"]
        Api["컨트롤러 5개<br/>사주 · AI · 광장 · 계정 · 관리자"]
        Service["서비스 6개<br/>사주 · AI 상담 · 광장 소원 · 광장 접속자 · 기록 지우기 · 계정"]
        Memory[("서버 메모리<br/>광장 목록 사본<br/>접속자와 10분 동안의 대화")]
        Gate --> Api
        Visitor --> Api
        Api --> Service
        Service --> Memory
    end

    Browser -- "JSON" --> Gate
    Service --> DB[("MySQL 또는 H2<br/>표 12개")]
```

| 주제 | 파일 | 구현 |
| :--- | :--- | :--- |
| 사주 원국 | `engine/calendar.js`, `engine/saju.js`, `engine/manseryeok.bundle.js` | 절기로 해와 달의 기둥을, 60갑자로 날과 시의 기둥을 세웁니다. 음력·윤달 변환과 서울 시각·서머타임 보정을 함께 처리하고, 없는 날짜는 안내 문구로 알립니다 |
| 오늘의 운세 | `engine/fortune.js` | 오늘 일진과 내 일간·일지를 맞대어 십신, 12운성, 합과 충을 따져 점수를 냅니다. 같은 사람, 같은 날이면 결과가 늘 같습니다 |
| 내 기록만 보기 | `security/VisitorIdentity`, `SajuJdbcRepository` | 추측할 수 없는 UUID를 `HttpOnly` 쿠키로 주고, 기록에는 `owner_key`로 남깁니다. 조회는 그 값이 같은 기록만 찾습니다 |
| 입력 안전 | `util.js`의 `escapeHtml`, JPA와 `JdbcTemplate` | 화면에는 글자를 이스케이프해서 넣고, SQL은 값 바인딩만 씁니다 |
| 기록 지우기 | `VisitorRecordService` | 한 건 또는 모두 지우며, 저장한 날부터 1년이 지난 기록은 하루 한 번 자동으로 지웁니다 |
| 광장 화면 | `engine/wish_plaza.js`, `engine/plaza_*.js` | 움직임·시점·날씨·소원은 `wish_plaza.js`, 무늬와 재질은 `plaza_art.js`, 풍경과 건물은 `plaza_world.js`와 `plaza_temple.js`, 등과 불꽃은 `plaza_lantern.js`, 사람은 `plaza_people.js`, 함께 있는 사람들과 대화는 `plaza_online.js`, 길 찾기는 `plaza_path.js`가 맡습니다 |
| 광장 규칙 | `PlazaService` | 소원 200자·이름 20자, 광장에는 최근 500개, 응원은 소원마다 한 번, 축하는 소식마다 세 번, 삭제는 본인만. 화면이 4초마다 묻는 목록은 메모리의 사본으로 답하고, 바뀔 때만 DB에 적습니다 |
| 함께 있는 사람들 | `PlazaCrowdService`, `engine/plaza_online.js` | 화면은 저만 아는 열쇠로 제 모습을 알리고, 남에게는 서버가 지은 번호만 보입니다. 그래서 남의 번호를 알아도 그 사람인 척 말하거나 내보낼 수 없습니다. 같은 이름에는 숫자를 붙이고, 15초 동안 소식이 없으면 나간 것으로 보며, 사람이 많을수록 묻는 간격을 늘려 무료 서버로 60명을 버팁니다 |
| 도배 막기 | `security/RateLimiter`, `security/PublicTextFilter` | 사람과 인터넷 주소마다 횟수를 세고, 광고와 욕설을 거릅니다. "병신년", "시발점"처럼 글자만 겹치는 평범한 말은 막지 않습니다 |
| 폰의 뒤로 가기 | `back_stack.js` | 열린 창과 지나온 화면만큼 브라우저 기록을 쌓아 두었다가, 위에 있는 것부터 닫습니다 |
| 가벼운 첫 화면 | `config/WebConfig`, `config/StaticFiles` | 파일을 압축해 보내고, 내용으로 만든 버전을 주소에 붙여 오래 기억시킵니다. 내용이 바뀌면 주소도 바뀌므로 옛 파일이 남지 않습니다 |
| 열어 둔 화면 | `site_version.js` | 사이트를 열어 둔 사이에 새로 배포되면 알아챕니다. 아무것도 하지 않은 첫 화면은 저절로 새 화면으로 바꾸고, 하던 일이 있으면 그대로 두었다가 연등광장에 들어갈 때 묻습니다 |
| AI 도사 | `AiCounselorService` | 질문의 낱말로 아홉 갈래를 나누고, 사주·용신·오늘의 점수를 넣어 답을 만듭니다 |

---

## 9. 🔄 요청 흐름

```mermaid
sequenceDiagram
    autonumber
    actor U as 방문자
    participant B as 브라우저
    participant S as 서버
    participant D as DB

    rect rgba(242, 122, 75, 0.12)
        Note over U,D: 오늘의 운세와 사주
        U->>B: 이름과 생년월일 입력
        B->>B: 만세력 계산 후 결과 표시
        B->>S: POST /api/saju/save, /api/fortune/save
        S-->>B: 첫 방문이면 익명 쿠키(wdj_visitor) 발급
        S->>D: 사주 기록 저장 (owner_key = 쿠키 값)
        U->>B: 보관함 열기
        B->>S: GET /api/history/recent
        S->>D: owner_key가 같은 기록만 조회
        S-->>B: 내 기록
    end

    rect rgba(63, 112, 112, 0.18)
        Note over U,D: AI 도사
        U->>B: "올해 재물운은 어때?"
        B->>S: POST /api/ai/chat (질문 + 내 사주 요약)
        S->>S: 질문 갈래를 나누고 답 만들기
        S->>D: 상담 기록 저장
        S-->>B: 답변 (화면에 한 글자씩 표시)
    end

    rect rgba(255, 217, 160, 0.18)
        Note over U,D: 3D 연등광장
        U->>B: 연등광장 들어가기
        loop 4초마다
            B->>S: GET /api/plaza/state
            S-->>B: 소원 · 응원 · 성취 소식 (그대로면 304)
        end
        loop 0.4~1.5초마다 (움직임이 바뀌면 바로)
            B->>S: POST /api/plaza/presence (내 자리와 몸짓)
            S-->>B: 함께 있는 사람들 · 새로 나온 말
        end
        U->>B: 소원 적고 띄우기
        B->>S: POST /api/plaza/wishes
        S->>S: 횟수와 광고·욕설 확인
        S->>D: 소원 저장
        S-->>B: 저장된 소원, 연등이 하늘로 상승
    end
```

---

## 10. 🗄 데이터베이스

```mermaid
erDiagram
    USERS ||--o{ SAJU_RECORDS : "사주 기록"
    USERS ||--o{ DAILY_FORTUNES : "오늘의 운세"
    USERS ||--o{ COMPATIBILITY_RECORDS : "궁합"
    USERS |o--o{ TAROT_READINGS : "타로"
    SAJU_RECORDS ||--|| FIVE_ELEMENTS_BALANCES : "오행과 용신"
    SAJU_RECORDS ||--o{ SINSAL_RECORDS : "신살"
    PLAZA_WISHES ||..o{ PLAZA_REACTIONS : "응원과 축하"
    ACCOUNTS ||..o{ SMS_VERIFICATIONS : "login_id로 연결"

    USERS {
        BIGINT id PK
        VARCHAR name
        ENUM gender
        ENUM birth_type "양력 · 음력 · 윤달"
        INT birth_year
        INT birth_month
        INT birth_day
        BOOLEAN is_time_unknown
    }
    SAJU_RECORDS {
        BIGINT id PK
        BIGINT user_id FK
        VARCHAR year_cheongan "연 · 월 · 일 · 시의 천간과 지지 8칸"
        VARCHAR day_master
        VARCHAR ilju_name
        VARCHAR owner_key "익명 방문자"
    }
    FIVE_ELEMENTS_BALANCES {
        BIGINT id PK
        BIGINT saju_record_id FK
        DECIMAL wood_ratio "목 · 화 · 토 · 금 · 수 5칸"
        VARCHAR strength_status
        VARCHAR yongsin
    }
    SINSAL_RECORDS {
        BIGINT id PK
        BIGINT saju_record_id FK
        ENUM pillar_type
        VARCHAR sinsal_name
        ENUM sinsal_type
    }
    DAILY_FORTUNES {
        BIGINT id PK
        BIGINT user_id FK
        DATE fortune_date
        VARCHAR today_gapja
        INT total_score
        VARCHAR lucky_color
        VARCHAR owner_key "익명 방문자"
    }
    COMPATIBILITY_RECORDS {
        BIGINT id PK
        BIGINT user1_id FK
        BIGINT user2_id FK
        INT score
        VARCHAR grade
        VARCHAR owner_key "익명 방문자"
    }
    TAROT_READINGS {
        BIGINT id PK
        BIGINT user_id FK
        INT card_number
        VARCHAR card_name_kr
        VARCHAR keyword
        VARCHAR owner_key "익명 방문자"
    }
    AI_CHAT_LOGS {
        BIGINT id PK
        VARCHAR owner_key "익명 방문자"
        VARCHAR intent_category
        TEXT user_message
        TEXT ai_response
    }
    PLAZA_WISHES {
        BIGINT id PK
        VARCHAR author
        VARCHAR wish_text
        INT cheers
        VARCHAR fulfillment_story "이루어진 소식"
        VARCHAR owner_key "익명 방문자"
    }
    PLAZA_REACTIONS {
        BIGINT id PK
        BIGINT wish_id UK
        VARCHAR visitor_key UK "익명 방문자"
        INT cheers
        INT congrats
    }
    ACCOUNTS {
        BIGINT id PK
        VARCHAR login_id UK
        VARCHAR password_hash
        VARCHAR password_salt
        INT failed_attempts
        VARCHAR account_status
    }
    SMS_VERIFICATIONS {
        BIGINT id PK
        VARCHAR login_id
        VARCHAR verification_code
        BOOLEAN is_verified
        DATETIME expires_at
    }
```

| 엔티티 (`com.chunmyung.saju.entity`) | 표 | 담는 내용 |
| :--- | :--- | :--- |
| `UserEntity` | `users` | 이름, 성별, 생년월일시, 양력·음력·윤달 |
| `SajuRecordEntity` | `saju_records` | 여덟 글자, 일간, 일주, 띠, 방문자 식별값 |
| `FiveElementsEntity` | `five_elements_balances` | 오행 비율, 신강·신약, 용신 |
| `SinsalEntity` | `sinsal_records` | 기둥별 신살과 풀이 |
| `DailyFortuneEntity` | `daily_fortunes` | 날짜별 점수, 행운의 색·숫자·방위, 총평 |
| `CompatibilityEntity` | `compatibility_records` | 두 사람의 점수, 등급, 조언 |
| `TarotEntity` | `tarot_readings` | 주제와 고른 세 장, 결론과 풀이, 해볼 일 |
| `AiChatLogEntity` | `ai_chat_logs` | 질문, 답, 질문 갈래, 방문자 식별값 |
| `PlazaWishEntity` | `plaza_wishes` | 연등광장의 소원, 응원·축하 수, 이루어진 소식 |
| `PlazaReactionEntity` | `plaza_reactions` | 누가 어느 소원에 응원과 축하를 보냈는지 |
| `AccountEntity` · `SmsVerificationEntity` | `accounts` · `sms_verifications` | 계정과 인증번호 (기본으로 꺼 둔 기능) |

광장이 비어 있으면 예시 소원 12개를 먼저 걸어 둡니다. 데모 모드의 DB는 메모리에 있어 서버를 다시 켜면 처음으로 돌아갑니다.

예전 버전으로 쓰던 MySQL에는 이제 쓰지 않는 `payments` 표가 남아 있습니다. 시험 결제 기록이 들어 있으면 **기록 지우기**가 막히니 한 번만 지워 주세요.

```sql
DROP TABLE payments;
```

---

## 11. 📡 API

모든 응답은 같은 모양입니다.

```json
{ "success": true, "message": "안내 문구", "data": {} }
```

기본 실행에서는 `http://localhost:8085/swagger-ui.html` 에서 전체 명세를 보고 직접 불러 볼 수 있습니다. (데모·운영 모드에서는 닫힘)

### 사주 · 운세 · AI 도사

| 방식 | 주소 | 하는 일 |
| :---: | :--- | :--- |
| `POST` | `/api/saju/save` | 사주 여덟 글자, 오행, 신살 저장 |
| `POST` | `/api/fortune/save` | 오늘의 운세 저장 |
| `POST` | `/api/compatibility/save` | 궁합 저장 |
| `POST` | `/api/tarot/save` | 타로 결과 저장 |
| `GET` | `/api/history/recent?limit=10` | **내** 최근 사주 기록 |
| `DELETE` | `/api/history/saju/{id}` | **내** 사주 기록 한 건 지우기 |
| `DELETE` | `/api/history` | **내** 기록 모두 지우기 (사주·운세·궁합·타로·상담·소원) |
| `POST` | `/api/ai/chat` | AI 도사에게 질문 |
| `GET` | `/api/ai/history` | **내** 최근 상담 기록 |
| `GET` | `/api/jdbc/check` | DB 연결 확인 |

### 연등광장

| 방식 | 주소 | 하는 일 |
| :---: | :--- | :--- |
| `GET` | `/api/plaza/state` | 소원, 응원 수, 성취 소식 한꺼번에 조회 (바뀐 것이 없으면 304) |
| `GET` | `/api/plaza/wishes?offset=0&limit=8` | 소원 목록 (한 번에 최대 20개) |
| `POST` | `/api/plaza/wishes` | 소원 띄우기 (10분에 5개, 하루 20개까지) |
| `DELETE` | `/api/plaza/wishes/{id}` | 내 소원 지우기 (남의 소원이면 403) |
| `POST` | `/api/plaza/wishes/{id}/cheer` | 응원 보내기 (소원마다 한 번) |
| `POST` | `/api/plaza/fulfillments` | 이루어진 소원 알리기 (내 소원만, 한 번) |
| `POST` | `/api/plaza/fulfillments/{id}/congratulate` | 축하 보내기 (소식마다 세 번까지) |
| `POST` | `/api/plaza/presence` | 내 자리와 몸짓을 알리고, 함께 있는 사람들과 새로 나온 말 받기 (60명까지) |
| `POST` | `/api/plaza/chat` | 한 줄 말 건네기 (60자, 10분에 100번까지) |
| `POST` | `/api/plaza/leave` | 광장에서 나가기 |

### 기본으로 꺼 둔 API

`/api/auth/**` (가입·로그인·잠금 해제), `/api/admin/**` (통계·회원 목록·잠금 해제)는 [6번](#6--기본으로-꺼-둔-기능-계정--관리자)의 설정을 켜기 전까지 `503`으로 답합니다.

### 예시

<details>
<summary><b>AI 도사에게 질문하기</b> <code>POST /api/ai/chat</code></summary>

```json
{
  "message": "올해 재물운은 어때?",
  "userName": "김하늘",
  "iljuName": "무인(戊寅)",
  "yongsin": "화",
  "todayScore": 80
}
```

```json
{
  "success": true,
  "message": "AI 명리 도사 응답이 생성되었습니다.",
  "data": {
    "chatLogId": 1,
    "intentCategory": "WEALTH",
    "intentBadge": "💰 재물·투자 명리 처방",
    "reply": "허허, 김하늘 님의 재물 기운을 짚어보겠습니다. …",
    "followUpTip": "💡 더 궁금하시면 '이직이나 사업 시기는 언제가 좋을까?' 또는 '내 용신 채우는 법 알려줘'라고 물어보세요!"
  }
}
```

</details>

<details>
<summary><b>소원 띄우기</b> <code>POST /api/plaza/wishes</code></summary>

```json
{ "author": "달빛", "category": "🌿 건강·장수", "text": "우리 가족 모두 건강하게 해 주세요" }
```

```json
{
  "success": true,
  "message": "소원이 이루어졌다면, 다시 와서 알려주세요",
  "data": {
    "id": 1798078822131001,
    "author": "달빛",
    "category": "🌿 건강·장수",
    "text": "우리 가족 모두 건강하게 해 주세요",
    "cheers": 1,
    "congratsCount": 0,
    "date": "2026. 12. 24.",
    "fulfilled": false,
    "fulfillmentStory": null
  }
}
```

</details>

<details>
<summary><b>잘못된 요청에 대한 답</b></summary>

| 상황 | 상태 | `message` |
| :--- | :---: | :--- |
| 없는 날짜로 사주 저장 (13월 21일) | 400 | 존재하지 않는 생년월일입니다. |
| 일간 없이 사주 저장 | 400 | 일간 값이 비어 있습니다. |
| 빈 소원 띄우기 | 400 | 소원을 적어 주세요. |
| 홈페이지 주소가 든 소원 | 400 | 홈페이지 주소나 연락처, 광고는 광장에 걸 수 없습니다. 그 부분을 빼고 다시 적어 주세요. |
| 남의 소원 지우기 | 403 | 내가 건 소원만 지우거나 소식을 전할 수 있습니다. |
| 소원을 잇달아 띄우기 | 429 | 소원을 한꺼번에 많이 거셨습니다. 잠시 쉬었다가 다시 걸어 주세요. |
| 광장에 60명이 있을 때 들어가기 | 503 | 지금은 광장이 가득 찼습니다. 자리가 나면 다른 분들과 함께 거닐 수 있습니다. |
| 꺼 둔 기능 부르기 | 503 | 현재 준비 중인 기능입니다. |

</details>

---

## 12. 📁 폴더 구조

```text
Daily-Fortune/
├── pom.xml · mvnw · mvnw.cmd
├── Dockerfile                    # 배포용 이미지
├── render.yaml                   # Render 배포 설정
├── .env.example                  # 환경변수 견본
├── .github/workflows/tests.yml   # 올릴 때마다 자동 테스트
├── package.json · package-lock.json · tailwind.config.js   # Tailwind CSS 만들기, 화면 테스트
├── index.html                    # 옛 GitHub Pages 주소에서 새 사이트로 넘겨 주는 페이지
├── assets/
│   ├── demo.gif · demo.mp4       # 데모 영상 (mp4에는 설명 음성과 음악이 있음)
│   └── screens/                  # 이 문서의 화면 사진
└── src/
    ├── main/
    │   ├── java/com/chunmyung/saju/
    │   │   ├── SajuApplication.java
    │   │   ├── config/           # 기능 켜기·끄기, 파일 버전과 캐시, 오류 응답, 관리자 계정 만들기
    │   │   ├── security/         # 익명 방문자 쿠키, 도배·광고 막기, 비밀번호 해시와 입력 검사
    │   │   ├── controller/       # 사주 · AI 도사 · 연등광장 · 계정 · 관리자
    │   │   ├── service/          # 사주 · AI 상담 · 연등광장의 소원과 접속자 · 기록 지우기 · 계정
    │   │   ├── repository/       # JPA 저장소 10개 + SajuJdbcRepository
    │   │   ├── entity/           # 표 12개
    │   │   └── dto/              # 요청과 응답 모양
    │   └── resources/
    │       ├── application.yml          # 기본 (MySQL)
    │       ├── application-demo.yml     # 데모 (메모리 H2)
    │       ├── application-prod.yml     # 운영
    │       ├── schema.sql               # MySQL 표 만들기
    │       └── static/
    │           ├── index.html · privacy.html
    │           ├── error/               # 없는 주소와 서버 오류 안내
    │           ├── share.png · icon.svg · favicon.ico · apple-touch-icon.png
    │           ├── tarot/               # 타로 카드 그림 22장과 뒷면
    │           ├── css/                 # style.css, tailwind.css(만들어진 파일)
    │           └── js/
    │               ├── app.js           # 화면과 메뉴, 저장, 내보내기
    │               ├── back_stack.js    # 폰의 뒤로 가기
    │               ├── site_version.js  # 열어 둔 화면을 새 버전으로 바꾸기
    │               ├── util.js          # 글자 이스케이프, 묻는 창, 소원 번호
    │               ├── data/            # 60갑자 · 신살 · 타로 · 꿈 · 마음 · 예시 소원
    │               ├── engine/          # 만세력 · 사주 · 오늘의 운세 · 연등광장(wish_plaza, plaza_*)
    │               └── lib/             # three.min.js, confetti.js
    └── test/
        ├── java/com/chunmyung/saju/     # 서버 테스트
        └── js/                          # 만세력 계산, 화면 안전, 뒤로 가기, 새 버전 알아채기, 타로 글, 광장의 움직임과 길 찾기 테스트
```

---

## 13. 💻 환경 설정

세 가지 실행 모드가 있습니다. `SPRING_PROFILES_ACTIVE` 로 고릅니다.

| 모드 | DB | Swagger | 쓰임 |
| :---: | :--- | :---: | :--- |
| (지정 안 함) | MySQL | 열림 | 개발 |
| `demo` | 메모리 H2 (끄면 사라짐) | 닫힘 | 체험, 무료 배포 |
| `prod` | MySQL | 닫힘 | 운영 |

아래 값은 환경변수로 바꿀 수 있고, 프로젝트 폴더의 `.env` 파일에 적어도 읽습니다. [`.env.example`](.env.example)을 복사해 쓰세요. (`.env`는 Git에 올라가지 않습니다) 단, 실행 모드는 `.env`에 적어도 적용되지 않으므로 실행 명령이나 환경변수로 고릅니다.

| 이름 | 기본값 | 설명 |
| :--- | :--- | :--- |
| `PORT` | `8085` | 서버 포트 |
| `DB_URL` | `jdbc:mysql://localhost:3306/chunmyung_saju?…` | DB 주소. 데이터베이스가 없으면 만듭니다 |
| `DB_USERNAME` · `DB_PASSWORD` | `root` · (없음) | DB 계정 |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:8085` | 허용할 접속 주소 (쉼표로 여러 개) |
| `SPRINGDOC_ENABLED` | 모드마다 다름 | Swagger 열기·닫기 |
| `ACCOUNT_FEATURE_ENABLED` | `false` | 계정·관리자 기능 |
| `ADMIN_ID` · `ADMIN_PASSWORD` | (없음) | 관리자 계정. 둘 다 있어야 만듭니다 |

---

## 14. 🚀 실행 · 테스트 · 배포

### 데모 모드로 실행 (DB 설치 없음)

```bash
./mvnw spring-boot:run -Dspring-boot.run.profiles=demo
```

### MySQL로 실행

`DB_PASSWORD` 자리에 내 MySQL 비밀번호를 넣습니다. 표는 처음 켤 때 자동으로 만들어집니다.

```bash
DB_USERNAME=root DB_PASSWORD=비밀번호 ./mvnw spring-boot:run
```

### 테스트

```bash
./mvnw test
```

```bash
node --test src/test/js/*.test.js
```

GitHub에 올리면 두 가지가 자동으로 돌아갑니다. 결과는 [Actions](https://github.com/kminjae0529/Daily-Fortune/actions)에서 봅니다.

### 화면을 고칠 때

Tailwind CSS는 화면에서 쓰는 클래스만 모아 `css/tailwind.css`로 미리 만들어 둡니다. HTML이나 JavaScript에 **새 Tailwind 클래스**를 넣었다면 다시 만들어야 모양이 나옵니다. (Node.js 필요, 첫 번째 명령은 처음 한 번만)

```bash
npm ci
```

```bash
npm run css
```

### 배포

`Dockerfile`은 데모 모드로 켜지는 이미지를 만들고, `render.yaml`은 [Render](https://render.com) 무료 서버 설정입니다. Render에서 저장소를 Blueprint로 연결하면 같은 설정으로 뜹니다.

```bash
docker build -t woldeungjae . && docker run -p 8085:8085 woldeungjae
```

### 기록이 사라지지 않게 DB 연결하기

MySQL 8이나 MySQL과 호환되는 DB([TiDB Cloud](https://tidbcloud.com) 무료 요금제 등)를 준비하고, Render 서비스의 **Environment** 화면에 네 가지를 넣으면 됩니다. 표는 처음 켤 때 자동으로 만들어집니다.

| 이름 | 값 |
| :--- | :--- |
| `SPRING_PROFILES_ACTIVE` | `prod` |
| `DB_URL` | `jdbc:mysql://호스트:4000/chunmyung_saju?createDatabaseIfNotExist=true&sslMode=VERIFY_IDENTITY&enabledTLSProtocols=TLSv1.2,TLSv1.3` (TiDB Cloud 기준) |
| `DB_USERNAME` · `DB_PASSWORD` | DB 화면에 나온 사용자 이름과 비밀번호 |

비밀번호는 코드나 Git에 적지 않습니다. `render.yaml`의 `SPRING_PROFILES_ACTIVE`와 [개인정보 안내](src/main/resources/static/privacy.html)의 보관 장소도 함께 고칩니다.

---

## 15. 📝 변경 기록과 알려진 한계

### 2026년 12월

- 화면을 밤하늘과 달을 주제로 한 **"달빛 서재"** 디자인으로 새로 만들고, 폰에는 아래 고정 메뉴를 넣었습니다. ([#1](https://github.com/kminjae0529/Daily-Fortune/pull/1))
- 보관함과 상담 기록을 본인만 볼 수 있게 나누고, 십신 계산을 바로잡고, 자동 테스트를 넣었습니다. ([#1](https://github.com/kminjae0529/Daily-Fortune/pull/1))
- 연등광장의 창과 버튼을 새 디자인에 맞추고, 소원과 응원이 어긋나던 문제를 고쳤습니다. ([#2](https://github.com/kminjae0529/Daily-Fortune/pull/2))
- 폰의 뒤로 가기, 내 정보 기억하기, 기록 지우기, 개인정보 안내, 공유 그림과 사이트 아이콘을 넣었습니다. ([#4](https://github.com/kminjae0529/Daily-Fortune/pull/4))
- 연등광장의 소원을 DB에 저장하고, 도배와 광고·욕설을 막았습니다. ([#4](https://github.com/kminjae0529/Daily-Fortune/pull/4))
- 첫 화면에서 받는 양을 1,480KB에서 약 210KB로 줄이고(글꼴 제외), 화면 파일을 모두 우리 서버에서 보냅니다. ([#4](https://github.com/kminjae0529/Daily-Fortune/pull/4))
- 쓰지 않기로 한 500원 결제 기능과 안내를 모두 지웠습니다. 풀이는 전부 무료입니다. ([#5](https://github.com/kminjae0529/Daily-Fortune/pull/5))
- 보관함의 일주와 수호동물 이름표가 폰에서 두 줄로 깨져 보이던 문제를 고쳤습니다. ([#6](https://github.com/kminjae0529/Daily-Fortune/pull/6))
- 연등광장을 실제 한국 산사의 겨울밤 모습으로 새로 지었습니다. 단청을 올린 대웅전과 불단, 오색 연등, 걷고 절하는 사람, 젖은 땅과 쌓이는 눈까지 바뀌었습니다. ([#7](https://github.com/kminjae0529/Daily-Fortune/pull/7))
- 사이트를 열어 둔 사이에 새로 배포되면 예전 연등광장이 나오거나 광장이 열리지 않던 문제를 고쳤습니다. 자정을 넘긴 화면의 날짜와 일진도 그날 것으로 바뀝니다. ([#9](https://github.com/kminjae0529/Daily-Fortune/pull/9))
- 타로에 실제 카드 그림 22장을 넣고, 결과를 결론부터 쉬운 말로 읽을 수 있게 새로 썼습니다. 저장한 파일에도 카드 그림이 들어갑니다. ([#9](https://github.com/kminjae0529/Daily-Fortune/pull/9))
- 연등광장에 같은 시간에 들어온 사람들이 서로 보이고, 인사하고, 한 줄씩 이야기할 수 있습니다. ([fc4887e](https://github.com/kminjae0529/Daily-Fortune/commit/fc4887e))
- 광장에 들어온 사람마다 다른 별명과 한복을 주고, 지난 말을 보는 칸을 넣고, 걸음이 끊겨 보이거나 다가가다 막히던 문제를 고쳤습니다. 남의 캐릭터를 움직이거나 그 사람인 척 말할 수 없게 막았습니다. ([#10](https://github.com/kminjae0529/Daily-Fortune/pull/10))
- 데모 영상을 소리가 있는 영상으로 다시 만들었습니다. 연등광장으로 여는 첫 장면과 AI 음성 설명, 직접 만든 배경 음악이 들어 있습니다.

### 알려진 한계

- 공개 데모는 메모리 DB를 쓰므로 서버가 다시 켜지면 저장된 기록과 소원이 사라집니다.
- 광장의 접속자와 대화는 서버 한 대의 메모리에 있습니다. 서버가 다시 켜지면 지난 말이 사라지고, 서버를 여러 대로 늘리면 다른 서버의 사람은 보이지 않습니다.
- 문자 발송은 아직 연결하지 않았습니다.
- 도배를 막는 횟수는 서버 메모리에서 세므로, 서버가 다시 켜지면 처음부터 다시 셉니다.
- 그래픽 가속이 꺼진 브라우저에서는 연등광장이 느리게 움직입니다. 화질을 스스로 낮추지만 끊김이 남습니다.
- 글꼴은 Google Fonts에서, 광장의 날씨는 Open-Meteo에서 받습니다. 받지 못해도 기기의 글꼴과 맑은 날씨로 그대로 쓸 수 있습니다.

운세와 사주 풀이는 전통 명리학 자료를 바탕으로 만든 **재미와 참고용** 콘텐츠입니다.
