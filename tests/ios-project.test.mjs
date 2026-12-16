import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { inflateSync } from "node:zlib";
import {
  LANGUAGE, SPLASH_COLORS, SPLASH_CONTENTS, applyLanguage, checkInfo, iosVersion, prepareProject, splashPng,
} from "../tools/ios-project.mjs";
import { iconPng } from "../tools/make-icons.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const config = JSON.parse(read("capacitor.config.json"));
const ICON = "Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png";
const SPLASH = "Assets.xcassets/Splash.imageset";

// Capacitor iOS 템플릿의 Info.plist를 흉내 낸 가상 문자열.
const plist = `<plist version="1.0">
<dict>
	<key>CFBundleDevelopmentRegion</key>
	<string>en</string>
	<key>CFBundleDisplayName</key>
	<string>아이오</string>
</dict>
</plist>
`;

function template(t) {
  const dir = mkdtempSync(join(tmpdir(), "aio-ios-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, "Assets.xcassets/AppIcon.appiconset"), { recursive: true });
  mkdirSync(join(dir, SPLASH), { recursive: true });
  writeFileSync(join(dir, ICON), "템플릿 아이콘");
  writeFileSync(join(dir, SPLASH, "Contents.json"), "{}");
  writeFileSync(join(dir, SPLASH, "splash-2732x2732.png"), "템플릿 시작 화면");
  writeFileSync(join(dir, "Info.plist"), plist);
  return dir;
}

// RGB 8비트, 필터 0 PNG에서 한 점의 색을 읽는다.
function pixel(png, size, x, y) {
  const length = png.readUInt32BE(33);
  assert.equal(png.toString("ascii", 37, 41), "IDAT");
  const rows = inflateSync(png.subarray(41, 41 + length));
  const at = y * (size * 3 + 1) + 1 + x * 3;
  return [...rows.subarray(at, at + 3)];
}

test("the app icon and launch screen replace every Capacitor template picture", (t) => {
  const dir = template(t);
  prepareProject(dir);
  const icon = readFileSync(join(dir, ICON));
  assert.deepEqual(icon, iconPng(1024));
  assert.equal(icon.readUInt32BE(16), 1024);
  assert.equal(icon[25], 2, "App Store icons must be opaque RGB");
  assert.deepEqual(readdirSync(join(dir, SPLASH)).sort(), ["Contents.json", "splash-dark.png", "splash-light.png"]);
  const contents = JSON.parse(readFileSync(join(dir, SPLASH, "Contents.json"), "utf8"));
  assert.deepEqual(contents, SPLASH_CONTENTS);
  assert.equal(contents.images[1].appearances[0].value, "dark");
  assert.match(readFileSync(join(dir, "Info.plist"), "utf8"), /CFBundleDevelopmentRegion<\/key>\s*<string>ko<\/string>/);
});

test("the launch screen uses the web background colors around a centered rounded icon", () => {
  const css = read("web/assets/app.css");
  for (const background of Object.values(SPLASH_COLORS)) {
    const hex = `#${background.map((value) => value.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
    assert.ok(css.includes(`--color-paper: ${hex};`), `${hex} is a page background`);
    const png = splashPng(background, 200, 60);
    assert.equal(png.readUInt32BE(16), 200);
    assert.deepEqual(pixel(png, 200, 0, 0), background);
    assert.deepEqual(pixel(png, 200, 70, 70), background, "rounded corner");
    assert.deepEqual(pixel(png, 200, 100, 72), [10, 37, 64], "icon background");
    assert.deepEqual(pixel(png, 200, 100, 106), [255, 209, 0], "A bar");
  }
});

test("a changed Capacitor template fails before anything is written", (t) => {
  for (const missing of [ICON, `${SPLASH}/Contents.json`, "Info.plist"]) {
    const dir = template(t);
    rmSync(join(dir, missing));
    assert.throws(() => prepareProject(dir), /template changed/, missing);
    assert.ok(readdirSync(join(dir, SPLASH)).includes("splash-2732x2732.png"), missing);
  }
  assert.throws(() => applyLanguage(plist.replace("CFBundleDevelopmentRegion", "Other")), /found 0/);
  assert.throws(() => applyLanguage(plist + plist), /found 2/);
  const dir = template(t);
  writeFileSync(join(dir, "Info.plist"), "<plist/>");
  assert.throws(() => prepareProject(dir), /found 0/);
  assert.equal(readFileSync(join(dir, ICON), "utf8"), "템플릿 아이콘");
});

test("the language change leaves the app name alone", () => {
  assert.equal(applyLanguage(plist), plist.replace("<string>en</string>", `<string>${LANGUAGE}</string>`));
});

test("the built app must carry the configured name, id, language, icon and version", () => {
  const info = {
    CFBundleDisplayName: config.appName,
    CFBundleIdentifier: config.appId,
    CFBundleDevelopmentRegion: "ko",
    CFBundleIcons: { CFBundlePrimaryIcon: { CFBundleIconName: "AppIcon" } },
    CFBundleShortVersionString: "0.0.12",
    CFBundleVersion: "12",
  };
  const expected = { ...config, runNumber: "12" };
  assert.deepEqual(checkInfo(info, expected), { code: 12, name: "0.0.12" });
  for (const [key, value] of Object.entries({
    CFBundleDisplayName: "My App", CFBundleIdentifier: "com.getcapacitor.App", CFBundleDevelopmentRegion: "en",
    CFBundleIcons: undefined, CFBundleShortVersionString: "1.0", CFBundleVersion: "1",
  })) {
    const label = key === "CFBundleIcons" ? "CFBundleIconName" : key;
    assert.throws(() => checkInfo({ ...info, [key]: value }, expected), new RegExp(label), key);
  }
  assert.throws(() => checkInfo({ ...info, CFBundleDisplayName: undefined }, { ...expected, appName: undefined }), /CFBundleDisplayName/);
});

test("iOS versions keep three plain numbers", () => {
  assert.deepEqual(iosVersion("93"), { code: 93, name: "0.0.93" });
  assert.throws(() => iosVersion("0"), /run_number/);
});

test("the keyboard plugin shrinks the iPhone screen and stays out of the Android app", () => {
  assert.deepEqual(config.plugins.Keyboard, { resize: "native", autoBackdropColor: "dom" });
  assert.deepEqual(config.android, { includePlugins: ["@capacitor/app"] });
});

test("the iOS workflow builds unsigned for the simulator and keeps Capacitor packages on one version", () => {
  const { dependencies, devDependencies } = JSON.parse(read("package.json"));
  for (const name of ["@capacitor/android", "@capacitor/ios"]) {
    assert.equal(dependencies[name], dependencies["@capacitor/core"], name);
  }
  assert.equal(devDependencies["@capacitor/cli"], dependencies["@capacitor/core"]);

  const workflow = read(".github/workflows/ios.yml");
  assert.match(workflow, /CODE_SIGNING_ALLOWED=NO/);
  assert.match(workflow, /generic\/platform=iOS Simulator/);
  // 서명 인증서·비밀번호·릴리스 권한을 쓰지 않는다.
  assert.doesNotMatch(workflow, /secrets\.|contents: write|gh release|exportArchive/);
  assert.match(workflow, /cp node_modules\/@capacitor\/core\/LICENSE ios\/App\/App\/public\/licenses\/Capacitor-MIT\.txt/);
  assert.match(workflow, /cp node_modules\/@capacitor\/app\/LICENSE ios\/App\/App\/public\/licenses\/Capacitor-App-MIT\.txt/);
  assert.match(workflow, /cp node_modules\/@capacitor\/keyboard\/LICENSE ios\/App\/App\/public\/licenses\/Capacitor-Keyboard-MIT\.txt/);
  // 아이콘·언어는 프로젝트를 만든 뒤, 라이선스는 web/을 복사한 뒤에 넣어야 남는다.
  const order = ["cap add ios", "tools/ios-project.mjs ios/App/App", "cap sync ios", "public/licenses", "xcodebuild build",
    "ios-project.mjs verify"].map((step) => workflow.indexOf(step));
  assert.ok(order.every((at, index) => at > (order[index - 1] ?? 0)), String(order));
});
