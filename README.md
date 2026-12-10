# Achievement Planner

> 명지대학교 인터넷프로그래밍 수업 기말 프로젝트

게임과 도전과제를 관리하는 웹서비스입니다.
게임별로 도전과제를 등록해 진행 상황을 기록하고, Steam 계정을 연동해 보유 게임과 도전과제를 불러올 수 있습니다.

## 주요 기능

- 회원가입, 로그인, 로그아웃 (세션 기반)
- 게임 CRUD (공개/비공개 설정)
- 도전과제 CRUD (난이도, 진행 상태, 목표 날짜)
- Steam 연동: SteamID64나 커스텀 URL로 보유 게임과 도전과제 불러오기
- 검색, 정렬
- 마이페이지 통계: 전체 달성률, 장르별 달성률
- 다른 사용자의 공개 게임 둘러보기
- 반응형 CSS

## 기술 스택

- Node.js, Express 5
- EJS (서버 사이드 렌더링)
- lowdb (JSON 파일 DB)
- express-session, dotenv, morgan
- Steam Web API

## 실행 방법

Node.js 18 이상이 필요합니다.

```bash
npm install
cp .env.example .env    # Windows: copy .env.example .env
npm start
```

브라우저에서 http://localhost:3000 에 접속합니다.
데이터는 처음 실행할 때 생기는 `db.json`에 저장됩니다.

### 환경 변수 (`.env`)

| 이름 | 설명 |
|---|---|
| `SESSION_SECRET` | 세션 암호화용 임의의 긴 문자열 |
| `PORT` | 서버 포트 (기본 3000) |
| `STEAM_API_KEY` | Steam Web API 키 (https://steamcommunity.com/dev/apikey 에서 발급) |

Steam 연동은 API 키가 있어야 동작하고, 불러올 Steam 프로필의 게임 정보가 공개 상태여야 합니다.
Steam 기능을 빼면 키 없이도 나머지 기능은 모두 쓸 수 있습니다.

## 폴더 구조

```
achievement-planner/
├── app.js            # 서버 진입점, 미들웨어, 마이페이지 통계
├── db.js             # lowdb 초기화
├── routes/
│   ├── auth.js       # 회원가입, 로그인, 로그아웃
│   ├── games.js      # 게임 CRUD, 검색, 정렬
│   ├── achievements.js
│   ├── users.js      # 사용자 목록, 공개 게임 보기
│   └── steam.js      # Steam Web API 연동
├── views/            # EJS 템플릿
└── public/           # CSS, 클라이언트 JS
```
