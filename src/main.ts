import "./styles.css";
import { boot } from "./app";
import { installKeyboardAvoidance } from "./keyboard";

installKeyboardAvoidance();
boot().catch((err: unknown) => {
  const root = document.getElementById("app");
  if (root) {
    root.textContent = err instanceof Error ? err.message : "Could not start Talon";
  }
});
