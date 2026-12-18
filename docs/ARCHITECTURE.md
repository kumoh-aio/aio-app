# 아키텍처

## 구성

```
aio-app/
├─ web/                 # PWA 화면(정적 파일)
│  ├─ index.html
│  ├─ manifest.webmanifest
│  ├─ sw.js             # 서비스 워커: 화면 파일만 캐시, API 응답은 캐시하지 않음
│  └─ assets/           # app.js, app.css, 아이콘, 테크모 그림
├─ tests/               # node --test 로 실행하는 화면 테스트
├─ capacitor.config.json
├─ .github/workflows/   # 테스트, APK 빌드, 아이폰 시뮬레이터 빌드
└─ docs/
```

- 앱은 서버 주소 하나(`API_BASE`, 기본 `https://kumoh-campus.onrender.com`)만 알고 모든 데이터를 API로 받는다.
- 화면 파일은 외부 스크립트·글꼴을 불러오지 않는다. 보안 정책(Content-Security-Policy)은 `default-src 'self'`에 API 주소만 `connect-src`로 더한다.

## 사용할 서버 API

경로 앞에 `/api/v1`이 붙는다. 자세한 형식은 서버 저장소의 `api/docs/API_SPEC.md`가 기준이다.

| 기능 | API |
| --- | --- |
| 아이오 채팅(스트림) | `POST /chat/stream` — 이벤트 meta / thinking / answer / notice / done / error. 본문에 `mode`(fast·deep), `lang`(ko·en·zh) |
| 채팅(한 번에) | `POST /chat` — 스트림이 안 될 때 대체 |
| 서버 상태 | `GET /health` |
| 시연 계정 | `GET /demo-students`, `POST /demo-login` — 실제 학번·비밀번호는 받지 않는다 |
| 졸업 요건 진단 | `GET /graduation-demo` |
| 학사일정 | `GET /academic-calendar/{year}/{term}` |
| 캠퍼스 안내 | `GET /campus-guide` |
| 사진 속 안내문 | `POST /photo-question`, `POST /poster-lookup` |
| 손글씨 인식 | `POST /handwriting` — multipart `image`(PNG, 2,000,000바이트 이하), 선택 `lang`(ko·en·zh). 성공 200 `{"text": "..."}` |

## 손글씨 입력 계약

| 층 | 계약 |
| --- | --- |
| API | `createApi().handwriting({ image, lang, signal })` → `Promise<string>`. `FormData`에 `image`(파일 이름 `handwriting.png`)와 `lang`(ko·en·zh일 때만)을 담고 `Content-Type`은 지정하지 않는다. `credentials: "omit"`, `cache: "no-store"`, 자동 재시도 없음, 제한 시간 90초와 호출자 `signal`을 함께 따른다 |
| 사전 거부 | 2,000,000바이트를 넘으면 413, PNG 구조가 아니면 415 오류로 요청 없이 거부한다. 구조 검사(`isPngStructure`)는 MIME 형식 `image/png`과 서명 8바이트를 보고, 청크마다 길이·영문자 형식(셋째 글자 대문자)·CRC-32를 확인한다. 첫 청크는 IHDR 한 번(가로·세로 1~2^31-1, 색 형식에 맞는 비트 깊이, 압축 0, 필터 0, 인터레이스 0·1)이다. PLTE는 IDAT 앞에 한 번까지 두고 길이는 3의 배수 3~768이며, 색 형식 3은 필수이고 0·4는 금지다. IDAT는 이어서 나오고 합친 데이터가 사전 없는 zlib deflate 머리로 시작해야 한다. 모르는 필수 청크도 거부하고, IEND(길이 0)는 파일 끝과 정확히 맞아야 한다. 픽셀 압축 해제는 서버가 맡는다 |
| 실패 | HTTP 오류는 `error.status`에 상태 코드만 담고 서버 본문 문구는 쓰지 않는다. 200인데 문자열 `text`가 없거나 공백뿐이면 422로 다룬다. 중단은 `AbortError`, 제한 시간은 `TimeoutError`, 네트워크 오류는 `TypeError`이며 `status`가 없다 |
| 화면 문구 | 400·413·415 크기·형식, 422 읽을 글씨 없음, 503 사용 불가, 나머지는 일반 오류 |
| 패드 | `createHandwritingPad({ doc, recognize })` → `open({ trigger, lang, onInsert })`, `close()`. `recognize({ image, lang, signal })`는 위 API를 감싼다 |
| 채팅 | `mountChat({ ..., handwriting })`. 패드가 있으면 입력창과 보내기 사이에 펜 버튼(`chat-pen`, 이름 `손글씨로 입력`, `aria-haspopup="dialog"`)을 그리고, 없으면 그리지 않는다. 누른 순간의 선택 범위를 기억해 `onInsert(text)`에서 `setRangeText(text, start, end, "end")`로 넣고 `input` 이벤트를 보낸 뒤 입력창에 포커스를 둔다. 전송은 하지 않는다 |
| 입력창 | `textarea`에 덮개·포인터 처리기·`touch-action`을 더하지 않는다. iPad Scribble 같은 기기 손글씨 입력이 그대로 동작해야 한다 |
| 저장 | 패드의 그림과 인식 결과는 storage·캐시에 두지 않는다. 사용자가 보낸 질문은 타이핑한 질문과 같은 기록 규칙을 따른다 |

## 서버 쪽에 필요한 변경

서버는 적어 둔 출처에서 온 요청만 받는다(CORS). 허용 메서드는 GET·POST, 헤더는 `Content-Type`이고 쿠키를 쓰지 않으므로 자격 증명 허용은 끈다.

| 출처 | 쓰는 곳 | 서버 상태 |
| --- | --- | --- |
| `https://localhost` | 안드로이드 앱 | 허용 |
| `http://127.0.0.1:5173` | 로컬 미리보기 | 허용 |
| `capacitor://localhost` | 아이폰 앱 | 허용(2026-12-19부터, 서버 저장소 PR 284). 서버 저장소 `api/app/main.py`의 기본 출처 `DEFAULT_CORS_ORIGINS`에 들어 있고, 출처 검사 `_check_origin`이 `capacitor://`로 시작하는 출처를 받는다 |
| PWA 배포 주소 | 설치형 웹앱 | 주소가 정해지면 서버 환경 변수 `CORS_ALLOW_ORIGINS`에 위 세 기본 출처와 함께 적는다. 이 값을 넣으면 서버는 기본 출처 대신 적은 출처만 받는다 |

아이폰 웹뷰는 `https` 주소를 앱 안 파일에 쓸 수 없어 출처를 `https://localhost`로 맞출 수 없다.

## 아이폰 앱에서 다른 점

브라우저·설치형 웹앱·안드로이드 앱의 동작은 그대로 두고, `Capacitor.getPlatform()`이 `ios`일 때만 바꾼다.

| 항목 | 아이폰 앱 |
| --- | --- |
| 상태 막대 | 앱에서 고른 색 모드에 맞춰 시각·배터리 글자색을 바꾼다(`SystemBars.setStyle`). 시스템을 고르면 시스템 설정을 따른다 |
| 키보드 | 웹뷰 높이를 키보드 위까지로 줄이고(`@capacitor/keyboard`), 떠 있는 동안 아래 탭을 숨기고 쓰고 있는 입력창을 보이는 자리로 옮긴다(`ios-keyboard.mjs`). 가로 화면에서는 머리말도 함께 밀려 올라간다. 이 플러그인은 `android.includePlugins`로 안드로이드 앱에서 뺀다 |
| 설치 안내 | 이미 설치한 앱이므로 더보기의 홈 화면 설치 안내를 숨긴다 |
| 새 버전 안내 | 나오지 않는다. GitHub 릴리스도 부르지 않는다 |
| 뒤로 가기 | 아이폰에는 뒤로 가기 단추가 없다. `disableBackButtonHandler`와 손글씨 패드의 뒤로 가기 처리는 안드로이드에서만 쓴다 |
| 서비스 워커 | 웹뷰가 지원하지 않아 등록하지 않는다. 화면 파일은 앱 안에 있어 인터넷 없이도 열린다 |
| 사진 권한 | 앱에 사진을 고르거나 찍는 화면이 없어 `Info.plist`에 권한 문구를 두지 않는다. 사진 질문을 넣을 때 `NSCameraUsageDescription`을 함께 더한다 |
| 시스템 메뉴 언어 | 화면 글에 맞춰 한국어로 고정한다(`CFBundleDevelopmentRegion`) |

## 배포

| 대상 | 방법 |
| --- | --- |
| PWA | 빌드 명령 `node tools/make-icons.mjs`로 아이콘을 만든 뒤 `web/`을 정적 사이트로 올린다. 비공개 저장소라 무료 GitHub Pages는 쓸 수 없으므로 Render 무료 정적 사이트를 쓴다(Render에 kumoh-aio 조직 접근 허용 필요) |
| 안드로이드 APK | GitHub Actions에서 `node tools/make-icons.mjs`로 아이콘을 만들고 Capacitor로 `web/`을 감싸 Gradle로 빌드하고, 결과 APK를 실행 결과물(artifact)과 릴리스에 올린다. 서명 키는 저장소 비밀값(secrets)에만 둔다 |
| 아이폰 시뮬레이터 앱 | GitHub Actions의 macOS 러너에서 `cap add ios`로 Xcode 프로젝트를 만들고, `tools/ios-project.mjs`로 아이콘·시작 화면·언어를 넣어 서명 없이 빌드한다. 앱과 첫 화면 캡처를 실행 결과물(artifact)에 올린다 |

## 개발 흐름

로컬 대시보드(Codex × Claude Code)가 이 저장소의 이슈를 만들고 두 봇(`kumoh-codex-bot`, `kumoh-claude-bot`)이 PR을 올린다. 검사 명령은 `node --test tests/home.test.mjs tests/router.test.mjs tests/api.test.mjs tests/pwa.test.mjs tests/chat-client.test.mjs tests/chat-history.test.mjs tests/chat-view.test.mjs tests/demo-login.test.mjs tests/graduation-view.test.mjs tests/calendar-view.test.mjs tests/appearance.test.mjs tests/handwriting-pad.test.mjs`다. 테스트 파일은 와일드카드 없이 하나씩 적는다.
