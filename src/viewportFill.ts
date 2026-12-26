export interface ViewportFillInput {
  innerHeight: number;
  clientHeight: number;
  visualHeight: number;
  visualOffsetTop: number;
  screenWidth: number;
  screenHeight: number;
  layoutWidth: number;
  keyboard: boolean;
  standalone: boolean;
  iosStandalone?: boolean;
  safeAreaTop?: number;
}

/**
 * Size the app to the visible layout window.
 * Never stretch past innerHeight: iOS standalone clips a taller #app and hides
 * the bottom controls. Keyboard open keeps the existing innerHeight fit.
 * screen.height is ignored on every platform.
 */
export function filledViewportHeight(input: ViewportFillInput): number {
  return Math.round(Math.max(input.innerHeight, 1));
}
