import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  MODES,
  DEFAULT_MODE,
  MODE_STORAGE_KEY,
  SHORTCUTS,
  FAQ,
  TEXT,
  readMode,
  saveMode,
  normalizeQuestion,
  safeGuideItems,
  mountHome,
} from "../web/assets/home.mjs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const API_ORIGIN = "https://kumoh-campus.onrender.com";
const CONNECT_ORIGINS = [API_ORIGIN, "https://api.github.com"];
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const ICON_ATTRIBUTES = {
  width: "24",
  height: "24",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  "stroke-width": "2",
  "aria-hidden": "true",
  focusable: "false",
};

// ---- 가짜 DOM: home.mjs가 쓰는 만큼만 흉내 낸다. innerHTML은 쓰면 실패한다. ----
class FakeElement {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.attributes = new Map();
    this.listeners = new Map();
    this.style = new Map();
    this.style.setProperty = (name, value) => this.style.set(name, value);
    this.className = "";
    this.hidden = false;
    this.value = "";
    this._text = "";
  }
  get textContent() {
    return this._text + this.children.map((child) => child.textContent).join("");
  }
  set textContent(value) {
    this.children = [];
    this._text = String(value);
  }
  set innerHTML(_value) {
    throw new Error("innerHTML 사용 금지");
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }
  getAttribute(name) {
    return this.attributes.has(name) ? this.attributes.get(name) : null;
  }
  hasAttribute(name) {
    return this.attributes.has(name);
  }
  removeAttribute(name) {
    this.attributes.delete(name);
  }
  append(...nodes) {
    for (const node of nodes) {
      assert.ok(node instanceof FakeElement, "요소만 붙인다");
      this.children.push(node);
      node.parentElement = this;
    }
  }
  replaceChildren(...nodes) {
    this.children = [];
    this._text = "";
    this.append(...nodes);
  }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  dispatch(type) {
    const event = {
      type,
      target: this,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    };
    for (const fn of this.listeners.get(type) ?? []) fn(event);
    return event;
  }
  focus() {
    this.ownerDocument.activeElement = this;
  }
  getBoundingClientRect() {
    if (this.className === "mode-group") return { left: 10, right: 140, width: 130 };
    if (this.getAttribute("data-mode") === "fast") return { left: 12, right: 64, width: 52 };
    return { left: 68.25, right: 138, width: 69.75 };
  }
  *walk() {
    yield this;
    for (const child of this.children) yield* child.walk();
  }
  find(predicate) {
    for (const node of this.walk()) if (predicate(node)) return node;
    return null;
  }
  findAll(predicate) {
    return [...this.walk()].filter(predicate);
  }
}

function fakeDocument(borderWidth = "1px") {
  const placements = [];
  const doc = {
    activeElement: null,
    placements,
    defaultView: {
      addEventListener() {},
      getComputedStyle(element, pseudo) {
        if (pseudo === "::before") {
          placements.push({
            state: element.getAttribute("data-indicator"),
            left: element.style.get("--indicator-left"),
            right: element.style.get("--indicator-right"),
          });
          return {};
        }
        return { borderLeftWidth: borderWidth, borderRightWidth: borderWidth };
      },
    },
  };
  doc.createElement = (tag) => new FakeElement(doc, tag);
  doc.createElementNS = (namespaceURI, tag) => {
    const node = doc.createElement(tag);
    node.namespaceURI = namespaceURI;
    return node;
  };
  return doc;
}

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

// 명백히 가상인 캠퍼스 안내
const FAKE_GUIDE = [
  { title: "가상 도서관 안내", url: "https://example.invalid/library", note: "가상 메모" },
  { title: "가상 식당", url: "https://example.invalid/food" },
];

function mount({ storage = fakeStorage(), loadCampusGuide = async () => FAKE_GUIDE, borderWidth } = {}) {
  const doc = fakeDocument(borderWidth);
  const root = doc.createElement("div");
  const moves = [];
  const home = mountHome({
    root,
    doc,
    storage,
    loadCampusGuide,
    navigate: (route, state) => moves.push(state === undefined ? { route } : { route, state }),
  });
  const q = {
    form: () => root.find((n) => n.tagName === "FORM"),
    input: () => root.find((n) => n.tagName === "TEXTAREA"),
    error: () => root.find((n) => n.getAttribute("id") === "ask-error"),
    mode: (value) => root.find((n) => n.getAttribute("data-mode") === value),
    shortcuts: () => root.findAll((n) => n.hasAttribute("data-shortcut")),
    faq: () => root.findAll((n) => n.hasAttribute("data-faq")),
    status: () => root.find((n) => n.hasAttribute("data-campus-status")),
    retry: () => root.find((n) => n.hasAttribute("data-campus-retry")),
    links: () => root.findAll((n) => n.tagName === "A"),
  };
  return { doc, root, home, moves, storage, q };
}

// ---- 순수 함수 ----

test("답변 모드는 fast·deep이고 기본값은 fast", () => {
  assert.deepEqual([...MODES], ["fast", "deep"]);
  assert.equal(DEFAULT_MODE, "fast");
  assert.equal(readMode(fakeStorage()), "fast");
  assert.equal(readMode(fakeStorage({ [MODE_STORAGE_KEY]: "deep" })), "deep");
  assert.equal(readMode(fakeStorage({ [MODE_STORAGE_KEY]: "turbo" })), "fast");
  assert.equal(readMode(null), "fast");
  const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  assert.equal(readMode(broken), "fast");
  assert.doesNotThrow(() => saveMode(broken, "deep"));
  assert.throws(() => saveMode(fakeStorage(), "turbo"), RangeError);
});

test("normalizeQuestion은 공백만 있는 질문을 빈 문자열로 만든다", () => {
  assert.equal(normalizeQuestion("  \n\t "), "");
  assert.equal(normalizeQuestion(undefined), "");
  assert.equal(normalizeQuestion("  가상 질문  "), "가상 질문");
});

test("safeGuideItems는 https 링크와 제목이 있는 항목만 남긴다", () => {
  const items = safeGuideItems([
    { title: " 가상 안내 ", url: "https://example.invalid/a", note: " 메모 " },
    { title: "http 링크", url: "http://example.invalid/b" },
    { title: "스크립트", url: "javascript:alert(1)" },
    { title: "데이터", url: "data:text/html,x" },
    { title: "", url: "https://example.invalid/c" },
    { title: "주소 없음" },
    { title: "잘못된 주소", url: "not a url" },
    null,
    "문자열",
  ]);
  assert.deepEqual(items, [{ title: "가상 안내", url: "https://example.invalid/a", note: "메모" }]);
  assert.deepEqual(safeGuideItems(null), []);
  assert.deepEqual(safeGuideItems({ items: [] }), []);
});

test("바로가기는 승인안대로 8칸이고 초안에는 숫자가 없다", () => {
  assert.equal(SHORTCUTS.length, 8);
  assert.deepEqual(
    SHORTCUTS.map((s) => s.label),
    ["학사 규정 질문", "졸업 요건", "수강신청·학점", "휴학·복학", "장학금", "성적·학사경고", "증명서 발급 안내", "학사일정"],
  );
  assert.deepEqual(
    SHORTCUTS.map((s) => s.route),
    ["aio", "graduation", "aio", "aio", "aio", "aio", "aio", "calendar"],
  );
  assert.equal(new Set(SHORTCUTS.map((s) => s.id)).size, 8);
  for (const s of SHORTCUTS) {
    if (s.draft) assert.doesNotMatch(s.draft, /\d/, s.id);
  }
  assert.ok(Object.isFrozen(SHORTCUTS));
});

test("많이 묻는 질문은 질문만 담는다", () => {
  assert.ok(FAQ.length >= 3);
  for (const question of FAQ) {
    assert.equal(typeof question, "string");
    assert.match(question, /\?$/);
    assert.doesNotMatch(question, /\d/);
  }
});

// ---- 화면 ----

for (const [appearance, borderWidth, left, right] of [
  ["평면", "1px", "1px", "75px"],
  ["음각양각", "0px", "2px", "76px"],
]) {
  test(`${appearance} 홈은 클릭 전에 답변 모드 선택 표시의 첫 좌표를 확정한다`, () => {
    const { doc, q } = mount({ borderWidth });
    const fast = q.mode("fast");
    const deep = q.mode("deep");
    const group = fast.parentElement;

    assert.deepEqual(doc.placements, [{ state: "instant", left, right }]);
    assert.equal(group.getAttribute("data-indicator"), "ready");
    assert.equal(group.style.get("--indicator-left"), left);
    assert.equal(group.style.get("--indicator-right"), right);
    assert.equal(fast.getAttribute("aria-pressed"), "true");
    assert.equal(deep.getAttribute("aria-pressed"), "false");
  });
}

test("홈은 질문 상자, 바로가기, 많이 묻는 질문, 캠퍼스 바로가기 순서로 그린다", async () => {
  const { root, home, q } = mount();
  await home.ready;
  assert.equal(root.children.length, 4);
  assert.equal(root.children[0].tagName, "FORM");
  assert.deepEqual(
    root.children.slice(1).map((section) => section.children[0].textContent),
    [TEXT.shortcutsTitle, TEXT.faqTitle, TEXT.campusTitle],
  );
  assert.ok(root.textContent.includes("아이오에게 물어보세요"));
  assert.ok(!/테크모|금오AI/.test(root.textContent));
  assert.equal(q.shortcuts().length, 8);
  for (const [i, button] of q.shortcuts().entries()) {
    assert.equal(button.children.length, 2);
    const [badge, label] = button.children;
    assert.equal(badge.tagName, "SPAN");
    assert.equal(badge.className, "tile-badge");
    assert.equal(badge.getAttribute("aria-hidden"), "true");
    assert.equal(badge.children.length, 1);
    const [icon] = badge.children;
    assert.equal(icon.tagName, "SVG");
    assert.equal(icon.namespaceURI, SVG_NAMESPACE);
    assert.equal(icon.getAttribute("class"), "tile-icon");
    for (const [name, value] of Object.entries(ICON_ATTRIBUTES)) {
      assert.equal(icon.getAttribute(name), value, name);
    }
    assert.ok(icon.children.length > 0);
    for (const path of icon.children) {
      assert.equal(path.tagName, "PATH");
      assert.equal(path.namespaceURI, SVG_NAMESPACE);
      assert.match(path.getAttribute("d"), /^M/);
    }
    assert.equal(label.tagName, "SPAN");
    assert.equal(label.className, "tile-label");
    assert.equal(button.textContent, SHORTCUTS[i].label);
  }
  assert.equal(q.faq().length, FAQ.length);
  for (const node of root.walk()) {
    if (node.tagName === "BUTTON") assert.ok(node.getAttribute("type"), "버튼 type 지정");
  }
});

test("빈 질문은 막고 안내를 보여 준다", async () => {
  const { doc, moves, q, home } = mount();
  await home.ready;
  q.input().value = "   ";
  const event = q.form().dispatch("submit");
  assert.ok(event.defaultPrevented);
  assert.deepEqual(moves, []);
  assert.equal(q.error().hidden, false);
  assert.equal(q.error().textContent, TEXT.askEmpty);
  assert.equal(q.input().getAttribute("aria-invalid"), "true");
  assert.equal(doc.activeElement, q.input());

  q.input().value = "가상 질문";
  q.input().dispatch("input");
  assert.equal(q.error().hidden, true);
  assert.equal(q.input().getAttribute("aria-invalid"), null);
});

test("질문하기는 { question, mode }를 아이오 탭으로 넘기고 상자를 비운다", async () => {
  const { moves, q, home } = mount();
  await home.ready;
  q.input().value = "  가상 학생의 가상 질문  ";
  const event = q.form().dispatch("submit");
  assert.ok(event.defaultPrevented);
  assert.deepEqual(moves, [{ route: "aio", state: { question: "가상 학생의 가상 질문", mode: "fast" } }]);
  assert.equal(q.input().value, "");
});

test("답변 모드를 바꾸면 저장하고 질문에 실어 보낸다", async () => {
  const storage = fakeStorage();
  const { moves, q, home } = mount({ storage });
  await home.ready;
  assert.equal(q.mode("fast").getAttribute("aria-pressed"), "true");
  assert.equal(q.mode("deep").getAttribute("aria-pressed"), "false");
  assert.equal(q.mode("deep").textContent, "깊이 생각");

  q.mode("deep").dispatch("click");
  assert.equal(home.mode, "deep");
  assert.equal(storage.data.get(MODE_STORAGE_KEY), "deep");
  assert.equal(q.mode("deep").getAttribute("aria-pressed"), "true");
  assert.equal(q.mode("fast").getAttribute("aria-pressed"), "false");

  q.faq()[0].dispatch("click");
  assert.deepEqual(moves.at(-1), { route: "aio", state: { question: FAQ[0], mode: "deep" } });
});

test("저장된 모드로 시작한다", async () => {
  const { home, q } = mount({ storage: fakeStorage({ [MODE_STORAGE_KEY]: "deep" }) });
  await home.ready;
  assert.equal(home.mode, "deep");
  assert.equal(q.mode("deep").getAttribute("aria-pressed"), "true");
});

test("홈에서 답변 모드를 연속 선택하면 마지막 좌표와 선택 상태가 남는다", async () => {
  const { q, home } = mount();
  await home.ready;
  const fast = q.mode("fast");
  const deep = q.mode("deep");
  const group = fast.parentElement;
  assert.equal(group.style.get("--indicator-left"), "1px");
  for (const button of [deep, fast, deep]) button.dispatch("click");
  assert.equal(group.getAttribute("data-indicator"), "ready");
  assert.equal(group.getAttribute("data-indicator-dir"), "forward");
  assert.equal(group.style.get("--indicator-left"), "57.25px");
  assert.equal(group.style.get("--indicator-right"), "1px");
  assert.equal(fast.getAttribute("aria-pressed"), "false");
  assert.equal(deep.getAttribute("aria-pressed"), "true");

  deep.dispatch("click");
  assert.equal(group.getAttribute("data-indicator-dir"), "forward");
  assert.equal(group.style.get("--indicator-left"), "57.25px");
  assert.equal(group.style.get("--indicator-right"), "1px");
});

test("바로가기는 탭으로 가거나 질문 초안을 넘긴다", async () => {
  const { moves, q, home } = mount();
  await home.ready;
  for (const button of q.shortcuts()) button.dispatch("click");
  assert.deepEqual(
    moves,
    SHORTCUTS.map((s) => (s.draft ? { route: "aio", state: { question: s.draft, mode: "fast" } } : { route: s.route })),
  );
});

test("캠퍼스 바로가기: 로딩 뒤 https 링크를 textContent로 그린다", async () => {
  const pending = deferred();
  const { q, home, root } = mount({ loadCampusGuide: () => pending.promise });
  assert.equal(q.status().getAttribute("data-state"), "loading");
  assert.equal(q.status().textContent, TEXT.campusLoading);
  assert.equal(q.retry().hidden, true);

  pending.resolve([
    ...FAKE_GUIDE,
    { title: "<img src=x onerror=alert(1)>", url: "https://example.invalid/x" },
    { title: "차단될 링크", url: "javascript:alert(1)" },
  ]);
  await home.ready;
  assert.equal(q.status().getAttribute("data-state"), "ready");
  assert.equal(q.status().hidden, true);
  const links = q.links();
  assert.equal(links.length, 3);
  assert.deepEqual(links.map((a) => a.getAttribute("href")), [
    "https://example.invalid/library",
    "https://example.invalid/food",
    "https://example.invalid/x",
  ]);
  for (const a of links) {
    assert.equal(a.getAttribute("target"), "_blank");
    assert.equal(a.getAttribute("rel"), "noopener noreferrer");
  }
  assert.equal(links[0].textContent, "가상 도서관 안내가상 메모");
  assert.equal(links[2].textContent, "<img src=x onerror=alert(1)>");
  assert.ok(!root.find((n) => n.tagName === "IMG"));
});

test("캠퍼스 바로가기: 빈 응답이면 빈 상태", async () => {
  const { q, home } = mount({ loadCampusGuide: async () => [] });
  await home.ready;
  assert.equal(q.status().getAttribute("data-state"), "empty");
  assert.equal(q.status().textContent, TEXT.campusEmpty);
  assert.equal(q.retry().hidden, true);
  assert.equal(q.links().length, 0);
});

test("캠퍼스 바로가기: 실패하면 다시 시도로 회복한다", async () => {
  let calls = 0;
  const { q, home } = mount({
    loadCampusGuide: async () => {
      calls += 1;
      if (calls === 1) throw new Error("가짜 네트워크 오류");
      return FAKE_GUIDE;
    },
  });
  await home.ready;
  assert.equal(q.status().getAttribute("data-state"), "error");
  assert.equal(q.status().textContent, TEXT.campusError);
  assert.equal(q.retry().hidden, false);

  q.retry().dispatch("click");
  assert.equal(q.status().getAttribute("data-state"), "loading");
  assert.equal(q.retry().hidden, true);
  await home.reload(); // 다시 시도와 같은 경로
  assert.equal(calls, 3);
  assert.equal(q.status().getAttribute("data-state"), "ready");
  assert.equal(q.links().length, 2);
});

test("늦게 도착한 이전 응답은 버린다", async () => {
  const first = deferred();
  const second = deferred();
  const queue = [first, second];
  const { q, home } = mount({ loadCampusGuide: () => queue.shift().promise });
  const again = home.reload();
  second.resolve([FAKE_GUIDE[1]]);
  await again;
  first.resolve(FAKE_GUIDE);
  await home.ready;
  assert.deepEqual(q.links().map((a) => a.textContent), ["가상 식당"]);
});

test("필수 주입값이 없으면 예외", () => {
  const doc = fakeDocument();
  assert.throws(() => mountHome({ root: doc.createElement("div"), doc, navigate() {} }), TypeError);
  assert.throws(() => mountHome({ root: doc.createElement("div"), doc, loadCampusGuide: async () => [] }), TypeError);
});

// ---- 정적 파일 검사 ----

test("화면 모듈은 innerHTML류와 외부 주소를 쓰지 않는다", () => {
  for (const path of ["../web/assets/home.mjs", "../web/assets/router.mjs", "../web/assets/app.js"]) {
    const source = read(path);
    assert.doesNotMatch(source, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\(|new Function/, path);
    const urls = source.match(/https?:\/\/[^\s"']+/g) ?? [];
    assert.deepEqual(urls, path === "../web/assets/home.mjs" ? [SVG_NAMESPACE] : [], path);
    for (const [, spec] of source.matchAll(/\bfrom\s+["']([^"']+)["']/g)) {
      assert.match(spec, /^\.\/[\w-]+\.m?js$/, `${path}: ${spec}`);
    }
  }
});

test("app.js는 config의 API_BASE와 api의 createApi로 부팅하고 ./sw.js를 등록한다", () => {
  const source = read("../web/assets/app.js");
  assert.match(source, /import\s*\{\s*API_BASE\s*\}\s*from\s*"\.\/config\.mjs"/);
  assert.match(source, /import\s*\{\s*createApi\s*\}\s*from\s*"\.\/api\.mjs"/);
  assert.match(source, /createApi\(\{\s*base:\s*API_BASE/);
  assert.match(source, /serviceWorker\.register\("\.\/sw\.js"\)/);
});

test("index.html: CSP는 connect-src에 앱 API와 GitHub API를 허용한다", () => {
  const html = read("../web/index.html");
  const metas = [...html.matchAll(/<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]+)"/gi)];
  assert.equal(metas.length, 1);
  const directives = Object.fromEntries(
    metas[0][1].split(";").map((part) => part.trim().split(/\s+/)).filter((p) => p[0]).map(([name, ...values]) => [name, values]),
  );
  assert.deepEqual(directives["default-src"], ["'self'"]);
  assert.deepEqual(directives["connect-src"], CONNECT_ORIGINS);
  for (const [name, values] of Object.entries(directives)) {
    for (const value of values) {
      assert.ok(!/unsafe|\*|^http:|^data:|^blob:/.test(value), `${name} ${value}`);
      if (/^https:/.test(value)) assert.equal(name, "connect-src");
    }
  }
});

test("index.html: 인라인 스크립트·style·외부 자원 없음, manifest와 탭 다섯 개", () => {
  const html = read("../web/index.html");
  assert.doesNotMatch(html, /\sstyle\s*=/i);
  assert.doesNotMatch(html, /<style[\s>]/i);
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, "인라인 이벤트 처리기 금지");
  assert.doesNotMatch(html, /javascript:/i);

  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1);
  assert.match(scripts[0][1], /type="module"/);
  assert.match(scripts[0][1], /src="assets\/app\.js"/);
  assert.equal(scripts[0][2].trim(), "", "인라인 스크립트 금지");

  for (const [, attr, value] of html.matchAll(/\s(src|href)="([^"]*)"/gi)) {
    assert.ok(!/^(?:[a-z]+:)?\/\//i.test(value), `${attr}=${value} 외부 자원 금지`);
  }
  // 외부 주소는 CSP의 connect-src에만 나온다.
  assert.deepEqual([...html.matchAll(/https?:\/\/[^\s"';]+/g)].map((m) => m[0]), CONNECT_ORIGINS);

  assert.match(html, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(html, /<html\b[^>]*\slang="ko"[^>]*>/);
  assert.match(html, /name="viewport"/);
  const nav = html.match(/<nav class="tab-bar"[^>]*>([\s\S]*?)<\/nav>/);
  assert.ok(nav);
  const tabs = [...nav[1].matchAll(/<a class="tab" href="(#\/[a-z]+)" data-tab="([a-z]+)">([\s\S]*?)<\/a>/g)];
  assert.equal([...nav[1].matchAll(/<a\b/g)].length, 5);
  assert.deepEqual(
    tabs.map(([, href, route, body]) => {
      const markup = body.match(/^\s*<svg\b([^>]*)>([\s\S]*?)<\/svg>\s*<span class="tab-label">([^<]+)<\/span>\s*$/);
      assert.ok(markup, route);
      const [, attributes, paths, label] = markup;
      const svg = Object.fromEntries([...attributes.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value]));
      assert.equal(svg.class, "tab-icon");
      assert.ok(!Object.hasOwn(svg, "xmlns"));
      for (const [name, value] of Object.entries(ICON_ATTRIBUTES)) assert.equal(svg[name], value, name);
      assert.match(paths, /^\s*(?:<path d="M[^"]+"\/>\s*)+$/);
      return [href, route, label];
    }),
    [
      ["#/home", "home", "홈"],
      ["#/aio", "aio", "아이오"],
      ["#/graduation", "graduation", "졸업"],
      ["#/calendar", "calendar", "일정"],
      ["#/more", "more", "더보기"],
    ],
  );
  for (const route of ["home", "aio", "graduation", "calendar", "more"]) {
    assert.match(html, new RegExp(`data-view="${route}"`));
    assert.match(html, new RegExp(`id="title-${route}"`));
  }
  assert.match(html, /id="home-root"/);
  // 해시 라우팅과 부딪히는 문서 안 앵커(#main 등)를 두지 않는다.
  for (const [, value] of html.matchAll(/\shref="(#[^"]*)"/g)) assert.match(value, /^#\/[a-z]+$/);
  assert.ok(!/테크모|금오AI/.test(html));
});

test("app.css: 지정 색, 기기 글꼴, 44px, 포커스, 움직임 줄이기, 외부 자원 없음", () => {
  const css = read("../web/assets/app.css");
  for (const color of ["#E7ECF4", "#16253B", "#4E5F78", "#005B96", "#1B2432", "#E6ECF5", "#A3B2C7", "#5CC4F0"]) {
    assert.ok(css.toUpperCase().includes(color), color);
  }
  assert.match(css, /--touch:\s*44px/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /font-family:\s*var\(--font-body\)/);
  assert.match(css, /--font-body:\s*Pretendard/);
  assert.doesNotMatch(css, /@import|@font-face|url\(/i);
});

test("app.css: 키보드 포커스 표시가 카드·입력칸·타일 그림자에 덮이지 않는다", () => {
  const css = read("../web/assets/app.css").replace(/\/\*[\s\S]*?\*\//g, "");
  // 가장 안쪽 규칙만 뽑는다. @media 안의 규칙도 선택자 단위로 잡힌다.
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    selector: m[1].trim().replace(/^@media[^{]*$/, "").trim(),
    body: m[2],
  }));
  const focusRules = rules.filter((r) => r.selector === ":focus-visible");
  assert.equal(focusRules.length, 1, "공통 포커스 규칙은 하나");
  const [focus] = focusRules;
  assert.match(focus.body, /outline:\s*var\(--focus-width\)\s+solid\s+var\(--focus-color\)/);
  assert.doesNotMatch(focus.body, /box-shadow/, "그림자는 다른 규칙에 덮이므로 포커스에 쓰지 않는다");
  assert.equal(rules.at(-1), focus, "포커스 규칙은 파일 맨 끝");

  // outline을 지우는 규칙은 프로그램이 포커스를 옮기는 화면 제목 하나뿐이다.
  const outlineOff = rules.filter((r) => /outline:\s*(none|0)\b/.test(r.body)).map((r) => r.selector);
  assert.deepEqual(outlineOff, [".view-title:focus"]);
  assert.match(css, /--focus-width:\s*2px/);
  assert.match(css, /--focus-color:\s*var\(--color-school-blue\)/);
});

// 선언 위치 검사용 작은 CSS 파서. CSS Syntax Level 3(https://www.w3.org/TR/css-syntax-3/)의 순서를 따른다.
// 1) 토큰화: 주석·문자열·이스케이프·url() 토큰을 한 덩어리로 읽는다.
// 2) 구성 요소 트리: {} () [] 블록과 함수는 짝이 맞을 때까지 한 항목이다. 그래서 값 안의 ; { 는 바깥 규칙을 끊지 못한다.
// 3) 블록 내용: 이름 + ":"이면 선언으로 읽고, 사용자 정의 속성이 아닌데 값에 {} 블록이 있으면 중첩 규칙으로 다시 읽는다.
const CSS_CLOSE = { "{": "}", "(": ")", "[": "]" };
const isCssWhitespace = (c) => c === " " || c === "\t" || c === "\n" || c === "\r" || c === "\f";
const isCssNewline = (c) => c === "\n" || c === "\r" || c === "\f";
const isCssNameChar = (c) => c !== undefined && (/[A-Za-z0-9_-]/.test(c) || c.codePointAt(0) >= 0x80);
const isCssEscape = (s, i) => s[i] === "\\" && s[i + 1] !== undefined && !isCssNewline(s[i + 1]);

// i는 백슬래시 다음 위치. [풀린 글자, 다음 위치]를 돌려준다.
function consumeCssEscape(s, i) {
  const hex = /^[0-9a-fA-F]{1,6}/.exec(s.slice(i, i + 6));
  if (!hex) {
    const code = s.codePointAt(i);
    return [String.fromCodePoint(code), i + (code > 0xffff ? 2 : 1)];
  }
  let next = i + hex[0].length;
  if (s[next] === "\r" && s[next + 1] === "\n") next += 2;
  else if (isCssWhitespace(s[next])) next += 1;
  const code = parseInt(hex[0], 16);
  const invalid = code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff);
  return [invalid ? "�" : String.fromCodePoint(code), next];
}

function consumeCssName(s, i) {
  let value = "";
  for (;;) {
    if (isCssNameChar(s[i])) {
      value += s[i];
      i += 1;
    } else if (isCssEscape(s, i)) {
      const [ch, next] = consumeCssEscape(s, i + 1);
      value += ch;
      i = next;
    } else {
      return [value, i];
    }
  }
}

function tokenizeCss(css) {
  const tokens = [];
  let i = 0;
  while (i < css.length) {
    const c = css[i];
    const start = i;
    if (c === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      i = end < 0 ? css.length : end + 2;
    } else if (isCssWhitespace(c)) {
      while (isCssWhitespace(css[i])) i += 1;
      tokens.push({ type: "ws", raw: " " });
    } else if (c === '"' || c === "'") {
      i += 1;
      while (i < css.length && css[i] !== c && !isCssNewline(css[i])) {
        if (css[i] !== "\\") i += 1;
        else if (css[i + 1] === "\r" && css[i + 2] === "\n") i += 3;
        else if (css[i + 1] === undefined || isCssNewline(css[i + 1])) i += 2;
        else i = consumeCssEscape(css, i + 1)[1];
      }
      if (css[i] === c) i += 1;
      tokens.push({ type: "string", raw: css.slice(start, i) });
    } else if (c === "@" && (isCssNameChar(css[i + 1]) || isCssEscape(css, i + 1))) {
      i = consumeCssName(css, i + 1)[1];
      tokens.push({ type: "at-keyword", raw: css.slice(start, i) });
    } else if (isCssNameChar(c) || isCssEscape(css, i)) {
      const [value, next] = consumeCssName(css, i);
      i = next;
      if (css[i] !== "(") {
        tokens.push({ type: "ident", value, raw: css.slice(start, i) });
        continue;
      }
      i += 1;
      let k = i;
      while (isCssWhitespace(css[k])) k += 1;
      if (value.toLowerCase() === "url" && css[k] !== '"' && css[k] !== "'") {
        // 따옴표 없는 url(...)은 ) 까지 하나의 토큰이다. 안의 ; { : 는 문법 기호가 아니다.
        while (k < css.length && css[k] !== ")") k = isCssEscape(css, k) ? consumeCssEscape(css, k + 1)[1] : k + 1;
        i = Math.min(k + 1, css.length);
        tokens.push({ type: "url", raw: css.slice(start, i) });
      } else {
        tokens.push({ type: "function", raw: css.slice(start, i) });
      }
    } else {
      i += 1;
      tokens.push({ type: "{}()[]:;".includes(c) ? c : "delim", raw: c });
    }
  }
  return tokens;
}

function cssComponents(tokens) {
  let i = 0;
  const read = (close) => {
    const list = [];
    while (i < tokens.length) {
      const token = tokens[i++];
      if (close && token.type === close) return list;
      if (CSS_CLOSE[token.type]) list.push({ type: "block", open: token.type, children: read(CSS_CLOSE[token.type]) });
      else if (token.type === "function") list.push({ type: "function", raw: token.raw, children: read(")") });
      else list.push(token);
    }
    return list;
  };
  return read(null);
}

const serializeCss = (items) =>
  items
    .map((item) => {
      if (item.type === "block") return item.open + serializeCss(item.children) + CSS_CLOSE[item.open];
      if (item.type === "function") return item.raw + serializeCss(item.children) + ")";
      return item.raw;
    })
    .join("");
const isBraceBlock = (item) => item?.type === "block" && item.open === "{";

// 선언마다 바깥 규칙 머리를 차례로 담은 경로 배열을 남긴다.
// 예: ["@media (prefers-color-scheme: dark)", ":root:not([data-color-mode=\"light\"])"]
function readCssContents(items, path, out) {
  const enterRule = (prelude, block) => {
    const inner = [...path, serializeCss(prelude).replace(/\s+/g, " ").trim()];
    out.blocks.push(inner);
    readCssContents(block.children, inner, out);
  };
  let i = 0;
  while (i < items.length) {
    const item = items[i];
    if (item.type === "ws" || item.type === ";") {
      i += 1;
      continue;
    }
    if (item.type === "at-keyword") {
      let j = i + 1;
      while (j < items.length && items[j].type !== ";" && !isBraceBlock(items[j])) j += 1;
      if (isBraceBlock(items[j])) enterRule(items.slice(i, j), items[j]);
      i = j + 1;
      continue;
    }
    if (item.type === "ident") {
      let colon = i + 1;
      while (items[colon]?.type === "ws") colon += 1;
      if (items[colon]?.type === ":") {
        let end = colon + 1;
        while (end < items.length && items[end].type !== ";") end += 1;
        if (item.value.startsWith("--") || !items.slice(colon + 1, end).some(isBraceBlock)) {
          out.declarations.push({ path, name: item.value });
          i = end + 1;
          continue;
        }
      }
    }
    let j = i;
    while (j < items.length && !isBraceBlock(items[j]) && !(path.length && items[j].type === ";")) j += 1;
    if (isBraceBlock(items[j])) enterRule(items.slice(i, j), items[j]);
    i = j + 1;
  }
}

function cssDeclarations(css) {
  const out = { declarations: [], blocks: [] };
  readCssContents(cssComponents(tokenizeCss(css)), [], out);
  return out;
}

const PLACED_TOKENS = ["--shadow-card", "--shadow-input", "--shadow-guided", "--surface-card", "--surface-input", "--border-card", "--border-control"];
const NEUMORPHIC_TOKENS = ["--border-card", "--border-control", "--shadow-card", "--shadow-guided", "--shadow-input"];
const ROOT_SELECTOR = ":root";
const NEUMORPHIC_SELECTOR = 'html[data-theme="neumorphic"]';
const DARK_SELECTOR = ':root[data-color-mode="dark"]';
const DARK_MEDIA = "@media (prefers-color-scheme: dark)";

function tokenPlacementProblems(css) {
  const { declarations, blocks } = cssDeclarations(css);
  const isDark = (path) => path.some((head) => head === DARK_SELECTOR || head === DARK_MEDIA);
  const problems = [];
  if (!blocks.some((path) => path.length === 1 && path[0] === DARK_SELECTOR)) problems.push(`${DARK_SELECTOR} 블록이 있어야 검사가 의미 있다`);
  if (!blocks.some((path) => path.length === 2 && path[0] === DARK_MEDIA)) problems.push(`${DARK_MEDIA} 안의 규칙이 있어야 검사가 의미 있다`);
  for (const token of PLACED_TOKENS) {
    const found = declarations.filter((d) => d.name === token).map((d) => d.path);
    const places = found.map((path) => path.join(" > ") || "(최상위)");
    const count = (selector) => found.filter((path) => path.length === 1 && path[0] === selector).length;
    if (count(ROOT_SELECTOR) !== 1) {
      problems.push(`${token}: ${ROOT_SELECTOR} 블록에 정확히 한 번 선언해야 한다 (찾은 위치: ${places.join(", ") || "없음"})`);
    }
    const neumorphic = count(NEUMORPHIC_SELECTOR);
    if (NEUMORPHIC_TOKENS.includes(token) && neumorphic !== 1) {
      problems.push(`${token}: ${NEUMORPHIC_SELECTOR} 블록에서 한 번 다시 선언해야 한다 (${neumorphic}번)`);
    }
    if (!NEUMORPHIC_TOKENS.includes(token) && neumorphic !== 0) {
      problems.push(`${token}: ${NEUMORPHIC_SELECTOR} 블록에서 다시 선언하지 않고 ${ROOT_SELECTOR} 값을 물려받아야 한다`);
    }
    found.forEach((path, index) => {
      if (isDark(path)) {
        problems.push(`${token}: 다크 블록 ${places[index]}에서 다시 선언하면 안 된다`);
      } else if (path.length !== 1 || (path[0] !== ROOT_SELECTOR && path[0] !== NEUMORPHIC_SELECTOR)) {
        problems.push(`${token}: ${places[index]} 선택자에서 선언하면 안 된다`);
      }
    });
  }
  return problems;
}

test("app.css: 카드·입력·안내 카드 토큰 7개는 :root와 음각양각 블록에서만 선언하고 다크 블록에서는 다시 선언하지 않는다", () => {
  assert.deepEqual(tokenPlacementProblems(read("../web/assets/app.css")), []);
});

test("카드·입력·안내 카드 토큰 위치 검사는 이스케이프·문자열·주석·url·값 안의 블록을 CSS처럼 읽는다", () => {
  const base = read("../web/assets/app.css");
  const problemsWith = (extra) => tokenPlacementProblems(`${base}\n${extra}\n`);

  // 사용자 정의 속성 값에는 {} 블록이 올 수 있다. 블록은 값의 일부이고 재선언은 그대로 잡아야 한다.
  assert.ok(problemsWith(`:root[data-color-mode="dark"] { --shadow-card: { color: red }; }`).some((p) => p.includes("--shadow-card") && p.includes(DARK_SELECTOR)));
  assert.ok(problemsWith(`:root[data-color-mode="dark"] { --x: [ { ; } ]; --shadow-guided: none; }`).some((p) => p.includes("--shadow-guided") && p.includes(DARK_SELECTOR)));
  // 따옴표 없는 url()과 괄호 안의 ; 는 선언을 끊지 않는다.
  assert.deepEqual(problemsWith(`.example { background: url(data:;--shadow-card:0); }`), []);
  assert.deepEqual(problemsWith(`.example { --x: (;--shadow-input: 0); background: url( "a;--border-card:0" ); }`), []);
  // 중첩 규칙 안의 선언은 바깥 다크 블록을 경로에 남긴다.
  assert.ok(problemsWith(`:root[data-color-mode="dark"] { .tab-bar:hover { --shadow-input: none; } }`).some((p) => p.includes("--shadow-input") && p.includes(`${DARK_SELECTOR} > .tab-bar:hover`)));

  // 이스케이프한 이름도 CSS는 같은 속성으로 읽으므로 잡아야 한다.
  assert.ok(problemsWith(String.raw`:root[data-color-mode="dark"] { --shadow-\63 ard: none; }`).some((p) => p.includes("--shadow-card") && p.includes(DARK_SELECTOR)));
  assert.ok(problemsWith(String.raw`:root[data-color-mode="dark"] { --border\-card: 0; }`).some((p) => p.includes("--border-card")));
  // 문자열과 주석 안의 글자는 선언이 아니다.
  assert.deepEqual(problemsWith(`.example { content: "; --shadow-card: 0;"; }`), []);
  assert.deepEqual(problemsWith(`.example { content: '} --surface-card: red; {'; }`), []);
  assert.deepEqual(problemsWith(`:root[data-color-mode="dark"] { /* --shadow-card: none; */ }`), []);
  // 평범한 재선언도 선택자와 함께 알린다.
  assert.ok(problemsWith(`@media (prefers-color-scheme: dark) { :root:not([data-color-mode="light"]) { --surface-input: red; } }`).some((p) => p.includes("--surface-input") && p.includes(DARK_MEDIA)));
  assert.ok(problemsWith(`${NEUMORPHIC_SELECTOR} { --surface-card: red; }`).some((p) => p.includes("--surface-card") && p.includes(NEUMORPHIC_SELECTOR)));
  assert.ok(problemsWith(`.answer-card { --border-control: 0; }`).some((p) => p.includes("--border-control") && p.includes(".answer-card")));
});
