// `cap add ios`가 만든 Xcode 프로젝트에 아이오 아이콘·시작 화면·언어를 넣고, 빌드한 앱에 들어갔는지 확인한다.
// Xcode 프로젝트는 저장소에 두지 않는다(안드로이드와 같은 방식). 템플릿 모양이 다르면 고치지 않고 실패한다.
// 직접 실행:
//   node tools/ios-project.mjs <ios/App/App 폴더>
//   plutil -convert json -o - <App.app/Info.plist> | node tools/ios-project.mjs verify - <run_number>
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { resolveVersion } from "./android-version.mjs";
import { iconColor, iconPng, squarePng } from "./make-icons.mjs";

const ICON_FILE = "Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png";
const SPLASH_DIR = "Assets.xcassets/Splash.imageset";
const PLIST_FILE = "Info.plist";
// 시작 화면 배경은 web/assets/app.css의 라이트 B·다크 C 바탕색(--color-paper)과 같다.
export const SPLASH_COLORS = Object.freeze({ light: [0xee, 0xf1, 0xf6], dark: [0x20, 0x23, 0x2e] });
// 시작 화면 그림은 화면을 가득 채우며 잘리므로(scaleAspectFill) 가운데에만 그린다.
const SPLASH_SIZE = 2732;
const SPLASH_ICON = 400;
// 화면 글이 한국어다. 템플릿 기본값(en)이면 한국어 아이폰에서도 복사·붙여넣기 같은 시스템 메뉴가 영어로 나온다.
export const LANGUAGE = "ko";

/** 배경색 위 가운데에 모서리가 둥근 앱 아이콘을 그린 시작 화면 PNG. */
export function splashPng(background, size = SPLASH_SIZE, icon = SPLASH_ICON) {
  const start = (size - icon) / 2;
  const radius = icon * 0.22;
  const outside = (value) => Math.max(radius - value, value - (icon - radius), 0);
  return squarePng(size, (x, y) => {
    const ix = x - start + 0.5;
    const iy = y - start + 0.5;
    if (ix < 0 || iy < 0 || ix > icon || iy > icon) return background;
    return Math.hypot(outside(ix), outside(iy)) > radius ? background : iconColor(ix / icon, iy / icon);
  });
}

export const SPLASH_CONTENTS = Object.freeze({
  images: [
    { idiom: "universal", filename: "splash-light.png", scale: "1x" },
    {
      idiom: "universal", filename: "splash-dark.png", scale: "1x",
      appearances: [{ appearance: "luminosity", value: "dark" }],
    },
  ],
  info: { author: "xcode", version: 1 },
});

const REGION = /(<key>CFBundleDevelopmentRegion<\/key>\s*<string>)[^<]*(<\/string>)/g;

export function applyLanguage(plist) {
  const found = [...String(plist).matchAll(REGION)].length;
  if (found !== 1) throw new Error(`Expected exactly one CFBundleDevelopmentRegion in Info.plist, found ${found}`);
  return plist.replace(REGION, `$1${LANGUAGE}$2`);
}

export function prepareProject(appDir) {
  for (const path of [ICON_FILE, `${SPLASH_DIR}/Contents.json`, PLIST_FILE]) {
    if (!existsSync(join(appDir, path))) throw new Error(`Capacitor iOS template changed: ${path} is missing`);
  }
  const plist = applyLanguage(readFileSync(join(appDir, PLIST_FILE), "utf8"));
  const splash = join(appDir, SPLASH_DIR);
  for (const name of readdirSync(splash)) rmSync(join(splash, name));
  writeFileSync(join(appDir, PLIST_FILE), plist);
  writeFileSync(join(appDir, ICON_FILE), iconPng(1024));
  writeFileSync(join(splash, "splash-light.png"), splashPng(SPLASH_COLORS.light));
  writeFileSync(join(splash, "splash-dark.png"), splashPng(SPLASH_COLORS.dark));
  writeFileSync(join(splash, "Contents.json"), `${JSON.stringify(SPLASH_CONTENTS, null, 2)}\n`);
}

/** 빌드한 앱의 Info.plist(JSON)가 앱 이름·번들 ID·언어·아이콘·버전과 맞는지 확인한다. */
export function checkInfo(info, { appName, appId, runNumber } = {}) {
  const version = iosVersion(runNumber);
  const icons = info?.CFBundleIcons?.CFBundlePrimaryIcon;
  for (const [label, actual, expected] of [
    ["CFBundleDisplayName", info?.CFBundleDisplayName, appName],
    ["CFBundleIdentifier", info?.CFBundleIdentifier, appId],
    ["CFBundleDevelopmentRegion", info?.CFBundleDevelopmentRegion, LANGUAGE],
    ["CFBundleIconName", icons?.CFBundleIconName, "AppIcon"],
    ["CFBundleShortVersionString", info?.CFBundleShortVersionString, version.name],
    ["CFBundleVersion", info?.CFBundleVersion, String(version.code)],
  ]) {
    if (!expected || actual !== expected) {
      throw new Error(`${label} is ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
    }
  }
  return version;
}

// 앱 버전은 숫자 세 칸만 쓸 수 있어 안드로이드 테스트 빌드 이름에서 -debug를 뗀다.
export function iosVersion(runNumber) {
  const { code, name } = resolveVersion({ ref: "", runNumber });
  return { code, name: name.replace(/-debug$/, "") };
}

function main(args) {
  if (args[0] === "verify") {
    const [, input, runNumber] = args;
    if (!input) throw new Error("Usage: plutil -convert json -o - <Info.plist> | node tools/ios-project.mjs verify - <run_number>");
    const { appName, appId } = JSON.parse(readFileSync(new URL("../capacitor.config.json", import.meta.url), "utf8"));
    const version = checkInfo(JSON.parse(readFileSync(input === "-" ? 0 : input, "utf8")), { appName, appId, runNumber });
    console.log(`App matches ${appName} (${appId}) ${version.name} (${version.code})`);
    return;
  }
  if (!args[0]) throw new Error("Usage: node tools/ios-project.mjs <ios/App/App>");
  prepareProject(args[0]);
  console.log(`Icon, launch screen and language written to ${args[0]}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
