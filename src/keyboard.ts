import { keyboardInset } from "./scoutMode";

let installed = false;

function typingTarget(node: EventTarget | null): node is HTMLInputElement | HTMLTextAreaElement {
  return node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement;
}

export function keyboardOpen(): boolean {
  return typingTarget(document.activeElement);
}

function applyKeyboard(): void {
  const root = document.documentElement;
  const vv = window.visualViewport;
  if (!keyboardOpen() || !vv) {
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
  if (typingTarget(focused)) {
    focused.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

export function installKeyboardAvoidance(): void {
  if (installed) return;
  installed = true;
  const sync = () => applyKeyboard();
  document.addEventListener("focusin", () => {
    requestAnimationFrame(sync);
  });
  document.addEventListener("focusout", () => {
    window.setTimeout(sync, 40);
  });
  window.visualViewport?.addEventListener("resize", sync);
  window.visualViewport?.addEventListener("scroll", sync);
  window.addEventListener("resize", sync);
  applyKeyboard();
}
