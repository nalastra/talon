import { keyboardInset } from "./scoutMode";

let installed = false;
let scrollAfterFocus = false;

function typingTarget(node: EventTarget | null): node is HTMLInputElement | HTMLTextAreaElement {
  return node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement;
}

export function keyboardOpen(): boolean {
  return typingTarget(document.activeElement);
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
  const inset = keyboardInset(window.innerHeight, vv.height, vv.offsetTop);
  root.style.setProperty("--kb-inset", `${Math.round(inset)}px`);
  root.style.setProperty("--vvh", `${Math.round(vv.height)}px`);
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
