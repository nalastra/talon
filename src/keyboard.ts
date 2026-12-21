import { keyboardInset } from "./scoutMode";

let installed = false;
let scrollAfterFocus = false;

function typingTarget(node: EventTarget | null): node is HTMLInputElement | HTMLTextAreaElement {
  return node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement;
}

export function keyboardOpen(): boolean {
  return typingTarget(document.activeElement);
}

/** One visible height. Mobile browsers already shrink visualViewport for the keyboard, so this does not subtract the inset a second time. */
export function keyboardVisibleHeight(viewportHeight: number, innerHeight: number, inset: number): number {
  return Math.min(viewportHeight, Math.max(120, innerHeight - inset));
}

function applyKeyboard(scrollFocused: boolean): void {
  const root = document.documentElement;
  const vv = window.visualViewport;
  if (!keyboardOpen() || !vv || vv.scale > 1.01) {
    root.style.setProperty("--kb-inset", "0px");
    root.style.setProperty("--vvh", `${Math.round(window.innerHeight)}px`);
    root.classList.remove("kb-open");
    return;
  }
  let inset = keyboardInset(window.innerHeight, vv.height, vv.offsetTop);
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  if (inset < 120 && standalone) inset = Math.round(Math.min(window.innerHeight * 0.46, 340));
  root.style.setProperty("--kb-inset", `${Math.round(inset)}px`);
  const visibleHeight = keyboardVisibleHeight(vv.height, window.innerHeight, inset);
  root.style.setProperty("--vvh", `${Math.round(visibleHeight)}px`);
  root.classList.toggle("kb-open", inset > 24);
  const focused = document.activeElement;
  if (scrollFocused && typingTarget(focused)) {
    focused.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

export function installKeyboardAvoidance(): void {
  if (installed) return;
  installed = true;
  document.addEventListener("focusin", () => {
    scrollAfterFocus = true;
    requestAnimationFrame(() => applyKeyboard(true));
  });
  document.addEventListener("focusout", () => {
    scrollAfterFocus = false;
    window.setTimeout(() => applyKeyboard(false), 40);
  });
  window.visualViewport?.addEventListener("resize", () => {
    const shouldScroll = scrollAfterFocus;
    scrollAfterFocus = false;
    applyKeyboard(shouldScroll);
  });
  window.visualViewport?.addEventListener("scroll", () => applyKeyboard(false));
  window.addEventListener("resize", () => applyKeyboard(false));
  applyKeyboard(false);
}
