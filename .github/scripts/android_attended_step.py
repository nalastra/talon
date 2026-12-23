#!/usr/bin/env python3
"""Execute only the explicit actions chosen by the attending agent."""

from __future__ import annotations

import json
import os
import subprocess
import time
from pathlib import Path


def adb_bin() -> str:
    sdk = os.environ.get("ANDROID_SDK_ROOT") or os.environ.get("ANDROID_HOME") or "/usr/local/lib/android/sdk"
    candidate = os.path.join(sdk, "platform-tools", "adb")
    return candidate if os.path.exists(candidate) else "adb"


def adb(*args: str, timeout: int = 60) -> str:
    proc = subprocess.run([adb_bin(), *args], text=True, capture_output=True, timeout=timeout)
    return ((proc.stdout or "") + (proc.stderr or "")).replace("\r", "")


def capture(out: Path, name: str) -> None:
    shot = subprocess.run([adb_bin(), "exec-out", "screencap", "-p"], capture_output=True, timeout=30)
    (out / f"{name}.png").write_bytes(shot.stdout)
    adb("shell", "uiautomator", "dump", "/sdcard/uidump.xml")
    (out / f"{name}.xml").write_text(adb("shell", "cat", "/sdcard/uidump.xml"), encoding="utf-8")
    focus = adb("shell", "dumpsys", "window")
    lines = [line.strip() for line in focus.splitlines() if "mCurrentFocus" in line or "mFocusedApp" in line]
    lines.append(adb("shell", "wm", "size").strip())
    lines.append(adb("shell", "wm", "density").strip())
    (out / f"{name}-focus.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")


def run_action(action: dict) -> None:
    op = action["op"]
    if op == "wait":
        time.sleep(float(action.get("seconds", 1)))
    elif op == "tap":
        adb("shell", "input", "tap", str(int(action["x"])), str(int(action["y"])))
        time.sleep(float(action.get("pause", 0.8)))
    elif op == "swipe":
        adb(
            "shell",
            "input",
            "swipe",
            str(int(action["x1"])),
            str(int(action["y1"])),
            str(int(action["x2"])),
            str(int(action["y2"])),
            str(int(action.get("ms", 300))),
        )
        time.sleep(float(action.get("pause", 0.8)))
    elif op == "key":
        adb("shell", "input", "keyevent", str(action["code"]))
        time.sleep(float(action.get("pause", 0.6)))
    elif op == "text":
        value = str(action["value"]).replace(" ", "%s")
        if action.get("quote", True):
            value = "'" + value.replace("'", "'\\''") + "'"
        adb("shell", "input", "text", value)
        time.sleep(float(action.get("pause", 0.5)))
    elif op == "shell":
        adb("shell", *str(action["cmd"]).split())
        time.sleep(float(action.get("pause", 0.8)))
    elif op == "shell_args":
        adb("shell", *[str(part) for part in action["args"]])
        time.sleep(float(action.get("pause", 0.8)))
    else:
        raise SystemExit(f"unknown action op: {op}")


def main() -> int:
    spec = json.loads(Path(".github/attended/step.json").read_text(encoding="utf-8"))
    out = Path("attended-output")
    out.mkdir(parents=True, exist_ok=True)
    (out / "step.json").write_text(json.dumps(spec, indent=2), encoding="utf-8")
    capture(out, "00-start")
    log = []
    sequence = list(spec.get("replay", [])) + list(spec.get("actions", []))
    for index, action in enumerate(sequence, 1):
        run_action(action)
        name = f"{index:02d}-{action['op']}"
        capture(out, name)
        log.append({"n": index, "action": action, "capture": name})
        print(f"did {index}: {action}", flush=True)
    (out / "actions-run.json").write_text(json.dumps(log, indent=2), encoding="utf-8")
    (out / "packages.txt").write_text(adb("shell", "pm", "list", "packages"), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
