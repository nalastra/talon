import "./styles.css";
import { boot } from "./app";

boot().catch((err: unknown) => {
  const root = document.getElementById("app");
  if (root) {
    root.textContent = err instanceof Error ? err.message : "Could not start Talon";
  }
});
