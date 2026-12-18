import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mountAppearance } from "../web/assets/appearance.mjs";
import { SHORTCUTS } from "../web/assets/home.mjs";

const read = (path) => readFileSync(new URL(`../web/${path}`, import.meta.url), "utf8");
const colorKey = "aio.appearance.color.v1";
const effectKey = "aio.appearance.effect.v1";
const colors = ["system", "light", "dark"];
const effects = ["neumorphic", "basic"];
const lightBg = "#EEF1F6";
const darkBg = "#20232E";
const media = (scheme) => `(prefers-color-scheme: ${scheme})`;
const neumorphic = 'html[data-theme="neumorphic"]';
const pressedCalendarView = '.calendar-viewswitch button[aria-pressed="true"]';
const recessedCalendarSelection = `${neumorphic} .calendar-day.is-selected,\n${neumorphic} ${pressedCalendarView}`;
const calendarSelectionShadow = /box-shadow:\s*inset 0 0 0 2px var\(--color-school-blue\),\s*var\(--shadow-recessed\);/;

test("생각 과정 요약 줄이 화면 효과에 맞는 경계와 펼침 화살표를 표시한다", () => {
  const css = read("assets/app.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const rule = (selector) => {
    const match = rules.find(([, selectors]) => selectors.trim() === selector);
    assert.ok(match, selector);
    return match[2];
  };

  const flat = rule(":root");
  const effect = rule('html[data-theme="neumorphic"]');
  assert.match(flat, /--border-control:\s*1px solid var\(--color-control-border\);/);
  assert.match(flat, /--shadow-input:\s*none;/);
  assert.match(flat, /--touch:\s*44px;/);
  assert.match(effect, /--border-control:\s*0;/);
  assert.match(effect, /--shadow-input:\s*var\(--shadow-recessed\);/);
  const panel = rule(".thinking");
  assert.match(panel, /border:\s*var\(--border-control\);/);
  assert.match(panel, /box-shadow:\s*var\(--shadow-input\);/);

  const summary = rule(".thinking-summary");
  assert.match(summary, /min-height:\s*var\(--touch\);/);
  assert.match(summary, /list-style:\s*none;/);
  assert.match(rule(".thinking-summary::-webkit-details-marker"), /display:\s*none;/);
  assert.match(rule(".thinking-title"), /overflow-wrap:\s*anywhere;/);

  const chevron = rule(".thinking-chevron");
  const expanded = rule(".thinking[open] .thinking-chevron");
  assert.match(chevron, /flex-shrink:\s*0;/);
  assert.match(expanded, /transform:\s*rotate\(180deg\);/);
  for (const state of [chevron, expanded]) {
    assert.doesNotMatch(state, /\btransition(?:-[\w-]+)?\s*:/);
  }
});


test("일정 필터는 라벨과 선택 상자를 띄우고 버튼 색을 즉시 바꾼다", () => {
  const css = read("assets/app.css");
  const label = css.match(/\.calendar-controls > label\s*\{([^}]+)\}/)?.[1];
  assert.ok(label);
  assert.match(label, /display:\s*inline-flex;/);
  assert.match(label, /align-items:\s*center;/);
  assert.match(label, /gap:\s*6px;/);

  const selects = css.match(/\.calendar-controls select\s*\{([^}]+)\}/)?.[1];
  const buttons = css.match(/\.calendar-viewswitch button,\s*\.calendar-nav button\s*\{([^}]+)\}/)?.[1];
  assert.match(css, /--touch:\s*44px;/);
  for (const rule of [selects, buttons]) {
    assert.ok(rule);
    assert.match(rule, /min-width:\s*var\(--touch\);/);
    assert.match(rule, /min-height:\s*var\(--touch\);/);
  }
  assert.doesNotMatch(buttons, /\btransition(?:-[\w-]+)?\s*:/);
});

test("일정 평면 보기 전환의 공유 경계는 선택과 관계없이 목록 왼쪽의 강조선 하나다", () => {
  const css = read("assets/app.css").replace(/\r\n/g, "\n");
  const view = read("assets/calendar-view.mjs");
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const rule = (selector) => {
    const match = rules.find(([, selectors]) => selectors.trim() === selector);
    assert.ok(match, selector);
    return match[2];
  };

  assert.match(view, /const calendarButton = element\("button", "button-secondary", "달력"\);/);
  assert.match(view, /const listButton = element\("button", "button-secondary", "목록"\);/);
  assert.match(view, /switcher\.append\(calendarButton, listButton\);/);
  for (const [button, mode] of [["calendarButton", "calendar"], ["listButton", "list"]]) {
    assert.ok(view.includes(`${button}.setAttribute("aria-pressed", String(mode === "${mode}"));`));
    assert.ok(view.includes(`${button}.addEventListener("click", () => { mode = "${mode}"; renderCalendar(); });`));
  }

  const group = ".calendar-viewswitch";
  const selected = `${group} button[aria-pressed="true"]`;
  const buttons = rule(`${group} button,\n.calendar-nav button`);
  assert.match(rule(":root"), /--border-control:\s*1px solid var\(--color-control-border\);/);
  assert.match(rule(":root"), /--touch:\s*44px;/);
  assert.match(buttons, /\bborder:\s*var\(--border-control\);/);
  assert.match(buttons, /min-width:\s*var\(--touch\);/);
  assert.match(buttons, /min-height:\s*var\(--touch\);/);
  assert.match(rule(`${group} button:first-child:not(:last-child)`), /border-right-width:\s*0;/);
  assert.doesNotMatch(rule(`${group} button + button`), /\bborder-left(?:-width)?\s*:/);
  assert.match(rule(selected), /\bborder-color:\s*var\(--color-school-blue\);/);
  assert.match(rule(`${selected} + button`), /border-left-color:\s*var\(--color-school-blue\);/);

  const effect = 'html[data-theme="neumorphic"]';
  assert.match(rule(effect), /--border-control:\s*0;/);
  const raised = rules.find(([, selector]) => selector.trim().startsWith(`${effect} :is(`) &&
    selector.includes(`${group} button,`));
  assert.ok(raised, "음각양각 보기 버튼의 기본 모습");
  assert.match(rule(recessedCalendarSelection), calendarSelectionShadow);
  assert.match(raised[2], /box-shadow:\s*var\(--shadow-raised\);/);
  assert.match(raised[2], /\bborder-color:\s*transparent;/);
  const active = rules.find(([, selector]) => selector.includes(group + " button,") && selector.trim().endsWith(":active"));
  const selection = rules.find(([, selector]) => selector.trim() === recessedCalendarSelection);
  assert.ok(active && selection && active.index < selection.index, "누르는 동안에도 선택 강조선이 남는다");
});

function element(attrs = {}) {
  const values = new Map(Object.entries(attrs));
  return {
    getAttribute: (name) => values.get(name) ?? null,
    setAttribute: (name, value) => values.set(name, String(value)),
    removeAttribute: (name) => values.delete(name),
  };
}

function fakeDocument(dark = false) {
  const documentElement = element({ "data-theme": "neumorphic" });
  const toggle = element();
  const status = { textContent: "" };
  const events = new Map();
  const systemDark = {
    matches: dark,
    addEventListener: (name, listener) => events.set(name, listener),
  };
  toggle.addEventListener = (name, listener) => events.set(name, listener);
  toggle.click = () => events.get("click")();
  const metas = [
    element({ content: lightBg, media: media("light") }),
    element({ content: darkBg, media: media("dark") }),
  ];
  const radios = { color: new Map(), effect: new Map() };
  for (const [group, choices] of [["color", colors], ["effect", effects]]) {
    for (const value of choices) {
      const radio = element({ "data-appearance": group, type: "radio", name: group, value });
      const events = new Map();
      Object.assign(radio, {
        value,
        checked: false,
        addEventListener: (name, listener) => events.set(name, listener),
        select() {
          for (const item of radios[group].values()) item.checked = item === radio;
          events.get("change")({ target: radio, currentTarget: radio });
        },
      });
      radios[group].set(value, radio);
    }
  }
  const doc = {
    documentElement,
    defaultView: {
      matchMedia(query) {
        assert.equal(query, media("dark"));
        return systemDark;
      },
    },
    getElementById(id) {
      assert.ok(id === "theme-toggle" || id === "theme-status", id);
      return id === "theme-toggle" ? toggle : status;
    },
    querySelectorAll(selector) {
      if (selector === 'meta[name="theme-color"]') return metas;
      if (selector === "input[data-appearance]") return [...radios.color.values(), ...radios.effect.values()];
      throw new Error(`Unexpected selector: ${selector}`);
    },
  };
  return {
    doc, radios, metas, toggle, status, systemDark, root: documentElement,
    setSystemDark(matches) {
      systemDark.matches = matches;
      events.get("change")();
    },
  };
}

function storageFixture(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}

test("색 모드 안내는 버튼을 누를 때만 마지막 클릭부터 2초간 표시한다", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const screen = fakeDocument();
  mountAppearance({ doc: screen.doc, storage: storageFixture(), setTimeout, clearTimeout });
  assert.equal(screen.status.textContent, "");
  screen.setSystemDark(true);
  assert.equal(screen.status.textContent, "");
  screen.radios.color.get("light").select();
  screen.radios.effect.get("basic").select();
  assert.equal(screen.status.textContent, "");

  screen.toggle.click();
  assert.equal(screen.status.textContent, "다크 모드");
  assert.equal(screen.toggle.getAttribute("aria-label"), "라이트 모드로 바꾸기");
  t.mock.timers.tick(1500);
  screen.toggle.click();
  assert.equal(screen.status.textContent, "라이트 모드");
  assert.equal(screen.toggle.getAttribute("aria-label"), "다크 모드로 바꾸기");
  t.mock.timers.tick(1999);
  assert.equal(screen.status.textContent, "라이트 모드");
  t.mock.timers.tick(1);
  assert.equal(screen.status.textContent, "");
});

function assertAppearance({ root, radios, metas, toggle, systemDark }, color, effect) {
  assert.equal(root.getAttribute("data-color-mode"), color);
  assert.equal(root.getAttribute("data-theme"),
    effect === "neumorphic" ? "neumorphic" : null);
  for (const [group, expected] of [["color", color], ["effect", effect]]) {
    for (const [value, radio] of radios[group]) {
      assert.equal(radio.checked, expected === value, `${group}: ${value}`);
      assert.equal(radio.getAttribute("aria-checked"), String(expected === value));
    }
  }
  assert.deepEqual(metas.map((meta) => [meta.getAttribute("media"), meta.getAttribute("content")]),
    color === "system"
      ? [[media("light"), lightBg], [media("dark"), darkBg]]
      : [["all", color === "light" ? lightBg : darkBg], ["all", color === "light" ? lightBg : darkBg]]);
  const dark = color === "system" ? systemDark.matches : color === "dark";
  assert.equal(toggle.getAttribute("aria-label"), dark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기");
}

test("화면 설정은 두 값을 따로 복원하고 기기에 저장한다", () => {
  const screen = fakeDocument();
  const storage = storageFixture({ [colorKey]: "dark", [effectKey]: "neumorphic" });
  mountAppearance({ doc: screen.doc, storage });
  assertAppearance(screen, "dark", "neumorphic");
  assert.equal(screen.status.textContent, "");

  screen.radios.color.get("light").select();
  assertAppearance(screen, "light", "neumorphic");
  assert.equal(storage.data.get(colorKey), "light");
  assert.equal(storage.data.get(effectKey), "neumorphic");
  screen.radios.effect.get("basic").select();
  assertAppearance(screen, "light", "basic");
  assert.equal(storage.data.get(colorKey), "light");
  assert.equal(storage.data.get(effectKey), "basic");
  screen.radios.color.get("system").select();
  assertAppearance(screen, "system", "basic");
  assert.equal(storage.data.get(colorKey), "system");
});

test("아이폰 상태 막대 글자색은 고른 색 모드를 따르고 실패해도 화면은 바뀐다", async () => {
  const styles = [];
  const systemBars = { setStyle: async ({ style }) => { styles.push(style); } };
  const screen = fakeDocument();
  mountAppearance({ doc: screen.doc, storage: storageFixture({ [colorKey]: "dark" }), systemBars });
  assert.deepEqual(styles, ["DARK"], "저장한 다크는 시작할 때 흰 글자로 바꾼다");
  screen.radios.color.get("light").select();
  screen.radios.color.get("system").select();
  assert.deepEqual(styles, ["DARK", "LIGHT", "DEFAULT"]);
  screen.toggle.click();
  assert.equal(styles.at(-1), "DARK");

  for (const setStyle of [() => { throw new Error("가상 플러그인 오류"); }, async () => { throw new Error("가상 플러그인 오류"); }]) {
    const broken = fakeDocument();
    mountAppearance({ doc: broken.doc, storage: storageFixture(), systemBars: { setStyle } });
    broken.radios.color.get("dark").select();
    assertAppearance(broken, "dark", "neumorphic");
  }
  await new Promise((resolve) => { setImmediate(resolve); });
});

test("시스템 색과 음각양각이 기본값이고 기존 basic은 평면으로 복원한다", () => {
  for (const [initial, color, effect] of [
    [{}, "system", "neumorphic"],
    [{ [colorKey]: "sepia", [effectKey]: "neumorphic" }, "system", "neumorphic"],
    [{ [colorKey]: "dark", [effectKey]: "raised" }, "dark", "neumorphic"],
    [{ [effectKey]: "basic" }, "system", "basic"],
  ]) {
    const screen = fakeDocument();
    mountAppearance({ doc: screen.doc, storage: storageFixture(initial) });
    assertAppearance(screen, color, effect);
  }
});

test("저장소가 없거나 읽고 쓰지 못해도 현재 화면과 브라우저 색을 바꾼다", () => {
  const fail = () => { throw new Error("가상 저장소 오류"); };
  const unavailable = [null, { getItem: fail, setItem: fail }];
  for (const storage of unavailable) {
    const screen = fakeDocument();
    mountAppearance({ doc: screen.doc, storage });
    assertAppearance(screen, "system", "neumorphic");
    screen.toggle.click();
    assertAppearance(screen, "dark", "neumorphic");
    screen.radios.color.get("dark").select();
    screen.radios.effect.get("neumorphic").select();
    assertAppearance(screen, "dark", "neumorphic");
    screen.radios.color.get("system").select();
    assertAppearance(screen, "system", "neumorphic");
  }
});

test("상단 버튼은 시스템 라이트·다크를 반대로 바꾸고 저장한 색은 다시 열어도 복원한다", () => {
  for (const dark of [false, true]) {
    const screen = fakeDocument(dark);
    const storage = storageFixture();
    mountAppearance({ doc: screen.doc, storage });
    assertAppearance(screen, "system", "neumorphic");
    screen.toggle.click();
    const color = dark ? "light" : "dark";
    assertAppearance(screen, color, "neumorphic");
    assert.equal(storage.data.get(colorKey), color);

    const reopened = fakeDocument(!dark);
    mountAppearance({ doc: reopened.doc, storage });
    assertAppearance(reopened, color, "neumorphic");
    reopened.setSystemDark(dark);
    assertAppearance(reopened, color, "neumorphic");
    reopened.radios.color.get("system").select();
    assertAppearance(reopened, "system", "neumorphic");
    reopened.setSystemDark(!dark);
    assertAppearance(reopened, "system", "neumorphic");
    assert.equal(storage.data.get(colorKey), "system");
    reopened.toggle.click();
    assertAppearance(reopened, dark ? "dark" : "light", "neumorphic");
  }
});

test("스크립트 실행 전에도 시스템 색에 맞는 meta가 있고 더보기는 네이티브 라디오를 쓴다", () => {
  const html = read("index.html");
  assert.match(html, /<html\b[^>]*data-theme="neumorphic"/);
  const toggle = html.match(/<button\b[^>]*id="theme-toggle"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? "";
  assert.match(toggle, /type="button"/);
  assert.match(toggle, /aria-label="(?:다크|라이트) 모드로 바꾸기"/);
  assert.match(html, /<\/button>\s*<span id="theme-status" class="theme-status" role="status"><\/span>\s*<\/div>\s*<\/header>/);
  for (const icon of ["sun", "moon"]) {
    assert.match(toggle, new RegExp('<svg\\b[^>]*class="theme-icon-' + icon + '"[^>]*width="20" height="20"'));
  }
  const metas = [...html.matchAll(/<meta\b[^>]*name="theme-color"[^>]*>/g)].map(([tag]) => [
    tag.match(/\bmedia="([^"]+)"/)?.[1],
    tag.match(/\bcontent="([^"]+)"/)?.[1],
  ]);
  assert.deepEqual(metas, [[media("light"), lightBg], [media("dark"), darkBg]]);
  const more = html.match(/<section[^>]*data-view="more"[\s\S]*?<\/main>/)?.[0] ?? "";
  assert.match(more, /화면 설정/);
  const inputs = [...more.matchAll(/<input\b[^>]*>/g)].map(([tag]) =>
    Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]+)"/g)].map(([, key, value]) => [key, value])));
  for (const [group, choices] of [["color", colors], ["effect", effects]]) {
    const radios = inputs.filter((input) => input["data-appearance"] === group);
    assert.deepEqual(radios.map((radio) => radio.value), choices);
    assert.ok(radios.every((radio) => radio.type === "radio" && radio.name && radio.name === radios[0].name));
  }
  assert.notEqual(inputs[0].name, inputs.at(-1).name);
  assert.match(more, /value="neumorphic"[^>]*\bchecked\b[^>]*>음각양각/);
  assert.match(more, /value="basic"[^>]*>평면/);
});

function luminance(hex) {
  return hex.slice(1).match(/../g).reduce((sum, channel, index) => {
    const value = Number.parseInt(channel, 16) / 255;
    const linear = value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    return sum + linear * [0.2126, 0.7152, 0.0722][index];
  }, 0);
}

function assertContrast(foreground, background, minimum, label) {
  assert.match(foreground ?? "", /^#[\da-f]{6}$/i, label);
  assert.match(background ?? "", /^#[\da-f]{6}$/i, label);
  const levels = [luminance(foreground), luminance(background)];
  const ratio = (Math.max(...levels) + 0.05) / (Math.min(...levels) + 0.05);
  assert.ok(ratio >= minimum, `${label}: ${ratio.toFixed(2)}:1 < ${minimum}:1`);
}

test("라이트·다크 토큰의 본문과 채움 글자는 4.5:1이고 컨트롤 경계는 3:1이다", () => {
  const css = read("assets/app.css");
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const tokens = (body) => Object.fromEntries(
    [...body.matchAll(/--color-([\w-]+):\s*([^;]+);/g)].map(([, key, value]) => [key, value.trim()]));
  const light = tokens(rules.find(([, selector]) => selector.trim() === ":root")?.[2] ?? "");
  const darkRule = rules.find(([, selector, body]) => selector.includes('[data-color-mode="dark"]')
    && tokens(body).paper === darkBg);
  assert.ok(darkRule, "dark palette");
  const dark = { ...light, ...tokens(darkRule[2]) };
  const systemRule = css.match(/@media \(prefers-color-scheme: dark\)\s*\{[^{}]+\{([^{}]*)\}/)?.[1] ?? "";
  assert.deepEqual({ ...light, ...tokens(systemRule) }, dark, "system dark uses the same palette");
  const shadows = (body) => [...body.matchAll(/--shadow-(?:raised|recessed):[^;]+;/g)].map(([rule]) => rule);
  assert.deepEqual(shadows(systemRule), shadows(darkRule[2]));
  assert.deepEqual(shadows(rules.find(([, selector]) => selector.trim() === ":root")[2]), [
    "--shadow-raised: 5px 5px 12px rgba(150,163,188,.5), -5px -5px 12px rgba(255,255,255,.95);",
    "--shadow-recessed: inset 3px 3px 8px rgba(150,163,188,.55), inset -3px -3px 8px rgba(255,255,255,.95);",
  ]);
  assert.deepEqual(shadows(darkRule[2]), [
    "--shadow-raised: 6px 6px 14px rgba(8,9,14,.62), -6px -6px 14px rgba(74,80,100,.3);",
    "--shadow-recessed: inset 4px 4px 9px rgba(8,9,14,.66), inset -4px -4px 9px rgba(74,80,100,.34);",
  ]);

  for (const [palette, expected] of [[light, {
    paper: lightBg, surface: lightBg, text: "#16253B", "text-muted": "#4E5F78",
    "school-blue": "#005B96",
  }], [dark, {
    paper: darkBg, surface: darkBg, text: "#F1EBDD", "text-muted": "#B7AF9F",
    "school-blue": "#F2C14E",
  }]]) {
    const resolve = (key) => {
      const value = palette[key];
      const alias = value?.match(/^var\(--color-([\w-]+)\)$/)?.[1];
      return alias ? resolve(alias) : value?.toUpperCase();
    };
    for (const [key, hex] of Object.entries(expected)) assert.equal(resolve(key), hex, key);
    const faces = ["paper", "surface", "raised"].filter((key) => palette[key]);
    for (const face of faces) {
      for (const ink of ["text", "text-muted", "school-blue", "sky-text", "success", "warn", "error"]) {
        assertContrast(resolve(ink), resolve(face), 4.5, `${expected.paper} ${ink} on ${face}`);
      }
      assertContrast(resolve("control-border"), resolve(face), 3, `${expected.paper} control on ${face}`);
      assertContrast(resolve("school-blue"), resolve(face), 3, `${expected.paper} focus on ${face}`);
    }
    for (const fill of ["yellow", "coral"]) {
      assertContrast(resolve("navy"), resolve(fill), 4.5, `navy on ${fill}`);
    }
    assertContrast(resolve("on-accent"), resolve("school-blue"), 4.5, "text on accent");
  }
});

test("달력 분류 칩과 주말 틴트 토큰은 세 색 블록에 있고 대비를 지킨다", () => {
  const css = read("assets/app.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const tokens = (body) => Object.fromEntries(
    [...body.matchAll(/--color-([\w-]+):\s*([^;]+);/g)].map(([, key, value]) => [key, value.trim()]));
  const block = (pattern) => tokens(css.match(pattern)?.[1] ?? "");
  const light = block(/(?:^|\})\s*:root\s*\{([^{}]*)\}/);
  const dark = { ...light, ...block(/:root\[data-color-mode="dark"\]\s*\{([^{}]*)\}/) };
  const system = { ...light, ...block(/@media \(prefers-color-scheme: dark\)\s*\{[^{}]+\{([^{}]*)\}/) };
  const categories = ["enroll", "exam", "holiday", "register", "other"];
  const keys = ["cal-weekend", ...categories.flatMap((name) => [`cal-${name}-bg`, `cal-${name}-ink`])];
  const darkOwn = block(/:root\[data-color-mode="dark"\]\s*\{([^{}]*)\}/);
  const systemOwn = block(/@media \(prefers-color-scheme: dark\)\s*\{[^{}]+\{([^{}]*)\}/);
  for (const key of keys) {
    assert.ok(light[key] && darkOwn[key] && systemOwn[key], `${key} in light, dark and system dark`);
    assert.equal(systemOwn[key], darkOwn[key], `${key} system dark matches dark`);
  }
  for (const [label, palette] of [["light", light], ["dark", dark], ["system", system]]) {
    const resolve = (key) => {
      const alias = palette[key]?.match(/^var\(--color-([\w-]+)\)$/)?.[1];
      return alias ? resolve(alias) : palette[key]?.toUpperCase();
    };
    const card = resolve("raised") ?? resolve("surface");
    for (const name of categories) {
      assertContrast(resolve(`cal-${name}-ink`), resolve(`cal-${name}-bg`), 4.5, `${label} ${name} chip`);
      assertContrast(resolve(`cal-${name}-ink`), card, 3, `${label} ${name} dot on card`);
      assertContrast(resolve(`cal-${name}-ink`), resolve("cal-weekend"), 3, `${label} ${name} dot on weekend`);
      // 막대 채움은 칸 배경과 거의 같아(금~일 등록 일정의 토요일 칸 약 1.02:1) 경계는 글자색 외곽선이 맡는다.
      for (const [face, back] of [["card", card], ["weekend", resolve("cal-weekend")]]) {
        assertContrast(resolve(`cal-${name}-ink`), back, 3, `${label} ${name} bar outline on ${face}`);
      }
    }
    for (const ink of ["text", "text-muted"]) {
      assertContrast(resolve(ink), resolve("cal-weekend"), 4.5, `${label} ${ink} on weekend tint`);
    }
    assertContrast(resolve("school-blue"), resolve("cal-weekend"), 3, `${label} selected ring on weekend`);
  }
});

test("달력 격자는 9% 헤어라인과 대체 경계를 쓰고 좁은 화면에서 막대 대신 점을 보인다", () => {
  const css = read("assets/app.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const rule = (selector) => {
    const at = css.indexOf(`${selector} {`);
    assert.ok(at >= 0, selector);
    return css.slice(at, css.indexOf("}", at));
  };
  assert.match(rule(".calendar-month"), /--calendar-line:\s*var\(--color-border\)/);
  assert.match(css, /@supports \(color: color-mix\(in srgb, red 9%, transparent\)\)\s*\{\s*\.calendar-month\s*\{\s*--calendar-line:\s*color-mix\(in srgb, var\(--color-text\) 9%, transparent\);/);
  assert.match(rule(".calendar-week"), /grid-template-columns:\s*repeat\(7, minmax\(var\(--touch\), 1fr\)\)/);
  assert.match(rule(".calendar-bars"), /grid-template-columns:\s*repeat\(7, minmax\(var\(--touch\), 1fr\)\)/);
  assert.match(rule(".calendar-month"), /overflow-x:\s*auto/);
  assert.match(rule(".calendar-bars"), /pointer-events:\s*none/, "막대는 칸 누르기를 막지 않는다");
  const bar = rule(".calendar-bar");
  assert.match(bar, /border:\s*1px solid var\(--cal-ink, var\(--color-cal-other-ink\)\)/, "막대 기간 경계는 분류 글자색 외곽선");
  assert.match(bar, /line-height:\s*calc\(var\(--calendar-bar-height\) - 2px\)/, "외곽선 두께만큼 줄 높이를 줄인다");
  assert.match(rule(".calendar-bar.is-continued-before"), /border-left-width:\s*0/);
  assert.match(rule(".calendar-bar.is-continued-after"), /border-right-width:\s*0/);
  assert.match(rule(".calendar-day.is-weekend"), /background:\s*var\(--color-cal-weekend\)/);
  assert.match(rule(".calendar-day.is-outside"), /color:\s*var\(--color-text-muted\)/);
  assert.match(css, /\.calendar-viewswitch button,\s*\.calendar-nav button \{[^}]*min-width:\s*var\(--touch\);\s*min-height:\s*var\(--touch\)/);
  for (const name of ["enroll", "exam", "holiday", "register", "other"]) {
    assert.match(css, new RegExp(`\\.calendar-cat-${name} \\{ --cal-bg: var\\(--color-cal-${name}-bg\\); --cal-ink: var\\(--color-cal-${name}-ink\\); \\}`));
  }
  const narrow = [...css.matchAll(/@media \(max-width: 600px\)\s*\{([\s\S]*?)\n\}/g)].map(([, body]) => body).join("\n");
  assert.match(narrow, /\.calendar-bars,\s*\.calendar-more\s*\{\s*display:\s*none;/);
  assert.match(narrow, /\.calendar-dots\s*\{\s*display:\s*flex;/);
  assert.match(narrow, /\.calendar-day\s*\{[^}]*min-height:\s*calc\(var\(--touch\) \+ 6px\)/);
  assert.match(rule(".calendar-dots"), /display:\s*none/, "넓은 화면에서는 점을 숨긴다");
  const calendarAt = css.indexOf(".calendar-month {");
  assert.ok(calendarAt < css.indexOf(".more {"), "달력 규칙은 더보기 구역 앞에 둔다");
  assert.ok(calendarAt < css.lastIndexOf(":focus-visible"));
  assert.doesNotMatch(css.slice(calendarAt, css.indexOf(".more {")), /gradient|backdrop-filter/);
});

test("오늘 원은 숫자에 두고 모드별 선택 그림자는 칸 전체에 둔다", () => {
  const { css, rule } = indicatorCss();
  const cell = ".calendar-day";
  const number = " > :first-child:not(.calendar-dots, .calendar-more)";
  const today = `${cell}.is-today${number}`;
  const selected = `${cell}.is-selected`;

  assert.match(rule(cell + number), /border-radius:\s*var\(--radius-pill\);/);
  assert.match(rule(today), /color:\s*var\(--color-school-blue\);/);
  assert.match(rule(today), /box-shadow:\s*inset 0 0 0 1px var\(--color-school-blue\);/);
  assert.match(rule(selected), /box-shadow:\s*inset 0 0 0 2px var\(--color-school-blue\);/);
  assert.match(rule(recessedCalendarSelection), calendarSelectionShadow);
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (selector.includes(`${cell}.is-today`)) assert.equal(selector.trim(), today);
    if (selector.includes(selected) && selector.includes(">")) {
      assert.doesNotMatch(body, /box-shadow\s*:/, selector);
    }
  }
});

test("달력 와이어프레임은 화면 폭과 입체 효과별로 오늘과 선택을 따로 표시한다", () => {
  const design = readFileSync(new URL("../docs/DESIGN.md", import.meta.url), "utf8");
  assert.match(design, /두 효과 모두 오늘[^\n]*날짜 숫자에 1px 강조색 안쪽 원/);
  for (const width of ["넓은 화면", "좁은 화면"]) {
    const section = design.split(/\r?\n(?=### )/).find((part) => part.startsWith(`### ${width} (`)) ?? "";
    const wireframe = section.match(/```text([\s\S]*?)```/)?.[1] ?? "";
    assert.match(wireframe, /평면[^\n]*격자선[^\n]*주말 배경[^\n]*2px 안쪽 선/);
    assert.match(wireframe, /음각양각[^\n]*볼록한 달력 면[^\n]*오목한 선택 칸[^\n]*2px 안쪽 선/);
    const [flat, raised] = wireframe.split("음각양각");
    assert.match(flat, /\[8\] 선택만, \(10\) 오늘만/);
    assert.match(flat, /\[\(10\)\] 오늘\+선택/);
    assert.match(raised, /\{8\} 선택만, \(10\) 오늘만/);
    assert.match(raised, /\{\(10\)\} 오늘\+선택/);
    assert.doesNotMatch(wireframe, /┃/);
  }
});

test("달력은 320px과 375px에서 두 색·두 입체 효과 모두 44px 이상인 일곱 열을 확보한다", () => {
  const { css, rule } = indicatorCss();
  const px = (body, property) => Number(body.match(new RegExp(property + ":\\s*(\\d+)px;"))?.[1]);
  const gap = px(css, "--gap");
  const touch = px(css, "--touch");
  const month = rule(".calendar-month");
  const flatBorder = Number(month.match(/border:\s*(\d+)px solid var\(--calendar-line\);/)?.[1]);
  const effect = 'html[data-theme="neumorphic"]';
  assert.equal(gap, 16);
  assert.equal(touch, 44);
  assert.match(rule(".app-main"), /padding:\s*var\(--gap\) var\(--gap\) /);
  const columns = Number(rule(".calendar-week")
    .match(/grid-template-columns:\s*repeat\((\d+), minmax\(var\(--touch\), 1fr\)\)/)?.[1]);
  assert.equal(columns, 7);
  assert.doesNotMatch(rule(".calendar-week"), /\b(?:column-)?gap:/);
  assert.match(month, /margin-inline:\s*min\(0px, calc\(\(100% - 7 \* var\(--touch\) - 2px\) \/ 2\)\);/);
  assert.equal(flatBorder * 2, 2);
  assert.match(rule(effect + " .calendar-month"), /border-width:\s*0;/);
  assert.doesNotMatch(css, /@media \(max-width: 380px\)\s*\{[^{}]*\.calendar-month/);
  const narrow = css.match(/@media \(max-width: 600px\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/)?.[1] ?? "";
  const heightExtra = Number(narrow.match(/\.calendar-day\s*\{[^}]*min-height:\s*calc\(var\(--touch\) \+ (\d+)px\)/)?.[1]);
  assert.ok(touch + heightExtra >= 44);
  for (const viewport of [320, 375]) {
    for (const color of ["light", "dark"]) {
      for (const theme of effects) {
        const label = [viewport, color, theme].join(" / ");
        const allowance = viewport - 2 * gap;
        const margin = Math.min(0, (allowance - columns * touch - 2) / 2);
        const inset = gap + margin;
        const border = theme === "basic" ? flatBorder : 0;
        assert.equal(inset, viewport === 375 ? 16 : 5, label);
        assert.ok(inset >= 0 && (viewport - 2 * inset - 2 * border) / columns >= touch, label);
      }
    }
  }
});

test("음각양각 달력은 격자선과 주말 채움을 지우고 고른 날에 오목 그림자와 강조선을 둔다", () => {
  const { css, rule } = indicatorCss();
  const effect = 'html[data-theme="neumorphic"]';
  assert.match(css, /html\[data-theme="neumorphic"\] \.calendar-week \+ \.calendar-week,\s*html\[data-theme="neumorphic"\] \.calendar-day,\s*html\[data-theme="neumorphic"\] \.calendar-week > \[role="columnheader"\] \+ \[role="columnheader"\]\s*\{\s*border-width:\s*0;/);
  assert.match(rule(effect + " .calendar-day.is-weekend"), /background:\s*transparent;/);
  assert.match(rule(effect + " .calendar-day"), /border-radius:\s*var\(--radius-control\);/);
  assert.match(css, /--radius-control:\s*[1-9]\d*px;/);
  assert.match(rule(recessedCalendarSelection), calendarSelectionShadow);
  assert.match(css, /--shadow-recessed:\s*inset /);
  assert.match(css, /--focus-width:\s*2px;/);
  assert.match(rule(":focus-visible"), /outline:\s*var\(--focus-width\) solid var\(--focus-color\);/);
});

test("일정은 보이는 컨트롤과 결과 사이에만 간격을 둔다", () => {
  const { css, rule } = indicatorCss();
  assert.match(css, /#calendar-root,\s*\.calendar-panel\s*\{\s*display:\s*grid;\s*grid-template-columns:\s*minmax\(0, 1fr\);\s*gap:\s*var\(--gap\);/);
  assert.match(rule(".calendar-list:empty"), /display:\s*none;/);
  assert.match(rule("[hidden]"), /display:\s*none !important;/);
  for (const list of [".calendar-list", ".calendar-day-list"]) {
    assert.match(rule(list), /gap:\s*var\(--gap\);/);
  }
  const view = read("assets/calendar-view.mjs");
  assert.match(view, /root\.replaceChildren\(controls, status, retry, switcher, panel, list\)/);
  assert.match(view, /panel\.append\(grid, dayList\)/);
});

// 분류색은 CSS만으로 정할 수 없고 카드 렌더러가 calendar-cat-* 클래스를 붙여야 한다.
// CSS 규칙만 보던 검사는 렌더러 누락을 놓쳤으므로, 달력 보기가 합쳐진 코드에서는 렌더러 원문을 직접 본다.
function integratedCalendarSource(t) {
  const source = read("assets/calendar-view.mjs");
  if (process.env.AIO_REQUIRE_FULL_SHELL === "1" || source.includes("calendar-month")) return source;
  t.skip("달력 보기 모듈이 아직 이 체크아웃에 합쳐지지 않았음");
  return null;
}

test("통합 달력 보기: 목록·고른 날 공통 카드 렌더러가 분류 클래스를 붙인다", (t) => {
  const source = integratedCalendarSource(t);
  if (source === null) return;
  const renderer = source.match(/^([ \t]*)(?:export\s+)?function renderEvent\s*\([^)]*\)\s*\{([\s\S]*?)\r?\n\1\}/m);
  assert.ok(renderer, "목록과 고른 날 목록이 함께 쓰는 renderEvent 함수");
  const body = renderer[2];
  assert.match(body, /element\("article", `card calendar-event\b/, "일정 카드는 공통 카드 스타일을 쓴다");
  assert.match(source, /const list = element\("div", "calendar-list"\)/);
  assert.match(source, /list\.replaceChildren\(\.\.\.events\.map\(renderEvent\)\)/);
  assert.match(source, /dayList = element\("div", "calendar-day-list"\)/);
  assert.match(source, /dayList\.append\(\.\.\.matches\.map\(renderEvent\)\)/);
  assert.match(body, /calendar-cat-|categor|classif/i,
    "목록 보기와 고른 날 목록의 일정 카드에 분류 클래스를 붙인다");
});

test("통합 달력 보기: 격자 첫 행에 일~토 요일 머리를 그린다", (t) => {
  const source = integratedCalendarSource(t);
  if (source === null) return;
  assert.match(source, /["']columnheader["']/);
});

// ---- 아이오 빠른 실행 링 ----

function qaCss() {
  const css = read("assets/app.css").replace(/\/\*[\s\S]*?\*\//g, "");
  // 주석이 일찍 닫히면 남은 설명 줄이 다음 선택자에 붙어 규칙 전체가 버려진다.
  assert.doesNotMatch(css, /\*\//, "주석 밖에 남은 */가 없다");
  assert.match(css, /\}\s*\.qa-defs \{/, ".qa-defs 선택자 앞에는 이전 규칙의 닫는 괄호만 온다");
  const start = css.indexOf(".qa-defs {");
  const end = css.lastIndexOf(":focus-visible");
  assert.ok(start > 0 && start < end, "빠른 실행 링 규칙은 마지막 포커스 규칙 앞에 둔다");
  const block = css.slice(start, end);
  const rule = (selector) => {
    const at = block.indexOf(`${selector} {`);
    assert.ok(at >= 0, selector);
    return block.slice(at, block.indexOf("}", at));
  };
  return { css, block, rule };
}

function palettes() {
  const css = read("assets/app.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const tokens = (body) => Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, key, value]) => [key, value.trim()]));
  const block = (pattern) => tokens(css.match(pattern)?.[1] ?? "");
  const light = block(/(?:^|\})\s*:root\s*\{([^{}]*)\}/);
  const dark = { ...light, ...block(/:root\[data-color-mode="dark"\]\s*\{([^{}]*)\}/) };
  const system = { ...light, ...block(/@media \(prefers-color-scheme: dark\)\s*\{[^{}]+\{([^{}]*)\}/) };
  return [["light", light], ["dark", dark], ["system", system]].map(([label, palette]) => {
    const resolve = (value) => {
      const alias = value?.match(/^var\(--([\w-]+)\)$/)?.[1];
      return alias ? resolve(palette[alias]) : value?.toUpperCase();
    };
    return [label, resolve];
  });
}

test("날짜 칸 규칙에 색 전환이 없다", () => {
  const css = read("assets/app.css").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/\.calendar-day(?![\w-])/.test(selector)) continue;
    for (const [, value] of body.matchAll(/\btransition(?:-property)?\s*:\s*([^;}]+)/gi)) {
      const properties = value.trim().replace(/\s*!important$/i, "");
      if (properties === "none") continue;
      // 속성을 생략한 단축 선언은 all로 적용된다.
      const items = properties.replace(/\([^()]*\)/g, "()").split(",");
      for (const item of items) {
        const property = item.trim().split(/\s+/).find((word) =>
          /^[a-z][\w-]*$/i.test(word) &&
          !/^(?:ease(?:-in|-out|-in-out)?|linear|step-start|step-end|normal|allow-discrete)$/i.test(word));
        assert.ok(property && !/^(?:all|background(?:-[\w-]+)?|[\w-]*color|initial|inherit|unset|revert(?:-layer)?)$/i.test(property),
          `${selector.trim()} { transition: ${value.trim()} }`);
      }
    }
  }
});

function contrastRules() {
  const { rule } = indicatorCss();
  return (selector, property) => {
    const declarations = [...rule(selector).matchAll(new RegExp("^\\s*(?:" + property + ")\\s*:\\s*([^;]+);", "gm"))];
    return declarations.at(-1)?.[1].trim();
  };
}

test("졸업 배지 세 상태의 글자와 필수 경계에 실제 팔레트 대비를 적용한다", () => {
  const value = contrastRules();
  const badge = ".grad-badge";
  const cardFace = value(".card", "background");
  const badgeFace = value(badge, "background");
  const { rule } = indicatorCss();
  assert.match(rule(badge), /border:\s*1px solid /);
  assert.match(rule(badge + '[data-status="needs_check"]'), /border-style:\s*dashed;/);
  for (const [mode, resolve] of palettes()) {
    for (const status of ["met", "short", "needs_check"]) {
      const label = mode + " / " + status;
      const state = badge + '[data-status="' + status + '"]';
      const face = resolve(value(state, "background") ?? badgeFace);
      const border = resolve(value(state, "border-color"));
      assertContrast(resolve(value(state, "color")), face, 4.5, label + " 글자");
      assertContrast(border, resolve(cardFace), 3, label + " 바깥 경계");
      // 다크의 부족 배지는 강조색 면 자체가 바깥 면과 맞닿아 경계를 이룬다.
      if (status !== "short" || mode === "light") assertContrast(border, face, 3, label + " 안쪽 경계");
      if (status === "short") {
        assert.equal(face, mode === "light" ? "#FFD100" : "#F2C14E", label);
        assert.equal(border, mode === "light" ? "#9A5B00" : "#F2C14E", label);
        assert.equal(resolve(value(state, "color")), mode === "light" ? "#0A2540" : "#20232E", label);
      }
    }
  }
});

test("졸업·일정 입력과 일정 보기·더보기 선택 표시는 인접 면과 대비를 지킨다", () => {
  const value = contrastRules();
  const formControl = "[data-demo-form] :is(select, button),\n.calendar-controls select";
  const calendarButton = ".calendar-viewswitch button,\n.calendar-nav button";
  const option = ".appearance-option";
  const checked = option + ":has(input:checked)";
  const focused = option + ":has(input:focus-visible)";
  assert.equal(value(formControl, "border"), "var(--border-control)");
  assert.equal(value(neumorphic, "--border-control"), "0");
  const selectBorder = value(":root", "--border-control")?.match(/^1px solid (\S+)$/)?.[1];
  const calendarEdge = value(pressedCalendarView + " + button", "border-left-color");
  const calendarLine = value(recessedCalendarSelection, "box-shadow")?.match(/^inset 0 0 0 2px ([^,\s]+)/)?.[1];
  const focus = value(focused, "outline")?.match(/^var\(--focus-width\) solid (\S+)$/)?.[1];
  for (const [mode, resolve] of palettes()) {
    const selectFace = resolve(value(formControl, "background"));
    const calendarFace = resolve(value(pressedCalendarView, "background"));
    const optionFace = resolve(value(checked, "background"));
    const cardFace = resolve(value(".card", "background"));
    const paper = resolve(value("body", "background"));
    const controlFace = resolve(value(calendarButton, "background"));
    assertContrast(resolve(value(formControl, "color")), selectFace, 4.5, mode + " 입력 글자");
    assertContrast(resolve(value(pressedCalendarView, "color")), calendarFace, 4.5, mode + " 고른 보기 글자");
    assertContrast(resolve(value(checked, "color")), optionFace, 4.5, mode + " 고른 설정 글자");
    for (const face of [selectFace, cardFace, paper]) {
      assertContrast(resolve(selectBorder), face, 3, mode + " 평면 입력 경계");
    }
    assertContrast(resolve(value(pressedCalendarView, "border-color")), calendarFace, 3, mode + " 고른 보기 경계");
    for (const face of [calendarFace, controlFace]) {
      assertContrast(resolve(calendarEdge), face, 3, mode + " 보기 전환 공유 경계");
    }
    assertContrast(resolve(calendarLine), calendarFace, 3, mode + " 음각양각 고른 보기 선");
    assertContrast(resolve(value(checked, "border-color")), optionFace, 3, mode + " 고른 설정 경계");
    assertContrast(resolve(value(option + " input", "accent-color")), optionFace, 3, mode + " 라디오 강조 표시");
    assertContrast(resolve(focus), cardFace, 3, mode + " 설정 키보드 포커스");
  }
});

test("라이트·명시적 다크·시스템 다크에서 날짜 글자와 오늘·선택 표시가 대비를 지킨다", () => {
  const value = contrastRules();
  const date = ".calendar-day";
  const weekend = date + ".is-weekend";
  const selected = date + ".is-selected";
  const number = " > :first-child:not(.calendar-dots, .calendar-more)";
  const effect = 'html[data-theme="neumorphic"]';
  const backgroundOf = (selector) => value(selector, "background(?:-color)?");
  const board = backgroundOf(".calendar-month");
  const normal = value(date, "color");
  const outside = value(date + ".is-outside", "color");
  const todayNumber = date + ".is-today" + number;
  const today = value(todayNumber, "color");
  const todayLine = value(todayNumber, "box-shadow")?.match(/^inset 0 0 0 1px (\S+)$/)?.[1];
  for (const [mode, resolve] of palettes()) {
    for (const [theme, weekendFace, selectedInk, boardFace, selection] of [
      ["basic", backgroundOf(weekend), value(selected, "color") ?? normal, board, selected],
      ["neumorphic", backgroundOf(effect + " " + weekend),
        value(effect + " " + selected + number, "color"),
        backgroundOf(effect + " .calendar-month") ?? value(effect, "--surface-card") ?? board,
        recessedCalendarSelection],
    ]) {
      const selectionLine = value(selection, "box-shadow")?.match(/^inset 0 0 0 2px ([^,\s]+)/)?.[1];
      for (const [day, rawFace] of [["weekday", boardFace], ["weekend", weekendFace]]) {
        const face = rawFace === "transparent" ? boardFace : rawFace;
        const label = [mode, theme, day].join(" / ");
        const selectedFace = backgroundOf(selection) ?? face;
        const todayFace = backgroundOf(todayNumber) ?? selectedFace;
        for (const [state, ink, fill] of [
          ["normal", normal, face],
          ["outside", outside, backgroundOf(date + ".is-outside") ?? face],
          ["today", today, todayFace],
          ["selected", selectedInk, selectedFace],
        ]) {
          assertContrast(resolve(ink), resolve(fill), 4.5, label + " " + state);
        }
        assertContrast(resolve(todayLine), resolve(todayFace), 3, label + " 오늘 표시");
        assertContrast(resolve(selectionLine), resolve(selectedFace), 3, label + " 선택 표시");
      }
    }
  }
});

test("빠른 실행 링: goo 필터는 아이오 화면 밖 크기 0 장식 SVG에 정해진 값으로 있다", () => {
  const html = read("index.html");
  const svgs = [...html.matchAll(/<svg\b([^>]*)>([\s\S]*?)<\/svg>/g)];
  const defs = svgs.filter(([, , body]) => body.includes('id="aio-goo"'));
  assert.equal(defs.length, 1, "필터 정의는 한 곳");
  const [whole, attrs, body] = defs[0];
  assert.match(attrs, /\baria-hidden="true"/);
  assert.match(attrs, /\bwidth="0"/);
  assert.match(attrs, /\bheight="0"/);
  assert.doesNotMatch(whole, /\sstyle\s*=|xmlns|https?:|href/i, "style 속성·외부 주소 없음");

  const at = html.indexOf(whole);
  assert.ok(at > html.indexOf("</main>") && at > html.indexOf("</nav>"), "아이오 화면 구역과 탭 막대 밖");
  assert.ok(at < html.indexOf("</body>"), "</body> 바로 앞");
  const aio = html.match(/<section class="view" data-view="aio"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.doesNotMatch(aio, /aio-goo|<svg/, "아이오 화면 구역 마크업은 그대로");

  const filter = body.match(/<filter\b([^>]*)>([\s\S]*?)<\/filter>/);
  assert.ok(filter, "filter 요소");
  const filterAttrs = Object.fromEntries([...filter[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]));
  assert.equal(filterAttrs.id, "aio-goo");
  assert.equal(filterAttrs["color-interpolation-filters"], "sRGB");
  // 흐림이 번지는 3σ(30px)만큼 잘리지 않도록 경계 상자 바깥까지 필터 영역을 넓힌다.
  assert.deepEqual([filterAttrs.x, filterAttrs.y, filterAttrs.width, filterAttrs.height], ["-50%", "-50%", "200%", "200%"]);

  const primitives = [...filter[2].matchAll(/<(fe\w+)\b([^>]*)\/?>/g)].map(([, name, rest]) => [name,
    Object.fromEntries([...rest.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]))]);
  assert.deepEqual(primitives.map(([name]) => name), ["feGaussianBlur", "feColorMatrix"]);
  const [[, blur], [, matrix]] = primitives;
  assert.equal(Number(blur.stdDeviation), 10);
  assert.equal(matrix.type, "matrix");
  assert.equal(matrix.in, blur.result, "흐린 결과에 알파 행렬을 건다");
  const values = matrix.values.trim().split(/\s+/).map(Number);
  assert.equal(values.length, 20);
  assert.deepEqual(values.slice(0, 15), [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0], "색 채널은 그대로");
  assert.deepEqual(values.slice(15), [0, 0, 0, 19, -9], "알파 행");

  // 필터 정의 SVG를 display: none으로 숨기면 일부 브라우저가 참조를 잃는다.
  const { rule } = qaCss();
  assert.doesNotMatch(rule(".qa-defs"), /display:\s*none/);
  assert.match(rule(".qa-defs"), /position:\s*absolute/);
});

test("빠른 실행 링: 장식 레이어는 누르기를 막지 않고 버튼·라벨은 필터 밖 44px 이상이다", () => {
  const { css, block, rule } = qaCss();
  assert.doesNotMatch(block, /url\(|gradient|backdrop-filter|filter:/, "CSS 필터·그라데이션·유리 효과 없음");
  // 링은 + 버튼과 떨어진 자리(입력 행 뒤)에 붙어도 트리거 중심에서 펼쳐지도록 화면 고정 레이어에 원점 변수를 쓴다.
  const ring = rule(".qa-ring");
  assert.match(ring, /position:\s*fixed;\s*inset:\s*0;/);
  assert.match(ring, /pointer-events:\s*none/, "닫힌 링 레이어가 화면 누르기를 막지 않는다");
  assert.match(rule(".qa-items"), /top:\s*var\(--qa-origin-y, 0px\);\s*left:\s*var\(--qa-origin-x, 0px\);/);
  // 크기 0 SVG는 그려지지 않으므로 장식 SVG는 화면 전체를 덮는다. viewBox 폭(innerWidth)은 세로 스크롤바를
  // 포함하므로 100%(스크롤바 제외) 대신 같은 기준인 100vw·100dvh로 맞춰 채움이 축소되지 않게 한다.
  const goo = rule(".qa-goo");
  assert.match(goo, /top:\s*0;\s*left:\s*0;\s*width:\s*100vw;\s*height:\s*100vh;\s*height:\s*100dvh;/);
  assert.doesNotMatch(goo, /(?:width|height):\s*100%/, "스크롤바를 뺀 폭은 viewBox와 어긋난다");
  assert.doesNotMatch(goo, /(?:^|[^-])(?:width|height):\s*0/, "장식 SVG viewport는 0이 아니다");
  assert.match(goo, /pointer-events:\s*none/);
  assert.match(goo, /opacity:\s*0/, "닫힌 링의 채움은 + 버튼을 가리지 않는다");
  assert.match(rule('.qa-ring[data-open="true"] .qa-goo'), /opacity:\s*1/);
  assert.match(rule(".qa-blob"), /fill:\s*var\(--color-school-blue\)/);

  const size = Number(rule(".qa-ring").match(/--qa-size:\s*(\d+)px/)?.[1]);
  assert.ok(size >= 44, `버블 지름 ${size}px`);
  // 배치 함수와 채움 원(r = 지름/2)은 설계 문서의 지름을 쓴다. 버튼 지름이 다르면 버튼과 채움 크기가 어긋난다.
  const designDoc = readFileSync(new URL("../docs/DESIGN.md", import.meta.url), "utf8");
  const designSize = Number(designDoc.match(/버블 지름은 `--qa-size: (\d+)px`/)?.[1]);
  assert.equal(size, designSize, "CSS 버블 지름은 설계 문서 값과 같다");
  assert.equal(size, 48, "동작 작업의 배치·채움 원 지름 48px(r 24)과 같다");
  const item = rule(".qa-item");
  assert.match(item, /width:\s*var\(--qa-size\);\s*height:\s*var\(--qa-size\)/);
  assert.match(item, /min-width:\s*var\(--touch\);\s*min-height:\s*var\(--touch\)/);
  assert.match(item, /border:\s*var\(--border-control\)/);
  assert.match(item, /color:\s*var\(--color-on-accent\)/);
  assert.match(item, /pointer-events:\s*none/, "닫힌 버블은 누를 수 없다");
  assert.doesNotMatch(item, /outline/, "포커스는 공통 외곽선을 쓴다");

  // 버튼은 원점에 놓인 .qa-items 안에서, 채움은 viewBox로 원점이 트리거 중심에 맞춰진 SVG 안에서 움직인다.
  // 두 레이어 모두 원점 기준이므로 같은 이동량만 쓰고, 채움에 원점을 다시 더하면 트리거 좌표만큼 밀린다.
  const transformOf = (selector) => rule(selector).match(/transform:\s*([^;]+);/)?.[1].replace(/\s+/g, " ").trim();
  for (const layer of [".qa-blob", ".qa-item"]) {
    assert.equal(transformOf(layer), "translate(0px, 0px) scale(0.4)", `${layer} 닫힘`);
    assert.equal(transformOf(`.qa-ring[data-open="true"] ${layer}`),
      "translate(var(--qa-x, 0px), var(--qa-y, 0px)) scale(1)", `${layer} 열림`);
  }
  assert.equal(transformOf('.qa-ring[data-open="true"] .qa-blob'), transformOf('.qa-ring[data-open="true"] .qa-item'),
    "채움과 버튼은 같은 자리로 펼쳐진다");
  for (const selector of [".qa-blob", '.qa-ring[data-open="true"] .qa-blob']) {
    assert.doesNotMatch(rule(selector), /--qa-origin/, `${selector}는 원점을 다시 더하지 않는다`);
  }
  // 채움 원은 버블마다 하나다. 진입점이 만들지 않는 가운데 원 규칙을 남기면 설계와 화면이 어긋난다.
  assert.doesNotMatch(css, /data-qa-hub/, "가운데 원 규칙을 두지 않는다");
  const design = readFileSync(new URL("../docs/DESIGN.md", import.meta.url), "utf8");
  const ringDoc = design.slice(design.indexOf("## 아이오 빠른 실행 링"));
  assert.ok(ringDoc.length > 0 && design.includes("## 아이오 빠른 실행 링"), "설계 절");
  assert.doesNotMatch(ringDoc, /data-qa-hub|가운데 원 1개|버블 수보다 하나 많다/, "설계도 버블마다 채움 원 하나");
  // 설계 표는 액션 ID 순서와 ko 라벨만 적고, en·zh 문구는 앱 문구 표를 원본으로 삼아 두 벌로 어긋나지 않게 한다.
  const rows = [...ringDoc.matchAll(/^\| (\d) \| `([a-z]+)` \| ([^|]+) \|/gm)].map(([, order, id, ko]) => [order, id, ko.trim()]);
  assert.deepEqual(rows, [["1", "calendar", "학사일정"], ["2", "graduation", "졸업 진단"],
    ["3", "biskit", "BISKIT 추천"], ["4", "handwriting", "손글씨 입력"]]);
  assert.doesNotMatch(ringDoc, /Academic calendar|Graduation check|学年日程|毕业审核/, "실제 화면과 다른 예전 문구");
  assert.match(ringDoc, /--qa-label-x`·`--qa-label-y`/, "배치 함수가 라벨 자리를 넘기는 계약");
  assert.match(rule('.qa-ring[data-open="true"] .qa-item'), /pointer-events:\s*auto/);

  const label = rule(".qa-label");
  assert.match(label, /pointer-events:\s*none/);
  assert.match(label, /white-space:\s*nowrap/);
  assert.match(label, /max-width:\s*calc\(100vw - 8px\)/);
  assert.match(label, /top:\s*50%;\s*left:\s*50%;/, "라벨 기준점은 버블 중심");
  assert.doesNotMatch(label, /bottom:/, "모든 라벨을 버블 위에 고정하지 않는다");
  const decl = (name) => label.match(new RegExp(`--qa-label-${name}:\\s*([^;]+);`))?.[1].replace(/\s+/g, " ").trim();
  assert.deepEqual(Object.fromEntries(["cx", "cy", "gap", "dx", "above", "side", "flip", "dy"].map((name) => [name, decl(name)])), {
    cx: "calc(var(--qa-origin-x, 0px) + var(--qa-x, 0px))",
    cy: "calc(var(--qa-origin-y, 0px) + var(--qa-y, 0px))",
    gap: "calc(var(--qa-size) / 2 + 4px)",
    // 배치 함수가 넘긴 라벨 자리(--qa-label-x·y)가 먼저이고, 방향 규칙은 값이 없을 때의 기본값이다.
    dx: "var(--qa-label-x, calc(-50% + clamp(-50%, var(--qa-x, 0px) * 1000, 50%)))",
    above: "calc(-1 * var(--qa-label-gap) - 100%)",
    side: "calc(var(--qa-label-gap) + clamp(calc(-2 * var(--qa-label-gap) - 100%), var(--qa-y, 0px) * 1000, 0px))",
    flip: "clamp(0px, calc((4px - var(--qa-label-cy) - var(--qa-label-above)) * 1000), calc(2 * var(--qa-label-gap) + 100%))",
    dy: "var(--qa-label-y, max(var(--qa-label-side), calc(var(--qa-label-above) + var(--qa-label-flip))))",
  });
  const shift = label.match(/transform:\s*translate\(([\s\S]+)\);/)?.[1].replace(/\s+/g, " ").trim();
  assert.equal(shift,
    "clamp(calc(4px - var(--qa-label-cx)), var(--qa-label-dx), calc(100vw - 4px - var(--qa-label-cx) - 100%)), "
      + "clamp(calc(4px - var(--qa-label-cy)), var(--qa-label-dy), calc(100dvh - 4px - var(--qa-label-cy) - 100%))",
    "라벨은 방향에 맞는 자리에 두고 화면 네 변 4px 안으로 막는다");

  // 위 선언을 그대로 옮긴 계산이다. CSS clamp(a, b, c)는 max(a, min(b, c))이고 %는 라벨 자신의 너비·높이다.
  const clamp = (low, value, high) => Math.max(low, Math.min(value, high));
  const labelBox = ({ cx, cy, qx, qy, w, h, vw, vh, lx, ly }) => {
    const gap = size / 2 + 4;
    const dx = lx ?? -w / 2 + clamp(-w / 2, qx * 1000, w / 2);
    const above = -gap - h;
    const side = gap + clamp(-2 * gap - h, qy * 1000, 0);
    const flip = clamp(0, (4 - cy - above) * 1000, 2 * gap + h);
    const dy = ly ?? Math.max(side, above + flip);
    const left = cx + clamp(4 - cx, dx, vw - 4 - cx - w);
    const top = cy + clamp(4 - cy, dy, vh - 4 - cy - h);
    return { left, top, right: left + w, bottom: top + h };
  };
  const ringLabels = ({ ox, oy, radius, angles, widths, vw, vh }) => angles.map((angle, index) => {
    const qx = radius * Math.cos((angle * Math.PI) / 180);
    const qy = -radius * Math.sin((angle * Math.PI) / 180);
    return labelBox({ cx: ox + qx, cy: oy + qy, qx, qy, w: widths[index], h: 22, vw, vh });
  });
  // 라벨 너비는 13px 굵은 글자 폭과 좌우 여백으로 어림했다(영어가 한국어보다 넓다).
  const widths = { en: [78, 93, 108, 101], ko: [70, 74, 92, 86] };
  const scenarios = [
    // 검토 재현: 320px 낮은 화면, 왼쪽 + 중심 (50, 150), 버블 4개가 90°→0° 호. 예전에는 두 라벨이 모두 y=4px.
    ["낮은 화면 왼쪽 +", { ox: 50, oy: 150, radius: 120, angles: [90, 60, 30, 0], vw: 320, vh: 568 }],
    ["넓은 반원", { ox: 160, oy: 400, radius: 96, angles: [180, 120, 60, 0], vw: 320, vh: 640 }],
    ["낮은 화면 오른쪽 +", { ox: 270, oy: 150, radius: 120, angles: [180, 150, 120, 90], vw: 320, vh: 568 }],
  ];
  for (const [name, scenario] of scenarios) {
    for (const [lang, list] of Object.entries(widths)) {
      const boxes = ringLabels({ ...scenario, widths: list });
      // 삼각함수 좌표의 부동소수 오차(1e-13px 수준)는 화면 경계·겹침 판정에서 무시한다.
      const eps = 1e-6;
      for (const [index, box] of boxes.entries()) {
        assert.ok(box.left >= 4 - eps && box.right <= scenario.vw - 4 + eps
          && box.top >= 4 - eps && box.bottom <= scenario.vh - 4 + eps,
        `${name} ${lang} 라벨 ${index + 1} 화면 안: ${JSON.stringify(box)}`);
      }
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const [a, b] = [boxes[i], boxes[j]];
          const apart = a.right <= b.left + eps || b.right <= a.left + eps
            || a.bottom <= b.top + eps || b.bottom <= a.top + eps;
          assert.ok(apart, `${name} ${lang} 라벨 ${i + 1}·${j + 1}이 겹친다: ${JSON.stringify([a, b])}`);
        }
      }
    }
  }
  // 배치 함수가 라벨 자리를 넘기면 방향 규칙 대신 그 값을 쓰고, 화면 안이면 그대로 둔다.
  // 예: 버블이 한 줄로 놓인 320×180 화면에서 배치 함수가 라벨을 위·아래 두 줄로 나눈 경우.
  assert.deepEqual(labelBox({ cx: 170, cy: 85, qx: 120, qy: 0, w: 93, h: 22, vw: 320, vh: 180, lx: -46.5, ly: -50 }),
    { left: 123.5, top: 35, right: 216.5, bottom: 57 });
  // 넘긴 자리가 화면 밖이면 화면 네 변 4px 안으로만 막는다.
  assert.deepEqual(labelBox({ cx: 290, cy: 85, qx: 240, qy: 0, w: 101, h: 22, vw: 320, vh: 180, lx: -50.5, ly: 28 }),
    { left: 215, top: 113, right: 316, bottom: 135 });
  // 위쪽 공간이 넉넉한 맨 위 버블 라벨은 버블 위 4px 가운데 정렬 그대로다.
  assert.deepEqual(labelBox({ cx: 160, cy: 300, qx: 0, qy: -100, w: 70, h: 22, vw: 320, vh: 640 }),
    { left: 125, top: 250, right: 195, bottom: 272 });
  assert.match(css, /html\[data-theme="neumorphic"\] \.qa-label\s*\{\s*box-shadow:\s*var\(--shadow-raised\)/);

  // 라벨·아이콘·경계 대비를 라이트·명시 다크·시스템 다크 모두에서 확인한다.
  const ink = label.match(/color:\s*(var\(--[\w-]+\))/)?.[1];
  const face = label.match(/background:\s*(var\(--[\w-]+\))/)?.[1];
  for (const [mode, resolve] of palettes()) {
    assertContrast(resolve(ink), resolve(face), 4.5, `${mode} label`);
    assertContrast(resolve("var(--color-on-accent)"), resolve("var(--color-school-blue)"), 4.5, `${mode} icon on blob`);
    for (const back of ["var(--color-paper)", "var(--color-surface)", "var(--surface-card)"]) {
      assertContrast(resolve("var(--color-school-blue)"), resolve(back), 3, `${mode} blob on ${back}`);
      assertContrast(resolve("var(--color-control-border)"), resolve(back), 3, `${mode} bubble edge on ${back}`);
    }
  }
});

// 빠른 실행 링의 동작 모듈(quick-actions.mjs)은 다른 작업이 만든다. 결합된 체크아웃에서만 이 스타일과의 계약을 검사한다.
function integratedQuickActions(t) {
  const url = new URL("../web/assets/quick-actions.mjs", import.meta.url);
  if (existsSync(url)) return readFileSync(url, "utf8");
  t.skip("빠른 실행 링 동작 모듈이 아직 이 체크아웃에 합쳐지지 않았음");
  return null;
}

// 동작 작업의 배치 모듈(quick-actions.mjs)이 이 스타일의 라벨 자리 계약을 지키는지 결합 체크아웃에서 본다.
// 셸 캐시 판은 동작 작업의 sw.js와 pwa 테스트가 맡는다. 두 PR은 연달아 병합되고 그 사이 배포가 없으므로,
// 이 파일에서 특정 PR의 캐시 판 번호를 기준으로 삼지 않는다.
test("통합 빠른 실행 링: 배치 함수가 라벨 자리를 .qa-item에 넘긴다", (t) => {
  const source = integratedQuickActions(t);
  if (source === null) return;
  // CSS 기본 라벨 규칙은 호 배치용이다. 320×180 화면처럼 버블이 한 줄로 놓이면 라벨 줄은 배치 함수만 나눌 수 있으므로,
  // 결합본은 라벨 좌표를 실제로 넘겨야 한다(좌표를 직접 넣는 스타일 테스트로는 전달 누락을 잡지 못한다).
  assert.match(source, /\.setProperty\(/, "CSS 변수를 style.setProperty로 넘긴다");
  for (const name of ["--qa-label-x", "--qa-label-y"]) {
    assert.match(source, new RegExp(`["'\`]${name}["'\`]`), `${name}를 넘긴다`);
  }
});

test("빠른 실행 링: 전환은 300ms 미만 ease-out이고 움직임 줄이기에서 꺼진다", () => {
  const { block, rule } = qaCss();
  const durations = [...block.matchAll(/(\d+(?:\.\d+)?)(ms|s)\b/g)].map(([, n, unit]) => Number(n) * (unit === "s" ? 1000 : 1));
  assert.ok(durations.length >= 2, "링 전환 시간");
  for (const ms of durations) assert.ok(ms > 0 && ms < 300, `${ms}ms`);

  const ease = rule(".qa-ring").match(/--qa-ease:\s*cubic-bezier\(([^)]+)\)/)?.[1].split(",").map(Number);
  assert.ok(ease?.length === 4, "--qa-ease");
  const [x1, y1, , y2] = ease;
  assert.ok(x1 < y1 && y2 === 1, "처음이 빠르고 끝이 느린 ease-out 곡선");
  for (const [, timing] of block.matchAll(/transition:\s*([^;]+);/g)) {
    if (timing.trim() === "none") continue;
    for (const part of timing.split(",")) assert.match(part, /var\(--qa-ease\)|ease-out/, part);
  }

  const reduced = [...block.matchAll(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/g)].map(([, body]) => body).join("\n");
  assert.match(reduced, /\.qa-goo,\s*\.qa-blob,\s*\.qa-item\s*\{\s*transition:\s*none;/);
});

test("음각양각은 카드와 탭에 볼록한 그림자, 입력과 선택 상태에 오목한 그림자를 준다", () => {
  const css = read("assets/app.css");
  const effect = css.match(/html\[data-theme="neumorphic"\]\s*\{([^{}]*)\}/)?.[1] ?? "";
  assert.match(effect, /--border-card:\s*(?:0|none);/);
  assert.match(effect, /--shadow-card:\s*var\(--shadow-raised\)/);
  assert.match(effect, /--shadow-input:\s*var\(--shadow-recessed\)/);
  assert.match(css, /html\[data-theme="neumorphic"\] \.tab-bar\s*\{\s*box-shadow:\s*var\(--shadow-raised\)/);
  // 선택 표시가 없는 세그먼트·탭 막대만 버튼에 오목한 그림자를 주고, 표시가 있으면 그림자는 표식(::before)이 맡는다.
  // instant에서는 표식이 보이지 않으므로 ready일 때만 그림자를 표식으로 옮긴다.
  assert.match(css, /\.mode-group:not\(\[data-indicator="ready"\]\) \.mode-button\[aria-pressed="true"\],\s*\.appearance-option:has\(input:checked\),\s*\.tab-bar:not\(\[data-indicator="ready"\]\) \.tab\[aria-current="page"\]\s*\)\s*\{\s*box-shadow:\s*var\(--shadow-recessed\)/);
  assert.doesNotMatch(css, /[,(]\s*\.mode-button\[aria-pressed="true"\],/, "표식과 버튼에 그림자가 겹치지 않는다");
  assert.doesNotMatch(css, /[,(]\s*\.tab\[aria-current="page"\]\s*[,)]/, "알약과 고른 탭에 그림자가 겹치지 않는다");
  for (const group of ["mode-group", "tab-bar"]) {
    assert.match(css, new RegExp(`html\\[data-theme="neumorphic"\\] \\.${group}\\[data-indicator="ready"\\]::before\\s*\\{[^}]*box-shadow:\\s*var\\(--shadow-recessed\\)`), group);
  }
});

test("장식 띠를 제거하고 고른 탭은 알약이 없을 때 제자리에서 오목하게 표시한다", () => {
  const css = read("assets/app.css").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(css, /border-(?:left|top):\s*[2-9]px solid\b/);
  const edgeColors = [...css.matchAll(/([^{}]+)\{[^{}]*border-(?:left|top)-color:/g)]
    .map(([, selector]) => selector.trim());
  assert.deepEqual(edgeColors, ['.calendar-viewswitch button[aria-pressed="true"] + button']);
  assert.doesNotMatch(css, /gradient|backdrop-filter/, "그라데이션 띠·유리 효과 없음");
  assert.match(css, /[^{}]*\.tab\[aria-current="page"\][^{}]*\{[^{}]*box-shadow:\s*var\(--shadow-recessed\)/);
  // 1px 구분선은 졸업 요건 줄과 달력 주 경계에만 남는다(색 띠가 아니라 구조선이다).
  const tops = [...css.matchAll(/([^{}]+)\{[^{}]*border-top:\s*1px[^{}]*\}/g)].map(([, selector]) => selector.trim());
  assert.deepEqual(tops, [".grad-row", ".calendar-week + .calendar-week"]);
});

test("아래 탭 알약: 하나의 ::before가 좌표를 따라 움직이고 ready에서만 보인다", () => {
  const { css, rule } = indicatorCss();
  const pill = rule(".tab-bar[data-indicator]::before");
  assert.match(pill, /content:\s*""/);
  assert.match(pill, /position:\s*absolute/);
  assert.match(pill, /left:\s*var\(--indicator-left, 0px\);\s*right:\s*var\(--indicator-right, 0px\);/);
  assert.match(pill, /pointer-events:\s*none/);
  assert.match(pill, /z-index:\s*-1/);
  assert.match(pill, /opacity:\s*0/);
  assert.match(pill, /border-radius:\s*var\(--radius-pill\)/);
  // 평면 모드: 알약 경계는 강조색 2px(면 대비 3:1 이상은 대비 검사가 본다).
  assert.match(pill, /border:\s*2px solid var\(--color-school-blue\)/);
  assert.match(pill, /bottom:\s*calc\(6px \+ env\(safe-area-inset-bottom, 0px\)\)/, "아래 안전 영역 위에 놓인다");
  // 알약은 탭 경계에 맞춰 바깥 2px에 강조색 테두리를 그린다. 같은 색 포커스 외곽선이 그 자리에 오면
  // 고른 탭에 키보드 포커스가 들어와도 보이지 않으므로, 외곽선은 알약 테두리 안쪽으로 2px 이상 떨어뜨린다.
  const pillEdge = Number(pill.match(/border:\s*(\d+)px solid/)?.[1]);
  const focusWidth = Number(css.match(/--focus-width:\s*(\d+)px/)?.[1]);
  const tabOffset = Number(rule(".tab").match(/--focus-offset:\s*(-?\d+)px/)?.[1]);
  assert.ok(tabOffset < 0, `탭 포커스 외곽선은 안쪽: ${tabOffset}px`);
  const outlineOuter = -tabOffset - focusWidth;
  assert.ok(outlineOuter >= pillEdge + 2, `포커스 외곽선 바깥 끝 ${outlineOuter}px, 알약 테두리 ${pillEdge}px`);
  assert.match(rule('.tab[aria-current="page"]'), /border-color:\s*var\(--color-school-blue\)/);
  assert.match(rule(".tab"), /border:\s*1px solid transparent/, "알약 없는 선택 테두리도 바깥 1px라 외곽선과 떨어진다");
  assert.match(rule('.tab-bar[data-indicator="ready"]::before'), /opacity:\s*1/);
  assert.match(rule('.tab-bar[data-indicator="ready"] .tab[aria-current="page"]'), /border-color:\s*transparent/);
  // 탭 막대는 fixed라 이미 쌓임 맥락이다. 막대에 position을 다시 주지 않는다(위 검사가 본다).
  assert.match(rule(".tab-bar"), /z-index:\s*3/);
  // 전환 토큰은 답변 모드와 같은 블록에서 가져온다.
  assert.match(css, /\n\.mode-group,\n\.tab-bar \{[^}]*--indicator-duration:/);
  assert.match(css, /@supports \(transition-timing-function: linear\(0, 1\)\)\s*\{\s*\.mode-group,\s*\.tab-bar\s*\{/);
  const transition = (suffix) => rule(`.tab-bar[data-indicator="ready"]${suffix}::before`).match(/transition:\s*([^;]+);/)?.[1].replace(/\s+/g, " ");
  const modeTransition = (suffix) => rule(`.mode-group[data-indicator="ready"]${suffix}::before`).match(/transition:\s*([^;]+);/)?.[1].replace(/\s+/g, " ");
  for (const suffix of ["", '[data-indicator-dir="forward"]', '[data-indicator-dir="back"]']) {
    assert.equal(transition(suffix), modeTransition(suffix), `탭 알약 전환 ${suffix || "기본"}`);
  }
  assert.doesNotMatch(pill, /transition/, "instant와 좌표 없음에서는 전환 없이 놓인다");
});

test("아래 탭·바로가기 아이콘: 24px 선 아이콘 위에 글자를 쌓고 조작 영역은 44px 이상이다", () => {
  const { css, rule } = indicatorCss();
  const icon = css.match(/\n\.tile-icon,\n\.tab-icon \{([^}]*)\}/)?.[1] ?? "";
  assert.match(icon, /width:\s*24px;\s*height:\s*24px;/);
  assert.match(icon, /pointer-events:\s*none/, "아이콘이 누르기를 가로채지 않는다");
  assert.match(rule(".tile-icon"), /color:\s*var\(--tile-icon-ink, var\(--tile-light-ink\)\)/);
  assert.match(css, /\n\.tile-label,\n\.tab-label \{[^}]*display:\s*block/);
  for (const selector of [".tab", ".tile"]) {
    const body = rule(selector);
    assert.match(body, /display:\s*flex;\s*flex-direction:\s*column;/, `${selector} 세로 쌓기`);
  }
  assert.match(rule(".tab"), /min-width:\s*var\(--touch\);\s*min-height:\s*var\(--touch\);/);
  // 아이콘(24) + 글자(13px × 1.2) + 간격·안쪽 여백이 막대 높이 안에 들어간다.
  const tabHeight = Number(css.match(/--tab-height:\s*(\d+)px/)?.[1]);
  assert.ok(tabHeight >= 6 + 4 + 24 + 2 + Math.ceil(13 * 1.2) + 4 + 6, `탭 막대 ${tabHeight}px`);
  assert.match(rule(".tab"), /font-size:\s*13px;[\s\S]*line-height:\s*1\.2/);
  assert.match(rule(".chat-plus"), /min-width:\s*var\(--touch\);\s*min-height:\s*var\(--touch\);/, "빠른 실행 + 버튼도 44px");
});

test("홈 바로가기 색 받침은 좁은 화면에서도 타일 안에 들어간다", () => {
  const { css, rule } = indicatorCss();
  const badge = rule(".tile-badge");
  assert.match(badge, /width:\s*var\(--tile-badge-size\);\s*height:\s*var\(--tile-badge-size\);/);
  assert.match(badge, /border-radius:\s*50%;/);
  assert.match(badge, /pointer-events:\s*none;/);
  assert.match(badge, /border:\s*none;/);
  assert.match(badge, /background:\s*var\(--tile-badge-fill, var\(--tile-dark-badge\)\);/);
  assert.match(badge, /box-shadow:\s*none;/);

  const tile = rule(".tile");
  const touch = Number(css.match(/--touch:\s*(\d+)px;/)?.[1]);
  assert.ok(touch >= 44);
  assert.match(tile, /min-width:\s*var\(--touch\);/);
  assert.doesNotMatch(tile, /overflow:\s*(?:hidden|clip)/);
  const px = (property) => Number(tile.match(new RegExp(`\\b${property}:\\s*(\\d+)px`))?.[1]);
  const lineHeight = Number(tile.match(/line-height:\s*([\d.]+);/)?.[1]);
  const border = Number(css.match(/--border-control:\s*(\d+)px solid/)?.[1]);
  const badgeSize = Math.max(...[...css.matchAll(/--tile-badge-size:\s*(\d+)px;/g)].map(([, size]) => Number(size)));
  assert.equal(badgeSize, 44);
  const requiredHeight = badgeSize + px("gap") + Math.ceil(px("font-size") * lineHeight) + 2 * (px("padding") + border);
  const tileHeights = [...css.matchAll(/\.tile\s*\{([^{}]*)\}/g)]
    .flatMap(([, body]) => [...body.matchAll(/min-height:\s*(\d+)px;/g)].map(([, height]) => Number(height)));
  assert.ok(tileHeights.length > 0);
  assert.ok(tileHeights.every((height) => height >= Math.max(touch, requiredHeight)));
  assert.match(css, /@media \(max-width: 380px\)\s*\{\s*\.shortcut-grid\s*\{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);

  const design = readFileSync(new URL("../docs/DESIGN.md", import.meta.url), "utf8");
  assert.match(design, /24px 선 아이콘[^\n]*라이트[^\n]*40px[^\n]*다크[^\n]*44px/);

});

test("아이오·졸업·일정: 말풍선·칩·버튼은 볼록, 입력 줄·고른 날은 오목이다", () => {
  const { css, rule } = indicatorCss();
  // 말풍선은 공통 카드 토큰을 써서 평면에서는 테두리, 음각양각에서는 볼록이 된다.
  const bubble = rule(".chat-bubble");
  assert.match(bubble, /background:\s*var\(--ask-background\)/);
  assert.match(bubble, /border:\s*var\(--border-card\)/);
  assert.match(bubble, /box-shadow:\s*var\(--shadow-card\)/);
  assert.match(bubble, /color:\s*var\(--ask-ink\)/);
  const raised = css.match(/html\[data-theme="neumorphic"\] :is\(([^{}]*)\)\s*\{\s*border-color:\s*transparent;\s*box-shadow:\s*var\(--shadow-raised\);/)?.[1] ?? "";
  const raisedList = cssSplitTop(raised, ",");
  for (const selector of [".chip:where(:enabled)", ".chat-plus", "[data-demo-form] button:where(:enabled)", ".calendar-nav button", ".calendar-viewswitch button"]) {
    assert.ok(raisedList.includes(selector), `${selector} 볼록`);
  }
  assert.ok(!raisedList.includes(".chip"), "비활성 칩에는 볼록 그림자가 없다");
  assert.ok(!raisedList.includes("[data-demo-form] button"), "비활성 버튼에는 볼록 그림자가 없다");
  assert.match(css, /\.button-primary,\s*\.button-secondary\s*\{\s*min-height:\s*var\(--touch\);/);
  assert.match(rule(".button-secondary"), /border:\s*1px solid var\(--color-school-blue\);/);
  const secondary = rule('html[data-theme="neumorphic"] .button-secondary');
  assert.match(secondary, /border:\s*0;\s*box-shadow:\s*var\(--shadow-raised\);/);

  const recessed = css.match(/html\[data-theme="neumorphic"\] :is\(([^{}]*)\)\s*\{\s*box-shadow:\s*var\(--shadow-recessed\);/)?.[1] ?? "";
  const recessedList = cssSplitTop(recessed, ",");
  for (const selector of [
    ".calendar-controls select",
    ".appearance-option:has(input:checked)",
    '.mode-group:not([data-indicator="ready"]) .mode-button[aria-pressed="true"]',
  ]) {
    assert.ok(recessedList.includes(selector), selector);
  }
  const specificity = (list) => selectorSpecificity(parseComplex(
    'html[data-theme="neumorphic"] :is(' + list + ')',
  ));
  assert.ok(specificity(pressedCalendarView) > specificity(raised),
    "선택한 보기 버튼은 볼록보다 오목 규칙의 특이도가 높다");
  assert.match(rule('html[data-theme="neumorphic"] .chat-form-row'), /box-shadow:\s*var\(--shadow-recessed\)/);
  // 입력칸도 오목이다. 채팅 입력칸은 .ask-input을 함께 달아 --shadow-input(음각양각에서 오목)을 받고,
  // 그 그림자를 다른 값으로 덮는 규칙이 없어야 한다.
  assert.match(read("assets/chat-view.mjs"), /className: "ask-input chat-input"/, "채팅 입력칸은 .ask-input");
  assert.match(rule(".ask-input"), /box-shadow:\s*var\(--shadow-input\)/);
  assert.match(css.match(/html\[data-theme="neumorphic"\]\s*\{([^{}]*)\}/)?.[1] ?? "", /--shadow-input:\s*var\(--shadow-recessed\)/);
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/\.(?:chat|ask)-input\b/.test(selector)) continue;
    const shadow = body.match(/box-shadow:\s*([^;]+);/)?.[1].trim();
    if (shadow) assert.equal(shadow, "var(--shadow-input)", `입력칸 오목을 덮지 않는다: ${selector.trim()}`);
  }
  // 답변 카드·일정 카드는 .card라 음각양각에서 --shadow-card(볼록)를 받는다.
  const effect = css.match(/html\[data-theme="neumorphic"\]\s*\{([^{}]*)\}/)?.[1] ?? "";
  assert.match(effect, /--shadow-card:\s*var\(--shadow-raised\)/);
  assert.match(rule(".card"), /box-shadow:\s*var\(--shadow-card\)/);
  assert.match(read("assets/chat-view.mjs"), /className: "card answer-card"/, "답변 카드는 .card");
  // 졸업 시연 로그인: 볼록 카드 안 오목 선택 상자, 좁은 폭에서 버튼이 다음 줄로 내려간다.
  assert.match(read("assets/demo-login.mjs"), /panel\.className = "card";/);
  const login = rule("[data-demo-form]");
  assert.match(login, /display:\s*flex;\s*flex-wrap:\s*wrap;/);
  assert.match(rule("[data-demo-form] label"), /flex:\s*1 1 12rem;/);
  assert.match(rule("[data-demo-form] [data-demo-status]"), /flex-basis:\s*100%/);
  assert.match(css, /html\[data-theme="neumorphic"\] :is\(\s*\.chat-select,\s*\[data-demo-form\] select,/, "선택 상자는 오목 목록에 있다");
  // 일정: 고른 날은 오목, 달력 판은 볼록이다. 여러 날 막대 외곽선과 분류 점은 남는다(아래 달력 검사).
  assert.match(rule(recessedCalendarSelection), calendarSelectionShadow);
  assert.match(rule('html[data-theme="neumorphic"] .calendar-month'), /box-shadow:\s*var\(--shadow-card\)/);
  assert.match(rule(".calendar-bar"), /border:\s*1px solid var\(--cal-ink/);
  // 이 화면 규칙들은 새 색값·그라데이션·유리 효과를 쓰지 않는다.
  const screens = css.slice(css.indexOf("\n.chat {"), css.indexOf("\n.more {"));
  assert.doesNotMatch(screens, /#[\da-f]{3,8}\b|rgba?\(|gradient|backdrop-filter/i);
  const neumorphic = css.slice(css.indexOf('html[data-theme="neumorphic"] {'), css.indexOf(".appearance-option:has(input:focus-visible)"));
  assert.doesNotMatch(neumorphic, /#[\da-f]{3,8}\b|rgba?\(|gradient|backdrop-filter/i);
});

test("아이오 추천 질문 칩은 비활성 그림자 없이 대비와 터치 크기를 지킨다", () => {
  const { css, rule } = indicatorCss();
  const chip = rule(".chip");
  assert.match(css, /--touch:\s*44px;/);
  assert.match(chip, /min-width:\s*var\(--touch\);/);
  assert.match(chip, /min-height:\s*var\(--touch\);/);
  assert.match(chip, /border:\s*1px solid var\(--color-school-blue\);/);

  const disabled = rule(".chip:disabled");
  const neumorphic = rule('html[data-theme="neumorphic"] .chip:disabled');
  assert.match(disabled, /opacity:\s*1;/);
  assert.match(disabled, /color:\s*var\(--color-text-muted\);/);
  assert.match(disabled, /border-color:\s*var\(--color-control-border\);/);
  assert.match(disabled, /box-shadow:\s*none;/);
  assert.match(neumorphic, /border-color:\s*transparent;/);
  for (const state of [disabled, neumorphic]) {
    assert.doesNotMatch(state, /\b(?:border|border-width|padding|min-width|min-height)\s*:/);
  }

  const fill = chip.match(/\bbackground:\s*([^;]+);/)?.[1];
  const ink = disabled.match(/^\s*color:\s*([^;]+);/m)?.[1];
  const border = disabled.match(/\bborder-color:\s*([^;]+);/)?.[1];
  for (const [mode, resolve] of palettes()) {
    assertContrast(resolve(ink), resolve(fill), 4.5, `${mode} disabled chip text`);
    for (const face of [fill, "var(--color-paper)"]) {
      assertContrast(resolve(border), resolve(face), 3, `${mode} flat chip border on ${face}`);
    }
  }
});

test("아이오의 비활성 다시 묻기·다시 답하기는 보조 글자색과 효과별 경계를 쓴다", () => {
  const { css, rule } = indicatorCss();
  const disabled = rule(".answer-actions .button-secondary:disabled");
  assert.match(disabled, /color:\s*var\(--color-text-muted\);/);
  assert.match(disabled, /border:\s*var\(--border-control\);/);
  assert.match(disabled, /box-shadow:\s*none;/);
  assert.match(disabled, /cursor:\s*not-allowed;/);
  assert.match(css, /--touch:\s*44px;/);
  assert.match(css, /--border-control:\s*1px solid var\(--color-control-border\);/);
  assert.match(rule('html[data-theme="neumorphic"]'), /--border-control:\s*0;/);

  const button = rule(".button-secondary");
  const background = button.match(/\bbackground:\s*([^;]+);/)?.[1];
  const ink = disabled.match(/^\s*color:\s*([^;]+);/m)?.[1];
  for (const [mode, resolve] of palettes()) {
    assertContrast(resolve(ink), resolve(background), 4.5, `${mode} disabled answer action text`);
    assertContrast(resolve("var(--color-control-border)"), resolve(background), 3, `${mode} flat answer action border`);
    assertContrast(resolve("var(--color-control-border)"), resolve("var(--surface-card)"), 3, `${mode} flat answer action border on card`);
  }
});

test("졸업 계기의 음각양각 홈과 평면 트랙은 진행률 호 아래에 그린다", () => {
  const { css, rule } = indicatorCss();
  const ring = 'html[data-theme="neumorphic"] .grad-ring';
  assert.match(rule(ring), /isolation:\s*isolate;/);
  const discs = css.match(/html\[data-theme="neumorphic"\] \.grad-ring::before,\s*html\[data-theme="neumorphic"\] \.grad-ring::after\s*\{([^{}]*)\}/)?.[1] ?? "";
  assert.match(discs, /content:\s*"";/);
  assert.match(discs, /position:\s*absolute;/);
  assert.match(discs, /z-index:\s*-1;/);
  assert.match(discs, /border-radius:\s*50%;/);
  assert.match(discs, /background:\s*var\(--color-paper\);/);
  assert.match(rule(`${ring}::before`), /inset:\s*calc\(100% \* 2 \/ 120\);/);
  assert.match(rule(`${ring}::before`), /box-shadow:\s*var\(--shadow-recessed\);/);
  assert.match(rule(`${ring}::after`), /inset:\s*calc\(100% \* 14 \/ 120\);/);
  assert.match(rule(`${ring}::after`), /box-shadow:\s*var\(--shadow-raised\);/);
  const layers = css.match(/html\[data-theme="neumorphic"\] \.grad-ring-svg,\s*html\[data-theme="neumorphic"\] \.grad-ring-label\s*\{([^{}]*)\}/)?.[1] ?? "";
  assert.match(layers, /z-index:\s*1;/);
  assert.doesNotMatch(layers, /position\s*:/, "공유 규칙이 숫자 위치를 덮지 않는다");
  assert.match(rule(`${ring}-svg`), /position:\s*relative;/);
  assert.match(rule(".grad-ring-label"), /position:\s*absolute;/);
  assert.match(rule(".grad-ring-track"), /stroke:\s*var\(--color-border\);/);
  assert.match(rule(`${ring}-track`), /stroke:\s*transparent;/);

  const arc = rule(".grad-ring-value");
  assert.match(arc, /stroke:\s*var\(--color-school-blue\);/);
  assert.match(arc, /transition:\s*stroke-dasharray\s/);
  const reduced = css.match(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\*,\s*\*::before,\s*\*::after\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(reduced, /transition:\s*none !important;/, "동작 줄이기에서 진행률 호 전환을 끈다");
});

test("졸업 시연 버튼은 비활성 그림자 없이 대비와 터치 크기를 지킨다", () => {
  const { css, rule } = indicatorCss();
  const controls = rule("[data-demo-form] :is(select, button),\n.calendar-controls select");
  const disabled = rule("[data-demo-form] button:disabled");
  assert.match(disabled, /color:\s*var\(--color-text-muted\);/);
  assert.match(disabled, /cursor:\s*not-allowed;/);
  assert.doesNotMatch(disabled, /(?:box-shadow|border|opacity)\s*:/);
  assert.doesNotMatch(controls, /box-shadow\s*:/);
  assert.match(css, /--touch:\s*44px;/);
  assert.match(controls, /min-width:\s*var\(--touch\);/);
  assert.match(controls, /min-height:\s*var\(--touch\);/);
  assert.match(controls, /border:\s*var\(--border-control\);/);
  assert.match(css, /--border-control:\s*1px solid var\(--color-control-border\);/);

  const activeInk = controls.match(/\bcolor:\s*([^;]+);/)?.[1];
  const disabledInk = disabled.match(/\bcolor:\s*([^;]+);/)?.[1];
  const input = controls.match(/\bbackground:\s*([^;]+);/)?.[1];
  assert.equal(input, "var(--surface-input)");
  for (const [mode, resolve] of palettes()) {
    for (const face of ["var(--color-paper)", input]) {
      assertContrast(resolve(activeInk), resolve(face), 4.5, `${mode} enabled on ${face}`);
      assertContrast(resolve(disabledInk), resolve(face), 4.5, `${mode} disabled on ${face}`);
      assertContrast(resolve("var(--color-control-border)"), resolve(face), 3, `${mode} flat border on ${face}`);
    }
  }
});

test("손글씨 패드의 평면 경계와 음각양각 상태는 공통 토큰을 따른다", () => {
  const { css, rule } = indicatorCss();
  const theme = 'html[data-theme="neumorphic"]';
  const value = (body, name) => body.match(new RegExp(`(?:^|[\\s;])${name}:\\s*([^;]+);`))?.[1].trim();
  for (const selector of [".chat-pen", ".handwriting-pad", ".handwriting-canvas", ".handwriting-pad button"]) {
    const border = selector === ".handwriting-pad" ? "--border-card" : "--border-control";
    assert.equal(value(rule(selector), "border"), `var(${border})`, selector);
  }
  assert.equal([...css.matchAll(/1px solid var\(--color-control-border\)/g)].length, 1);
  const flat = rule(":root");
  const effect = rule(theme);
  assert.equal(value(flat, "--shadow-card"), "none");
  assert.equal(value(flat, "--shadow-input"), "none");
  assert.equal(value(effect, "--border-control"), "0");
  assert.equal(value(effect, "--border-card"), "0");
  assert.equal(value(effect, "--shadow-card"), "var(--shadow-raised)");
  assert.equal(value(effect, "--shadow-input"), "var(--shadow-recessed)");
  assert.equal(value(rule(".handwriting-pad"), "box-shadow"), "var(--shadow-card)");
  assert.equal(value(rule(".handwriting-canvas"), "box-shadow"), "var(--shadow-input)");
  const enabled = `${theme} :is(.chat-pen, .handwriting-pad button):enabled`;
  assert.equal(value(rule(enabled), "box-shadow"), "var(--shadow-raised)");
  assert.equal(value(rule(`${enabled}:where(:not([aria-disabled="true"])):active`), "box-shadow"), "var(--shadow-recessed)");
  const disabled = ".handwriting-pad button:disabled,\n.chat-pen:disabled";
  assert.equal(value(rule(disabled), "color"), "var(--color-text-muted)");
  assert.equal(value(rule(disabled), "box-shadow"), "none");
  const insert = rule('.handwriting-pad [data-handwriting-action="insert"]:enabled');
  assert.equal(value(insert, "color"), "var(--color-school-blue)");
  assert.equal(value(insert, "background"), undefined);
});

test("설계 문서의 색과 입체 효과 표는 라이트·다크 CSS 토큰과 같다", () => {
  const design = readFileSync(new URL("../docs/DESIGN.md", import.meta.url), "utf8");
  const rows = [...design.matchAll(/^\| [^|\r\n]+ `(--[\w-]+)` \| `([^`]+)` \| `([^`]+)` \|\r?$/gm)];
  const palette = Object.fromEntries(palettes());
  const expected = [
    "color-paper", "color-surface", "color-raised", "color-text", "color-text-muted",
    "color-school-blue", "color-on-accent", "color-border", "color-control-border",
    "color-yellow", "color-coral", "color-success", "color-warn", "color-error",
    "color-navy", "color-sky", "color-sky-text",
    "grad-short-fill", "grad-short-ink", "grad-short-border",
    "shadow-raised", "shadow-recessed",
  ];
  assert.deepEqual(rows.map(([, token]) => token), expected.map((token) => `--${token}`));
  for (const [, token, light, dark] of rows) {
    const reference = `var(${token})`;
    assert.equal(light.toUpperCase(), palette.light(reference), token);
    assert.equal(dark.toUpperCase(), palette.dark(reference), token);
    assert.equal(dark.toUpperCase(), palette.system(reference), token);
  }
});

test("움직임 줄이기: 알약·누름 전환과 타일 눌림 축소를 끈다", () => {
  const { css } = indicatorCss();
  const reduced = [...css.matchAll(/@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/g)].map(([, body]) => body).join("\n");
  assert.match(reduced, /\*,\s*\*::before,\s*\*::after\s*\{[^}]*transition:\s*none !important/, "탭 알약(::before) 전환");
  assert.match(reduced, /\.tile:active\s*\{\s*transform:\s*none;/);
  // 볼록↔오목 누름은 box-shadow 전환 없이 바로 바뀐다.
  for (const [, body] of css.matchAll(/\{([^{}]*)\}/g)) {
    assert.doesNotMatch(body, /transition:[^;]*box-shadow/, "그림자 전환을 걸지 않는다");
  }
});

test("색 모드 버튼은 44px 영역에 36px 원을 그리고 안내를 움직임 없이 표시한다", () => {
  const { css, rule } = indicatorCss();
  const toggle = rule(".theme-toggle");
  assert.match(css, /--touch:\s*44px;/);
  for (const dimension of ["width", "height"]) {
    assert.ok(toggle.includes(dimension + ": var(--touch);"));
  }
  const circle = rule(".theme-toggle::before");
  assert.match(circle, /width:\s*36px;/);
  assert.match(circle, /height:\s*36px;/);
  assert.match(circle, /border-radius:\s*50%;/);
  assert.match(circle, /box-shadow:\s*var\(--shadow-card\);/);
  const status = rule(".theme-status");
  assert.match(status, /position:\s*absolute;/);
  assert.match(status, /right:\s*calc\(100% \+ 4px\);/);
  assert.match(status, /background:\s*var\(--color-paper\);/);
  assert.match(status, /border:\s*var\(--border-control\);/);
  assert.match(status, /box-shadow:\s*var\(--shadow-input\);/);
  assert.match(rule(".theme-status:empty"), /opacity:\s*0;/);
  assert.doesNotMatch(status + rule(".theme-status:empty"), /\b(?:transition|animation)[\w-]*\s*:/);
  assert.match(css, /--focus-width:\s*2px;/);
  assert.match(rule(":focus-visible"), /outline:\s*var\(--focus-width\) solid var\(--focus-color\)/);
  assert.match(rule(".theme-icon-sun"), /display:\s*var\(--sun-display\)/);
  assert.match(rule(".theme-icon-moon"), /display:\s*var\(--moon-display\)/);
  assert.match(css, /:root\s*\{[^}]*--sun-display:\s*none;[^}]*--moon-display:\s*block/);
  assert.match(css, /:root\[data-color-mode="dark"\]\s*\{[^}]*--sun-display:\s*block;[^}]*--moon-display:\s*none/);
  assert.match(css, /@media \(prefers-color-scheme: dark\)\s*\{[^{}]*\{[^}]*--sun-display:\s*block;[^}]*--moon-display:\s*none/);
});

// ---- 답변 모드 선택 표시 ----

// 선택자가 묶음 규칙의 둘째 줄에도 나타날 수 있으므로 앞 줄이 쉼표로 끝나는 자리는 건너뛴다.
test("음각양각에서 활성 볼록 컨트롤을 누르는 동안 오목하게 표시한다", () => {
  const { css } = indicatorCss();
  const recessed = [...css.matchAll(/^\s*([^{}]+:active)\s*\{([^{}]*)\}/gm)]
    .filter(([, , body]) => /box-shadow:\s*var\(--shadow-recessed\);/.test(body));
  assert.equal(recessed.length, 2);
  const theme = 'html[data-theme="neumorphic"]';
  for (const [, selector] of recessed) assert.ok(selector.trim().startsWith(theme));

  const list = css.match(/^html\[data-theme="neumorphic"\] :is\(([^{}]+)\):where\(:not\(\.chat-send\):not\(:disabled\):not\(\[aria-disabled="true"\]\)\):active\s*\{\s*box-shadow:\s*var\(--shadow-recessed\);/m)?.[1];
  assert.ok(list, "보내기와 비활성 컨트롤을 제외한다");
  const controls = list.split(",").map((selector) => selector.trim());
  assert.deepEqual(controls, [
    ".tile", ".faq-item", ".campus-link", ".button-primary",
    ".button-secondary", ".appearance-option", ".tab", ".chip", ".chat-plus",
    "[data-demo-form] button:where(:enabled)", ".calendar-nav button", ".calendar-viewswitch button",
    ".turn-action:where(:enabled)", ".version-step:where(:enabled)",
    ".release-update .release-update-later",
  ]);
  assert.match(css, /html\[data-theme="neumorphic"\] \.theme-toggle[^{}]*:active::before\s*\{\s*box-shadow:\s*var\(--shadow-recessed\);/);

  assert.doesNotMatch(css, /transition(?:-property)?:[^;{}]*\b(?:box-shadow|all)\b/);
  const reduced = css.match(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\*,\s*\*::before,\s*\*::after\s*\{([^{}]*)\}\s*\.tile:active\s*\{([^{}]*)\}/);
  assert.match(reduced?.[1] ?? "", /transition:\s*none !important;/);
  assert.match(reduced?.[2] ?? "", /transform:\s*none;/);

  const design = readFileSync(new URL("../docs/DESIGN.md", import.meta.url), "utf8");
  const effects = design.split("## 입체 효과")[1]?.split("## 화면")[0] ?? "";
  assert.match(effects, /음각양각의 라이트·다크에서는 바로가기 타일, 많이 묻는 질문, 캠퍼스 바로가기, 색 모드 버튼, 보조 버튼, 추천 질문 칩, 일정 이전·다음 버튼을 누르는 동안 .+--shadow-recessed.+로 오목하게 표시한다\./);
  assert.match(effects, /강조색으로 채운 보내기·받기, .+:disabled.+ 또는 .+aria-disabled="true".+ 상태, 평면은 눌림 그림자에서 제외한다\./);
  assert.match(effects, /그림자는 전환 없이 바뀌며, 움직임 줄이기에서는 타일 축소와 전환을 끈다\./);
});

function indicatorCss() {
  const css = read("assets/app.css").replace(/\r\n/g, "\n").replace(/\/\*[\s\S]*?\*\//g, "");
  const rule = (selector) => {
    const needle = `\n${selector} {`;
    let at = css.indexOf(needle);
    const blocks = [];
    while (at >= 0) {
      if (!css.slice(0, at).trimEnd().endsWith(",")) blocks.push(css.slice(at, css.indexOf("}", at)));
      at = css.indexOf(needle, at + 1);
    }
    assert.ok(blocks.length, selector);
    return blocks.join("\n");
  };
  // 전환 토큰은 답변 모드와 아래 탭이 함께 쓰는 블록 하나에 있다.
  const tokens = css.match(/\n\.mode-group,\n\.tab-bar \{([^}]*)\}/)?.[1];
  assert.ok(tokens, "공유 선택 표시 토큰 블록");
  return { css, rule, tokens };
}

const toMs = (value) => {
  const [, n, unit] = value.trim().match(/^(\d+(?:\.\d+)?)(ms|s)$/) ?? [];
  assert.ok(n, `시간 값: ${value}`);
  return Number(n) * (unit === "s" ? 1000 : 1);
};

test("답변 모드 선택 표시는 data-indicator가 붙은 그룹 안에서 버튼 글자 아래에 그린다", () => {
  const { css, rule } = indicatorCss();
  // 표식 content는 [data-indicator] 아래에서만 만든다.
  for (const [, selector] of css.matchAll(/([^{}]*::before[^{}]*)\{[^{}]*content:/g)) {
    if (!/mode-group|tab-bar/.test(selector)) continue;
    for (const part of selector.split(",")) assert.match(part, /\[data-indicator\]::before/, part.trim());
  }
  const mark = rule(".mode-group[data-indicator]::before");
  assert.match(mark, /content:\s*""/);
  assert.match(mark, /position:\s*absolute/);
  assert.match(mark, /left:\s*var\(--indicator-left, 0px\);\s*right:\s*var\(--indicator-right, 0px\);/);
  assert.match(mark, /pointer-events:\s*none/);
  assert.match(mark, /z-index:\s*-1/, "표식은 버튼 글자 아래에 그린다");
  const group = rule(".mode-group");
  assert.match(group, /position:\s*relative/);
  assert.match(group, /isolation:\s*isolate/, "z-index -1 표식이 세그먼트 바탕 밑으로 빠지지 않는다");
  assert.match(rule(".tab-bar"), /position:\s*fixed;\s*right:\s*0;\s*bottom:\s*0;\s*left:\s*0;\s*z-index:\s*3;/);
  assert.doesNotMatch(css, /tab-dock/, "래퍼 규칙을 두지 않는다");
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/position:\s*(?:relative|static|absolute|sticky)/.test(body)) continue;
    for (const part of selector.split(",").map((text) => text.trim())) {
      assert.doesNotMatch(part, /\.tab-bar$/, `탭 막대의 fixed를 덮지 않는다: ${part}`);
    }
  }
  // 전환 도중 방향이 어긋나 두 끝이 교차해도 표식이 0폭으로 사라지지 않는다. 안착 폭(버튼 44px, 320px 화면 탭 64px)보다 작다.
  const minWidth = Number(mark.match(/min-width:\s*(\d+)px/)?.[1]);
  assert.ok(minWidth > 0 && minWidth < 44, `표식 최소 폭 ${minWidth}px`);
  const pressed = rule('.mode-group[data-indicator="ready"] .mode-button[aria-pressed="true"]');
  assert.match(pressed, /background:\s*transparent;\s*border-color:\s*transparent;/);
  // instant에서는 좌표를 설정하고 ready가 되면 표식을 보여 준다.
  assert.match(mark, /opacity:\s*0/);
  assert.match(rule('.mode-group[data-indicator="ready"]::before'), /opacity:\s*1/);
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const part of selector.split(",").map((text) => text.trim())) {
      if (!/\.(?:mode-group|tab-bar)\[data-indicator/.test(part)) continue;
      // 표식이 보이는 ready에서 버튼에 적용한 강조를 바꾼다.
      // 버튼 자체 전환을 끄는 규칙은 instant에도 걸려야 하므로 예외다.
      if (/\s\.(?:mode-button|tab)(?![\w-])/.test(part) && body.trim() !== "transition: none;") {
        assert.match(part, /\[data-indicator="ready"\]/, `instant에서 기존 강조를 바꾸지 않는다: ${part}`);
      }
      if (/opacity:\s*1/.test(body)) assert.match(part, /\[data-indicator="ready"\]/, `표식은 ready에서만 보인다: ${part}`);
    }
  }
  assert.doesNotMatch(css, /data-indicator-mode|data-mode=/);
  // 표식 규칙은 기존 변수만 쓴다.
  const block = css.slice(css.indexOf("\n.mode-group,\n.tab-bar {"), css.indexOf(".qa-defs {"));
  assert.ok(block.includes(".tab-bar[data-indicator]::before"), "탭 알약 규칙도 같은 구간에서 검사한다");
  assert.doesNotMatch(block, /#[\da-f]{3,8}\b|rgba?\(|url\(|gradient|backdrop-filter/i);
  // 글자 굵기가 바뀌면 버튼 폭이 달라져 잰 좌표와 어긋난다.
  assert.doesNotMatch(block, /font-weight/);
});

test("본문 다음에 다섯 개의 하단 탭을 둔다", () => {
  const html = read("index.html").replace(/\r\n/g, "\n");
  assert.equal((html.match(/class="tab-bar"/g) ?? []).length, 1);
  assert.match(html, /<\/main>\s*<nav class="tab-bar"[^>]*>[\s\S]*?<\/nav>/, "본문 다음 body 바로 아래의 nav");
  assert.doesNotMatch(html, /tab-dock/);
  const tabs = html.match(/<nav class="tab-bar"[^>]*>([\s\S]*?)<\/nav>/)[1];
  assert.equal((tabs.match(/<a class="tab"/g) ?? []).length, 5, "다섯 탭 말고 표식용 요소를 더하지 않는다");
});

test("선택 표시: 가는 쪽 모서리가 먼저 출발하고 지연과 시간의 합이 300ms 미만이다", () => {
  const { css, rule, tokens } = indicatorCss();
  const duration = toMs(tokens.match(/--indicator-duration:\s*([^;]+);/)[1]);
  const lag = toMs(tokens.match(/--indicator-lag:\s*([^;]+);/)[1]);
  const trailMs = toMs(tokens.match(/--indicator-trail:\s*([^;]+);/)[1]);
  // 뒤 모서리는 지연(lag)을 두고 출발한다. 지연과 시간의 합은 300ms 미만이고, 앞 모서리보다 늦게 끝난다.
  assert.ok(lag > 0 && duration > 0 && lag + duration < 300, `${lag} + ${duration}ms`);
  assert.ok(lag + trailMs < 300 && lag + trailMs > duration, `뒤 모서리 ${lag} + ${trailMs}ms`);
  // 지연이 길면 방향이 어긋난 재선택에서 멈춘 끝이 오래 추월당하므로 앞 모서리 시간의 1/4 이하로 둔다.
  assert.ok(lag <= duration / 4, `지연 ${lag}ms`);
  const ease = tokens.match(/--indicator-ease:\s*cubic-bezier\(([^)]+)\)/)?.[1].split(",").map(Number);
  assert.ok(ease?.length === 4, "기본 곡선은 cubic-bezier");
  assert.ok(ease[0] < ease[1] && ease[3] === 1, "처음이 빠른 ease-out");

  const transitionOf = (selector) => Object.fromEntries(rule(selector).match(/transition:\s*([^;]+);/)[1]
    .split(/,\s*(?![^()]*\))/).map((part) => part.trim().split(/\s+/)).map(([prop, ...rest]) => [prop, rest.join(" ")]));
  const lead = "var(--indicator-duration) var(--indicator-ease)";
  // 뒤 모서리: --indicator-lag 지연 뒤 --indicator-trail 동안 움직인다.
  const trail = "var(--indicator-trail) var(--indicator-ease) var(--indicator-lag)";
  for (const container of [".mode-group", ".tab-bar"]) {
    const ready = `${container}[data-indicator="ready"]`;
    assert.deepEqual(transitionOf(`${ready}::before`), { left: lead, right: lead }, container);
    assert.deepEqual(transitionOf(`${ready}[data-indicator-dir="forward"]::before`),
      { left: trail, right: lead }, `${container} 오른쪽으로: 오른쪽 끝이 먼저`);
    assert.deepEqual(transitionOf(`${ready}[data-indicator-dir="back"]::before`),
      { left: lead, right: trail }, `${container} 왼쪽으로: 왼쪽 끝이 먼저`);
  }
  // 전환은 ready에서만 건다. instant와 표시 없음은 바로 놓인다.
  for (const [, selector] of css.matchAll(/([^{}]+)\{[^{}]*transition:[^{}]*--indicator/g)) {
    for (const part of selector.split(",")) assert.match(part, /\[data-indicator="ready"\]/, part.trim());
  }
  // 사용자 지정 속성 대신 left·right를 전환하므로 @property 등록이 필요 없다.
  assert.doesNotMatch(css, /@property/);
  // 방향이 없는 ready 규칙은 두 모서리를 같이 옮기고, 지연은 방향 규칙의 뒤 모서리에만 있다.
  const delayed = [...css.matchAll(/([^{}]+)\{[^{}]*var\(--indicator-lag\)[^{}]*\}/g)]
    .flatMap(([, selector]) => selector.split(",").map((part) => part.trim()));
  // 답변 모드와 아래 탭 알약이 각각 forward·back 규칙을 하나씩 둔다.
  assert.ok(delayed.length === 4 && delayed.every((part) => /\[data-indicator-dir="(?:forward|back)"\]/.test(part)), delayed.join(" | "));
});

// cubic-bezier(x1, y1, x2, y2)를 이분법으로 푼다(x가 단조 증가하므로 수렴한다).
function cubicBezier(x1, y1, x2, y2) {
  const bez = (a, b, t) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let [lo, hi] = [0, 1];
    for (let i = 0; i < 60; i += 1) {
      const mid = (lo + hi) / 2;
      if (bez(x1, x2, mid) < x) lo = mid; else hi = mid;
    }
    return bez(y1, y2, (lo + hi) / 2);
  };
}

// CSS linear(값 위치%, …)를 구간 선형 보간으로 옮긴다. 첫 점은 0%, 마지막 점은 100%다.
function linearEasing(source) {
  const raw = source.split(",").map((part) => part.trim().split(/\s+/));
  const points = raw.map(([value, at], index) => [Number(value),
    at === undefined ? (index === 0 ? 0 : 1) : Number.parseFloat(at) / 100]);
  return (x) => {
    if (x <= 0) return points[0][0];
    if (x >= 1) return points.at(-1)[0];
    const i = points.findIndex(([, at], index) => index > 0 && at >= x);
    const [[v0, a0], [v1, a1]] = [points[i - 1], points[i]];
    return v0 + (v1 - v0) * ((x - a0) / (a1 - a0));
  };
}

test("선택 표시: 전환 도중 다시 고르면 맞는 방향은 늘어나고, 어긋난 방향도 표식이 사라지지 않는다", () => {
  const { css, rule, tokens } = indicatorCss();
  const duration = toMs(tokens.match(/--indicator-duration:\s*([^;]+);/)[1]);
  const lag = toMs(tokens.match(/--indicator-lag:\s*([^;]+);/)[1]);
  const trailMs = toMs(tokens.match(/--indicator-trail:\s*([^;]+);/)[1]);
  const minWidth = Number(rule(".mode-group[data-indicator]::before")
    .match(/min-width:\s*(\d+)px/)[1]);
  const eases = {
    "cubic-bezier": cubicBezier(...tokens.match(/cubic-bezier\(([^)]+)\)/)[1].split(",").map(Number)),
    "linear() 스프링": linearEasing(css.match(/--indicator-ease:\s*linear\(([^)]+)\)/)[1]),
  };
  // CSS 규칙을 그대로 옮긴다: 앞 모서리는 지연 없이 duration, 뒤 모서리(forward는 left, back은 right)는
  // lag 지연 뒤 trail 동안 움직인다. 지연 중인 끝은 전환 시작 값에 머문다.
  const lead = { delay: 0, ms: duration };
  const behind = { delay: lag, ms: trailMs };
  const timing = (dir) => ({ left: dir === "forward" ? behind : lead, right: dir === "back" ? behind : lead });
  // 320px 화면의 다섯 탭(각 64px). 표식 좌표는 탭 막대 안쪽 경계에서의 left·right다.
  const container = 320;
  const tab = (index) => ({ left: 64 * index, right: container - 64 * (index + 1) });
  // widths는 left·right로 계산한 폭이다(CSS min-width가 걸기 전 값). travel은 마지막 선택의 가장 긴 모서리 이동량이다.
  const run = (ease, steps) => {
    let edges = null;
    const widths = [];
    let travel = 0;
    let now = 0;
    for (const { at, from, to, dir } of steps) {
      for (; edges && now < at; now += 1) widths.push(container - edges.left(now) - edges.right(now));
      const start = edges ? { left: edges.left(at), right: edges.right(at) } : from;
      const { left, right } = timing(dir);
      const move = (a, b, { delay, ms }) => (t) => a + (b - a) * ease(Math.min(1, Math.max(0, (t - at - delay) / ms)));
      edges = { left: move(start.left, to.left, left), right: move(start.right, to.right, right) };
      travel = Math.max(Math.abs(to.left - start.left), Math.abs(to.right - start.right));
    }
    for (const end = now + lag + trailMs + 40; now <= end; now += 1) widths.push(container - edges.left(now) - edges.right(now));
    return { widths, travel };
  };
  for (const [name, ease] of Object.entries(eases)) {
    // 예전 재현: 홈 → 더보기 전환 15ms 뒤 일정. 최신 재현: 같은 흐름에서 한 프레임(16ms) 뒤 일정.
    // 표식은 일정 왼쪽에 있으므로 맞는 방향은 forward이고, 직전 목표(더보기) 기준으로 잘못 정하면 back이다.
    for (const at of [15, 16]) {
      const steps = (dir) => [{ at: 0, from: tab(0), to: tab(4), dir: "forward" }, { at, to: tab(3), dir }];
      // 맞는 방향(forward, 표식이 일정 왼쪽에 있으므로 오른쪽으로 간다): 늦은 끝(left)이 뒤따라 표식이 일정 폭보다
      // 좁아지지 않는다. 스프링 넘침(1.5%)만큼만 허용한다. 실제 방향 판정은 동작 모듈 테스트가 맡는다.
      const right = run(ease, steps("forward"));
      const afterRight = Math.min(...right.widths.slice(at));
      assert.ok(afterRight >= 64 - 0.02 * right.travel,
        `${name} ${at}ms 뒤 forward: 늘어나는 쪽이어야 하는데 ${afterRight.toFixed(1)}px까지 좁아짐`);
      assert.ok(Math.max(...right.widths.slice(at)) > 64 + 2, `${name} ${at}ms 뒤 forward: 늘어남이 보인다`);
      assert.ok(Math.abs(right.widths.at(-1) - 64) < 0.01, `${name} ${at}ms 뒤 forward: 일정 탭 64px에 안착`);
      // 잘못 정한 방향(back, 직전 목표 기준)은 동작 모듈 결함이다. 앞 모서리가 지연 중인 뒤 모서리 쪽으로 다가가
      // 계산 폭이 줄 수 있으므로, CSS는 min-width로 그 폭을 받친다(렌더링 폭 = max(계산 폭, min-width)).
      const wrong = run(ease, steps("back"));
      const rendered = Math.min(...wrong.widths.map((width) => Math.max(width, minWidth)));
      assert.ok(rendered >= minWidth, `${name} ${at}ms 뒤 back: 렌더링 폭 ${rendered.toFixed(1)}px`);
      assert.ok(afterRight > Math.min(...wrong.widths.slice(at)), `${name} ${at}ms 뒤: 맞는 방향이 잘못된 방향보다 넓다`);
      assert.ok(Math.abs(wrong.widths.at(-1) - 64) < 0.01, `${name} ${at}ms 뒤 back: 일정 탭 64px에 안착`);
    }
    // 맞는 방향의 한 칸 이동은 늘어났다가 안착 폭으로 돌아온다.
    const stretch = run(ease, [{ at: 0, from: tab(0), to: tab(1), dir: "forward" }]).widths;
    assert.ok(Math.max(...stretch) > 64 + 2, `${name} 한 칸 이동 최대 폭 ${Math.max(...stretch).toFixed(1)}px`);
    assert.ok(Math.abs(stretch.at(-1) - 64) < 0.01);
  }
});

test("선택 표시: linear() 스프링은 @supports 안에서만 쓰고 넘침이 작다", () => {
  const { css } = indicatorCss();
  const supports = [...css.matchAll(/@supports \(transition-timing-function: linear\(0, 1\)\)\s*\{([\s\S]*?)\n\}/g)];
  assert.equal(supports.length, 1);
  const inside = supports[0][1];
  assert.match(inside, /^\s*\.mode-group,\s*\.tab-bar\s*\{/);
  const outside = css.replace(supports[0][0], "");
  assert.doesNotMatch(outside, /linear\(/, "@supports 밖에는 linear()가 없다");
  const points = inside.match(/--indicator-ease:\s*linear\(([^)]+)\)/)[1].split(",").map((part) => part.trim().split(/\s+/));
  assert.deepEqual(points[0], ["0"]);
  assert.deepEqual(points.at(-1), ["1"]);
  const stops = points.slice(1, -1).map(([, at]) => Number.parseFloat(at));
  assert.ok(stops.every((at, index) => at > 0 && at < 100 && (index === 0 || at > stops[index - 1])), "위치는 오름차순");
  const values = points.map(([value]) => Number(value));
  // 넘침 2% 이하: 가장 긴 이동(약 100px)에서도 세그먼트 안쪽 여백 3px 안이다.
  assert.ok(Math.max(...values) > 1 && Math.max(...values) <= 1.02, `${Math.max(...values)}`);
  assert.ok(Math.min(...values) >= 0);
});

test("선택 표시: 움직임 줄이기 전역 규칙이 ::before 전환을 끈다", () => {
  const { css } = indicatorCss();
  const reduced = css.match(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\*,\s*\*::before,\s*\*::after\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(reduced, /transition:\s*none !important/);
});

test("선택 표시: 첫 렌더와 안착에서 글자 4.5:1, 표식과 포커스 3:1을 지킨다", () => {
  const { rule } = indicatorCss();
  const selected = rule('.tab[aria-current="page"]');
  assert.match(selected, /background:\s*var\(--color-school-blue\)/);
  assert.match(selected, /color:\s*var\(--color-on-accent\)/);
  assert.match(selected, /--focus-color:\s*var\(--color-on-accent\)/);
  assert.match(rule(".tab-bar[data-indicator]::before"), /background:\s*var\(--color-school-blue\)/);
  assert.match(rule('.tab-bar[data-indicator="ready"] .tab[aria-current="page"]'), /background:\s*transparent/);
  assert.match(rule('.mode-group[data-indicator="ready"] .mode-button[aria-pressed="true"]'), /background:\s*transparent/);
  assert.match(rule(".mode-group[data-indicator] .mode-button"), /transition:\s*none/);
  for (const [mode, resolve] of palettes()) {
    const fill = resolve("var(--color-school-blue)");
    const surface = resolve("var(--color-surface)");
    assertContrast(resolve("var(--color-on-accent)"), fill, 4.5, `${mode} 선택 글자와 안쪽 포커스`);
    assertContrast(fill, surface, 3, `${mode} 선택 알약`);
    assertContrast(resolve("var(--color-text-muted)"), surface, 4.5, `${mode} 비선택 글자`);
  }
});


function compositeRgba(value, background) {
  const parts = value.match(/^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/i);
  assert.ok(parts, value);
  const alpha = Number(parts[4]);
  const channels = background.slice(1).match(/../g);
  return "#" + channels.map((channel, index) => Math.round(
    Number(parts[index + 1]) * alpha + Number.parseInt(channel, 16) * (1 - alpha),
  ).toString(16).padStart(2, "0")).join("");
}

test("설계 문서의 질문 패널·채팅 색 표에 머리 행과 구분 행이 있다", () => {
  const design = readFileSync(new URL("../docs/DESIGN.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const lines = design.split("\n");
  const start = lines.findIndex((line) => line.startsWith("| 질문 패널·내 말풍선 면 |"));
  assert.ok(start >= 2, "질문 패널·채팅 색 표");
  assert.deepEqual(lines.slice(start - 2, start), [
    "| 이름 | 라이트 | 다크 |",
    "| --- | --- | --- |",
  ]);
  const rows = lines.slice(start, start + 4).map((line) => line.match(/^\| ([^|]+) \| ([^|]+) \| ([^|]+) \|$/)?.[1]);
  assert.deepEqual(rows, [
    "질문 패널·내 말풍선 면",
    "질문 입력면·글자",
    "질문 모드 묶음 면·비선택 글자",
    "질문하기·채팅 보내기 면·글자",
  ]);
});

test("질문 패널·말풍선·바로가기의 실제 배색과 합성 대비를 지킨다", () => {
  const { rule } = indicatorCss();
  const expected = [
    ["rules", "#DCE9F8", "#00518A", "#7CCBF5"],
    ["graduation", "#FBEFC4", "#765300", "#F2C14E"],
    ["registration", "#D9F0E3", "#0B6B43", "#6EE0A4"],
    ["leave", "#D6EEEE", "#0A666C", "#6FDDE0"],
    ["scholarship", "#FBE6CC", "#8A4700", "#FFB866"],
    ["grades", "#FADFD8", "#A8361B", "#FF9D85"],
    ["certificate", "#F7E0EC", "#9A2A66", "#FF9DBF"],
    ["calendar", "#D5EDF7", "#005F80", "#CBE36F"],
  ];
  assert.deepEqual(SHORTCUTS.map(({ id }) => id), expected.map(([id]) => id));
  const value = (selector, property) => {
    const result = rule(selector).match(new RegExp("(?:[\\s{;])" + property + ":\\s*([^;]+);"))?.[1];
    assert.ok(result, selector + " " + property);
    return result.trim();
  };
  const homeModes = ".ask-card .mode-group";
  for (const [mode, resolve] of palettes()) {
    const light = mode === "light";
    const panel = resolve(value(".ask-card", "background"));
    const paper = resolve("var(--color-paper)");
    const input = resolve(value(".ask-card .ask-input", "background"));
    const boundary = resolve(value(".ask-card .ask-input", "border").replace(/^1px solid /, ""));
    const groupFill = resolve(value(homeModes, "background"));
    assert.equal(groupFill, light ? "RGBA(255,255,255,.16)" : "RGBA(255,255,255,.14)");
    const group = compositeRgba(groupFill, panel);
    const focus = resolve(value(".ask-card", "--focus-color"));
    const fill = resolve(value(homeModes, "--mode-fill"));
    const send = ".ask-card .button-primary,\n.chat-send.button-primary";
    assert.equal(panel, light ? "#005B96" : "#1D4E89");
    assert.equal(input, light ? "#F5F8FC" : "#12335C");
    assert.equal(focus, light ? "#FFFFFF" : "#F2C14E");
    assert.equal(fill, light ? "#FFFFFF" : "#F2C14E");
    assert.equal(resolve(value(homeModes, "--mode-idle-ink")), light ? "#FFFFFF" : "#E6F0FA");
    assert.equal(resolve(value(send, "background")), light ? "#FFD100" : "#F2C14E");
    assert.equal(resolve(value(send, "color")), light ? "#0A2540" : "#20232E");
    assert.equal(resolve(value(".chat-bubble", "background")), panel);
    assertContrast(resolve(value(".ask-card", "color")), panel, 4.5, mode + " 패널 제목");
    assertContrast(resolve(value(".chat-bubble", "color")), panel, 4.5, mode + " 말풍선");
    assertContrast(resolve(value(".ask-card .ask-input", "color")), input, 4.5, mode + " 질문 입력");
    assertContrast(resolve(value(".ask-card .ask-input::placeholder", "color")), input, 4.5, mode + " 입력 안내");
    assertContrast(resolve(value(homeModes, "--mode-idle-ink")), group, 4.5, mode + " 비선택 모드");
    assertContrast(resolve(value(homeModes, "--mode-ink")), fill, 4.5, mode + " 고른 모드");
    assertContrast(fill, group, 3, mode + " 고른 모드 면");
    assertContrast(resolve(value(send, "color")), resolve(value(send, "background")), 4.5, mode + " 질문하기·보내기");
    assertContrast(resolve(value(".ask-card .field-error", "color")), panel, 4.5, mode + " 오류");
    assertContrast(focus, panel, 3, mode + " 패널 포커스");
    assertContrast(focus, group, 3, mode + " 답변 모드 포커스");
    assertContrast(resolve("var(--focus-color)"), paper, 3, mode + " 바로가기 포커스");
    assertContrast(resolve(value(homeModes, "border-color")), panel, 3, mode + " 답변 모드 묶음 경계");
    assertContrast(light ? input : boundary, panel, 3, mode + " 입력 경계 바깥");
    assertContrast(boundary, input, 3, mode + " 입력 경계 안쪽");

    assert.equal(resolve("var(--tile-badge-size)"), light ? "40PX" : "44PX");
    assert.equal(resolve("var(--tile-badge-fill)"), light ? "RGBA(255,255,255,.78)" : "INITIAL");
    assert.equal(resolve("var(--tile-fill)"), light ? undefined : paper);
    for (const [id, lightTile, lightInk, darkBadge] of expected) {
      const selector = '[data-shortcut="' + id + '"]';
      assert.equal(value(selector, "--tile-light-fill"), lightTile);
      assert.equal(value(selector, "--tile-light-ink"), lightInk);
      assert.equal(value(selector, "--tile-dark-badge"), darkBadge);
      const tile = light ? lightTile : paper;
      const badge = light ? compositeRgba(resolve("var(--tile-badge-fill)"), tile) : darkBadge;
      const ink = light ? lightInk : resolve("var(--tile-icon-ink)");
      assertContrast(ink, badge, 3, mode + " " + id + " 아이콘");
      assertContrast(resolve("var(--color-text)"), tile, 4.5, mode + " " + id + " 이름");
      assertContrast(resolve("var(--color-control-border)"), tile, 3, mode + " " + id + " 평면 경계");
    }
  }
});

// ---- 답변 모드 네 상태: 실제 요소에 닿는 규칙으로 캐스케이드를 계산한다 ----
// 선택자를 문자열로 비교하면 [class~="mode-group"]처럼 같은 요소를 다른 표기로 고르는 규칙을 놓친다.
// 그래서 index.html과 화면 모듈에서 답변 모드 버튼·그룹의 실제 조상 사슬을 만들고, CSS의 모든 규칙을 그 요소에 맞춰 본다.
// 맞춤 결과는 세 값이다. 맞으면 캐스케이드에 넣고, 알 수 없으면(:hover·:has()·형제 결합자 등) 판정이 묻지 않는
// 안전한 속성만 허용한다. 풀 수 없는 값은 건너뛰거나 앞 값을 유지하지 않고 바로 실패한다.
const NO_MATCH = 0;
const MAYBE_MATCH = 1;
const MATCH = 2;
const ANY_VALUE = Symbol("값을 알 수 없는 속성");

// 괄호·대괄호·따옴표 밖의 구분자로만 나눈다.
function cssSplitTop(text, separators) {
  const parts = [];
  let depth = 0;
  let quote = null;
  let current = "";
  for (const ch of text) {
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    else if (depth === 0 && separators.includes(ch)) {
      parts.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

// 복합 선택자 하나를 읽는다. 읽지 못한 나머지가 있으면 unknown으로 표시해 '알 수 없음'으로 맞춘다.
function parseCompound(text) {
  const out = { tag: null, ids: [], classes: [], attrs: [], pseudos: [], element: null, unknown: false };
  let i = 0;
  const ident = () => {
    const found = text.slice(i).match(/^-?[_a-zA-Z -￿][\w -￿-]*/);
    if (!found) return null;
    i += found[0].length;
    return found[0];
  };
  const group = (open, close) => {
    let depth = 0;
    let quote = null;
    const from = i;
    for (; i < text.length; i++) {
      const ch = text[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === open) {
        depth++;
      } else if (ch === close && --depth === 0) {
        i++;
        return text.slice(from + 1, i - 1);
      }
    }
    return null;
  };
  if (text[0] === "*") {
    out.tag = "*";
    i = 1;
  } else if (/^[a-zA-Z]/.test(text)) {
    out.tag = ident().toLowerCase();
  }
  while (i < text.length && !out.unknown) {
    const ch = text[i];
    let name = null;
    if (ch === "." || ch === "#") {
      i++;
      name = ident();
      if (name) (ch === "." ? out.classes : out.ids).push(name);
    } else if (ch === "[") {
      const inner = group("[", "]");
      const attr = inner?.match(/^\s*([\w-]+)\s*(?:([~|^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\s"']+)))?\s*([is])?\s*$/i);
      if (attr) {
        name = attr[1];
        out.attrs.push({ name: attr[1].toLowerCase(), op: attr[2] ?? null, value: attr[3] ?? attr[4] ?? attr[5] ?? null, insensitive: attr[6]?.toLowerCase() === "i" });
      }
    } else if (text.startsWith("::", i)) {
      i += 2;
      name = ident();
      if (name) out.element = name.toLowerCase();
    } else if (ch === ":") {
      i++;
      name = ident();
      if (name) {
        const lower = name.toLowerCase();
        const arg = text[i] === "(" ? group("(", ")") : undefined;
        if (arg === null) name = null;
        else if (arg === undefined && ["before", "after", "first-line", "first-letter"].includes(lower)) out.element = lower;
        else out.pseudos.push({ name: lower, arg: arg ?? null });
      }
    }
    if (!name) out.unknown = true;
  }
  return out;
}

const parsedSelectors = new Map();
// 선택자 하나를 [{ combinator, compound }] 목록으로 읽는다. 첫 항목의 combinator는 null이다.
function parseComplex(selector) {
  if (parsedSelectors.has(selector)) return parsedSelectors.get(selector);
  const parts = [];
  let depth = 0;
  let quote = null;
  let current = "";
  let pending = null;
  const flush = () => {
    if (current.trim()) {
      parts.push({ combinator: parts.length ? (pending ?? " ") : null, compound: parseCompound(current.trim()) });
      pending = null;
    }
    current = "";
  };
  for (const ch of selector) {
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(" || ch === "[") depth++;
    else if (ch === ")" || ch === "]") depth--;
    if (!quote && depth === 0 && /[\s>+~]/.test(ch)) {
      flush();
      if (!/\s/.test(ch)) pending = ch;
      continue;
    }
    current += ch;
  }
  flush();
  parsedSelectors.set(selector, parts);
  return parts;
}

// 구체성을 a·b·c 세 자리로 센다. :is()·:not()·:has()는 인자 중 가장 높은 값, :where()는 0이다.
function selectorSpecificity(parts) {
  let total = 0;
  for (const { compound } of parts) {
    total += compound.ids.length * 10000 + (compound.classes.length + compound.attrs.length) * 100;
    if (compound.tag && compound.tag !== "*") total += 1;
    if (compound.element) total += 1;
    for (const { name, arg } of compound.pseudos) {
      if (name === "where") continue;
      if (["is", "not", "has", "matches"].includes(name) && arg !== null) {
        total += Math.max(0, ...cssSplitTop(arg, ",").map((item) => selectorSpecificity(parseComplex(item))));
      } else {
        total += 100;
      }
    }
  }
  return total;
}

// 규칙 목록을 만든다. 규칙마다 감싼 @media·@supports·@keyframes 머리말을 함께 둔다.
function cssRuleList(css) {
  const rules = [];
  const stack = [];
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === "{") {
      const raw = css.slice(start, i);
      const prelude = raw.slice(raw.lastIndexOf(";") + 1).trim();
      if (prelude.startsWith("@")) {
        stack.push(prelude);
        start = i + 1;
        continue;
      }
      const end = css.indexOf("}", i);
      assert.ok(end > i, `닫히지 않은 규칙: ${prelude}`);
      // CSS 중첩(규칙 안의 규칙)은 이 추출기가 풀지 않는다. 읽지 못한 규칙을 건너뛰지 않고 실패한다.
      assert.ok(!css.slice(i + 1, end).includes("{"), `중첩 규칙은 쓰지 않는다: ${prelude}`);
      // 마지막 선언은 세미콜론 없이 끝나도 적용되므로 본문 끝도 선언의 끝으로 본다.
      // 같은 속성을 두 번 적을 수 있어 적힌 순서의 목록으로 둔다.
      const body = css.slice(i + 1, end);
      const declarationPattern = /([\w-]+)\s*:\s*([^;]*[^;\s])\s*(?:;|$)/g;
      const declarations = [...body.matchAll(declarationPattern)]
        .map(([, prop, value]) => [prop.toLowerCase().startsWith("--") ? prop : prop.toLowerCase(), value.replace(/\s+/g, " ")]);
      // 읽지 못하고 남은 글자(빈 값 `--x: ;`, 콜론 없는 조각 등)가 있으면 건너뛰지 않고 실패한다.
      const leftover = body.replace(declarationPattern, "").replace(/[\s;]/g, "");
      assert.equal(leftover, "", `읽지 못한 선언이 있다: ${prelude} { ${body.trim()} }`);
      rules.push({ selectorText: prelude.replace(/\s+/g, " "), declarations, atRules: [...stack], order: rules.length });
      i = end;
      start = end + 1;
    } else if (ch === "}") {
      stack.pop();
      start = i + 1;
    }
  }
  return rules;
}

function matchAttribute(element, { name, op, value, insensitive }) {
  const raw = element.attrs[name];
  if (raw === undefined) return NO_MATCH;
  if (op === null) return MATCH;
  if (raw === ANY_VALUE) return MAYBE_MATCH;
  const actual = insensitive ? raw.toLowerCase() : raw;
  const wanted = insensitive ? value.toLowerCase() : value;
  const test = (a, w) => ({
    "=": a === w,
    "~=": a.split(/\s+/).includes(w),
    "|=": a === w || a.startsWith(`${w}-`),
    "^=": w !== "" && a.startsWith(w),
    "$=": w !== "" && a.endsWith(w),
    "*=": w !== "" && a.includes(w),
  }[op]);
  if (test(actual, wanted)) return MATCH;
  // HTML은 type 같은 일부 속성값을 대소문자 없이 비교한다. 어느 속성인지 따로 두지 않고, 대소문자만 다르면 '알 수 없음'으로 본다.
  return test(actual.toLowerCase(), wanted.toLowerCase()) ? MAYBE_MATCH : NO_MATCH;
}

function matchPseudo(chain, index, { name, arg }) {
  const element = chain[index];
  if (name === "root") return index === 0 ? MATCH : NO_MATCH;
  if (["link", "any-link", "visited"].includes(name)) return element.tag === "a" ? MAYBE_MATCH : NO_MATCH;
  if (["is", "where", "matches", "not"].includes(name) && arg !== null) {
    const best = Math.max(NO_MATCH, ...cssSplitTop(arg, ",").map((item) => matchComplex(chain, index, parseComplex(item))));
    return name === "not" ? MATCH - best : best;
  }
  // :hover·:focus-visible·:disabled 같은 동적 상태, :has(), 구조 가상 클래스는 이 모형으로 정할 수 없다.
  return MAYBE_MATCH;
}

function matchCompound(chain, index, compound) {
  const element = chain[index];
  if (compound.tag && compound.tag !== "*" && compound.tag !== element.tag) return NO_MATCH;
  for (const id of compound.ids) if (element.attrs.id !== id) return NO_MATCH;
  const classes = typeof element.attrs.class === "string" ? element.attrs.class.split(/\s+/) : [];
  for (const name of compound.classes) if (!classes.includes(name)) return NO_MATCH;
  let result = compound.unknown ? MAYBE_MATCH : MATCH;
  for (const attr of compound.attrs) {
    result = Math.min(result, matchAttribute(element, attr));
    if (result === NO_MATCH) return NO_MATCH;
  }
  for (const pseudo of compound.pseudos) {
    result = Math.min(result, matchPseudo(chain, index, pseudo));
    if (result === NO_MATCH) return NO_MATCH;
  }
  return result;
}

// chain[index]를 맨 오른쪽 복합 선택자에 맞추고 조상 쪽으로 거슬러 올라간다.
// 형제는 모형에 없으므로 + ~ 왼쪽 복합 선택자는 '알 수 없음'으로 두되, 형제와 같은 부모·조상 조건은 그대로 본다.
function matchComplex(chain, index, parts, at = parts.length - 1, sibling = false) {
  const own = sibling ? MAYBE_MATCH : matchCompound(chain, index, parts[at].compound);
  if (own === NO_MATCH || at === 0) return own;
  const { combinator } = parts[at];
  if (combinator === ">") return index === 0 ? NO_MATCH : Math.min(own, matchComplex(chain, index - 1, parts, at - 1));
  if (combinator === " ") {
    let best = NO_MATCH;
    for (let k = index - 1; k >= 0 && best !== MATCH; k--) best = Math.max(best, matchComplex(chain, k, parts, at - 1));
    return Math.min(own, best);
  }
  return Math.min(own, matchComplex(chain, index, parts, at - 1, true));
}

function modeModel(css = indicatorCss().css) {
  // 이 모형이 풀지 않는 표기는 건너뛰지 않고 실패한다. 이스케이프(\)는 같은 이름을 다른 글자로 쓰게 하고,
  // @import는 모형 밖 파일을, @layer는 다른 우선순위 층을 들여온다. app.css는 지금 셋 다 쓰지 않는다.
  assert.doesNotMatch(css, /\\/, "CSS 이스케이프는 쓰지 않는다");
  // at-rule은 이 모형이 다루는 @media·@supports·@keyframes만 허용한다(@property, @import, @layer 등은 실패).
  for (const [, name] of css.matchAll(/(?:^|[;{}])\s*@([\w-]+)/g)) {
    assert.match(name.toLowerCase(), /^(?:media|supports|(?:-webkit-)?keyframes)$/, `모형이 다루지 않는 at-rule: @${name}`);
  }
  const page = read("index.html").replace(/\r\n/g, "\n");
  const home = read("assets/home.mjs").replace(/\r\n/g, "\n");
  const chat = read("assets/chat-view.mjs").replace(/\r\n/g, "\n");
  const app = read("assets/app.js");
  const indicator = read("assets/selection-indicator.mjs");
  // 화면 코드가 만드는 사슬이 아래 모형과 같은지 먼저 본다. 구조가 바뀌면 모형도 함께 고친다.
  assert.ok(home.includes('export const MODES = Object.freeze(["fast", "deep"]);'), "답변 모드 두 가지");
  for (const [label, source] of [["홈", home], ["아이오", chat]]) {
    assert.ok(source.includes('el(doc, "div", { className: "mode-group", attrs: { role: "group", "aria-label": TEXT.modeGroup } })'), `${label} 그룹`);
    assert.ok(source.includes("className: `mode-button mode-${value}`,"), `${label} 버튼 클래스`);
    assert.ok(source.includes('attrs: { type: "button", "data-mode": value },'), `${label} 버튼 속성`);
    assert.doesNotMatch(source, /modeGroup\.(?:classList|className|setAttribute|toggleAttribute|dataset|id\b)/, `${label} 그룹에 다른 속성을 붙이지 않는다`);
  }
  assert.ok(home.includes('el(doc, "form", { className: "card ask-card", attrs: { novalidate: "" } })'), "홈 질문 카드");
  assert.ok(home.includes('el(doc, "div", { className: "ask-actions" })'), "홈 동작 줄");
  assert.ok(home.includes("actions.append(modeGroup, submit);"), "홈 동작 줄 안의 그룹");
  assert.ok(home.includes("form.append(label, input, error, actions);"), "홈 카드 안의 동작 줄");
  assert.ok(home.includes("root.replaceChildren(form, "), "홈 뿌리 안의 카드");
  assert.ok(chat.includes('el(doc, "div", { className: "chat-toolbar", attrs: { role: "group", "aria-label": TEXT.toolbar } })'), "아이오 도구 줄");
  assert.ok(chat.includes("toolbar.append(langLabel, modeGroup, clearButton);"), "아이오 도구 줄 안의 그룹");
  assert.ok(chat.includes("root.replaceChildren(toolbar, "), "아이오 뿌리 안의 도구 줄");
  // 실행 중 사슬 요소에 붙는 속성·클래스는 모형에 넣은 것뿐이어야 한다. 지금은 아이오 뿌리의 aria-busy 하나다.
  const runtimeWrites = [["홈", home], ["아이오", chat], ["앱", app]].flatMap(([label, source]) =>
    [...source.matchAll(/(?<![\w.$])(root|form|actions|toolbar|modeGroup|homeRoot|chatRoot)\??\.(setAttribute|toggleAttribute|removeAttribute|classList|className|id|dataset|hidden|disabled|style)\b(?:\?\.)?(?:\(\s*"([\w-]+)")?/g)]
      .map(([, target, member, name]) => `${label} ${target}.${member}${name ? `(${name})` : ""}`));
  assert.deepEqual(runtimeWrites, ["아이오 root.setAttribute(aria-busy)"], "사슬 요소에 실행 중 붙는 속성");
  assert.ok(app.includes('document.getElementById("home-root")') && app.includes('document.getElementById("chat-root")'), "화면 뿌리");
  assert.deepEqual([...new Set([...indicator.matchAll(/setAttribute\("([\w-]+)"/g)].map(([, name]) => name))].sort(),
    ["data-indicator", "data-indicator-dir"], "선택 표시가 붙이는 속성");

  const tag = (pattern, label) => {
    const found = page.match(pattern);
    assert.ok(found, label);
    const attrs = Object.fromEntries([...found[1].matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map(([, key, value]) => [key.toLowerCase(), value ?? ""]));
    return { at: found.index, attrs };
  };
  // 두 태그 사이에 열린 채 남은 요소가 없으면 뒤 태그는 앞 태그의 자식이다.
  const childOf = (outer, inner, label) => {
    const between = page.slice(outer.at, inner.at).replace(/^<[^>]*>/, "");
    for (const name of ["div", "section", "main", "header", "nav", "form", "p", "span", "ul", "ol", "li", "fieldset", "label", "svg", "a", "button", "h1", "h2", "h3"]) {
      const opened = (between.match(new RegExp(`<${name}[\\s>]`, "g")) ?? []).length;
      const closed = (between.match(new RegExp(`</${name}>`, "g")) ?? []).length;
      assert.equal(opened, closed, `${label}: 사이에 열린 <${name}>`);
    }
  };
  const htmlTag = tag(/<html\b([^>]*)>/, "html");
  const bodyTag = tag(/<body\b([^>]*)>/, "body");
  const mainTag = tag(/<main\b([^>]*)>/, "main");
  childOf(htmlTag, bodyTag, "html > body");
  childOf(bodyTag, mainTag, "body > main");
  const views = {};
  for (const [view, rootId] of [["home", "home-root"], ["aio", "chat-root"]]) {
    const section = tag(new RegExp(`<section\\b([^>]*data-view="${view}"[^>]*)>`), `${view} 화면`);
    const root = tag(new RegExp(`<div\\b([^>]*id="${rootId}"[^>]*)>`), `${view} 뿌리`);
    childOf(mainTag, section, `main > ${view}`);
    childOf(section, root, `${view} > ${rootId}`);
    // 보이는 화면에서는 hidden이 빠진다.
    const { hidden, ...sectionAttrs } = section.attrs;
    views[view] = { section: sectionAttrs, root: root.attrs };
  }
  const element = (tagName, attrs) => ({ tag: tagName, attrs });
  const chainFor = ({ view, theme, colorMode, indicator: state, dir, mode, pressed, busy = null }) => {
    const { "data-theme": ignored, ...htmlAttrs } = htmlTag.attrs;
    if (theme === "neu") htmlAttrs["data-theme"] = "neumorphic";
    htmlAttrs["data-color-mode"] = colorMode;
    const buttonMode = pressed ? mode : ["fast", "deep"].find((other) => other !== mode);
    const containers = view === "home"
      ? [element("form", { class: "card ask-card", novalidate: "" }), element("div", { class: "ask-actions" })]
      : [element("div", { class: "chat-toolbar", role: "group", "aria-label": ANY_VALUE })];
    return [
      element("html", htmlAttrs), element("body", bodyTag.attrs), element("main", mainTag.attrs),
      element("section", views[view].section),
      // 아이오 뿌리는 답을 받는 동안 aria-busy="true", 그 밖에는 "false"이고 첫 전송 전에는 없다.
      element("div", busy === null ? views[view].root : { ...views[view].root, "aria-busy": busy }), ...containers,
      element("div", { class: "mode-group", role: "group", "aria-label": ANY_VALUE, "data-indicator": state, "data-indicator-dir": dir, style: ANY_VALUE }),
      element("button", { class: `mode-button mode-${buttonMode}`, type: "button", "data-mode": buttonMode, "aria-pressed": pressed ? "true" : "false" }),
    ];
  };

  const rules = cssRuleList(css)
    .filter((rule) => !rule.atRules.some((at) => /^@(?:-webkit-)?keyframes\b/i.test(at)))
    .map((rule) => ({
      ...rule,
      selectors: cssSplitTop(rule.selectorText, ",").map((text) => {
        const parts = parseComplex(text);
        return { parts, specificity: selectorSpecificity(parts), pseudo: parts.at(-1)?.compound.element ?? null };
      }),
    }));
  const customRules = rules.filter((rule) => rule.declarations.some(([prop]) => prop.startsWith("--")));
  // 선택자 목록 중 하나라도 '알 수 없음'이면 그 선택자가 더 높은 구체성으로 적용될 수 있다(예: 포커스).
  // 그래서 목록 안에 확실히 맞는 선택자가 있어도 '알 수 없음'으로 돌려 판정 밖 속성만 허용한다.
  const matchRule = (rule, chain, index, pseudo) => {
    let match = NO_MATCH;
    let specificity = -1;
    let uncertain = false;
    for (const selector of rule.selectors) {
      if (selector.pseudo !== pseudo || !selector.parts.length) continue;
      const result = matchComplex(chain, index, selector.parts);
      if (result === MAYBE_MATCH) uncertain = true;
      if (result > match || (result === match && result !== NO_MATCH && selector.specificity > specificity)) {
        match = result;
        specificity = selector.specificity;
      }
    }
    return { match: uncertain ? MAYBE_MATCH : match, specificity };
  };
  // html에 닿는 규칙의 사용자 지정 속성으로 토큰을 푼다. 기기 색 설정(os)을 변형으로 두고
  // @media (prefers-color-scheme: …)만 그 값으로 평가한다. 다른 조건으로 감싼 html 토큰은 풀 수 없으므로 실패한다.
  // 일반 속성과 같은 순서(!important → 구체성 → 순서)로 고르고, 값에서 !important를 뗀다.
  // 맞는지 알 수 없는 규칙(:hover 등)이 html에서 토큰을 바꾸면 결과를 정할 수 없으므로 실패한다.
  const mediaHolds = (atRules, os, label) => atRules.every((at) => {
    const scheme = at.match(/^@media\s*\(\s*prefers-color-scheme\s*:\s*(light|dark)\s*\)$/i);
    assert.ok(scheme, `html 토큰을 감싼 조건을 풀 수 없다: ${at} ${label}`);
    return scheme[1].toLowerCase() === os;
  });
  const tokensFor = (chain, os) => {
    const entries = [];
    for (const rule of customRules) {
      const { match, specificity } = matchRule(rule, chain, 0, null);
      if (match === NO_MATCH || !rule.declarations.some(([prop]) => prop.startsWith("--"))) continue;
      if (!mediaHolds(rule.atRules, os, rule.selectorText)) continue;
      rule.declarations.forEach(([prop, raw], at) => {
        if (!prop.startsWith("--")) return;
        assert.equal(match, MATCH, `조건을 알 수 없는 규칙이 html 토큰을 바꾼다: ${rule.selectorText} { ${prop}: ${raw} }`);
        const important = /!\s*important\s*$/i.test(raw) ? 1 : 0;
        entries.push({ prop: prop.slice(2), raw: raw.replace(/\s*!\s*important\s*$/i, ""), important, specificity, order: rule.order, at });
      });
    }
    entries.sort((a, b) => a.important - b.important || a.specificity - b.specificity || a.order - b.order || a.at - b.at);
    return Object.fromEntries(entries.map(({ prop, raw }) => [prop, raw]));
  };

  const isColor = (token, tokens, seen = new Set()) => {
    if (/^(?:transparent|currentcolor|#[\da-f]{3}|#[\da-f]{6}|#[\da-f]{8}|rgba\(\d+,\d+,\d+,[\d.]+\))$/i.test(token)) return true;
    const alias = token.match(/^var\(--([\w-]+)\)$/)?.[1];
    if (!alias || seen.has(alias) || tokens[alias] === undefined) return false;
    return isColor(tokens[alias], tokens, new Set([...seen, alias]));
  };
  const borderWidth = /^(?:\d+(?:\.\d+)?px|0|thin|medium|thick)$/;
  const borderStyle = /^(?:none|hidden|dotted|dashed|solid|double|groove|ridge|inset|outset)$/;
  const passThrough = new Set([
    "content", "position", "top", "bottom", "left", "right", "z-index", "pointer-events", "display", "isolation",
    "height", "min-height", "min-width", "padding", "cursor", "font", "font-size", "font-weight", "color", "text-shadow",
    "border-radius", "box-shadow", "opacity", "transition", "animation", "scroll-behavior", "box-sizing",
    "outline", "outline-offset",
  ]);
  const motion = new Set(["transition", "animation", "scroll-behavior"]);
  // 맞는지 알 수 없는 규칙이 써도 네 상태 판정에 영향이 없는 속성.
  const transientSafe = new Set(["outline", "outline-offset", "cursor", "transition", "animation", "scroll-behavior", "box-sizing"]);
  // 움직임도 최종 모습을 바꿀 수 있다. 애니메이션은 키프레임으로 아무 속성이나 덮으므로 none만 허용하고,
  // 전환은 좌표·경계색·채움·글자색만, 시간은 선택 표시 토큰이나 300ms 이하만 허용한다(긴 지연으로 옛 모습을 붙잡지 않게).
  const transitionProps = new Set(["left", "right", "border-color", "background-color", "color"]);
  const timingCustom = /^--indicator-(?:duration|lag|trail|ease)$/;
  const timingTokens = new Set(["indicator-duration", "indicator-lag", "indicator-trail", "indicator-ease", "transition"]);
  const checkMotion = (prop, raw, label) => {
    const value = raw.replace(/\s*!\s*important\s*$/i, "");
    if (prop === "animation") assert.equal(value, "none", `애니메이션은 none만 쓴다: ${label}`);
    if (prop !== "transition" || value === "none") return;
    for (const item of cssSplitTop(value, ",")) {
      const [name, ...rest] = cssSplitTop(item, " ");
      assert.ok(transitionProps.has(name), `전환할 수 없는 속성: ${label}`);
      for (const token of rest) {
        const variable = token.match(/^var\(--([\w-]+)\)$/)?.[1];
        const time = token.match(/^(\d+(?:\.\d+)?)(ms|s)$/);
        if (variable) assert.ok(timingTokens.has(variable), `전환 시간 토큰: ${label}`);
        else if (time) assert.ok(Number(time[1]) * (time[2] === "s" ? 1000 : 1) <= 300, `전환 시간·지연은 300ms 이하: ${label}`);
        else assert.match(token, /^(?:ease|ease-in|ease-out|ease-in-out|linear|cubic-bezier\([^()]*\))$/, `전환 곡선: ${label}`);
      }
    }
  };
  // 선언을 개별 속성으로 푼다. 모르는 속성, 여러 값, 색이 아닌 var(), 움직임 밖의 !important는 바로 실패한다.
  const longhands = (prop, raw, where, tokens) => {
    const label = `${where} { ${prop}: ${raw} }`;
    const important = /!\s*important\s*$/i.test(raw);
    const value = raw.replace(/\s*!\s*important\s*$/i, "");
    assert.ok(!important || motion.has(prop), `!important는 움직임 속성에만 쓴다: ${label}`);
    checkMotion(prop, raw, label);
    if (prop.startsWith("--")) {
      // CSS는 전환 시간과 홈 세그먼트의 색을 정한다. 좌표는 선택 표시 모듈에서 넘긴다.
      assert.ok(timingCustom.test(prop) || (where === ".ask-card .mode-group" && /^--mode-(?:fill|ink|idle-ink)$/.test(prop)), `답변 모드 요소에서 토큰·좌표를 다시 정의하지 않는다: ${label}`);
      return { parts: { [prop]: value }, important };
    }
    const single = (ok, name) => {
      assert.ok(ok, `${name} 값 하나만 쓴다: ${label}`);
      return { parts: { [prop]: value }, important };
    };
    if (prop === "border") {
      const alias = value.match(/^var\(--([\w-]+)\)$/)?.[1];
      if (alias && !isColor(value, tokens)) {
        assert.ok(tokens[alias] !== undefined, `풀 수 없는 토큰: ${label}`);
        return longhands(prop, tokens[alias] + (important ? " !important" : ""), where, tokens);
      }
      const found = {};
      for (const token of value.split(" ")) {
        const kind = borderWidth.test(token) ? "border-width"
          : borderStyle.test(token) ? "border-style"
          : isColor(token, tokens) ? "border-color" : null;
        assert.ok(kind && !(kind in found), `border 단축 값을 풀 수 없다: ${label}`);
        found[kind] = token;
      }
      // 단축 속성에서 빠진 값은 초깃값으로 돌아간다. border: <색>만 쓰면 모양이 none이 된다.
      return { parts: { "border-width": "medium", "border-style": "none", "border-color": "currentcolor", ...found }, important };
    }
    if (prop === "border-width") return single(borderWidth.test(value), "경계 폭");
    if (prop === "border-style") return single(borderStyle.test(value), "경계 모양");
    if (prop === "border-color") return single(isColor(value, tokens), "경계색");
    if (prop === "background" || prop === "background-color") {
      assert.ok(isColor(value, tokens), `채움은 색 하나만 쓴다: ${label}`);
      return { parts: { "background-color": value }, important };
    }
    assert.ok(passThrough.has(prop), `판정이 읽지 않는 속성: ${label}`);
    return { parts: { [prop]: value }, important };
  };

  const variants = [];
  for (const view of ["home", "aio"]) for (const mode of ["fast", "deep"]) for (const dir of ["forward", "back"]) {
    // 앱 색 모드(data-color-mode)와 기기 색 설정(prefers-color-scheme)을 따로 바꿔 본다.
    // 아이오는 뿌리의 aria-busy(없음·false·true)도 바꿔 본다.
    for (const colorMode of ["system", "light", "dark"]) for (const os of ["light", "dark"]) {
      for (const busy of view === "aio" ? [null, "false", "true"] : [null]) variants.push({ view, mode, dir, colorMode, os, busy });
    }
  }
  const cache = new Map();
  // target: "button"(state.pressed가 false면 고르지 않은 버튼), "group", "before"(그룹의 ::before)
  const computed = (state, target) => {
    const key = JSON.stringify([state, target]);
    if (cache.has(key)) return cache.get(key);
    const results = variants.map((variant) => {
      const chain = chainFor({ ...variant, theme: state.theme, indicator: state.indicator, pressed: state.pressed !== false });
      const tokens = tokensFor(chain, variant.os);
      const groupAt = chain.length - 2;
      // 홈의 포커스 색 외에는 조상에서 상태 판정용 토큰을 덮지 않는다.
      for (let k = 1; k < groupAt; k++) {
        for (const rule of customRules) {
          if (matchRule(rule, chain, k, null).match === NO_MATCH) continue;
          const names = rule.declarations.map(([prop]) => prop).filter((prop) => prop.startsWith("--"));
          const allowed = rule.selectorText === ".ask-card" && variant.view === "home" ? ["--focus-color"] : [];
          assert.deepEqual(names, allowed, `답변 모드 조상(${chain[k].tag})에서 토큰을 다시 정의하지 않는다: ${rule.selectorText}`);
        }
      }
      const index = target === "button" ? chain.length - 1 : groupAt;
      const pseudo = target === "before" ? "before" : null;
      const entries = [];
      for (const rule of rules) {
        const { match, specificity } = matchRule(rule, chain, index, pseudo);
        if (match === NO_MATCH) continue;
        rule.declarations.forEach(([prop, raw], at) => {
          const where = `${rule.selectorText}${rule.atRules.length ? ` (${rule.atRules.join(" ")})` : ""}`;
          // @media·@supports 안의 규칙은 조건이 참인지 이 모형으로 알 수 없다. 선택이 맞는지 모르는 규칙과 같이
          // 판정 밖 속성(과 선택 표시 시간 토큰)만 허용하고 캐스케이드에는 넣지 않는다. 필요한 규칙을 조건으로 감싸면 여기서 실패한다.
          if (match === MAYBE_MATCH || rule.atRules.length) {
            const label = `${where} { ${prop}: ${raw} }`;
            assert.ok(transientSafe.has(prop) || timingCustom.test(prop), `조건을 알 수 없는 규칙은 판정 밖 속성만 쓴다: ${label}`);
            assert.ok(!/!\s*important\s*$/i.test(raw) || motion.has(prop), `!important는 움직임 속성에만 쓴다: ${label}`);
            checkMotion(prop, raw, label);
            return;
          }
          const { parts, important } = longhands(prop, raw, where, tokens);
          for (const [name, value] of Object.entries(parts)) entries.push({ name, value, important: important ? 1 : 0, specificity, order: rule.order, at });
        });
      }
      entries.sort((a, b) => a.important - b.important || a.specificity - b.specificity || a.order - b.order || a.at - b.at);
      return { variant, tokens, map: Object.fromEntries(entries.map(({ name, value }) => [name, value])) };
    });
    cache.set(key, results);
    return results;
  };

  // 기준 팔레트: :root, 다크(:root[data-color-mode="dark"]·시스템 다크 @media), 음각양각 블록만으로 푼 토큰.
  // 설계 문서 표가 이 블록들과 같은지는 다른 검사가 본다. 다른 규칙이 html에서 토큰을 덮으면 실제 값이 여기서 어긋난다.
  const block = (pattern) => Object.fromEntries([...(css.match(pattern)?.[1] ?? "").matchAll(/--([\w-]+)\s*:\s*([^;]*[^;\s])\s*;/g)]
    .map(([, key, raw]) => [key, raw.replace(/\s+/g, " ").replace(/\s*!\s*important$/i, "")]));
  const rootBlock = block(/(?:^|\})\s*:root\s*\{([^{}]*)\}/);
  const darkBlock = block(/:root\[data-color-mode="dark"\]\s*\{([^{}]*)\}/);
  const systemBlock = block(/@media \(prefers-color-scheme: dark\)\s*\{[^{}]+\{([^{}]*)\}/);
  const neuBlock = block(/html\[data-theme="neumorphic"\]\s*\{([^{}]*)\}/);
  assert.ok(rootBlock["color-school-blue"] && darkBlock["color-school-blue"] && systemBlock["color-school-blue"] && neuBlock["shadow-input"], "기준 토큰 블록");
  // 시스템 다크 블록은 기기 설정이 다크이고 앱 색 모드가 라이트가 아닐 때만 적용된다.
  const canonical = (theme, colorMode, os) => ({
    ...rootBlock,
    ...(theme === "neu" ? neuBlock : {}),
    ...(colorMode === "dark" ? darkBlock : {}),
    ...(os === "dark" && colorMode !== "light" ? systemBlock : {}),
  });
  const resolveDeep = (raw, tokens, depth = 0) => {
    assert.ok(depth < 12, `토큰이 끝없이 이어진다: ${raw}`);
    return raw.replace(/var\(--([\w-]+)(?:\s*,[^()]*)?\)/g, (whole, name) => (tokens[name] === undefined ? whole : resolveDeep(tokens[name], tokens, depth + 1)));
  };
  // 위 기준 팔레트는 같은 CSS에서 읽으므로, 기준 블록 자체를 고치면 함께 바뀐다. 그래서 CSS와 따로 적힌
  // docs/DESIGN.md의 색·효과 표(라이트·다크 값)를 독립 기준으로 두고, 변형마다 실제로 푼 토큰이 표와 같은지 본다.
  const designTable = Object.fromEntries([...readFileSync(new URL("../docs/DESIGN.md", import.meta.url), "utf8")
    .matchAll(/^\| [^|\r\n]+ `--([\w-]+)` \| `([^`]+)` \| `([^`]+)` \|\r?$/gm)]
    .map(([, token, light, dark]) => [token, { light: light.toUpperCase(), dark: dark.toUpperCase() }]));
  for (const token of ["shadow-recessed", "color-school-blue", "color-surface", "color-navy", "color-sky", "color-sky-text"]) {
    assert.ok(designTable[token], `설계 문서 색·효과 표: --${token}`);
  }
  const assertDesignTokens = (theme) => {
    for (const variant of variants) {
      const chain = chainFor({ ...variant, theme, indicator: "ready", pressed: true });
      const tokens = tokensFor(chain, variant.os);
      const scheme = variant.colorMode === "dark" || (variant.colorMode === "system" && variant.os === "dark") ? "dark" : "light";
      for (const [token, expected] of Object.entries(designTable)) {
        assert.equal(resolveDeep(`var(--${token})`, tokens).toUpperCase(), expected[scheme],
          `--${token}가 설계 문서 표와 다르다: ${theme} 앱 ${variant.colorMode} · 기기 ${variant.os}`);
      }    }
  };

  // 모든 변형(홈·아이오, 빠르게·깊이 생각, 방향, 색 모드)에서 같은 값이어야 하고,
  // 그 변형의 실제 토큰으로 끝까지 푼 값이 기준 팔레트로 푼 값과 같아야 한다. 이름만 맞고 값이 none이 되는 경우를 막는다.
  const value = (state, target, prop) => {
    // 홈 묶음의 배경과 경계는 패널 합성 대비 검사에서 따로 확인한다.
    const results = computed(state, target).filter(({ variant }) =>
      target !== "group" || !["background-color", "border-color"].includes(prop) || variant.view === "aio");
    const values = new Set(results.map(({ map }) => JSON.stringify(map[prop] ?? null)));
    assert.equal(values.size, 1, `변형마다 ${prop} 값이 다르다: ${target} ${JSON.stringify(state)} ${[...values].join(" / ")}`);
    for (const { variant, tokens, map } of results) {
      if (map[prop] === undefined) continue;
      assert.equal(resolveDeep(map[prop], tokens), resolveDeep(map[prop], canonical(state.theme, variant.colorMode, variant.os)),
        `${target} ${prop}의 실제 토큰 값이 기준과 다르다: ${JSON.stringify(state)} 앱 ${variant.colorMode} · 기기 ${variant.os}`);
    }
    return results[0].map[prop];
  };

  // 그룹·버튼과 그 조상이 통째로 숨거나 뒤틀리지 않는다. 숨김 계열 속성은 조건을 알 수 없는 규칙에서 쓰지 않고,
  // 확정된 규칙에서도 보이는 값만 쓴다. 캐스케이드에서 질 선언이라도 숨기는 값이면 실패로 본다.
  // 넘침을 잘라내는 속성(overflow·contain)도 높이 0 같은 크기와 만나면 그룹을 통째로 가린다. 그래서 사슬에서는 잘라내지 않는 값만 허용한다.
  const hideProps = new Set(["opacity", "visibility", "display", "content-visibility", "clip", "clip-path", "filter", "backdrop-filter",
    "transform", "translate", "rotate", "scale", "zoom", "mask", "mask-image", "-webkit-mask", "-webkit-mask-image",
    "overflow", "overflow-x", "overflow-y", "overflow-block", "overflow-inline", "contain"]);
  // CSS 키워드는 대소문자를 가리지 않으므로 소문자로 바꿔 본다(display: NONE도 숨김이다).
  // var()는 대체값까지 따라가야 해서 숨김 계열 속성에는 쓰지 않는다. 애니메이션은 키프레임으로 무엇이든 숨길 수 있어 none만 허용한다.
  const visibleValue = (prop, raw) => {
    const value = raw.trim().toLowerCase();
    if (/var\(|env\(|attr\(/.test(value)) return false;
    if (prop === "opacity") return value === "1";
    if (prop === "visibility") return value === "visible";
    if (prop === "display") return !/^(?:none|contents)$/.test(value);
    if (prop === "animation" || prop === "animation-name") return value === "none";
    if (prop.startsWith("overflow")) return value === "visible";
    if (prop === "contain") return value === "none";
    return false;
  };
  // 조상(그룹 위 요소)은 그룹을 화면 밖으로 밀지 않는다. 위치 지정·오프셋은 쓰지 않고, 여백에는 음수를 쓰지 않는다.
  // 그룹·버튼·표식 자신의 위치와 여백은 아래 snapshot이 전체 값으로 고정한다.
  const isShift = (prop) => prop === "position" || /^(?:top|right|bottom|left|inset(?:-.+)?)$/.test(prop) || prop.startsWith("margin");
  const shiftValue = (prop, raw) => {
    const value = raw.trim().toLowerCase();
    if (/var\(|env\(|attr\(|calc\(|min\(|max\(|clamp\(/.test(value)) return false;
    if (prop === "position") return value === "static";
    if (prop.startsWith("margin")) return !value.includes("-");
    return false;
  };
  const watched = (prop) => hideProps.has(prop) || prop.startsWith("animation") || isShift(prop);
  // 조건(@media 등)이나 맞는지 알 수 없는 선택자라도 숨기는 값이면 실패한다. 보이는 값은 어느 경우든 해가 없다.
  const hideRules = rules.filter((rule) => rule.declarations.some(([prop]) => watched(prop)));
  // 그룹의 표식과 버튼의 투명 터치 영역 외에는 사슬 요소에 가상 요소를 그리지 않는다.
  // 이런 규칙에는 상자 크기 계산과 움직임 끄기만 허용한다(지금은 *::before·*::after의 box-sizing과 움직임 줄이기뿐이다).
  const pseudoRules = rules.filter((rule) => rule.selectors.some(({ pseudo }) => pseudo !== null));
  const pseudoNames = [...new Set(pseudoRules.flatMap((rule) => rule.selectors.map(({ pseudo }) => pseudo).filter(Boolean)))];
  const pseudoSafe = new Set(["box-sizing", "transition", "animation", "scroll-behavior"]);
  const assertVisibleChain = (state) => {
    for (const variant of variants) for (const pressed of [true, false]) {
      const chain = chainFor({ ...variant, theme: state.theme, indicator: state.indicator, pressed });
      chain.forEach((element, index) => {
        for (const pseudo of pseudoNames) {
          if (index === chain.length - 2 && pseudo === "before") continue;
          for (const rule of pseudoRules) {
            if (matchRule(rule, chain, index, pseudo).match === NO_MATCH) continue;
            for (const [prop, raw] of rule.declarations) {
              if (index === chain.length - 1 && pseudo === "after" && rule.selectorText === ".mode-button::after"
                && ((prop === "content" && raw === '""') || (prop === "position" && raw === "absolute")
                  || (prop === "inset" && raw === "-8px -2px"))) continue;
              const label = `${element.tag}::${pseudo} ← ${rule.selectorText} { ${prop}: ${raw} }`;
              assert.ok(pseudoSafe.has(prop), `답변 모드 사슬에 다른 가상 요소를 그리지 않는다: ${label}`);
              checkMotion(prop, raw, label);
            }
          }
        }
        for (const rule of hideRules) {
          const { match } = matchRule(rule, chain, index, null);
          if (match === NO_MATCH) continue;
          for (const [prop, raw] of rule.declarations) {
            const label = `${element.tag} ← ${rule.selectorText} { ${prop}: ${raw} }`;
            const plain = raw.replace(/\s*!\s*important\s*$/i, "");
            if (isShift(prop)) {
              if (index < chain.length - 2) assert.ok(shiftValue(prop, plain), `조상이 답변 모드를 화면 밖으로 밀 수 있다: ${label}`);
              continue;
            }
            if (!watched(prop)) continue;
            assert.ok(visibleValue(prop, plain), `답변 모드가 보이지 않게 된다: ${label}`);
          }
        }
      });
    }
  };
  // 대상 요소의 계산된 스타일 전체(움직임·사용자 지정 속성 제외). 기대값과 통째로 비교해 새 속성이나 바뀐 값을 모두 잡는다.
  const snapshot = (state, target) => {
    const keys = new Set(computed(state, target).flatMap(({ map }) => Object.keys(map)));
    return Object.fromEntries([...keys].filter((prop) => !prop.startsWith("--") && !motion.has(prop)).map((prop) => [prop, value(state, target, prop)]));
  };
  return { value, assertVisibleChain, assertDesignTokens, snapshot };
}

// 네 상태 판정. 실제 CSS에도, 메모리에서 일부러 망가뜨린 CSS에도 같은 판정을 돌린다.
function assertModeStates(css) {
  const { value, assertVisibleChain, assertDesignTokens, snapshot } = modeModel(css);
  // 실제 토큰이 설계 문서 색·효과 표와 같아야 아래의 var() 이름 비교가 실제 색·그림자를 뜻한다.
  for (const theme of ["flat", "neu"]) assertDesignTokens(theme);
  const flatInstant = { theme: "flat", indicator: "instant" };
  const flatReady = { theme: "flat", indicator: "ready" };
  const neuInstant = { theme: "neu", indicator: "instant" };
  const neuReady = { theme: "neu", indicator: "ready" };
  const all = [flatInstant, flatReady, neuInstant, neuReady];

  const fill = "var(--mode-fill)";
  const ink = "var(--mode-ink)";
  const idleInk = "var(--mode-idle-ink)";

  // 평면 instant: 버튼이 채움과 2px 경계를 그리고 표식은 숨는다.
  assert.equal(value(flatInstant, "button", "background-color"), fill);
  assert.equal(value(flatInstant, "button", "border-width"), "2px");
  assert.equal(value(flatInstant, "button", "border-style"), "solid");
  assert.equal(value(flatInstant, "button", "border-color"), fill);
  assert.equal(value(flatInstant, "button", "box-shadow"), undefined);
  assert.equal(value(flatInstant, "before", "opacity"), "0");
  // 고른 버튼의 그림자는 음각양각 instant에만 있다. 평면 ready에서 버튼에 테두리 그림자를 더하면 표식과 선택이 겹친다.
  for (const state of [flatInstant, flatReady, neuReady]) {
    assert.equal(value(state, "button", "box-shadow"), undefined, `고른 버튼에 그림자를 겹치지 않는다: ${JSON.stringify(state)}`);
  }
  // 평면 ready: 표식이 채움과 2px 경계를 맡는다.
  assert.equal(value(flatReady, "button", "background-color"), "transparent");
  assert.equal(value(flatReady, "button", "border-color"), "transparent");
  assert.equal(value(flatReady, "before", "opacity"), "1");
  assert.equal(value(flatReady, "before", "background-color"), fill);
  assert.equal(value(flatReady, "before", "border-width"), "2px");
  assert.equal(value(flatReady, "before", "border-style"), "solid", "경계 모양을 없애면 폭·색이 남아도 표식 경계가 사라진다");
  assert.equal(value(flatReady, "before", "border-color"), fill);
  assert.equal(value(flatReady, "before", "box-shadow"), undefined);
  // 음각양각 instant: 버튼이 오목하고 경계는 투명하며 표식은 숨는다.
  assert.equal(value(neuInstant, "button", "box-shadow"), "var(--shadow-recessed)");
  assert.equal(value(neuInstant, "button", "border-color"), "transparent");
  assert.equal(value(neuInstant, "before", "opacity"), "0");
  // 음각양각 ready: 표식이 투명 경계로 오목하고 버튼에는 그림자를 겹치지 않는다.
  assert.equal(value(neuReady, "before", "opacity"), "1");
  assert.equal(value(neuReady, "before", "border-color"), "transparent");
  assert.equal(value(neuReady, "before", "box-shadow"), "var(--shadow-recessed)");
  assert.equal(value(neuReady, "button", "box-shadow"), undefined);
  assert.equal(value(neuReady, "button", "background-color"), "transparent");
  assert.equal(value(neuReady, "button", "border-color"), "transparent");

  // ready 표식은 실제로 생기고 좌표 자리에 놓인다. content·display·위치를 바꾸면 표식이 사라지거나 밀려난다.
  for (const state of [flatReady, neuReady]) {
    assert.equal(value(state, "before", "content"), '""');
    assert.equal(value(state, "before", "display"), undefined);
    assert.equal(value(state, "before", "position"), "absolute");
    assert.equal(value(state, "before", "top"), "2px");
    assert.equal(value(state, "before", "bottom"), "2px");
    assert.equal(value(state, "before", "left"), "var(--indicator-left, 0px)");
    assert.equal(value(state, "before", "right"), "var(--indicator-right, 0px)");
    // 표식 크기는 좌표가 정한다. 최소 폭은 전환 중 사라지지 않을 만큼(24px)만 두고 다른 크기 속성은 쓰지 않는다.
    assert.equal(value(state, "before", "min-width"), "24px", "최소 폭을 키우면 표식이 이웃 버튼까지 덮는다");
    assert.equal(value(state, "before", "min-height"), undefined);
    assert.equal(value(state, "before", "padding"), undefined);
    assert.equal(value(state, "before", "box-sizing"), "border-box");
  }
  // z-index -1 표식이 그룹 바탕 위·버튼 글자 아래에 그려지려면 그룹이 쌓임 맥락을 만들어야 한다.
  for (const state of all) {
    assert.equal(value(state, "group", "position"), "relative");
    assert.equal(value(state, "group", "isolation"), "isolate", "isolation이 풀리면 표식이 그룹 바탕 뒤로 숨는다");
    assert.equal(value(state, "before", "z-index"), "-1");
    assert.equal(value(state, "before", "pointer-events"), "none");
    // 버튼은 터치 영역의 위치 기준이고 표식(-1) 위에 글자를 그린다.
    for (const pressed of [true, false]) {
      assert.equal(value({ ...state, pressed }, "button", "position"), "relative");
      assert.equal(value({ ...state, pressed }, "button", "z-index"), undefined, "버튼 z-index가 표식 아래로 내려가면 글자가 덮인다");
    }
  }
  // 색은 선택 여부와 화면의 토큰으로 정한다.
  for (const state of all) {
    assert.equal(value(state, "button", "color"), ink);
    assert.equal(value({ ...state, pressed: false }, "button", "color"), idleInk);
    // 고르지 않은 버튼에는 선택 표시가 없다: 채움·경계 투명, 그림자 없음.
    assert.equal(value({ ...state, pressed: false }, "button", "background-color"), "transparent");
    assert.equal(value({ ...state, pressed: false }, "button", "border-color"), "transparent");
    assert.equal(value({ ...state, pressed: false }, "button", "box-shadow"), undefined, "고르지 않은 버튼이 오목해지면 선택이 둘로 보인다");
    assert.equal(value(state, "button", "display"), undefined);
    assert.equal(value(state, "group", "display"), "inline-flex");
  }
  // 좌표 기준이 되는 그룹 경계는 평면 1px, 음각양각 0px이다.
  for (const state of [flatInstant, flatReady]) {
    assert.equal(value(state, "group", "border-width"), "1px");
    assert.equal(value(state, "group", "border-style"), "solid");
  }
  for (const state of [neuInstant, neuReady]) assert.equal(value(state, "group", "border-width"), "0");
  // 그룹·버튼과 조상은 네 상태 모두 보인다.
  for (const state of all) assertVisibleChain(state);

  // 대상 요소의 계산된 스타일 전체를 상태별 기대값과 통째로 비교한다(움직임·사용자 지정 속성은 다른 검사가 본다).
  // 윤곽선·채움·그림자 같은 속성을 새로 얹거나 다른 상태의 값을 바꾸면 여기서 실패한다. CSS를 바꿀 때는 이 표도 함께 고친다.
  const buttonBase = {
    "box-sizing": "border-box", font: "inherit", position: "relative", height: "32px", "min-width": "var(--touch)",
    padding: "0 11px", "font-size": "13px",
    "border-width": "2px", "border-style": "solid", "border-radius": "var(--radius-pill)", "font-weight": "600", cursor: "pointer",
  };
  const idle = { ...buttonBase, color: idleInk, "background-color": "transparent", "border-color": "transparent" };
  const pressedButton = {
    [JSON.stringify(flatInstant)]: { ...buttonBase, color: ink, "background-color": fill, "border-color": fill },
    [JSON.stringify(flatReady)]: { ...buttonBase, color: ink, "background-color": "transparent", "border-color": "transparent" },
    [JSON.stringify(neuInstant)]: { ...buttonBase, color: ink, "background-color": fill, "border-color": "transparent", "box-shadow": "var(--shadow-recessed)" },
    [JSON.stringify(neuReady)]: { ...buttonBase, color: ink, "background-color": "transparent", "border-color": "transparent" },
  };
  const markBase = {
    "box-sizing": "border-box", content: '""', position: "absolute", top: "2px", bottom: "2px",
    left: "var(--indicator-left, 0px)", right: "var(--indicator-right, 0px)", "min-width": "24px",
    "background-color": fill, "border-width": "2px", "border-style": "solid", "border-color": fill,
    "border-radius": "var(--radius-pill)", "z-index": "-1", "pointer-events": "none",
  };
  const mark = {
    [JSON.stringify(flatInstant)]: { ...markBase, opacity: "0" },
    [JSON.stringify(flatReady)]: { ...markBase, opacity: "1" },
    [JSON.stringify(neuInstant)]: { ...markBase, opacity: "0" },
    [JSON.stringify(neuReady)]: { ...markBase, opacity: "1", "border-color": "transparent", "box-shadow": "var(--shadow-recessed)" },
  };
  const groupBase = {
    "box-sizing": "border-box", position: "relative", isolation: "isolate", display: "inline-flex", padding: "2px",
    "background-color": "var(--color-paper)", "box-shadow": "var(--shadow-input)", "border-radius": "var(--radius-pill)",
  };
  for (const state of all) {
    const key = JSON.stringify(state);
    assert.deepStrictEqual(snapshot(state, "button"), pressedButton[key], `고른 버튼 전체 스타일: ${key}`);
    assert.deepStrictEqual(snapshot({ ...state, pressed: false }, "button"), idle, `고르지 않은 버튼 전체 스타일: ${key}`);
    assert.deepStrictEqual(snapshot(state, "before"), mark[key], `표식 전체 스타일: ${key}`);
    assert.deepStrictEqual(snapshot(state, "group"), state.theme === "flat"
      ? { ...groupBase, "border-width": "1px", "border-style": "solid", "border-color": "var(--color-control-border)" }
      : { ...groupBase, "border-width": "0", "border-style": "none", "border-color": "currentcolor" }, `그룹 전체 스타일: ${key}`);
  }
}

test("답변 모드의 투명 터치 영역은 버튼 폭 안에서 높이 44px을 확보한다", () => {
  const { rule } = indicatorCss();
  const button = rule(".mode-button");
  const hitbox = rule(".mode-button::after");
  const height = Number(button.match(/\bheight:\s*(\d+)px;/)?.[1]);
  const border = Number(button.match(/\bborder:\s*(\d+)px solid transparent;/)?.[1]);
  const [, vertical, horizontal] = hitbox.match(/inset:\s*-(\d+)px -(\d+)px;/) ?? [];
  assert.match(hitbox, /content:\s*"";/);
  assert.match(hitbox, /position:\s*absolute;/);
  assert.ok(height - 2 * border + 2 * Number(vertical) >= 44);
  assert.equal(Number(horizontal), border);
});

test("선택 표시: 평면·음각양각의 instant·ready에서 선택 표시를 버튼과 표식 중 한 곳만 맡는다", () => {
  assertModeStates(indicatorCss().css);
});

test("선택 표시: 표식 경계·버튼 채움을 다른 표기로 망가뜨리면 네 상태 판정이 실패한다", () => {
  const { css } = indicatorCss();
  // 규칙 본문 끝(닫는 괄호 앞)에 선언을 덧붙인다. after가 있으면 그 선언 바로 뒤에 넣는다.
  const inject = (selector, text, after) => {
    const at = css.indexOf(`\n${selector} {`);
    assert.ok(at >= 0, selector);
    const end = css.indexOf("}", at);
    const body = css.slice(at, end);
    const cut = after ? at + body.indexOf(after) + after.length : end;
    assert.ok(!after || body.includes(after), `${selector} 안의 ${after}`);
    return css.slice(0, cut) + text + css.slice(cut);
  };
  // 규칙 하나를 통째로 at-rule 안에 넣는다.
  const wrap = (selector, opening) => {
    const at = css.indexOf(`\n${selector} {`);
    assert.ok(at >= 0, selector);
    const end = css.indexOf("}", at) + 1;
    return `${css.slice(0, at)}\n${opening}${css.slice(at, end)}\n}${css.slice(end)}`;
  };
  const mark = ".mode-group[data-indicator]::before";
  const readyPressed = '.mode-group[data-indicator="ready"] .mode-button[aria-pressed="true"]';
  const broken = {
    "경계 모양 none": inject(mark, "  border-style: none;\n"),
    "세미콜론 없는 마지막 선언": inject(mark, "  border-style: none\n"),
    "background 뒤 background-color": inject(readyPressed, "\n  background-color: var(--color-surface);", "background: transparent;"),
    "논리 경계 모양": inject(mark, "  border-block-style: none;\n  border-inline-style: none;\n"),
    "색만 쓴 border 단축 속성": inject(mark, "  border: var(--color-school-blue);\n"),
    "var()로 감싼 비색상 border": inject(mark, "  border: var(--shadow-recessed);\n"),
    "!important로 낮은 규칙이 이김": inject(".mode-button", "  border-color: transparent !important;\n"),
    "전역 키워드": inject(mark, "  border: unset;\n"),
    "한 면 경계": inject(mark, "  border-left: 0;\n"),
    "content: none": inject(mark, "  content: none;\n"),
    "display: none": inject(mark, "  display: none;\n"),
    // 아래는 .mode-group·.mode-button 문자열 없이 같은 요소를 고르는 규칙이다.
    "[class~] 속성 선택자": `${css}\n[class~="mode-group"][data-indicator="ready"]::before {\n  border-style: none;\n}\n`,
    "조상 클래스로 고른 버튼": `${css}\n.ask-actions button[type="button"] {\n  border-style: none;\n}\n`,
    "속성만으로 고른 버튼": `${css}\nbutton[aria-pressed="true"][type] {\n  background-color: transparent;\n}\n`,
    "조건부 규칙의 !important": `${css}\n@media (min-width: 1px) {\n  .mode-group[data-indicator]::before {\n    opacity: 0 !important;\n  }\n}\n`,
    "조건을 알 수 없는 규칙": `${css}\n.mode-group:hover::before {\n  border-style: none;\n}\n`,
    "조상에서 토큰 재정의": `${css}\n.ask-actions {\n  --color-school-blue: transparent;\n}\n`,
    "@media print로 감싼 ready 표식": wrap('.mode-group[data-indicator="ready"]::before', "@media print {"),
    "isolation: auto": inject(".mode-group", "  isolation: auto;\n"),
    "키프레임으로 숨기는 애니메이션": `${inject(mark, "  animation: hide-selection 1s infinite;\n")}\n@keyframes hide-selection {\n  from, to {\n    opacity: 0;\n  }\n}\n`,
    "긴 지연으로 붙잡은 opacity 전환": inject('.mode-group[data-indicator="ready"]::before', "  transition: opacity 0s 999s;\n"),
    "다크 음각양각에서 오목 그림자 토큰 제거": `${css}\nhtml[data-theme="neumorphic"][data-color-mode="dark"] {\n  --shadow-recessed: none;\n}\n`,
    "라이트에서 강조색 토큰 덮기": `${css}\n:root[data-color-mode="light"] {\n  --color-school-blue: transparent;\n}\n`,
    "그룹 통째로 숨김": `${css}\n[class~="mode-group"][data-indicator="ready"] {\n  opacity: 0;\n}\n`,
    "!important로 덮은 html 토큰": `${css}\nhtml {\n  --shadow-recessed: none !important;\n}\n`,
    "조건을 알 수 없는 html 토큰": `${css}\nhtml:hover {\n  --shadow-recessed: none;\n}\n`,
    "기기 라이트·앱 시스템 색에서 그림자 토큰 제거": css.replace("\n@media (prefers-color-scheme: dark) {",
      '\n:root[data-color-mode="system"] {\n  --shadow-recessed: none;\n}\n\n@media (prefers-color-scheme: dark) {'),
    "중첩 규칙": `${css}\nhtml {\n  & .mode-group[data-indicator="ready"]::before {\n    border-left: 0;\n  }\n}\n`,
    "대문자 키워드로 숨김": `${css}\n.ask-actions {\n  display: NONE;\n}\n`,
    "이스케이프한 토큰 이름": `${css}\nhtml {\n  --shadow\\-recessed: none !important;\n}\n`,
    "이스케이프한 클래스": `${css}\n.mode\\-group[data-indicator="ready"]::before {\n  border-style: none;\n}\n`,
    "var() 대체값으로 조상 숨김": `${css}\n.ask-actions {\n  display: var(--review-missing-display, none);\n}\n`,
    "조상을 숨기는 애니메이션": `${css}\n.ask-actions {\n  animation: review-hide 1s both;\n}\n@keyframes review-hide {\n  from, to {\n    opacity: 0;\n  }\n}\n`,
    "표식 아래로 내린 버튼": `${css}\n.mode-button {\n  position: relative;\n  z-index: -2;\n}\n`,
    "@property로 바꾼 그림자 토큰": `${css}\n@property --shadow-recessed {\n  syntax: "<color>";\n  inherits: false;\n  initial-value: transparent;\n}\n`,
    "대소문자만 다른 type 속성값": `${css}\n.mode-group[data-indicator="ready"] .mode-button[type="BUTTON"][aria-pressed="true"] {\n  background-color: var(--color-surface);\n}\n`,
    "응답 대기 중 아이오 뿌리": `${css}\n#chat-root[aria-busy="true"] .mode-group[data-indicator="ready"]::before {\n  border-style: none;\n}\n`,
    "표식에서 좌표 덮기": `${css}\n.mode-group[data-indicator="ready"]::before {\n  --indicator-left: 100vw;\n  --indicator-right: -100vw;\n}\n`,
    "고르지 않은 버튼에 오목 그림자": `${css}\n.mode-group button[aria-pressed="false"] {\n  box-shadow: var(--shadow-recessed);\n}\n`,
    "음각양각 블록에서 그림자 토큰 제거": css.replace('html[data-theme="neumorphic"] {\n', 'html[data-theme="neumorphic"] {\n  --shadow-recessed: none;\n'),
    "목록에 섞은 포커스 선택자": `${css}\nbutton, #home-root .mode-button:focus-visible {\n  background: var(--color-surface);\n}\n`,
    "표식 최소 폭 키우기": `${css}\n.mode-group[data-indicator="ready"]::before {\n  min-width: 200vw;\n}\n`,
    "빈 값으로 지운 그림자 토큰": `${css}\nhtml[data-theme="neumorphic"] {\n  --shadow-recessed: ;\n}\n`,
    "평면 ready 버튼에 테두리 그림자": `${css}\nhtml:not([data-theme="neumorphic"]) [class~="mode-group"][data-indicator="ready"] .mode-button[aria-pressed="true"] {\n  box-shadow: inset 0 0 0 3px var(--color-school-blue);\n}\n`,
    "조상 높이 0과 넘침 잘라내기": `${css}\n.ask-actions {\n  max-height: 0;\n  overflow: hidden;\n}\n`,
    "ready 고른 버튼에 윤곽선": `${css}\n[class~="mode-group"][data-indicator="ready"] .mode-button[aria-pressed="true"] {\n  outline: 2px solid var(--color-school-blue);\n  outline-offset: 2px;\n}\n`,
    "음각양각 ready 표식을 강조색으로 채움": `${css}\nhtml[data-theme="neumorphic"] [class~="mode-group"][data-indicator="ready"]::before {\n  background-color: var(--color-school-blue);\n}\n`,
    "조상을 화면 밖으로 밀기": `${css}\n.ask-actions {\n  position: relative;\n  left: -200vw;\n}\n`,
    "표식을 덮는 그룹 ::after": `${css}\n.mode-group::after {\n  content: "";\n  position: absolute;\n  inset: 0;\n  background: var(--color-paper);\n  z-index: -1;\n  pointer-events: none;\n}\n`,
    "조상 동작 줄 숨김": `${css}\n.ask-actions {\n  visibility: hidden;\n}\n`,
  };
  assertModeStates(css);
  for (const [label, mutated] of Object.entries(broken)) {
    assert.notEqual(mutated, css, label);
    assert.throws(() => assertModeStates(mutated), assert.AssertionError, `${label}에서 실패해야 한다`);
  }
});

test("선택 표시: 설계 문서의 상태 표와 색 표는 CSS와 같고 지운 모드별 색 설명이 없다", () => {
  const design = readFileSync(new URL("../docs/DESIGN.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const at = design.indexOf("## 답변 모드·아래 탭 선택 표시");
  const next = design.indexOf("\n## ", at + 1);
  const section = design.slice(at, next === -1 ? undefined : next);
  assert.ok(at >= 0, "설계 절");

  // 음각양각은 경계를 투명하게 바꾸므로 '그림자만 바꾼다'는 설명은 틀리다. 경계 3:1은 평면에만 적용한다고 적는다.
  assert.match(section, /글자 대비 4\.5:1은 두 효과 모두에 적용하고, 강조색 경계 대비 3:1은 경계가 보이는 평면에만 적용한다/, "효과별 대비 기준");
  assert.match(section, /좌표\(`left`·`right`\) 전환은 `ready`에서 다른 버튼을 고를 때만/, "좌표 전환 시점");
  assert.match(section, /전환하는 속성은 `left`·`right`뿐이다/, "전환 속성");
  assert.match(section, /색 모드\(라이트·다크\)를 바꾸면 평면 표식 경계색이 바로 바뀐다/, "색 모드 전환 때 경계색 즉시 적용");
  for (const gone of [
    "mode-deep", ":has(", "노랑", "깊이 생각 글자", "첫 선택 때", "경계 --color-text,", "그림자만 바꾸고",
    "전환은 `ready`에서 다른 버튼을 고를 때만 건다", "평면 표식 경계색도 같은 시간 동안", "`border-color`",
  ]) {
    assert.ok(!section.includes(gone), `지운 설명: ${gone}`);
  }
  assert.doesNotMatch(section, /^\|[^|\n]*`--color-text`[^|\n]*\|/m, "깊이 생각 --color-text 행");
  assert.match(section, /```text[\s\S]*세그먼트 · 평면[\s\S]*세그먼트 · 음각양각[\s\S]*```/, "평면·음각양각 와이어프레임");
  assert.match(section, /`instant`[^\n]*같은 호출에서 `ready`/, "instant는 같은 호출에서 ready가 된다");

  // 상태 표: 행마다 CSS에서 확인한 값이 칸에 적혀 있다.
  const stateRows = Object.fromEntries([...section.matchAll(/^\| (평면|음각양각) \| ([^|\n]+) \| ([^|\n]+) \|$/gm)]
    .map(([, effect, instant, ready]) => [effect, { instant, ready }]));
  const expectCell = (cell, words, label) => { for (const word of words) assert.ok(cell?.includes(word), `${label}: ${word}`); };
  expectCell(stateRows["평면"]?.instant, ["채움", "2px", "`opacity: 0`"], "평면 instant");
  expectCell(stateRows["평면"]?.ready, ["투명", "`::before`", "2px"], "평면 ready");
  expectCell(stateRows["음각양각"]?.instant, ["`--shadow-recessed`", "투명 경계", "`opacity: 0`"], "음각양각 instant");
  expectCell(stateRows["음각양각"]?.ready, ["`::before`", "투명 경계", "`--shadow-recessed`", "겹치지 않는다"], "음각양각 ready");

  // 색 표: 라벨의 토큰과 라이트·다크 값이 CSS 토큰을 푼 값과 같다.
  const { value } = modeModel();
  const flatReady = { theme: "flat", indicator: "ready" };
  const selectedInk = "--color-on-accent";
  const idleInk = "--color-text-muted";
  const groupBack = "--color-paper";
  const fill = "--color-school-blue";
  assert.equal(value(flatReady, "button", "color"), "var(--mode-ink)");
  assert.equal(value({ ...flatReady, pressed: false }, "button", "color"), "var(--mode-idle-ink)");
  assert.equal(value(flatReady, "group", "background-color"), `var(${groupBack})`);
  assert.equal(value(flatReady, "before", "background-color"), "var(--mode-fill)");
  const colorRows = [...section.matchAll(/^\| ([^|\n]+) \| ([^|\n]+) \| ([^|\n]+) \|([^|\n]*)\|$/gm)]
    .filter(([, label]) => /`--color-[\w-]+`/.test(label));
  const palette = Object.fromEntries(palettes());
  for (const resolve of Object.values(palette)) {
    for (const [alias, token] of [["mode-fill", fill], ["mode-ink", selectedInk], ["mode-idle-ink", idleInk]]) {
      assert.equal(resolve(`var(--${alias})`), resolve(`var(${token})`));
    }
  }
  const seen = new Set();
  for (const [, label, light, dark] of colorRows) {
    const tokens = [...label.matchAll(/`(--color-[\w-]+)`/g)].map(([, token]) => token);
    const lights = [...light.matchAll(/`([^`]+)`/g)].map(([, v]) => v.toUpperCase());
    const darks = [...dark.matchAll(/`([^`]+)`/g)].map(([, v]) => v.toUpperCase());
    assert.equal(lights.length, tokens.length, label);
    assert.equal(darks.length, tokens.length, label);
    tokens.forEach((token, i) => {
      seen.add(token);
      assert.equal(lights[i], palette.light(`var(${token})`), `${token} 라이트`);
      assert.equal(darks[i], palette.dark(`var(${token})`), `${token} 다크`);
      assert.equal(darks[i], palette.system(`var(${token})`), `${token} 시스템 다크`);
    });
  }
  assert.deepEqual([...seen].sort(), [groupBack, fill, selectedInk, idleInk].filter((t, i, a) => a.indexOf(t) === i).sort());
  const row = (pattern) => colorRows.find(([, label]) => pattern.test(label))?.[1] ?? "";
  assert.ok(row(/^고른 버튼 글자/).includes(`\`${selectedInk}\``), "고른 글자 행");
  assert.ok(row(/^고르지 않은 버튼 글자/).includes(`\`${idleInk}\``), "고르지 않은 글자 행");
});

test("선택 표시: 설계 문서에 웹 화면이 맞출 시간·곡선·토큰과 와이어프레임을 적는다", () => {
  const design = readFileSync(new URL("../docs/DESIGN.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const at = design.indexOf("## 답변 모드·아래 탭 선택 표시");
  assert.ok(at >= 0, "설계 절");
  const next = design.indexOf("\n## ", at + 1);
  const section = design.slice(at, next === -1 ? undefined : next);
  const { css, tokens } = indicatorCss();
  for (const name of ["duration", "lag", "trail"]) {
    const declared = tokens.match(new RegExp(`--indicator-${name}:\\s*([^;]+);`))[1].trim();
    assert.ok(section.includes(`\`--indicator-${name}: ${declared}\``), `${name} ${declared}`);
  }
  assert.ok(section.includes(tokens.match(/--indicator-ease:\s*([^;]+);/)[1].trim()), "기본 곡선");
  const spring = css.match(/--indicator-ease:\s*(linear\([^)]+\))/)[1].replace(/\s+/g, " ");
  assert.ok(section.replace(/\s+/g, " ").includes(spring), "스프링 점");
  for (const word of ["data-indicator", "data-indicator-dir", "--indicator-left", "--indicator-right", "instant", "ready", "forward", "back"]) {
    assert.ok(section.includes(word), word);
  }
  assert.match(section, /```text[\s\S]*빠르게[\s\S]*깊이 생각[\s\S]*```/, "와이어프레임");
});

test("설계 문서 화면 표는 평면·음각양각 열과 실제 바로가기·강조색 채움 버튼을 적고 옛 설명이 없다", () => {
  const design = readFileSync(new URL("../docs/DESIGN.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const at = design.indexOf("## 화면 (Stitch 시안)");
  assert.ok(at >= 0, "화면 절");
  const next = design.indexOf("\n## ", at + 1);
  const section = design.slice(at, next === -1 ? undefined : next);
  const lines = section.split("\n").filter((line) => line.startsWith("| "));
  assert.equal(lines[0], "| 화면 | 구성 | 평면 | 음각양각 |", "화면 표 열");
  const cells = (line) => line.slice(2, -2).split(" | ");
  const rows = Object.fromEntries(lines.slice(2).map((line) => {
    const [screen, parts, flat, raised] = cells(line);
    assert.equal(cells(line).length, 4, line);
    return [screen, { parts, flat, raised }];
  }));
  assert.deepEqual(lines.slice(2).map((line) => cells(line)[0]), ["홈", "아이오 AI 채팅", "졸업 요건 진단", "일정", "더보기"]);

  // 이름 안에 가운데점이 있어 바로가기는 쉼표로 나눈다. 순서도 home.mjs SHORTCUTS와 같다.
  const shortcuts = rows["홈"].parts.match(/바로가기 (\d)칸\(([^)]+)\)/);
  assert.ok(shortcuts, "바로가기 칸 목록");
  assert.equal(Number(shortcuts[1]), SHORTCUTS.length);
  assert.deepEqual(shortcuts[2].split(", "), SHORTCUTS.map(({ label }) => label));

  // 질문하기·보내기는 두 효과 모두 강조색 채움이다. CSS에서도 같은 규칙이 채움을 맡는다.
  for (const effect of ["flat", "raised"]) {
    assert.match(rows["홈"][effect], /질문하기는 강조색 채움/, `홈 ${effect}`);
    assert.match(rows["아이오 AI 채팅"][effect], /보내기는 강조색 채움/, `채팅 ${effect}`);
  }
  const css = read("assets/app.css").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.match(css, /\.ask-card \.button-primary,\s*\.chat-send\.button-primary\s*\{[^}]*background:\s*var\(--send-fill\);/);
  const graduation = rows["졸업 요건 진단"];
  assert.match(graduation.parts, /이수 학점\/요구 학점/);
  assert.match(graduation.flat, /원형 그래프 트랙은 경계색 선/);
  assert.match(graduation.raised, /원형 그래프 트랙은 오목한 홈/);

  // 평면 홈에서 많이 묻는 질문과 캠퍼스 바로가기(.card campus-link)는 .card의 카드 경계 대신 컨트롤 경계를 쓴다.
  const controlBorder = rows["홈"].flat.match(/([^,]+)은 컨트롤 경계/)?.[1].trim().split("·") ?? [];
  for (const [name, selector] of [["많이 묻는 질문", ".faq-item"], ["캠퍼스 바로가기", ".campus-link"]]) {
    assert.ok(controlBorder.includes(name), `평면 홈 컨트롤 경계: ${name}`);
    assert.match(css, new RegExp(`\\n\\${selector} \\{[^}]*border:\\s*var\\(--border-control\\);`), selector);
    assert.match(rows["홈"].raised, new RegExp(`${name}[^,]*는 볼록`), `음각양각 홈 볼록: ${name}`);
  }
  assert.match(read("assets/home.mjs"), /className: "card campus-link"/);

  // 채팅 입력창(.ask-input.chat-input)은 평면에서 컨트롤 경계, 음각양각에서 --shadow-input(오목)을 받는다.
  // 음각양각 입력 줄(.chat-form-row)도 따로 오목하다.
  const chat = rows["아이오 AI 채팅"];
  assert.match(chat.flat, /추천 질문 칩은 강조색 경계\(응답 중에는 보조 글자색과 컨트롤 경계, 그림자 없음\)/);
  assert.match(chat.raised, /추천 질문 칩은 활성일 때 볼록\(응답 중에는 보조 글자색과 투명 경계, 그림자 없음\)/);
  assert.match(chat.flat, /다시 묻기·다시 답하기는 활성일 때 강조색 글자와 경계, 비활성일 때 보조 글자색과 컨트롤 경계, 그림자 없음/);
  assert.match(chat.raised, /다시 묻기·다시 답하기는 활성일 때 강조색 글자와 볼록 그림자, 비활성일 때 보조 글자색, 외곽선과 그림자 없음/);
  assert.ok((chat.flat.match(/([^,]+)은 컨트롤 경계/)?.[1].trim().split("·") ?? []).includes("입력창"), "평면 채팅 입력창 컨트롤 경계");
  assert.deepEqual(chat.raised.match(/([^,]+)은 오목/)?.[1].trim().split("·"), ["입력 줄", "입력창"], "음각양각 채팅 오목");
  assert.match(read("assets/chat-view.mjs"), /className: "ask-input chat-input"/);
  assert.match(css, /\n\.ask-input \{[^}]*border:\s*var\(--border-control\);[^}]*box-shadow:\s*var\(--shadow-input\);/);
  assert.match(css, /html\[data-theme="neumorphic"\] \{[^}]*--shadow-input:\s*var\(--shadow-recessed\);/);
  assert.match(css, /html\[data-theme="neumorphic"\] \.chat-form-row \{[^}]*box-shadow:\s*var\(--shadow-recessed\);/);

  const calendar = rows["일정"];
  assert.match(calendar.parts, /학년도·학기 선택, 달력·목록 전환, 월 이동, 월 달력, 선택한 날의 일정 목록과 일정 카드/);
  assert.match(calendar.flat, /선택 상자·보기 버튼·월 이동 버튼은 컨트롤 경계, 선택한 보기 버튼은 강조색 글자와 경계, 일정 카드는 카드 경계/);
  assert.match(calendar.flat, /외곽선·격자선과 주말 배경색[^.]*\. 오늘은 날짜 숫자 안쪽 1px 강조선, 선택한 날은 칸 안쪽 2px 강조선/);
  assert.match(calendar.raised, /월 달력·일정 카드·월 이동 버튼·선택하지 않은 보기 버튼은 볼록, 선택 상자·선택한 보기 버튼·선택한 날짜 칸은 오목/);
  assert.match(calendar.raised, /격자선과 주말 배경색은 걷고 오늘의 1px 강조선은 남긴다/);

  const more = rows["더보기"];
  assert.match(more.parts, /화면 설정\(색 모드·입체 효과 선택\), Android·Chrome과 iPhone·Safari 설치 안내/);
  assert.match(more.flat, /설정·설치 카드는 카드 경계, 옵션은 컨트롤 경계, 선택한 옵션은 강조색 글자와 경계/);
  assert.match(more.raised, /설정·설치 카드와 선택하지 않은 옵션은 볼록, 선택했거나 누르는 중인 옵션은 오목/);

  const { rule } = indicatorCss();
  for (const selector of [
    ".calendar-viewswitch button,\n.calendar-nav button",
    "[data-demo-form] :is(select, button),\n.calendar-controls select",
    ".appearance-option",
  ]) {
    assert.match(rule(selector), /\bborder:\s*var\(--border-control\);/, selector);
  }
  for (const selector of ['.calendar-viewswitch button[aria-pressed="true"]', ".appearance-option:has(input:checked)"]) {
    assert.match(rule(selector), /border-color:\s*var\(--color-school-blue\);/, selector);
    assert.match(rule(selector), /^\s*color:\s*var\(--color-school-blue\);/m, selector);
  }
  assert.match(rule(".card"), /\bborder:\s*var\(--border-card\);/);
  assert.match(rule(".appearance-option"), /box-shadow:\s*var\(--shadow-card\);/);
  assert.match(rule(".calendar-month"), /\bborder:\s*1px solid var\(--calendar-line\);/);
  assert.match(rule(".calendar-week + .calendar-week"), /border-top:\s*1px solid var\(--calendar-line\);/);
  assert.match(rule('.calendar-day + .calendar-day,\n.calendar-week > [role="columnheader"] + [role="columnheader"]'),
    /border-left:\s*1px solid var\(--calendar-line\);/);

  for (const gone of ["기본판", "뉴모피즘", "검색", "남색", "학점 요약", "○○", "/130", "양각,", "음각,"]) {
    assert.ok(!lines.join("\n").includes(gone), `화면 표의 옛 설명: ${gone}`);
  }
});

test("더보기 화면은 공통 카드와 색 모드·입체 효과 선택 스타일을 쓴다", () => {
  const html = read("index.html");
  const settings = html.match(/<div class="card appearance-card">([\s\S]*?)<\/section>/)?.[1] ?? "";
  const groups = [...settings.matchAll(/<fieldset class="appearance-group">([\s\S]*?)<\/fieldset>/g)];
  assert.equal(groups.length, 2);
  for (const [index, kind] of ["color", "effect"].entries()) {
    const options = groups[index][1].match(/<div class="appearance-options">([\s\S]*?)<\/div>/)?.[1] ?? "";
    const radios = [...options.matchAll(/<label class="appearance-option"><input type="radio" name="appearance-(color|effect)" data-appearance="\1" value="([^"]+)"/g)];
    assert.deepEqual(radios.map(([, name, value]) => [name, value]),
      (kind === "color" ? ["system", "light", "dark"] : ["neumorphic", "basic"]).map((value) => [kind, value]));
  }
  for (const platform of ["android", "ios"]) {
    assert.ok(html.includes('<section class="card install-card" data-install="' + platform + '"'));
  }
});
