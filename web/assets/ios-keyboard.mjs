// 아이폰 앱(Capacitor iOS)에서만 불러온다. 안드로이드 앱과 브라우저는 키보드가 뜨면 화면을 스스로 맞춘다.
// Keyboard 플러그인이 웹뷰 높이를 키보드 위까지로 줄이면(capacitor.config.json의 resize: native),
// 좁아진 화면에서 아래 탭을 숨기고 쓰고 있는 입력창을 보이는 자리로 옮긴다.
const FIELDS = "input, textarea";
// 화면 크기가 바뀌는 도중에 스크롤하면 웹뷰가 머리말 위치를 옛 크기로 계산해 머리말이 화면 밖으로 나간다.
const SETTLE_MS = 350;

export function mountIosKeyboard({ doc, win, keyboard }) {
  if (typeof keyboard?.addListener !== "function") return;
  const root = doc.documentElement;
  let timer;
  // 플러그인 호출이 실패해도 입력은 그대로 할 수 있다.
  const quiet = (call) => {
    try {
      Promise.resolve(call()).catch(() => {});
    } catch {
      // 위와 같다.
    }
  };
  const showField = () => {
    const field = doc.activeElement;
    if (!root.hasAttribute("data-keyboard") || !field?.matches?.(FIELDS)) return;
    // 보내기 버튼까지 보이게 폼을 먼저 맞추고, 폼이 화면보다 크면 입력창을 우선한다.
    field.closest("form")?.scrollIntoView({ block: "nearest" });
    field.scrollIntoView({ block: "nearest" });
  };
  // 화면 크기는 키보드 알림 앞뒤로 바뀐다. 기기를 돌릴 때도 마지막으로 바뀐 크기에 맞춘다.
  const settle = () => {
    win.clearTimeout(timer);
    timer = win.setTimeout(showField, SETTLE_MS);
  };
  quiet(() => keyboard.addListener("keyboardWillShow", () => root.setAttribute("data-keyboard", "open")));
  quiet(() => keyboard.addListener("keyboardDidShow", settle));
  quiet(() => keyboard.addListener("keyboardWillHide", () => root.removeAttribute("data-keyboard")));
  win.addEventListener("resize", settle);
  // 플러그인은 키보드 위 막대를 숨긴다. 여러 줄 입력창은 이 막대의 완료 버튼으로만 키보드를 닫을 수 있다.
  quiet(() => keyboard.setAccessoryBarVisible({ isVisible: true }));
}
