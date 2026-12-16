import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import vm from "node:vm";
import { inflateSync } from "node:zlib";
import { ICON_SIZES, iconPng } from "../tools/make-icons.mjs";
import { createSelectionIndicator } from "../web/assets/selection-indicator.mjs";
import { createRouter } from "../web/assets/router.mjs";
import { mountIosKeyboard } from "../web/assets/ios-keyboard.mjs";
const webRoot = new URL("../web/", import.meta.url);
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const generatedIcons = new Map([
  ["assets/icons/icon-192.png", 192], ["assets/icons/icon-512.png", 512],
]);
const files = ["./", "index.html", "manifest.webmanifest", "assets/app.css", "assets/app.js",
  "assets/home.mjs", "assets/router.mjs", "assets/config.mjs", "assets/api.mjs",
  "assets/chat-view.mjs", "assets/chat-client.mjs", "assets/chat-history.mjs",
  "assets/demo-login.mjs", "assets/graduation-view.mjs", "assets/calendar-view.mjs",
  "assets/calendar-grid.mjs", "assets/appearance.mjs",
  "assets/handwriting-pad.mjs", "assets/handwriting-geometry.mjs",
  "assets/quick-actions.mjs", "assets/selection-indicator.mjs", "assets/send-icon.mjs",
  "assets/release-update.mjs",
  ...generatedIcons.keys()];
const requireFullShell = process.env.AIO_REQUIRE_FULL_SHELL === "1";
const screenFiles = ["index.html", "assets/app.css", "assets/app.js", "assets/home.mjs", "assets/router.mjs",
  "assets/chat-view.mjs"];
const requireScreen = requireFullShell || screenFiles.some((file) => existsSync(new URL(file, webRoot)));
// 작업 A(다른 브랜치)가 만드는 모듈. 이 체크아웃에 없을 때만 건너뛴다(AIO_REQUIRE_FULL_SHELL=1이면 필수).
const taskAFiles = ["assets/chat-client.mjs", "assets/chat-history.mjs", "assets/calendar-grid.mjs"];
// 작업 B의 진단 화면과 일정 모듈은 통합 브랜치에서 함께 검사한다.
const taskBFiles = ["assets/graduation-view.mjs", "assets/calendar-view.mjs"];

// 셸 캐시 판을 올릴 때는 이 숫자만 바꾼다. 기대 목록은 모두 여기서 만든다.
const SHELL_VERSION = 37;
const shellCache = (version) => `aio-shell-v${version}`;
const CURRENT_SHELL = shellCache(SHELL_VERSION);
const OLD_SHELLS = Array.from({ length: SHELL_VERSION }, (_, version) => shellCache(version));
// 지우면 안 되는 이름: 현재 판, 더 높은 판, 0을 앞에 붙인 다른 표기, 관계없는 캐시
const KEPT_CACHES = [CURRENT_SHELL, shellCache(SHELL_VERSION + 1), "aio-shell-v017", "unrelated"];

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) * 0xedb88320);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunks(png) {
  const chunks = [];
  for (let offset = 8; offset < png.length;) {
    const length = png.readUInt32BE(offset);
    const type = png.toString("ascii", offset + 4, offset + 8);
    const data = png.subarray(offset + 8, offset + 8 + length);
    const crc = png.readUInt32BE(offset + 8 + length);
    assert.equal(crc, crc32(png.subarray(offset + 4, offset + 8 + length)), `${type} CRC mismatch`);
    chunks.push({ type, data });
    offset += 12 + length;
  }
  return chunks;
}

function assertFile(file) {
  assert.ok(statSync(file, { throwIfNoEntry: false })?.isFile(), `Missing cache file: ${file.pathname}`);
}

function worker(scope = "https://example.invalid/app/", fetchResponse = () => "network") {
  const events = {};
  const calls = { opened: [], deleted: [], added: [], fetched: [], claimed: 0 };
  const cache = { addAll: async (urls) => calls.added.push(...urls), match: async () => "cached" };
  vm.runInNewContext(read("web/sw.js").toString(), {
    URL,
    self: { registration: { scope }, addEventListener: (name, handler) => { events[name] = handler; },
      clients: { claim: async () => { calls.claimed += 1; } } },
    caches: { open: async (name) => { calls.opened.push(name); return cache; },
      keys: async () => [...OLD_SHELLS, ...KEPT_CACHES],
      delete: async (name) => calls.deleted.push(name) },
    fetch: async (request, options) => {
      calls.fetched.push({ request, cache: options?.cache });
      return fetchResponse(request);
    },
  });
  return { events, calls, cache };
}

test("manifest and real PNG icon dimensions match", () => {
  assert.deepEqual(ICON_SIZES, [192, 512]);
  const manifest = JSON.parse(read("web/manifest.webmanifest"));
  assert.equal(manifest.name, "아이오 · 금오공대 학사 행정");
  assert.equal(manifest.short_name, "아이오");
  assert.equal(manifest.start_url, "./#/home");
  // 음각양각 기본 배경(라이트 B)과 같은 색으로 스플래시와 주소 표시줄을 맞춘다.
  assert.equal(manifest.theme_color, "#EEF1F6");
  assert.equal(manifest.background_color, "#EEF1F6");
  assert.deepEqual(manifest.icons.map((icon) => icon.sizes), ["192x192", "512x512"]);
  for (const icon of manifest.icons) {
    const size = Number(icon.sizes.split("x")[0]);
    assert.equal(generatedIcons.get(icon.src), size);
    const png = iconPng(size);
    assert.ok(Buffer.isBuffer(png));
    assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(png.toString("ascii", 12, 16), "IHDR");
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
    const chunks = pngChunks(png); // Verifies every chunk CRC.
    assert.equal(chunks[0].type, "IHDR");
    assert.equal(chunks.at(-1).type, "IEND");
    const idat = Buffer.concat(chunks.filter((entry) => entry.type === "IDAT").map((entry) => entry.data));
    assert.equal(inflateSync(idat).length, size * (size * 3 + 1));
  }
});

for (const scope of ["https://example.invalid/app/", "https://localhost/"]) {
  test(`install caches only fixed scope-relative shell at ${scope}`, async () => {
    const { events, calls } = worker(scope);
    let pending;
    events.install({ waitUntil: (promise) => { pending = promise; } });
    await pending;
    assert.deepEqual(calls.added, files.map((file) => new URL(file, scope).href));
  });
}

test("precache files exist or are generated icons", async () => {
  const scope = "https://example.invalid/";
  const { events, calls } = worker(scope);
  let pending;
  events.install({ waitUntil: (promise) => { pending = promise; } });
  await pending;
  for (const url of calls.added) {
    const file = url.slice(scope.length);
    if (generatedIcons.has(file)) continue; // PNG dimensions are checked in the generator test.
    const path = file || "index.html"; // The scope root is served by index.html.
    if (!requireScreen && screenFiles.includes(path)) continue;
    const target = new URL(path, webRoot);
    if (!requireFullShell && taskAFiles.includes(path) && !existsSync(target)) continue;
    if (!requireFullShell && taskBFiles.includes(path) && !existsSync(target)) continue;
    assertFile(target);
  }
});

test(`activate removes only v0 through v${SHELL_VERSION - 1} app caches and preserves v${SHELL_VERSION}, newer v${SHELL_VERSION + 1}, v017 and unrelated caches`, async () => {
  assert.equal(OLD_SHELLS.length, SHELL_VERSION);
  assert.equal(OLD_SHELLS[0], "aio-shell-v0");
  assert.equal(OLD_SHELLS.at(-1), shellCache(SHELL_VERSION - 1));
  const { events, calls } = worker();
  let pending;
  events.install({ waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.deepEqual(calls.opened, [CURRENT_SHELL]);
  assert.ok(calls.added.includes("https://example.invalid/app/assets/send-icon.mjs"), "send icon module is cached");
  assert.ok(calls.added.includes("https://example.invalid/app/assets/release-update.mjs"), "release update module is cached");
  events.activate({ waitUntil: (promise) => { pending = promise; } });
  await pending;
  assert.deepEqual(calls.deleted, OLD_SHELLS);
  for (const kept of KEPT_CACHES) {
    assert.ok(!calls.deleted.includes(kept), `${kept} is preserved`);
  }
  assert.equal(calls.claimed, 1);
});

// 브라우저가 그리지 않는 HTML 주석과 <template> 내용은 검사 전에 걷어 낸다.
const stripInert = (html) => html.replace(/<!--[\s\S]*?-->/g, "").replace(/<template\b[\s\S]*?<\/template\s*>/gi, "");

// 여는 태그에서 속성 값을 읽는다. 큰따옴표·작은따옴표·따옴표 없는 값을 모두 받는다.
function attr(openTag, name) {
  const match = openTag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\`]+))`, "i"));
  return match ? match[1] ?? match[2] ?? match[3] : undefined;
}

// class 속성의 토큰을 모두 가진 여는 태그를 문서 순서대로 찾는다. 토큰 순서와 다른 토큰은 따지지 않는다.
function openTags(html, classes) {
  return [...html.matchAll(/<([a-z][a-z0-9-]*)\b[^>]*>/gi)].flatMap((match) => {
    const tokens = (attr(match[0], "class") ?? "").split(/\s+/);
    return classes.every((name) => tokens.includes(name))
      ? [{ tag: match[1].toLowerCase(), index: match.index, text: match[0] }] : [];
  });
}

// start 위치의 여는 태그부터 짝이 맞는 닫는 태그까지 잘라 낸다.
// 같은 이름의 안쪽 태그는 깊이를 세어 건너뛴다. 짝을 못 찾으면 빈 문자열이다.
function tagBlock(html, start, tag) {
  if (start < 0) return "";
  const close = `</${tag}>`;
  const tags = new RegExp(`<${tag}\\b[^>]*>|</${tag}>`, "g");
  tags.lastIndex = start;
  let depth = 0;
  for (let match; (match = tags.exec(html));) {
    depth += match[0] === close ? -1 : 1;
    if (depth === 0) return html.slice(start, tags.lastIndex);
  }
  return "";
}

const MORE_VIEW = /<section[^>]*data-view="more"/;
const moreView = (html) => {
  const markup = stripInert(html);
  return tagBlock(markup, markup.search(MORE_VIEW), "section");
};

test("more view and card blocks stop at their own closing tags and skip inert markup", () => {
  const card = '<div class="card appearance-card"><fieldset class="appearance-group"><div>a</div></fieldset></div>'
    + '<fieldset class="appearance-group"></fieldset>';
  assert.equal(tagBlock(card, 0, "div").split("<fieldset").length, 2,
    "a group moved after the card's closing div is outside the block");
  const page = '<main><section class="view" data-view="more"><section class="home-section">설정</section></section>'
    + '<section class="card install-card" data-install="android"></section></main>';
  const view = moreView(page);
  assert.ok(view.includes("설정"), "nested section stays inside");
  assert.doesNotMatch(view, /install-card/, "a card moved after the more view's closing section is outside the block");
  assert.equal(tagBlock(page, page.search(/<div class="missing">/), "div"), "");
  const commented = '<section data-view="more"><!-- <section class="card install-card"></section> --></section>';
  assert.deepEqual(openTags(moreView(commented), ["install-card"]), [], "a commented-out card is not counted");
  const extra = '<div class="extra card appearance-card"></div><div class="card appearance-card"></div><div class="card"></div>';
  assert.equal(openTags(extra, ["card", "appearance-card"]).length, 2, "class tokens are counted regardless of other tokens");
  const quoted = "<div class='extra card appearance-card'>가상 설정</div><div class=appearance-card data-class=card></div>"
    + '<div class="card appearance-card"></div>';
  assert.equal(openTags(quoted, ["card", "appearance-card"]).length, 2, "single-quoted class is counted and data-class is ignored");
  assert.equal(attr("<section data-install='ios'>", "data-install"), "ios");
  const templated = '<section data-view="more"><template><div class="card appearance-card">'
    + '<fieldset class="appearance-group"></fieldset></div></template></section>';
  assert.deepEqual(openTags(moreView(templated), ["appearance-card"]), [], "a card inside <template> is not counted");
  assert.deepEqual(openTags(moreView(templated), ["appearance-group"]), [], "a group inside <template> is not counted");
});

test("more view replaces the empty card with static Android Chrome and iOS Safari install guides", () => {
  const html = read("web/index.html").toString();
  // 주석과 <template> 내용을 걷어 낸 마크업에서 더보기 뷰의 짝이 맞는 </section>까지만 본다.
  // 뷰 밖으로 옮기거나 주석·template으로 감싼 카드는 잡히지 않는다.
  const view = moreView(html);
  assert.ok(view, "more view exists and closes");
  // 아래 검사는 정규식으로 태그를 읽는다. 그 전제(주석·template·작은따옴표 없음, 태그 안 큰따옴표 짝)를
  // 실제 더보기 마크업에서 먼저 확인해, 전제를 벗어나는 마크업은 파서를 흉내 내지 않고 바로 실패시킨다.
  const rawView = tagBlock(html, html.search(MORE_VIEW), "section");
  assert.doesNotMatch(rawView, /<!--|<template\b|'/, "more view uses no comments, templates or single quotes");
  for (const [tag] of rawView.matchAll(/<[^>]*>/g)) assert.equal(tag.split('"').length % 2, 1, `balanced quotes in ${tag}`);
  assert.doesNotMatch(view, /empty-state|들어갈 예정/);
  assert.match(view, /홈 화면에 아이오 설치하기/);
  // 설계 문서 더보기 행의 구분(카드 경계·볼록, 옵션 경계·오목)은 이 클래스 구성을 전제로 한다.
  // 개수는 class 토큰으로 센다. 다른 토큰이 붙은 같은 카드도 하나로 친다.
  const installCards = openTags(view, ["install-card"]);
  assert.deepEqual(installCards.map((card) => attr(card.text, "data-install")), ["android", "ios"], "two install cards");
  for (const [index, heading] of ["Android · Chrome", "iPhone · Safari"].entries()) {
    const { tag, text, index: start } = installCards[index];
    assert.equal(tag, "section");
    assert.ok(openTags(text, ["card", "install-card"]).length, `${heading} card uses the shared card style`);
    const card = tagBlock(view, start, "section");
    assert.ok(card.includes(heading), `${heading} heading`);
    assert.match(card, /<ol class="install-steps">/);
    assert.match(card, /홈 화면에 추가/);
  }
  const settingsCards = openTags(view, ["card", "appearance-card"]);
  assert.equal(settingsCards.length, 1, "one appearance card");
  assert.equal(settingsCards[0].tag, "div");
  const settings = tagBlock(view, settingsCards[0].index, "div");
  assert.ok(settings, "appearance card closes");
  assert.deepEqual(openTags(settings, ["appearance-group"]).map((group) => group.tag), ["fieldset", "fieldset"], "two groups in the appearance card");
  const groups = [...settings.matchAll(/<fieldset class="appearance-group">\s*<legend>([^<]+)<\/legend>/g)].map((match) => match[1]);
  assert.deepEqual(groups, ["색 모드", "입체 효과"], "color and effect groups inside the appearance card");
  assert.equal(settings.split("<fieldset").length, 3, "no other fieldset in the appearance card");
  // 정적 안내만 둔다. APK 내려받기, 설치 이벤트 버튼, 외부 링크를 넣지 않는다.
  assert.doesNotMatch(view, /\.apk|APK|<a\s|<button|<script|href=/i);
});

test("install guide styles reuse theme variables without new colors", () => {
  const css = read("web/assets/app.css").toString();
  // 설치 안내 규칙만 본다. `.more {`부터 `.install-steps` 블록 끝까지로 잘라
  // 그 뒤의 음각양각·달력 규칙이 바뀌어도 이 검사에 영향이 없게 한다.
  const block = css.match(/\.more \{[\s\S]*?\.install-steps \{[^}]*\}/)?.[0] ?? "";
  assert.ok(block, "install guide block exists after .more");
  assert.match(block, /\.install-card \{/);
  assert.doesNotMatch(block, /html\[data-theme|\.calendar-/, "block stops at the install guide");
  // 장식 띠(border-left)가 없어졌는지는 appearance.test.mjs가 확인한다.
  assert.match(block, /\.install-lead,\s*\.install-note \{[^}]*color: var\(--color-text-muted\)/);
  assert.doesNotMatch(block, /#[0-9a-f]{3,6}\b/i, "colors come from :root variables");
});

test("API, foreign origin, POST and unlisted URLs never touch caches or respondWith", () => {
  const { events, calls } = worker();
  for (const [url, method] of [
    ["https://example.invalid/api/v1/health", "GET"],
    ["https://example.invalid/app/api/v1/health", "GET"],
    ["https://kumoh-campus.onrender.com/api/v1/health", "GET"],
    ["https://example.invalid/app/api/v1/demo-students", "GET"],
    ["https://example.invalid/app/api/v1/demo-login", "POST"],
    ["https://example.invalid/app/api/v1/handwriting", "POST"],
    ["https://kumoh-campus.onrender.com/api/v1/handwriting", "POST"],
    ["https://example.invalid/app/api/v1/graduation-demo?student_id=demo-d02", "GET"],
    ["https://kumoh-campus.onrender.com/api/v1/demo-students", "GET"],
    ["https://kumoh-campus.onrender.com/api/v1/demo-login", "POST"],
    ["https://kumoh-campus.onrender.com/api/v1/graduation-demo?student_id=demo-d02", "GET"],
    ["https://example.invalid/app/api/v1/academic-calendar/2027/1", "GET"],
    ["https://kumoh-campus.onrender.com/api/v1/academic-calendar/2027/1", "GET"],
    ["https://elsewhere.invalid/app/index.html", "GET"],
    ["https://example.invalid/app/index.html", "POST"],
    ["https://example.invalid/app/unknown.html", "GET"],
    ["https://example.invalid/app/index.html?query=1", "GET"],
  ]) {
    events.fetch({ request: { url, method }, respondWith: () => assert.fail("intercepted") });
  }
  assert.deepEqual(calls.opened, []);
  assert.deepEqual(calls.fetched, []);
});

test("Android packages the pinned App plugin with its license and preserves default back handling", () => {
  const packages = JSON.parse(read("package.json"));
  const config = JSON.parse(read("capacitor.config.json"));
  const workflow = read(".github/workflows/android.yml").toString();
  assert.equal(packages.dependencies["@capacitor/app"], "8.1.2");
  assert.equal(config.plugins.App.disableBackButtonHandler, true);
  assert.match(workflow, /cp node_modules\/@capacitor\/app\/LICENSE android\/app\/src\/main\/assets\/licenses\/Capacitor-App-MIT\.txt/);
});

function fetchShell(events, request) {
  let pending;
  events.fetch({ request, respondWith: (promise) => { pending = promise; } });
  return pending;
}

test("listed CSS GET refreshes the old shell entry for the next offline load", async () => {
  const freshCss = new Response(".tab-bar::before { content: ''; }");
  const staleCss = new Response(".tab-bar { display: grid; }");
  const request = { url: "https://example.invalid/app/assets/app.css", method: "GET" };
  const entries = new Map([[request.url, staleCss]]);
  let online = true;
  const { events, calls, cache } = worker(undefined, () => {
    if (!online) throw new TypeError("offline");
    return freshCss;
  });
  cache.match = async (key) => entries.get(key.url);
  cache.put = async (key, response) => {
    assert.notEqual(response, freshCss);
    entries.set(key.url, response);
  };

  assert.equal(await fetchShell(events, request), freshCss);
  assert.equal(await freshCss.text(), ".tab-bar::before { content: ''; }");
  assert.deepEqual(calls.fetched, [{ request, cache: "no-cache" }]);

  online = false;
  const offlineCss = await fetchShell(events, request);
  assert.equal(await offlineCss.text(), ".tab-bar::before { content: ''; }");
  assert.deepEqual(calls.opened, [CURRENT_SHELL, CURRENT_SHELL]);
});

test("a shell cache write failure still returns the online response", async () => {
  const fresh = new Response("updated");
  const { events, calls, cache } = worker(undefined, () => fresh);
  cache.put = async () => { throw new Error("cache quota exceeded"); };
  cache.match = async () => assert.fail("a successful fetch needs no fallback");
  const request = { url: "https://example.invalid/app/index.html", method: "GET" };
  assert.equal(await fetchShell(events, request), fresh);
  assert.deepEqual(calls.opened, [CURRENT_SHELL]);
});

test("listed GET falls back to the shell cache only when fetch rejects", async () => {
  const offline = new TypeError("offline");
  const { events, calls, cache } = worker(undefined, () => { throw offline; });
  const request = { url: "https://example.invalid/app/index.html", method: "GET" };
  cache.match = async (key) => {
    assert.equal(key, request);
    assert.equal(calls.fetched.length, 1);
    return "cached";
  };
  assert.equal(await fetchShell(events, request), "cached");
  assert.deepEqual(calls.opened, [CURRENT_SHELL]);

  cache.match = async () => undefined;
  await assert.rejects(fetchShell(events, request), (error) => error === offline);
  assert.equal(calls.fetched.length, 2);
});

test("online HTTP errors do not fall back to a stale shell file", async () => {
  const unavailable = new Response(null, { status: 503 });
  const { events, calls } = worker(undefined, () => unavailable);
  const request = { url: "https://example.invalid/app/index.html", method: "GET" };
  assert.equal(await fetchShell(events, request), unavailable);
  assert.deepEqual(calls.opened, []);
});

// app.js의 import 줄을 걷어 내고 모듈 함수를 스텁으로 넣어 부팅한다. 네트워크와 저장소는 쓰지 않는다.
// 전송 아이콘 모듈은 부팅을 막지 않는 동적 import다. 가짜 로더(Promise)로 바꿔 끼워 대기·성공·실패를 정한다.
const SEND_ICON_IMPORT = 'import("./send-icon.mjs")';
const RELEASE_UPDATE_IMPORT = 'import("./release-update.mjs")';
const IOS_KEYBOARD_IMPORT = 'import("./ios-keyboard.mjs")';
function bootApp(startRoute, storage = null, { tabBar = null, tabs = [], loadSendIcon = null, loadReleaseUpdate = async () => null, loadIosKeyboard = async () => null, capacitor, installGuide = null } = {}) {
  const calls = { refresh: 0, calendarRefresh: 0, moves: [], students: 0, login: [], diagnosis: [], handwritingClose: 0, quickActionsClose: 0 };
  const roots = new Map();
  const doc = {
    getElementById(id) {
      if (!roots.has(id)) roots.set(id, {
        id, attributes: new Map(),
        setAttribute(name, value) { this.attributes.set(name, value); },
        focus() { calls.focused = this; },
      });
      return roots.get(id);
    },
    querySelectorAll: (selector) => selector === "[data-tab]" ? tabs : [],
    querySelector: (selector) => ({ ".tab-bar": tabBar, "[data-install-guide]": installGuide })[selector] ?? null,
  };
  const options = {};
  const diagnosis = { show() {}, clear() {} };
  const fetchStub = async () => assert.fail("unexpected network request");
  const source = read("web/assets/app.js").toString();
  assert.equal(source.split(SEND_ICON_IMPORT).length, 2, "send-icon.mjs dynamic import appears once");
  assert.equal(source.split(RELEASE_UPDATE_IMPORT).length, 2, "release-update.mjs dynamic import appears once");
  assert.doesNotMatch(source, /^import\s+[^;]*["']\.\/release-update\.mjs["']/m);
  assert.equal(source.split(IOS_KEYBOARD_IMPORT).length, 2, "ios-keyboard.mjs dynamic import appears once");
  const bootSource = source.replace(/^import .*;\r?\n/gm, "")
    .replace(SEND_ICON_IMPORT, "loadSendIconModule()")
    .replace(RELEASE_UPDATE_IMPORT, "loadReleaseUpdate()")
    .replace(IOS_KEYBOARD_IMPORT, "loadIosKeyboard()");
  vm.runInNewContext(bootSource, {
    loadReleaseUpdate,
    loadIosKeyboard,
    Capacitor: capacitor,
    loadSendIconModule: loadSendIcon ?? (async () => ({
      mountSendIcon(button, opts) {
        calls.sendIcon = { button, opts };
        return { setStopping() {} };
      },
    })),
    API_BASE: "https://example.invalid",
    fetch: fetchStub,
    document: doc,
    window: tabBar?.ownerDocument.defaultView ?? {},
    navigator: {},
    createApi: () => ({
      demoStudents: async () => { calls.students += 1; return { students: [] }; },
      demoLogin: async (id) => { calls.login.push(id); },
      graduationDemo: async (id) => { calls.diagnosis.push(id); },
    }),
    createChatClient: () => ({}),
    createChatHistory: () => ({}),
    createPrefStorage: () => ({}),
    createSelectionIndicator: tabBar ? createSelectionIndicator : () => () => {},
    createHandwritingPad(opts) {
      options.handwriting = opts;
      return { open() {}, close() { calls.handwritingClose += 1; } };
    },
    mountChat(opts) {
      options.chat = opts;
      return { refresh() {}, closeQuickActions() { calls.quickActionsClose += 1; } };
    },
    mountHome: () => ({}),
    mountAppearance(opts) {
      assert.equal(options.appearance, undefined, "mountAppearance runs only at boot");
      options.appearance = opts;
    },
    syncHomeMode() {},
    mountGraduationDiagnosis(opts) { options.diagnosis = opts; return diagnosis; },
    mountDemoLogin(opts) {
      options.login = opts;
      return { refresh() { calls.refresh += 1; } };
    },
    mountCalendar(opts) {
      options.calendar = opts;
      return { refresh: async () => { calls.calendarRefresh += 1; } };
    },
    createRouter: tabBar ? createRouter : ({ onRoute }) => {
      options.onRoute = onRoute;
      return {
        start() {
          assert.ok(options.appearance, "appearance is ready before the initial route");
          onRoute({ route: startRoute });
        },
        navigate: (route, state) => calls.moves.push({ route, state }),
      };
    },
    get localStorage() {
      if (storage === null) throw new Error("가상 저장소 접근 오류");
      return storage;
    },
  });
  return { calls, roots, options, diagnosis, doc };
}

test("rapid tab selections update the indicator and aria-current to the final tab", () => {
  const listeners = new Map();
  const hashes = ["#/home"];
  let historyIndex = 0;
  const ownerDocument = { defaultView: {
    getComputedStyle: () => ({ borderLeftWidth: "0px", borderRightWidth: "0px" }),
    addEventListener: (name, listener) => listeners.set(name, listener),
    location: {
      get hash() { return hashes[historyIndex]; },
      set hash(value) {
        hashes.splice(++historyIndex, Infinity, value);
        listeners.get("hashchange")();
      },
    },
    history: {
      pushState(_state, _unused, hash) { hashes.splice(++historyIndex, Infinity, hash); },
      back() {
        historyIndex -= 1;
        listeners.get("hashchange")();
      },
    },
  } };
  const attributes = new Map();
  const style = new Map();
  const transitions = [];
  const tabBar = {
    ownerDocument,
    getBoundingClientRect: () => ({ left: 12, right: 267, width: 255 }),
    setAttribute(name, value) {
      attributes.set(name, value);
      if (name === "data-indicator") transitions.push(value);
    },
    style: { setProperty: (name, value) => style.set(name, value) },
  };
  const routes = ["home", "aio", "graduation", "calendar", "more"];
  const tabs = routes.map((route, index) => {
    const attributes = new Map([["data-tab", route]]);
    const listeners = new Map();
    return {
      hash: `#/${route}`,
      getBoundingClientRect: () => ({ left: 12 + index * 51, right: 63 + index * 51, width: 51 }),
      setAttribute: (name, value) => attributes.set(name, value),
      removeAttribute: (name) => attributes.delete(name),
      getAttribute: (name) => attributes.get(name) ?? null,
      addEventListener: (name, listener) => listeners.set(name, listener),
      click(options) {
        const event = {
          button: 0,
          defaultPrevented: false,
          preventDefault() { this.defaultPrevented = true; },
          ...options,
        };
        listeners.get("click")(event);
        return event.defaultPrevented;
      },
    };
  });
  const { calls, options, roots } = bootApp("home", null, { tabBar, tabs });
  assert.deepEqual([...style], [["--indicator-left", "0px"], ["--indicator-right", "204px"]]);
  assert.deepEqual(transitions, ["instant", "ready"]);
  assert.equal(tabs[2].click({ ctrlKey: true }), false);
  assert.equal(tabs[3].click({ button: 1 }), false);
  tabs[4].click({ defaultPrevented: true });
  assert.deepEqual(hashes, ["#/home"]);
  for (const index of [3, 0, 4, 1]) assert.equal(tabs[index].click(), true);
  assert.deepEqual(hashes, ["#/home", "#/calendar", "#/home", "#/more", "#/aio"]);
  assert.deepEqual([...style], [["--indicator-left", "51px"], ["--indicator-right", "153px"]]);
  assert.equal(attributes.get("data-indicator-dir"), "back");
  assert.equal(attributes.get("data-indicator"), "ready");
  assert.deepEqual(transitions, ["instant", "ready"]);
  assert.deepEqual(tabs.map((tab) => tab.getAttribute("aria-current")), [null, "page", null, null, null]);
  assert.equal(calls.focused, roots.get("title-aio"));

  assert.equal(tabs[1].click(), true);
  assert.equal(hashes.length, 5);
  assert.deepEqual([...style], [["--indicator-left", "51px"], ["--indicator-right", "153px"]]);
  assert.equal(attributes.get("data-indicator-dir"), "back");

  transitions.length = 0;
  ownerDocument.defaultView.history.back();
  assert.deepEqual(transitions, ["instant", "ready"]);
  assert.deepEqual(tabs.map((tab) => tab.getAttribute("aria-current")), [null, null, null, null, "page"]);
  assert.deepEqual([...style], [["--indicator-left", "204px"], ["--indicator-right", "0px"]]);

  transitions.length = 0;
  options.chat.quickActions.find((action) => action.id === "calendar").run();
  assert.deepEqual(transitions, ["instant", "ready"]);
  assert.deepEqual(tabs.map((tab) => tab.getAttribute("aria-current")), [null, null, null, "page", null]);
  assert.deepEqual([...style], [["--indicator-left", "153px"], ["--indicator-right", "51px"]]);
});

test("quick actions navigate existing tabs and focus BISKIT after the route becomes visible", () => {
  const { calls, options, doc } = bootApp("aio");
  const actions = options.chat.quickActions;
  actions.find((action) => action.id === "calendar").run();
  actions.find((action) => action.id === "graduation").run();
  actions.find((action) => action.id === "biskit").run();
  assert.deepEqual(calls.moves.map((move) => move.route), ["calendar", "graduation", "graduation"]);
  assert.equal(calls.moves[2].state.section, "recommendations");
  options.onRoute(calls.moves[2]);
  assert.equal(calls.focused.id, "title-graduation");
  assert.equal(calls.focused.attributes.get("tabindex"), "-1");
  const recommendation = { focus() { calls.focused = this; }, setAttribute(name, value) { this[name] = value; } };
  doc.querySelector = (selector) => {
    assert.equal(selector, '[data-grad-section="recommendations"] h2');
    return recommendation;
  };
  options.onRoute(calls.moves[2]);
  assert.equal(calls.focused, recommendation);
  assert.equal(recommendation.tabindex, "-1");
});

test("app restores appearance before the initial route even when storage access throws", () => {
  const storage = {};
  const available = bootApp("home", storage);
  assert.equal(available.options.appearance.doc, available.doc);
  assert.equal(available.options.appearance.storage, storage);
  available.options.onRoute({ route: "more" });

  const unavailable = bootApp("more");
  assert.equal(unavailable.options.appearance.storage, null);
});

test("only the iPhone app hides browser install steps and controls the status bar", () => {
  const html = read("web/index.html").toString();
  const guides = [...stripInert(html).matchAll(/<section\b[^>]*\bdata-install-guide\b[^>]*>/g)];
  assert.equal(guides.length, 1);
  const guide = tagBlock(stripInert(html), guides[0].index, "section");
  assert.equal(openTags(guide, ["install-card"]).length, 2, "both install cards are inside the guide");
  assert.doesNotMatch(guide, /appearance-card/, "screen settings stay outside the guide");

  const SystemBars = { setStyle: async () => {} };
  for (const [platform, hidden, systemBars] of [
    ["ios", true, SystemBars], ["android", false, null], ["web", false, null], [null, false, null],
  ]) {
    const attributes = new Map();
    const { options } = bootApp("more", null, {
      capacitor: platform ? { getPlatform: () => platform, Plugins: { SystemBars } } : undefined,
      installGuide: { setAttribute: (name, value) => attributes.set(name, value) },
    });
    assert.equal(attributes.has("hidden"), hidden, `${platform} install guide`);
    assert.equal(options.appearance.systemBars, systemBars, `${platform} status bar`);
  }
  const old = bootApp("home", null, { capacitor: { getPlatform: () => "ios" } });
  assert.equal(old.options.appearance.systemBars, null, "a missing plugin does not stop the app");
});

test("only the iPhone app loads the keyboard module, and a failed load does not stop the app", async () => {
  const Keyboard = {};
  for (const [platform, expected] of [["ios", 1], ["android", 0], ["web", 0], [null, 0]]) {
    const mounted = [];
    const { doc } = bootApp("home", null, {
      capacitor: platform ? { getPlatform: () => platform, Plugins: { Keyboard } } : undefined,
      loadIosKeyboard: async () => ({ mountIosKeyboard: (options) => mounted.push(options) }),
    });
    await new Promise(setImmediate);
    assert.equal(mounted.length, expected, `${platform}`);
    if (expected) assert.ok(mounted[0].doc === doc && mounted[0].keyboard === Keyboard && mounted[0].win);
  }
  const capacitor = { getPlatform: () => "ios" };
  const { options } = bootApp("home", null, { capacitor, loadIosKeyboard: async () => { throw new Error("가상 로드 오류"); } });
  await new Promise(setImmediate);
  assert.ok(options.onRoute);
});

// 아이폰 키보드: 플러그인 이벤트, 창 크기 변화, 타이머, 화면 요소를 흉내 낸다.
function iosKeyboard({ field = null, keyboard = {} } = {}) {
  const attributes = new Map();
  const listeners = new Map();
  const timers = new Map();
  const bars = [];
  let resize;
  let lastTimer = 0;
  const doc = {
    activeElement: field,
    documentElement: {
      setAttribute: (name, value) => attributes.set(name, value),
      removeAttribute: (name) => attributes.delete(name),
      hasAttribute: (name) => attributes.has(name),
    },
  };
  const win = {
    addEventListener: (name, listener) => { assert.equal(name, "resize"); resize = listener; },
    setTimeout: (run) => { timers.set(++lastTimer, run); return lastTimer; },
    clearTimeout: (id) => timers.delete(id),
  };
  mountIosKeyboard({ doc, win, keyboard: {
    addListener: async (name, listener) => { listeners.set(name, listener); },
    setAccessoryBarVisible: async (options) => { bars.push(options); },
    ...keyboard,
  } });
  return {
    attributes, bars, doc, timers,
    emit: (name) => listeners.get(name)({ keyboardHeight: 300 }),
    resize: () => resize(),
    settle() {
      const pending = [...timers.values()];
      timers.clear();
      for (const run of pending) run();
    },
  };
}

test("the iPhone keyboard marks the page while open and keeps the form and field in view", () => {
  const scrolled = [];
  const element = (name, extra) => ({ scrollIntoView: (options) => scrolled.push([name, options]), ...extra });
  const form = element("form");
  const field = element("field", {
    matches: (selector) => selector.split(", ").includes("textarea"), closest: (selector) => selector === "form" ? form : null,
  });
  const shown = [["form", { block: "nearest" }], ["field", { block: "nearest" }]];
  const page = iosKeyboard({ field });
  assert.deepEqual(page.bars, [{ isVisible: true }], "the bar with the done button stays");

  page.resize();
  page.settle();
  assert.deepEqual(scrolled, [], "rotating without a keyboard does not move the page");

  page.emit("keyboardWillShow");
  assert.equal(page.attributes.get("data-keyboard"), "open");
  page.resize();
  page.emit("keyboardDidShow");
  assert.equal(page.timers.size, 1, "the last size change wins");
  assert.deepEqual(scrolled, [], "the page is measured after it settles");
  page.settle();
  assert.deepEqual(scrolled, shown);

  scrolled.length = 0;
  page.resize();
  page.settle();
  assert.deepEqual(scrolled, shown, "rotating with the keyboard open shows the field again");

  scrolled.length = 0;
  page.resize();
  page.emit("keyboardWillHide");
  page.settle();
  assert.equal(page.attributes.has("data-keyboard"), false);
  assert.deepEqual(scrolled, [], "closing the keyboard does not move the page");

  page.emit("keyboardWillShow");
  for (const other of [element("button", { matches: () => false }), null]) {
    page.doc.activeElement = other;
    page.emit("keyboardDidShow");
    page.settle();
  }
  assert.deepEqual(scrolled, [], "other focus targets do not move the page");
});

test("a missing or failing keyboard plugin leaves typing alone", async () => {
  for (const keyboard of [undefined, null, {}]) assert.doesNotThrow(() => mountIosKeyboard({ doc: {}, win: {}, keyboard }));
  assert.doesNotThrow(() => iosKeyboard({ keyboard: {
    addListener() { throw new Error("가상 플러그인 오류"); },
    setAccessoryBarVisible: async () => { throw new Error("가상 플러그인 오류"); },
  } }));
  await new Promise(setImmediate);
});

test("the tab bar keeps its layout while the iPhone keyboard hides it", () => {
  const css = read("web/assets/app.css").toString().replace(/\r\n/g, "\n");
  const rule = css.match(/html\[data-keyboard="open"\] \.tab-bar \{([^}]*)\}/)?.[1];
  assert.match(rule ?? "", /visibility: hidden;/);
  assert.doesNotMatch(rule, /display/, "the selection indicator measures tab positions");
  // 표시는 아이폰 앱에서만 불러오는 모듈이 붙인다. 서비스 워커는 아이폰 앱에 없으므로 셸 목록에 넣지 않는다.
  assert.doesNotMatch(read("web/sw.js").toString(), /ios-keyboard/);
});

test("leaving the AIO tab closes the handwriting pad", () => {
  const { calls, options, doc } = bootApp("aio");
  assert.equal(options.handwriting.doc, doc);
  assert.equal(typeof options.handwriting.recognize, "function");
  assert.equal(calls.handwritingClose, 0);
  options.onRoute({ route: "home" });
  assert.equal(calls.handwritingClose, 1);
});

const settle = () => new Promise((resolve) => setImmediate(resolve));

// chat-view가 만드는 전송 버튼을 흉내 낸다. 글자 span 하나만 찾을 수 있다.
function fakeSendButton() {
  const label = { textContent: "보내기" };
  return {
    label,
    querySelector: (selector) => (selector === ".chat-send-label" ? label : null),
  };
}

test("a pending send icon request never blocks boot and the factory keeps the text label in sync", () => {
  // 셸은 응답하고 send-icon.mjs 요청만 끝나지 않는 상황
  const { calls, options } = bootApp("calendar", null, { loadSendIcon: () => new Promise(() => {}) });
  assert.equal(calls.calendarRefresh, 1, "the router started and showed the first route");
  assert.equal(typeof options.chat.sendIcon, "function");
  assert.equal(typeof options.calendar, "object");
  const button = fakeSendButton();
  const icon = options.chat.sendIcon(button);
  icon.setStopping(true);
  assert.equal(button.label.textContent, "중단");
  icon.setStopping(false);
  assert.equal(button.label.textContent, "보내기");
  const source = read("web/assets/app.js").toString();
  assert.doesNotMatch(source, /^import[^;]*["']\.\/send-icon\.mjs["']/m, "no static import of a module the old worker cannot serve");
  assert.doesNotMatch(source, /\bawait\b/, "boot awaits nothing");
});

test("a late send icon module mounts on the same button in the current stop shape", async () => {
  let release;
  const mounted = [];
  const states = [];
  const { options, doc } = bootApp("aio", null, { loadSendIcon: () => new Promise((resolve) => { release = resolve; }) });
  const button = fakeSendButton();
  const icon = options.chat.sendIcon(button);
  icon.setStopping(true); // 응답이 아이콘보다 먼저 시작됐다
  release({
    mountSendIcon(target, opts) {
      mounted.push({ target, opts });
      return { setStopping: (on) => states.push(on) };
    },
  });
  await settle();
  assert.equal(mounted.length, 1);
  assert.equal(mounted[0].target, button);
  assert.equal(mounted[0].opts.doc, doc);
  assert.equal(typeof mounted[0].opts.win, "object");
  // 붙이는 순간의 상태로 그린다. 붙인 뒤 setStopping(true)를 부르면 화살표에서 정지로 모핑해 보인다.
  assert.equal(mounted[0].opts.stopping, true, "mounts directly in the stop shape");
  assert.deepEqual(states, [], "no morph from the arrow right after mounting");
  icon.setStopping(false);
  assert.deepEqual(states, [false]);
  assert.equal(button.label.textContent, "보내기", "the hidden label still follows the state");
});

test("a failed send icon module under the previous worker leaves a working text button", async () => {
  // v11 워커는 새 app.js를 저장하지만 send-icon.mjs는 모른다. 오프라인에서 그 import가 실패해도
  // chat-view는 sendIcon을 받았으므로 글자를 바꾸지 않는다. 팩터리가 "보내기"↔"중단"을 맡는다.
  for (const outcome of [() => Promise.reject(new TypeError("offline: send-icon.mjs not cached")),
    async () => ({}), async () => ({ mountSendIcon() { throw new Error("가상 마운트 오류"); } })]) {
    const { options, calls } = bootApp("aio", null, { loadSendIcon: outcome });
    const button = fakeSendButton();
    const icon = options.chat.sendIcon(button);
    await settle();
    icon.setStopping(true);
    assert.equal(button.label.textContent, "중단");
    icon.setStopping(false);
    assert.equal(button.label.textContent, "보내기");
    assert.equal(calls.sendIcon, undefined);
  }
});

test("leaving the AIO tab closes quick actions", () => {
  const { calls, options } = bootApp("aio");
  assert.equal(calls.quickActionsClose, 0);
  options.onRoute({ route: "calendar" });
  assert.equal(calls.quickActionsClose, 1);
});

test("a missing release update module under the v12 worker leaves the shell usable", async () => {
  const { calls } = bootApp("calendar", null, {
    loadReleaseUpdate: async () => { throw new TypeError("offline: release update module unavailable"); },
  });
  assert.equal(calls.calendarRefresh, 1);
  await settle();
});

test("boot initializes release checking once without waiting for the module", async () => {
  const storage = { getItem: () => null };
  const initialized = [];
  let loaded;
  const { calls } = bootApp("calendar", storage, {
    loadReleaseUpdate: () => new Promise((resolve) => { loaded = resolve; }),
  });
  assert.equal(calls.calendarRefresh, 1);
  assert.deepEqual(initialized, []);
  loaded({ initReleaseUpdate: (options) => initialized.push(options.storage) });
  await settle();
  assert.deepEqual(initialized, [storage]);
});

test("calendar tab mounts the calendar module once and refreshes on each entry", () => {
  const { calls, roots, options, doc } = bootApp("home");
  const mounted = options.calendar;
  assert.equal(mounted.root, roots.get("calendar-root"));
  assert.equal(mounted.doc, doc);
  assert.equal(typeof mounted.fetchImpl, "function");
  assert.equal(mounted.base, "https://example.invalid");
  assert.equal(mounted.initialYear, 2027);
  assert.equal(mounted.initialTerm, 1);
  assert.equal(calls.calendarRefresh, 0, "home start must not fetch the calendar");
  options.onRoute({ route: "calendar" });
  assert.equal(calls.calendarRefresh, 1);
  options.onRoute({ route: "graduation" });
  assert.equal(calls.calendarRefresh, 1);
  assert.equal(options.calendar, mounted, "mountCalendar runs only at boot");
});

test("index.html leaves only the calendar root in the calendar view", () => {
  const html = read("web/index.html").toString();
  const view = html.match(/<section[^>]*data-view="calendar"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.match(view, /<div id="calendar-root"><\/div>/);
  assert.doesNotMatch(view, /준비하고 있어요/);
});

test("graduation tab connects demo login and diagnosis with a general chat question", async () => {
  const { calls, roots, options, diagnosis } = bootApp("graduation");
  const { diagnosis: diagnosisOptions, login: loginOptions } = options;
  assert.equal(loginOptions.root, roots.get("graduation-login-root"));
  assert.equal(diagnosisOptions.root, roots.get("graduation-root"));
  assert.equal(loginOptions.diagnosis, diagnosis);
  assert.equal(calls.refresh, 1);
  await loginOptions.loadStudents();
  await loginOptions.login("demo-d03");
  await diagnosisOptions.loadDiagnosis("demo-d03");
  assert.equal(calls.students, 1);
  assert.deepEqual(calls.login, ["demo-d03"]);
  assert.deepEqual(calls.diagnosis, ["demo-d03"]);
  diagnosisOptions.onAsk({ studentId: "demo-d03", question: "가상 계정 정보" });
  assert.equal(calls.moves[0].route, "aio");
  assert.equal(calls.moves[0].state.question, "졸업 요건과 확인 방법을 알려 주세요.");
  assert.deepEqual(Object.keys(calls.moves[0].state), ["question"]);
});
