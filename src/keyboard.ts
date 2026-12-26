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

function overlayKeyboard(): boolean {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  const touch = window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
  return standalone || touch;
}

function estimatedKeyboard(): number {
  return Math.round(Math.min(window.innerHeight * 0.46, 340));
}

function keyboardCover(): number {
  const vv = window.visualViewport;
  if (!vv) return estimatedKeyboard();
  const measured = keyboardInset(window.innerHeight, vv.height, vv.offsetTop);
  if (measured >= 120) return measured;
  return overlayKeyboard() ? estimatedKeyboard() : measured;
}

function revealFocusedField(): void {
  const focused = document.activeElement;
  if (!typingTarget(focused)) return;
  const accessory = document.querySelector<HTMLElement>(".kb-accessory");
  const cover = keyboardCover() + (accessory ? accessory.offsetHeight + 8 : 12);
  const visibleBottom = window.innerHeight - cover;
  const rect = focused.getBoundingClientRect();
  if (rect.bottom <= visibleBottom - 8 && rect.top >= 8) return;
  const scroller = focused.closest<HTMLElement>(".screen.scroll, .start-screen, .scout-composer, .book-popup .confirm-card, .profile-scroll, .plan-sheet");
  if (scroller) {
    const delta = rect.bottom - (visibleBottom - 12);
    scroller.scrollTop += delta;
  }
  focused.scrollIntoView({ block: "center", inline: "nearest" });
  const again = focused.getBoundingClientRect();
  if (again.bottom > visibleBottom - 8 && scroller) {
    scroller.scrollTop += again.bottom - (visibleBottom - 12);
  }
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
  if (inset < 120 && overlayKeyboard()) inset = estimatedKeyboard();
  root.style.setProperty("--kb-inset", `${Math.round(inset)}px`);
  const visibleHeight = keyboardVisibleHeight(vv.height, window.innerHeight, inset);
  root.style.setProperty("--vvh", `${Math.round(visibleHeight)}px`);
  root.classList.toggle("kb-open", inset > 24);
  if (scrollFocused) revealFocusedField();
}

export function installKeyboardAvoidance(): void {
  if (installed) return;
  installed = true;
  document.addEventListener("focusin", () => {
    scrollAfterFocus = true;
    requestAnimationFrame(() => applyKeyboard(true));
    window.setTimeout(() => applyKeyboard(true), 280);
  });
  document.addEventListener("focusout", () => {
    scrollAfterFocus = false;
    window.setTimeout(() => applyKeyboard(false), 40);
  });
  document.addEventListener("input", () => {
    if (keyboardOpen()) revealFocusedField();
  });
  window.visualViewport?.addEventListener("resize", () => {
    const shouldScroll = scrollAfterFocus;
    scrollAfterFocus = false;
    applyKeyboard(shouldScroll);
    lockComposerViewport();
  });
  window.visualViewport?.addEventListener("scroll", () => {
    applyKeyboard(false);
    lockComposerViewport();
  });
  window.addEventListener("resize", () => {
    applyKeyboard(false);
    lockComposerViewport();
  });
  applyKeyboard(false);
}

export function lockComposerViewport(): void {
  const root = document.documentElement;
  const vv = window.visualViewport;
  const composer = document.querySelector(".scout-composer");
  if (!composer || !vv) {
    document.body.style.overflow = "";
    root.style.removeProperty("--vv-top");
    return;
  }
  if (keyboardOpen() && vv.scale <= 1.01) {
    let inset = keyboardInset(window.innerHeight, vv.height, vv.offsetTop);
    if (inset < 120 && overlayKeyboard()) inset = estimatedKeyboard();
    const visibleHeight = keyboardVisibleHeight(vv.height, window.innerHeight, inset);
    root.style.setProperty("--vvh", `${Math.round(visibleHeight)}px`);
  } else {
    root.style.setProperty("--vvh", `${Math.round(window.innerHeight)}px`);
  }
  root.style.setProperty("--vv-top", `${Math.round(vv.offsetTop)}px`);
  document.body.style.overflow = "hidden";
}
