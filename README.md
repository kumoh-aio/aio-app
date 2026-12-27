# 아이오(AIO) 앱 — 금오공대 학사 행정 AI

구미 국립금오공과대학교 학생을 위한 학사 행정 인공지능(AI) **아이오**(AIO)의 휴대전화 앱이다. 학사 규정을 물으면 답과 근거 조문을 함께 보여 준다. 졸업 요건, 비교과 추천, 학사일정도 앱에서 본다.

## 바로 쓰기

| 쓰는 기기 | 방법 |
| --- | --- |
| 안드로이드 | [설치 파일 받기](https://github.com/kumoh-aio/aio-app/releases/latest/download/aio-release.apk) ([어떤 버전인지 보기](https://github.com/kumoh-aio/aio-app/releases/latest)). 구글 플레이에는 아직 없어서 파일을 받아 직접 설치한다 |
| 아이폰 | 설치하는 앱은 아직 없다. Safari에서 https://kumoh-campus.onrender.com 을 열고 공유 버튼에서 "홈 화면에 추가"를 누른다 |
| 컴퓨터 | https://kumoh-campus.onrender.com 을 연다 |

- 사진으로 묻기와 공지 지도는 앱에 없다. 위 웹 주소에서 쓴다.
- 졸업 요건에 나오는 학생은 모두 지어낸 시연용 학생이다. 실제 학번과 비밀번호는 넣지 않는다.

## 이름

- **아이오(AIO)** — AI 비서의 이름이다. AI + 금오의 '오', 공대의 I/O, 학사 행정 올인원(All-In-One)을 뜻한다. AI가 말하거나 사용자가 AI를 부르는 자리에는 이 이름을 쓴다.
- **테크모** — AI를 친숙하게 보이게 하는 삼족오 캐릭터다. 그림으로만 등장하고, 앱이나 AI의 이름으로 쓰지 않는다.
- 학교는 이미 "금오AI"라는 다른 서비스를 운영한다. 헷갈리지 않게 그 이름은 쓰지 않는다.

## 서버

앱은 화면만 맡고, 답변·검색·졸업 계산은 기존 웹 서비스의 API를 그대로 부른다.

- 서버 저장소: [namelesspark/kumoh-academic-rag](https://github.com/namelesspark/kumoh-academic-rag)
- 공개 주소: https://kumoh-campus.onrender.com
- 사용할 API와 서버 쪽에 필요한 변경(CORS)은 [아키텍처](docs/ARCHITECTURE.md)에 적었다.

## 개발 방식

- 화면은 의존성 없는 HTML·CSS·JavaScript 모듈로 만든다. 서버 저장소의 `api/app/chat_web`과 같은 방식이라 같은 도구로 검사한다.
- 테스트: 저장소 루트에서 아래 명령으로 19개 파일을 하나씩 적어 돌린다. 와일드카드에 기대지 않는다. 목록은 `.github/workflows/test.yml`과 같고, 검사 파일을 새로 만들면 두 곳에 함께 넣는다. `AIO_REQUIRE_FULL_SHELL=1`을 켜면 화면 모듈이 빠졌을 때 건너뛰지 않고 실패한다(CI 기본값).

  ```sh
  AIO_REQUIRE_FULL_SHELL=1 node --test tests/android-version.test.mjs tests/ios-project.test.mjs tests/release-update.test.mjs tests/send-icon.test.mjs tests/quick-actions.test.mjs tests/handwriting-pad.test.mjs tests/appearance.test.mjs tests/home.test.mjs tests/router.test.mjs tests/api.test.mjs tests/pwa.test.mjs tests/chat-client.test.mjs tests/chat-history.test.mjs tests/chat-view.test.mjs tests/demo-login.test.mjs tests/graduation-view.test.mjs tests/calendar-view.test.mjs tests/calendar-grid.test.mjs tests/selection-indicator.test.mjs
  ```
- 아이콘: PNG는 저장소에 넣지 않는다. 미리보기·배포 전에 `node tools/make-icons.mjs`로 `web/assets/icons/`에 만든다. 테스트는 파일을 쓰지 않고 메모리에서 만든 바이트를 검사한다.
- 로컬 미리보기: `node tools/make-icons.mjs` 다음 `python -m http.server 5173 --directory web` 후 http://127.0.0.1:5173
- 안드로이드·아이폰 포장(Capacitor)과 앱 빌드는 GitHub Actions에서만 `npm`을 쓴다. 로컬 PC에는 안드로이드 SDK나 Xcode가 필요 없다. `android/`와 `ios/` 폴더는 저장소에 두지 않고 빌드할 때마다 만든다.

## PWA 배포(Render 정적 사이트)

설치형 웹앱(PWA, Progressive Web App)은 홈 화면에 추가해 앱처럼 쓰는 웹 페이지다. **아직 배포하지 않았고 정해진 주소도 없다.** 아래는 배포할 때 따를 순서다.

Render 무료 정적 사이트를 쓴다. Render에 저장소 조직 접근 권한이 있어야 한다.

1. Render에서 **New → Static Site**를 고르고 이 저장소의 `main` 브랜치를 연결한다.
2. Build Command: `node tools/make-icons.mjs` (아이콘 PNG를 `web/assets/icons/`에 만든다. `npm`은 쓰지 않는다)
3. Publish Directory: `web`
4. 배포 주소(`https://….onrender.com`)가 나오면 서버 저장소의 CORS 허용 출처에 넣는다. 그 전에는 화면만 열리고 API 호출은 막힌다.
5. 화면 파일을 바꿔 배포할 때는 `web/sw.js`의 `CACHE_NAME` 판 번호를 올린다. 새 서비스 워커가 이전 판 캐시를 지운다. API 응답은 캐시하지 않는다.

## 설치

지금 바로 설치할 수 있는 것은 안드로이드 APK(안드로이드 앱 설치 파일)다. 아래에서 "배포 주소"가 나오는 두 줄은 [PWA 배포](#pwa-배포render-정적-사이트)를 마친 뒤에 쓴다.

- **Android · Chrome**: 배포 주소를 열고 오른쪽 위 ⋮ 메뉴 → "홈 화면에 추가"나 "앱 설치" → "설치".
- **iPhone · Safari**: 배포 주소를 열고 공유 버튼(안 보이면 주소창 옆 ··· 메뉴) → "홈 화면에 추가" → "추가".
- 앱 안에서는 **더보기** 탭에 같은 안내가 있다. 홈 화면 아이콘으로 열면 주소창 없이 `#/home`부터 시작하고, 한 번 연 화면은 오프라인에서도 열린다.
- **안드로이드 APK**: 저장소의 [최신 릴리스](https://github.com/kumoh-aio/aio-app/releases/latest)에서 `aio-release.apk`를 받는다. 로그인 없이 누구나 받을 수 있다. 설치한 앱은 열 때 새 버전이 있는지 확인하고, 있으면 받을지 묻는다. [받기]는 같은 릴리스의 APK 주소를 기본 브라우저로 연다.
- **테스트용 앱에서 넘어갈 때**: Actions 산출물로 받은 테스트용 앱(버전 이름이 `-debug`로 끝남)은 서명 키가 달라 릴리스 APK로 덮어 설치할 수 없다. 테스트용 앱을 지운 뒤 설치한다. 앱을 지우면 기기에 저장된 대화 기록도 지워진다.

## 아이폰에서 쓰기

| 방법 | 필요한 것 | 비용 |
| --- | --- | --- |
| Safari에서 홈 화면에 추가 | 아이폰 | 없음 |
| 시뮬레이터에서 앱 실행 | Mac과 Xcode | 없음 |
| 아이폰에 앱 설치 | Mac과 Xcode, Apple 서명 | 내 아이폰만이면 없음, 다른 사람에게 나눠 주려면 연 99달러 |

### 1. Safari에서 홈 화면에 추가

1. 아이폰 Safari에서 https://kumoh-campus.onrender.com 을 연다. 웹 서비스 화면이고, 이 저장소의 앱 화면은 [PWA 배포](#pwa-배포render-정적-사이트)를 마친 뒤 그 주소로 연다.
2. 공유 버튼(안 보이면 주소창 옆 ··· 메뉴) → "홈 화면에 추가" → "추가".

### 2. 시뮬레이터에서 앱 실행

`.github/workflows/ios.yml`이 화면이나 빌드 설정이 바뀔 때마다 앱을 빌드하고, 이름·번들 ID·아이콘·버전을 확인한 뒤 시뮬레이터에서 띄워 화면을 찍는다. 결과는 Actions 실행 화면의 Artifacts에 있다.

- `aio-ios-screenshot-<실행 번호>` — 시뮬레이터 첫 화면
- `aio-ios-simulator-<실행 번호>` — 시뮬레이터용 앱. Mac에서 압축을 모두 풀고 시뮬레이터를 켠 다음 아래 명령으로 실행한다. 시뮬레이터용이라 실제 아이폰에는 설치되지 않는다.

  ```sh
  xcrun simctl install booted App.app
  xcrun simctl launch booted edu.kumoh.aio
  ```

### 3. 아이폰에 앱 설치

아이폰은 Apple이 서명한 앱만 설치한다. 서명에 쓰는 인증서와 비밀번호는 저장소 소유자가 만들고 저장소에 커밋하지 않는다.

| | 무료 Apple 계정 | Apple Developer Program |
| --- | --- | --- |
| 비용 | 없음 | 연 99달러. 개인이 아닌 학교·공공기관 명의는 조건이 맞으면 [면제를 신청](https://developer.apple.com/help/account/membership/fee-waivers/)할 수 있다 |
| 설치할 수 있는 아이폰 | Mac에 연결한 내 기기 | TestFlight 초대 링크로 다른 사람 기기까지, 심사를 거치면 App Store |
| 쓸 수 있는 기간 | 7일마다 다시 설치 | 가입을 유지하는 동안 새 빌드를 올려 이어 쓴다 |

무료 계정으로 내 아이폰에 설치하는 순서는 다음과 같다.

1. Mac에서 저장소를 받고 Xcode 프로젝트를 만든다.

   ```sh
   npm install
   node tools/make-icons.mjs
   npx cap add ios
   node tools/ios-project.mjs ios/App/App
   npx cap sync ios
   npx cap open ios
   ```

2. Xcode의 **Signing & Capabilities**에서 내 Apple 계정을 Team으로 고른다. 번들 ID가 겹친다고 나오면 뒤에 글자를 붙여 바꾼다.
3. 아이폰을 연결하고 **Run**을 누른다. 아이폰에서 개발자 모드를 켜고, **설정 → 일반 → VPN 및 기기 관리**에서 내 계정을 신뢰하면 열린다.

안드로이드 앱의 새 버전 안내는 APK용이라 아이폰 앱에는 나오지 않는다. 새 빌드는 TestFlight나 App Store가 알린다.

운영 서버는 아이폰 앱의 출처 `capacitor://localhost`를 허용한다. 다른 서버에 붙일 때는 그 서버도 이 출처를 허용해야 한다([아키텍처](docs/ARCHITECTURE.md#서버-쪽에-필요한-변경)).

## 안드로이드 새 버전 내기

릴리스 APK는 `v*` 태그를 올릴 때만 만들어진다. 서명 키 만들기와 태그 올리기는 저장소 소유자가 맡는다.

구글 플레이에는 아직 내지 않았다. 새로 만든 개인 개발자 계정은 테스터 12명이 14일 동안 비공개로 시험해야 정식으로 낼 수 있기 때문이다.

| 빌드 | versionName | versionCode |
| --- | --- | --- |
| `v<주>.<부>.<수>` 태그 (예: `v1.0.0`) | 태그에서 `v`를 뺀 값 (`1.0.0`) | Actions 실행 번호 |
| main 푸시·PR | `0.0.<실행 번호>-debug` | Actions 실행 번호 |

태그는 `^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$` 형식이어야 한다. `v1.2`, `v01.2.3`, `v1.2.3-rc.1`처럼 형식이 다르면 `tools/android-version.mjs`가 빌드 전에 실패시킨다. 이 도구는 Capacitor가 만든 `android/app/build.gradle`의 `defaultConfig` 블록에서 `versionCode <숫자>`와 `versionName "<값>"` 두 줄만 바꾸고, 모양이 다르면 실패한다. 빌드가 끝나면 `aapt2 dump badging`으로 APK에 들어간 두 값을 읽어, 정한 값과 다르면 업로드 전에 실패한다.

1. **서명 키 만들기(처음 한 번)** — JDK의 `keytool`로 만든다. 별칭과 비밀번호는 직접 정한다.

   ```sh
   keytool -genkeypair -v -keystore aio-release.keystore -alias aio -keyalg RSA -keysize 4096 -validity 10000
   ```

   - 키 파일과 비밀번호는 저장소 밖(비밀번호 관리자, 오프라인 백업 두 곳 이상)에 둔다. 저장소에 커밋하지 않는다.
   - 키를 잃으면 이미 설치한 앱 위에 새 버전을 덮어 설치할 수 없다. 사용자가 앱을 지우고 다시 깔아야 하고, 그때 대화 기록이 지워진다.
2. **저장소 Secrets 등록(처음 한 번)** — GitHub 저장소 **Settings → Secrets and variables → Actions → New repository secret**에서 네 개를 넣는다.

   | 이름 | 값 |
   | --- | --- |
   | `ANDROID_KEYSTORE_BASE64` | 키 파일을 base64로 바꾼 한 줄 (`base64 -w0 aio-release.keystore`, macOS는 `base64 -i aio-release.keystore`) |
   | `ANDROID_KEYSTORE_PASSWORD` | 키 저장소 비밀번호 |
   | `ANDROID_KEY_ALIAS` | `keytool`의 `-alias` 값 (위 예시는 `aio`) |
   | `ANDROID_KEY_PASSWORD` | 키 비밀번호 (따로 정하지 않았으면 키 저장소 비밀번호와 같음) |

3. **태그 올리기** — 내보낼 커밋이 main에 병합된 뒤 올린다. 버전은 [최신 릴리스](https://github.com/kumoh-aio/aio-app/releases/latest)보다 높아야 앱이 새 버전으로 안내한다. 아래는 최신이 `v1.1.0`일 때 `v1.2.0`을 내는 예시다.

   ```sh
   git switch main
   git pull
   git tag v1.2.0
   git push origin v1.2.0
   ```

4. **확인** — Actions의 **Android APK** 실행이 끝나면 같은 이름의 릴리스에 `aio-release.apk`와 `SHA256SUMS`가 붙는다. 이전 버전을 설치한 기기에서 앱을 열어 안내 창이 뜨는지 본다.

## 문서

- [디자인 기준](docs/DESIGN.md) — 이름 규칙, 색, 화면 목록, Stitch 시안
- [아키텍처](docs/ARCHITECTURE.md) — 폴더 구조, API, 배포
- [데이터 정책](docs/DATA_POLICY.md) — 저장소에 넣지 않는 것

## 저작권

교내 대회 출품작이다. 당선 주제의 저작재산권은 국립금오공과대학교에 귀속되므로 임의로 오픈소스 라이선스를 붙이지 않는다. 공개 범위는 서버 저장소의 데이터 정책과 같다.
