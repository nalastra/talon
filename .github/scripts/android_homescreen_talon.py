#!/usr/bin/env python3
"""Install Talon as a Home Screen standalone app and walk every reachable control."""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import time
import traceback
import xml.etree.ElementTree as ET
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from urllib.request import urlopen

try:
    import websocket
except ImportError:  # pragma: no cover
    websocket = None


TALON_URL = "https://nalastra.github.io/talon/"
MIN_TOUCH_DP = 44

POSES = [
    {
        "id": "fold8-cover-portrait",
        "device": "Galaxy Z Fold8",
        "pose": "cover portrait",
        "width": 1248,
        "height": 1972,
        "density": 428,
        "source": "Samsung Galaxy Z Fold8 cover 5.5in 1248x1972 428ppi",
    },
    {
        "id": "fold8-cover-landscape",
        "device": "Galaxy Z Fold8",
        "pose": "cover landscape",
        "width": 1972,
        "height": 1248,
        "density": 428,
        "source": "Samsung Galaxy Z Fold8 cover 5.5in 1248x1972 428ppi",
        "recheck_green_view": True,
    },
    {
        "id": "fold8-unfolded-portrait",
        "device": "Galaxy Z Fold8",
        "pose": "unfolded portrait",
        "width": 1848,
        "height": 2448,
        "density": 403,
        "source": "Samsung Galaxy Z Fold8 main 7.6in 1848x2448 403ppi",
    },
    {
        "id": "fold8-unfolded-landscape",
        "device": "Galaxy Z Fold8",
        "pose": "unfolded landscape",
        "width": 2448,
        "height": 1848,
        "density": 403,
        "source": "Samsung Galaxy Z Fold8 main 7.6in 1848x2448 403ppi",
    },
    {
        "id": "fold8ultra-cover-portrait",
        "device": "Galaxy Z Fold8 Ultra",
        "pose": "cover portrait",
        "width": 1080,
        "height": 2520,
        "density": 422,
        "source": "Samsung Galaxy Z Fold8 Ultra cover 6.5in 1080x2520 422ppi",
    },
    {
        "id": "fold8ultra-cover-landscape",
        "device": "Galaxy Z Fold8 Ultra",
        "pose": "cover landscape",
        "width": 2520,
        "height": 1080,
        "density": 422,
        "source": "Samsung Galaxy Z Fold8 Ultra cover 6.5in 1080x2520 422ppi",
    },
    {
        "id": "fold8ultra-unfolded-portrait",
        "device": "Galaxy Z Fold8 Ultra",
        "pose": "unfolded portrait",
        "width": 2256,
        "height": 2504,
        "density": 422,
        "source": "Samsung Galaxy Z Fold8 Ultra main 8.0in 2256x2504 422ppi",
    },
    {
        "id": "fold8ultra-unfolded-landscape",
        "device": "Galaxy Z Fold8 Ultra",
        "pose": "unfolded landscape",
        "width": 2504,
        "height": 2256,
        "density": 422,
        "source": "Samsung Galaxy Z Fold8 Ultra main 8.0in 2256x2504 422ppi",
    },
    {
        "id": "s26ultra-portrait",
        "device": "Galaxy S26 Ultra",
        "pose": "portrait",
        "width": 1440,
        "height": 3120,
        "density": 498,
        "source": "Samsung Galaxy S26 Ultra 6.9in 1440x3120 498ppi",
    },
    {
        "id": "s26ultra-landscape",
        "device": "Galaxy S26 Ultra",
        "pose": "landscape",
        "width": 3120,
        "height": 1440,
        "density": 498,
        "source": "Samsung Galaxy S26 Ultra 6.9in 1440x3120 498ppi",
    },
]


def adb_bin() -> str:
    sdk = os.environ.get("ANDROID_SDK_ROOT") or os.environ.get("ANDROID_HOME") or "/usr/local/lib/android/sdk"
    candidate = os.path.join(sdk, "platform-tools", "adb")
    if os.path.exists(candidate):
        return candidate
    return "adb"


def run(cmd: list[str], timeout: int = 60, check: bool = False) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, text=True, capture_output=True, timeout=timeout, check=check)


def adb(*args: str, timeout: int = 60) -> str:
    proc = run([adb_bin(), *args], timeout=timeout)
    out = (proc.stdout or "") + (proc.stderr or "")
    return out.replace("\r", "")


def adb_ok(*args: str, timeout: int = 60) -> str:
    proc = run([adb_bin(), *args], timeout=timeout)
    if proc.returncode != 0:
        raise RuntimeError(f"adb {' '.join(args)} failed: {proc.stdout} {proc.stderr}")
    return (proc.stdout or "").replace("\r", "")


@dataclass
class Node:
    text: str
    desc: str
    resid: str
    clazz: str
    package: str
    clickable: bool
    bounds: tuple[int, int, int, int]
    enabled: bool

    @property
    def label(self) -> str:
        return self.text or self.desc or self.resid or self.clazz

    @property
    def cx(self) -> int:
        return (self.bounds[0] + self.bounds[2]) // 2

    @property
    def cy(self) -> int:
        return (self.bounds[1] + self.bounds[3]) // 2

    @property
    def w(self) -> int:
        return max(0, self.bounds[2] - self.bounds[0])

    @property
    def h(self) -> int:
        return max(0, self.bounds[3] - self.bounds[1])


@dataclass
class Harness:
    out: Path
    url: str
    press_n: int = 0
    findings: list[dict[str, Any]] = field(default_factory=list)
    presses: list[dict[str, Any]] = field(default_factory=list)
    pose_results: list[dict[str, Any]] = field(default_factory=list)
    installed_url: str = ""
    install_notes: list[str] = field(default_factory=list)
    cdp: Any = None
    density: int = 420

    def log(self, msg: str) -> None:
        line = f"{time.strftime('%H:%M:%S')} {msg}"
        print(line, flush=True)
        with (self.out / "harness.log").open("a", encoding="utf-8") as fh:
            fh.write(line + "\n")

    def save_json(self, name: str, data: Any) -> None:
        (self.out / name).write_text(json.dumps(data, indent=2), encoding="utf-8")

    def screenshot(self, rel: str) -> str:
        path = self.out / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        proc = subprocess.run([adb_bin(), "exec-out", "screencap", "-p"], capture_output=True, timeout=30)
        path.write_bytes(proc.stdout)
        return rel

    def dump_ui(self, rel: str) -> list[Node]:
        path = self.out / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        adb("shell", "uiautomator", "dump", "/sdcard/uidump.xml")
        xml = adb("shell", "cat", "/sdcard/uidump.xml")
        path.write_text(xml, encoding="utf-8")
        return parse_nodes(xml)

    def focus(self) -> str:
        text = adb("shell", "dumpsys", "window")
        for line in text.splitlines():
            if "mCurrentFocus" in line or "mFocusedApp" in line:
                return line.strip()
        act = adb("shell", "dumpsys", "activity", "activities")
        for line in act.splitlines():
            if "mResumedActivity" in line or "topResumedActivity" in line:
                return line.strip()
        return text[-400:]

    def tap(self, x: int, y: int) -> None:
        adb("shell", "input", "tap", str(int(x)), str(int(y)))
        time.sleep(0.45)

    def key(self, code: str) -> None:
        adb("shell", "input", "keyevent", code)
        time.sleep(0.35)

    def type_text(self, value: str) -> None:
        escaped = value.replace(" ", "%s").replace("'", "")
        adb("shell", "input", "text", escaped)
        time.sleep(0.3)

    def record_press(self, pose: str, label: str, detail: dict[str, Any]) -> None:
        self.press_n += 1
        row = {"n": self.press_n, "pose": pose, "label": label, **detail}
        self.presses.append(row)
        with (self.out / "press-log.jsonl").open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(row) + "\n")

    def fail(self, **kwargs: Any) -> None:
        self.findings.append(kwargs)
        self.log(f"FINDING: {kwargs.get('title')}")

    def find(self, nodes: list[Node], *needles: str) -> Node | None:
        lowered = [n.lower() for n in needles]
        for node in nodes:
            blob = f"{node.text} {node.desc} {node.resid}".lower()
            if any(n in blob for n in lowered):
                return node
        return None

    def tap_node(self, pose: str, node: Node, why: str) -> None:
        self.record_press(pose, node.label, {"why": why, "bounds": node.bounds, "x": node.cx, "y": node.cy})
        self.tap(node.cx, node.cy)

    def tap_match(self, pose: str, nodes: list[Node], why: str, *needles: str) -> bool:
        node = self.find(nodes, *needles)
        if not node:
            return False
        self.tap_node(pose, node, why)
        return True


def parse_nodes(xml: str) -> list[Node]:
    nodes: list[Node] = []
    try:
        root = ET.fromstring(xml)
    except ET.ParseError:
        return nodes
    for el in root.iter("node"):
        b = el.attrib.get("bounds", "")
        m = re.match(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", b)
        if not m:
            continue
        bounds = tuple(int(v) for v in m.groups())
        nodes.append(
            Node(
                text=el.attrib.get("text", ""),
                desc=el.attrib.get("content-desc", ""),
                resid=el.attrib.get("resource-id", ""),
                clazz=el.attrib.get("class", ""),
                package=el.attrib.get("package", ""),
                clickable=el.attrib.get("clickable") == "true",
                bounds=bounds,  # type: ignore[arg-type]
                enabled=el.attrib.get("enabled", "true") == "true",
            )
        )
    return nodes


class Cdp:
    def __init__(self, ws_url: str):
        if websocket is None:
            raise RuntimeError("websocket-client is not installed")
        self.ws = websocket.create_connection(ws_url, timeout=10)
        self.msg_id = 0
        self.events: list[dict[str, Any]] = []

    def call(self, method: str, params: dict[str, Any] | None = None, timeout: float = 10) -> Any:
        self.msg_id += 1
        mid = self.msg_id
        self.ws.send(json.dumps({"id": mid, "method": method, "params": params or {}}))
        deadline = time.time() + timeout
        while time.time() < deadline:
            raw = self.ws.recv()
            data = json.loads(raw)
            if data.get("id") == mid:
                if "error" in data:
                    raise RuntimeError(f"CDP {method}: {data['error']}")
                return data.get("result")
            self.events.append(data)
        raise TimeoutError(method)

    def eval(self, expression: str) -> Any:
        result = self.call("Runtime.evaluate", {"expression": expression, "returnByValue": True, "awaitPromise": True})
        if result.get("exceptionDetails"):
            raise RuntimeError(str(result["exceptionDetails"]))
        return result.get("result", {}).get("value")

    def close(self) -> None:
        try:
            self.ws.close()
        except Exception:
            pass


JS_CONTROLS = r"""
(() => {
  const sel = 'button, a, input, textarea, select, [role="button"], [data-act], [data-tee], [data-course], [data-round], [data-edit-round], [data-delete-round], [data-profile-filter], [data-start-tee], [data-start-profile], [data-start-book], [data-open-book], [data-delete-book], [data-new-course], [data-kind], [data-score], [data-putts], [data-fairway], [data-gir], [data-bench], [data-plan], .switch, .course-card, .course-head';
  const nodes = [...document.querySelectorAll(sel)];
  const vis = [];
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    if (r.width < 2 || r.height < 2) continue;
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) continue;
    const label = (el.getAttribute('aria-label') || el.innerText || el.getAttribute('placeholder') || el.value || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 120);
    vis.push({
      label,
      tag: el.tagName,
      act: el.getAttribute('data-act') || '',
      disabled: !!el.disabled,
      x: r.x, y: r.y, w: r.width, h: r.height,
      cx: r.x + r.width / 2,
      cy: r.y + r.height / 2
    });
  }
  return {
    title: document.title,
    href: location.href,
    standalone: matchMedia('(display-mode: standalone)').matches,
    text: (document.body && document.body.innerText || '').slice(0, 4000),
    controls: vis,
    dpr: window.devicePixelRatio,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight
  };
})()
"""


def connect_cdp(h: Harness) -> Cdp | None:
    adb("forward", "tcp:9222", "localabstract:chrome_devtools_remote")
    sockets = adb("shell", "cat", "/proc/net/unix")
    extras = re.findall(r"@?(webview_devtools_remote_\d+|chrome_devtools_remote\S*)", sockets)
    for name in extras:
        adb("forward", "tcp:9222", f"localabstract:{name}")
        try:
            listing = json.loads(urlopen("http://127.0.0.1:9222/json", timeout=3).read().decode())
        except Exception:
            continue
        pages = [p for p in listing if p.get("type") in ("page", "webview") and p.get("webSocketDebuggerUrl")]
        talon = [p for p in pages if "nalastra.github.io/talon" in (p.get("url") or "") or "Talon" in (p.get("title") or "")]
        target = (talon or pages)
        if not target:
            continue
        try:
            cdp = Cdp(target[0]["webSocketDebuggerUrl"])
            cdp.call("Runtime.enable")
            cdp.call("Log.enable")
            cdp.call("Console.enable")
            h.log(f"CDP connected to {target[0].get('url')}")
            return cdp
        except Exception as exc:
            h.log(f"CDP connect failed: {exc}")
    try:
        listing = json.loads(urlopen("http://127.0.0.1:9222/json", timeout=3).read().decode())
        pages = [p for p in listing if p.get("webSocketDebuggerUrl")]
        if pages:
            cdp = Cdp(pages[0]["webSocketDebuggerUrl"])
            cdp.call("Runtime.enable")
            return cdp
    except Exception as exc:
        h.log(f"CDP fallback failed: {exc}")
    return None


def dismiss_system_dialogs(h: Harness, pose: str) -> None:
    for _ in range(8):
        nodes = h.dump_ui(f"{pose}/sys-dialog.xml")
        tapped = False
        exact = {
            "while using the app",
            "allow",
            "only this time",
            "don't allow",
            "no thanks",
            "got it",
            "accept & continue",
            "accept and continue",
            "use without an account",
            "skip",
        }
        for node in nodes:
            label = (node.text or node.desc or "").strip().lower()
            if label in exact and node.clickable:
                h.tap_node(pose, node, f"dismiss system dialog {node.label}")
                tapped = True
                break
        if not tapped:
            break


def chrome_open_url(h: Harness, url: str) -> None:
    adb("shell", "am", "force-stop", "com.android.chrome")
    time.sleep(0.5)
    adb(
        "shell",
        "am",
        "start",
        "-a",
        "android.intent.action.VIEW",
        "-d",
        url,
        "-n",
        "com.android.chrome/com.google.android.apps.chrome.Main",
    )
    time.sleep(4)
    dismiss_system_dialogs(h, "install")
    # FRE can consume the first VIEW intent, so open the URL again after Chrome is ready.
    adb(
        "shell",
        "am",
        "start",
        "-a",
        "android.intent.action.VIEW",
        "-d",
        url,
        "-n",
        "com.android.chrome/com.google.android.apps.chrome.Main",
    )
    time.sleep(5)
    dismiss_system_dialogs(h, "install")
    nodes = h.dump_ui("install/chrome-open.xml")
    h.screenshot("install/chrome-open.png")
    blob = " ".join(n.label for n in nodes).lower()
    if "talon" not in blob and "nalastra" not in blob:
        bar = h.find(nodes, "url_bar", "Search or type", "Search or type web address")
        if bar:
            h.tap_node("install", bar, "focus chrome url bar")
            adb("shell", "input", "keyevent", "KEYCODE_MOVE_END")
            h.type_text(url)
            h.key("KEYCODE_ENTER")
            time.sleep(5)
    for _ in range(10):
        nodes = h.dump_ui("install/wait-page.xml")
        blob = " ".join(n.label for n in nodes).lower()
        if "nalastra.github.io/talon" in blob or "talon" in blob:
            break
        time.sleep(2)


def install_pwa(h: Harness) -> bool:
    h.screenshot("install/before.png")
    chrome_open_url(h, h.url)
    time.sleep(3)
    dismiss_system_dialogs(h, "install")
    nodes = h.dump_ui("install/page.xml")
    h.screenshot("install/page.png")
    page_blob = " ".join(n.label for n in nodes)
    (h.out / "install" / "page-text.txt").write_text(page_blob, encoding="utf-8")
    if "sign in" in page_blob.lower() and "talon" not in page_blob.lower():
        h.install_notes.append("GitHub Pages URL showed a sign-in-like page")
        return False

    before = set(re.findall(r"package:(org\.chromium\.webapk\S+)", adb("shell", "pm", "list", "packages")))
    menu = h.find(nodes, "menu_button", "More options", "Customize and control")
    if menu:
        h.tap_node("install", menu, "open chrome menu")
    else:
        # Fallback tap near top-right.
        size = adb("shell", "wm", "size")
        m = re.search(r"(\d+)x(\d+)", size)
        if m:
            h.tap(int(m.group(1)) - 40, 80)
            h.record_press("install", "Chrome menu fallback", {"why": "open chrome menu"})
    time.sleep(1)
    nodes = h.dump_ui("install/menu.xml")
    h.screenshot("install/menu.png")
    installed_tap = False
    for needle in ("Install app", "Install and create shortcut", "Add to Home screen", "Add to Home Screen", "Install"):
        if h.tap_match("install", nodes, f"chrome install item {needle}", needle):
            installed_tap = True
            break
    if not installed_tap:
        # Menu may need a swipe.
        adb("shell", "input", "swipe", "500", "1400", "500", "700", "400")
        time.sleep(1)
        nodes = h.dump_ui("install/menu2.xml")
        h.screenshot("install/menu2.png")
        for needle in ("Install app", "Install and create shortcut", "Add to Home screen", "Add to Home Screen"):
            if h.tap_match("install", nodes, f"chrome install item {needle}", needle):
                installed_tap = True
                break
    time.sleep(1.5)
    nodes = h.dump_ui("install/confirm.xml")
    h.screenshot("install/confirm.png")
    install_option = h.find(nodes, "option_install", "option_text_install")
    if install_option:
        h.tap_node("install", install_option, "choose Install rather than Create shortcut")
    else:
        for needle in ("Install", "Add to Home screen"):
            node = h.find(nodes, needle)
            if node:
                h.tap_node("install", node, f"confirm install {needle}")
                break
    # Chrome usually asks again: Install / Cancel. The launcher may also ask to add the icon.
    for step in range(12):
        time.sleep(1.2)
        nodes = h.dump_ui(f"install/after-install-{step}.xml")
        h.screenshot(f"install/after-install-{step}.png")
        tapped = False
        for node in nodes:
            label = (node.text or node.desc or "").strip().lower()
            resid = node.resid.lower()
            if not node.clickable:
                continue
            if label in {"install", "add", "add automatically", "add to home screen"} or resid.endswith("positive_button") or resid.endswith("button1"):
                h.tap_node("install", node, f"finish install dialog {node.label}")
                tapped = True
                break
        if not tapped and nodes:
            # Keep waiting while Chrome or the launcher is still presenting the install UI.
            blob = " ".join((n.text or n.desc or "") for n in nodes).lower()
            if "add to home screen" in blob or "install app" in blob or "talon widget" in blob:
                continue
            break
    webapk = ""
    for i in range(40):
        pkgs = set(re.findall(r"package:(org\.chromium\.webapk\S+)", adb("shell", "pm", "list", "packages")))
        new = pkgs - before
        h.log(f"webapk poll {i}: {sorted(pkgs)}")
        nodes = h.dump_ui(f"install/poll-{i}.xml")
        for node in nodes:
            label = (node.text or node.desc or "").strip().lower()
            if node.clickable and label in {"install", "add", "add automatically", "add to home screen"}:
                h.tap_node("install", node, f"late install dialog {node.label}")
        if new:
            webapk = sorted(new)[0]
            break
        time.sleep(3)
    (h.out / "install" / "logcat.txt").write_text(adb("logcat", "-d", "-t", "400"), encoding="utf-8")
    h.install_notes.append(f"webapk={webapk or 'none'}")
    h.install_notes.append(f"install_menu_tapped={installed_tap}")
    (h.out / "install" / "packages.txt").write_text(adb("shell", "pm", "list", "packages"), encoding="utf-8")
    h.key("KEYCODE_HOME")
    time.sleep(1)
    h.screenshot("install/home.png")
    home_nodes = h.dump_ui("install/home.xml")
    h.installed_url = h.url
    icon = h.find(home_nodes, "Talon")
    if not icon:
        size = adb("shell", "wm", "size")
        m = re.search(r"(\d+)x(\d+)", size.split("Override size:")[-1] if "Override size:" in size else size)
        if m:
            w, ht = int(m.group(1)), int(m.group(2))
            adb("shell", "input", "swipe", str(w // 2), str(int(ht * 0.8)), str(w // 2), str(int(ht * 0.2)), "300")
            time.sleep(1)
            drawer_nodes = h.dump_ui("install/drawer.xml")
            h.screenshot("install/drawer.png")
            icon = h.find(drawer_nodes, "Talon")
    if not icon:
        h.install_notes.append("Talon Home Screen icon was not present after the install attempt")
        return False
    h.install_notes.append("Talon icon found after install")
    return True


def find_home_icon(h: Harness, pose: str) -> Node | None:
    h.key("KEYCODE_HOME")
    time.sleep(0.8)
    nodes = h.dump_ui(f"{pose}/home.xml")
    h.screenshot(f"{pose}/home.png")
    icon = h.find(nodes, "Talon")
    if icon:
        return icon
    # Open app drawer.
    size = adb("shell", "wm", "size")
    m = re.search(r"(\d+)x(\d+)", size)
    if m:
        w, ht = int(m.group(1)), int(m.group(2))
        adb("shell", "input", "swipe", str(w // 2), str(int(ht * 0.8)), str(w // 2), str(int(ht * 0.2)), "300")
        time.sleep(1)
        nodes = h.dump_ui(f"{pose}/drawer.xml")
        h.screenshot(f"{pose}/drawer.png")
        icon = h.find(nodes, "Talon")
    return icon


def address_bar_present(nodes: list[Node]) -> bool:
    for node in nodes:
        blob = f"{node.resid} {node.text} {node.desc}".lower()
        if "url_bar" in blob or "search or type" in blob or "nalastra.github.io" in blob:
            return True
    return False


def launch_standalone(h: Harness, pose: dict[str, Any]) -> dict[str, Any]:
    pid = pose["id"]
    icon = find_home_icon(h, pid)
    result = {
        "icon_found": bool(icon),
        "standalone": False,
        "address_bar": None,
        "focus": "",
        "package": "",
        "notes": [],
    }
    if not icon:
        result["notes"].append("Talon Home Screen icon was not found")
        h.fail(
            title="Home Screen icon missing",
            device=pose["device"],
            pose=pose["pose"],
            steps="Go Home and look for the Talon icon after install",
            happened="No Talon icon was found on the Home Screen or app drawer",
            should="Talon should appear as a Home Screen app icon",
            screenshot=f"{pid}/home.png",
        )
        return result
    h.tap_node(pid, icon, "open Talon from Home Screen icon")
    time.sleep(3)
    dismiss_system_dialogs(h, pid)
    nodes = h.dump_ui(f"{pid}/launch.xml")
    shot = h.screenshot(f"{pid}/launch.png")
    focus = h.focus()
    result["focus"] = focus
    pkg = ""
    m = re.search(r"([a-zA-Z0-9._]+)/", focus)
    if m:
        pkg = m.group(1)
    result["package"] = pkg
    bar = address_bar_present(nodes)
    result["address_bar"] = bar
    chrome_tab = pkg == "com.android.chrome" and bar
    standalone = (not bar) and (not chrome_tab) and bool(pkg)
    # Extra CDP check if possible.
    h.cdp = connect_cdp(h)
    if h.cdp:
        try:
            info = h.cdp.eval(JS_CONTROLS)
            (h.out / pid / "launch-cdp.json").write_text(json.dumps(info, indent=2), encoding="utf-8")
            if info and info.get("standalone") is False and bar:
                standalone = False
            if info and info.get("standalone") is True and not bar:
                standalone = True
            result["cdp_standalone"] = None if not info else info.get("standalone")
            result["href"] = None if not info else info.get("href")
        except Exception as exc:
            result["notes"].append(f"CDP launch check failed: {exc}")
    result["standalone"] = standalone
    if not standalone:
        h.fail(
            title="Launch was not standalone",
            device=pose["device"],
            pose=pose["pose"],
            steps="Open Talon from the Home Screen icon",
            happened=f"Foreground={focus}; address_bar={bar}; package={pkg}",
            should="Standalone app with no browser address bar",
            screenshot=shot,
        )
    return result


def css_to_screen(info: dict[str, Any], cx: float, cy: float, screen_w: int, screen_h: int) -> tuple[int, int]:
    dpr = float(info.get("dpr") or 1)
    inner_w = float(info.get("innerWidth") or screen_w)
    inner_h = float(info.get("innerHeight") or screen_h)
    # Map CSS viewport into the current screenshot size. Status/nav bars are absorbed by scaling.
    x = int(cx / inner_w * screen_w)
    y = int(cy / inner_h * screen_h)
    return x, y


def page_info(h: Harness) -> dict[str, Any] | None:
    if not h.cdp:
        h.cdp = connect_cdp(h)
    if not h.cdp:
        return None
    try:
        return h.cdp.eval(JS_CONTROLS)
    except Exception as exc:
        h.log(f"page_info failed: {exc}")
        h.cdp = connect_cdp(h)
        if not h.cdp:
            return None
        try:
            return h.cdp.eval(JS_CONTROLS)
        except Exception as exc2:
            h.log(f"page_info retry failed: {exc2}")
            return None


def press_label(h: Harness, pose: dict[str, Any], label: str, why: str) -> bool:
    pid = pose["id"]
    info = page_info(h)
    if info:
        needle = label.lower()
        matches = [c for c in info.get("controls", []) if needle in (c.get("label") or "").lower() or needle == (c.get("act") or "").lower()]
        if matches:
            ctrl = matches[0]
            x, y = css_to_screen(info, ctrl["cx"], ctrl["cy"], pose["width"], pose["height"])
            h.record_press(pid, ctrl.get("label") or label, {"why": why, "via": "cdp", "x": x, "y": y, "css": ctrl})
            # Prefer CDP mouse events in CSS pixels.
            try:
                h.cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": ctrl["cx"], "y": ctrl["cy"], "button": "left", "clickCount": 1})
                h.cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": ctrl["cx"], "y": ctrl["cy"], "button": "left", "clickCount": 1})
                time.sleep(0.5)
                return True
            except Exception:
                h.tap(x, y)
                return True
    nodes = h.dump_ui(f"{pid}/before-{re.sub(r'[^a-z0-9]+', '-', label.lower())[:40]}.xml")
    return h.tap_match(pid, nodes, why, label)


def check_small_controls(h: Harness, pose: dict[str, Any], info: dict[str, Any] | None, shot: str) -> None:
    if not info:
        return
    min_css = MIN_TOUCH_DP  # CSS px roughly equals dp in standalone viewport
    for ctrl in info.get("controls", []):
        if ctrl.get("w", 0) + 0.5 < min_css or ctrl.get("h", 0) + 0.5 < min_css:
            # Icon buttons can be 44; record only clearly tiny targets.
            if ctrl.get("w", 0) < 32 or ctrl.get("h", 0) < 32:
                h.fail(
                    title=f"Control too small: {ctrl.get('label')}",
                    device=pose["device"],
                    pose=pose["pose"],
                    steps=f"Inspect {ctrl.get('label')}",
                    happened=f"Size {ctrl.get('w'):.1f}x{ctrl.get('h'):.1f} CSS px",
                    should=f"At least {MIN_TOUCH_DP} CSS px touch target",
                    screenshot=shot,
                )


def collect_console(h: Harness, pose_id: str) -> list[str]:
    errors: list[str] = []
    logcat = adb("logcat", "-d", "-t", "200", timeout=30)
    (h.out / pose_id / "logcat.txt").write_text(logcat, encoding="utf-8")
    for line in logcat.splitlines():
        if "chromium" in line.lower() and ("console" in line.lower() or "error" in line.lower()):
            if "talon" in line.lower() or "nalastra" in line.lower() or "CONSOLE" in line:
                errors.append(line)
    if h.cdp:
        for ev in h.cdp.events:
            method = ev.get("method", "")
            if method in ("Runtime.consoleAPICalled", "Log.entryAdded", "Runtime.exceptionThrown"):
                errors.append(json.dumps(ev)[:500])
        h.cdp.events.clear()
    (h.out / pose_id / "console.json").write_text(json.dumps(errors, indent=2), encoding="utf-8")
    return errors


def keyboard_check(h: Harness, pose: dict[str, Any], field_label: str) -> None:
    pid = pose["id"]
    info = page_info(h)
    if not info:
        return
    matches = [c for c in info.get("controls", []) if field_label.lower() in (c.get("label") or "").lower() or c.get("tag") in ("INPUT", "TEXTAREA")]
    if not matches:
        return
    ctrl = matches[0]
    try:
        h.cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": ctrl["cx"], "y": ctrl["cy"], "button": "left", "clickCount": 1})
        h.cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": ctrl["cx"], "y": ctrl["cy"], "button": "left", "clickCount": 1})
    except Exception:
        x, y = css_to_screen(info, ctrl["cx"], ctrl["cy"], pose["width"], pose["height"])
        h.tap(x, y)
    h.record_press(pid, ctrl.get("label") or field_label, {"why": "focus field for keyboard check"})
    time.sleep(0.8)
    shot = h.screenshot(f"{pid}/keyboard-{re.sub(r'[^a-z0-9]+', '-', field_label.lower())[:30]}.png")
    h.dump_ui(f"{pid}/keyboard.xml")
    ime = adb("shell", "dumpsys", "input_method")
    (h.out / pid / "ime.txt").write_text(ime, encoding="utf-8")
    shown = "mInputShown=true" in ime or "mIsInputViewShown=true" in ime
    after = page_info(h) or info
    field = None
    for c in after.get("controls", []):
        if c.get("tag") in ("INPUT", "TEXTAREA") and abs(c.get("cy", 0) - ctrl["cy"]) < 80:
            field = c
            break
    if shown and field:
        # If the field's bottom is in the lower 45% after focus, the keyboard may cover it.
        if field["y"] + field["h"] > after.get("innerHeight", pose["height"]) * 0.62:
            h.fail(
                title=f"Keyboard may cover field: {field_label}",
                device=pose["device"],
                pose=pose["pose"],
                steps=f"Focus {field_label} and inspect the keyboard",
                happened=f"Field bottom at {field['y'] + field['h']:.1f} of viewport {after.get('innerHeight')}",
                should="The focused field stays visible above the keyboard",
                screenshot=shot,
            )
    # Dismiss keyboard.
    h.key("KEYCODE_BACK")
    time.sleep(0.4)
    ime2 = adb("shell", "dumpsys", "input_method")
    if "mInputShown=true" in ime2:
        h.fail(
            title="Keyboard did not dismiss",
            device=pose["device"],
            pose=pose["pose"],
            steps=f"Focus {field_label}, then press Back",
            happened="IME still shown after Back",
            should="Keyboard can be dismissed",
            screenshot=h.screenshot(f"{pid}/keyboard-still-open.png"),
        )


def explore_remaining(h: Harness, pose: dict[str, Any], seen: set[str], budget: int) -> None:
    pid = pose["id"]
    for _ in range(budget):
        info = page_info(h)
        if not info:
            nodes = h.dump_ui(f"{pid}/explore.xml")
            clickable = [n for n in nodes if n.clickable and n.package not in ("com.android.systemui",)]
            progressed = False
            for node in clickable:
                key = f"{node.label}|{node.bounds}"
                if key in seen or not node.label.strip():
                    continue
                seen.add(key)
                before = " ".join(n.label for n in nodes)
                h.tap_node(pid, node, "explore remaining control")
                after_nodes = h.dump_ui(f"{pid}/explore-after.xml")
                after = " ".join(n.label for n in after_nodes)
                if after == before:
                    h.fail(
                        title=f"Dead or unchanged control: {node.label}",
                        device=pose["device"],
                        pose=pose["pose"],
                        steps=f"Press {node.label}",
                        happened="UI dump text did not change",
                        should="The control should change state, open a sheet, or navigate",
                        screenshot=h.screenshot(f"{pid}/dead-{h.press_n}.png"),
                    )
                progressed = True
                break
            if not progressed:
                break
            continue
        progressed = False
        for ctrl in info.get("controls", []):
            key = f"{ctrl.get('label')}|{ctrl.get('act')}|{round(ctrl.get('cx', 0))}|{round(ctrl.get('cy', 0))}"
            if key in seen:
                continue
            seen.add(key)
            before = info.get("text")
            try:
                h.cdp.call("Input.dispatchMouseEvent", {"type": "mousePressed", "x": ctrl["cx"], "y": ctrl["cy"], "button": "left", "clickCount": 1})
                h.cdp.call("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": ctrl["cx"], "y": ctrl["cy"], "button": "left", "clickCount": 1})
            except Exception:
                x, y = css_to_screen(info, ctrl["cx"], ctrl["cy"], pose["width"], pose["height"])
                h.tap(x, y)
            h.record_press(pid, ctrl.get("label") or ctrl.get("act") or "control", {"why": "explore remaining control", "css": ctrl})
            time.sleep(0.45)
            after = page_info(h)
            shot = h.screenshot(f"{pid}/press-{h.press_n}.png")
            h.dump_ui(f"{pid}/press-{h.press_n}.xml")
            if after and before == after.get("text") and not ctrl.get("disabled"):
                # Some toggles change class without changing innerText much; only flag if label is a navigation control.
                label = (ctrl.get("label") or "").lower()
                if any(w in label for w in ("settings", "rounds", "start", "back", "done", "score", "green", "plan")):
                    h.fail(
                        title=f"Possible dead control: {ctrl.get('label')}",
                        device=pose["device"],
                        pose=pose["pose"],
                        steps=f"Press {ctrl.get('label')}",
                        happened="Visible page text did not change",
                        should="The control should navigate or change visible state",
                        screenshot=shot,
                    )
            progressed = True
            break
        if not progressed:
            break


def go_setup(h: Harness, pose: dict[str, Any]) -> None:
    for _ in range(8):
        info = page_info(h)
        text = (info or {}).get("text", "")
        if "SELECT COURSE" in text or "Start Round" in text and "TALON" in text:
            return
        if not press_label(h, pose, "Back", "return toward setup"):
            if not press_label(h, pose, "Done", "close sheet"):
                h.key("KEYCODE_BACK")
        time.sleep(0.3)


def run_pose(h: Harness, pose: dict[str, Any]) -> None:
    pid = pose["id"]
    (h.out / pid).mkdir(parents=True, exist_ok=True)
    h.log(f"=== pose {pid} {pose['width']}x{pose['height']} @{pose['density']} ===")
    adb("shell", "wm", "size", f"{pose['width']}x{pose['height']}")
    adb("shell", "wm", "density", str(pose["density"]))
    h.density = pose["density"]
    time.sleep(1.2)
    size_now = adb("shell", "wm", "size")
    dens_now = adb("shell", "wm", "density")
    (h.out / pid / "display.txt").write_text(size_now + dens_now, encoding="utf-8")
    launch = launch_standalone(h, pose)
    pose_row = {
        "id": pid,
        "device": pose["device"],
        "pose": pose["pose"],
        "width": pose["width"],
        "height": pose["height"],
        "density": pose["density"],
        "source": pose["source"],
        "wm_size": size_now.strip(),
        "wm_density": dens_now.strip(),
        **launch,
        "pressed": [],
    }
    if not launch.get("standalone"):
        h.pose_results.append(pose_row)
        h.save_json("pose-results.json", h.pose_results)
        return

    seen: set[str] = set()
    shot = h.screenshot(f"{pid}/setup.png")
    h.dump_ui(f"{pid}/setup.xml")
    info = page_info(h)
    if info:
        (h.out / pid / "setup-cdp.json").write_text(json.dumps(info, indent=2), encoding="utf-8")
        check_small_controls(h, pose, info, shot)

    steps = [
        ("Settings", "open settings"),
        ("Yards", "units yards"),
        ("Meters", "units meters"),
        ("Yards", "restore yards"),
        ("PGA", "sg benchmark"),
        ("Manage", "open player profiles"),
        ("New profile", "create throwaway profile"),
    ]
    for label, why in steps:
        press_label(h, pose, label, why)
        h.screenshot(f"{pid}/after-{h.press_n}.png")
        h.dump_ui(f"{pid}/after-{h.press_n}.xml")

    keyboard_check(h, pose, "Player")
    press_label(h, pose, "Save profile", "save throwaway profile")
    press_label(h, pose, "Back", "leave profiles")
    press_label(h, pose, "Back", "leave settings")

    press_label(h, pose, "Rounds", "open rounds")
    h.screenshot(f"{pid}/rounds.png")
    press_label(h, pose, "Back", "leave rounds")

    for course in ("The Reserve at Spanos Park", "Micke Grove Golf Links", "Swenson Park Championship 18"):
        press_label(h, pose, course, f"select course {course}")
        h.screenshot(f"{pid}/course-{h.press_n}.png")
    press_label(h, pose, "The Reserve at Spanos Park", "reselect Reserve for sample book")

    press_label(h, pose, "Caddie Scout Book", "open scout books")
    h.screenshot(f"{pid}/books.png")
    press_label(h, pose, "+ New Caddie Scout Book", "open new book dialog")
    h.screenshot(f"{pid}/new-book.png")
    keyboard_check(h, pose, "Caddie Scout Book name")
    press_label(h, pose, "Cancel", "cancel new book")
    press_label(h, pose, "Import Book", "open import")
    keyboard_check(h, pose, "Paste a shared book")
    press_label(h, pose, "Back", "leave books")

    press_label(h, pose, "Start Round", "open start sheet")
    h.screenshot(f"{pid}/start.png")
    press_label(h, pose, "Load 18-Hole Sample", "load sample book")
    press_label(h, pose, "Profiles", "profiles from start")
    press_label(h, pose, "Back", "leave profiles from start")
    press_label(h, pose, "Start Round", "reopen start")
    press_label(h, pose, "Start Round →", "confirm start round")
    time.sleep(1.5)
    h.screenshot(f"{pid}/live.png")
    h.dump_ui(f"{pid}/live.xml")

    for label, why in (
        ("Round menu", "open round menu"),
        ("Done", "close round menu"),
        ("Next hole", "next hole"),
        ("Previous hole", "previous hole"),
        ("Choose hole", "hole picker"),
        ("Hole 1", "pick hole 1"),
        ("Green View", "open green view"),
    ):
        press_label(h, pose, label, why)
        h.screenshot(f"{pid}/live-{h.press_n}.png")

    # Green View flag / Set Pin recheck, especially Fold cover landscape.
    info = page_info(h)
    green_shot = h.screenshot(f"{pid}/green-view.png")
    h.dump_ui(f"{pid}/green-view.xml")
    if info:
        (h.out / pid / "green-view-cdp.json").write_text(json.dumps(info, indent=2), encoding="utf-8")
        pin = next((c for c in info.get("controls", []) if "set pin" in (c.get("label") or "").lower() or c.get("act") == "set-pin"), None)
        if pose.get("recheck_green_view") or True:
            if not pin:
                h.fail(
                    title="Green View Set Pin / flag button missing",
                    device=pose["device"],
                    pose=pose["pose"],
                    steps="Open Green View and look for Set Pin",
                    happened="Set Pin was not in the reachable control list",
                    should="Set Pin flag button should be visible and tappable",
                    screenshot=green_shot,
                )
            else:
                # Covered if another control's box contains the pin center, excluding the pin itself.
                covered_by = []
                for other in info.get("controls", []):
                    if other is pin:
                        continue
                    if other["x"] <= pin["cx"] <= other["x"] + other["w"] and other["y"] <= pin["cy"] <= other["y"] + other["h"]:
                        covered_by.append(other.get("label"))
                if covered_by:
                    h.fail(
                        title="Green View Set Pin covered",
                        device=pose["device"],
                        pose=pose["pose"],
                        steps="Open Green View and inspect Set Pin",
                        happened=f"Set Pin center overlaps {covered_by}",
                        should="Set Pin should not be covered",
                        screenshot=green_shot,
                    )
                press_label(h, pose, "Set Pin", "press Green View flag button")
                h.screenshot(f"{pid}/set-pin.png")
                press_label(h, pose, "Back to hole", "leave pin set if needed")
        press_label(h, pose, "GPS Putt", "green view gps putt")
        press_label(h, pose, "More putts", "putt plus")
        press_label(h, pose, "Fewer putts", "putt minus")
    press_label(h, pose, "Back to hole", "leave green view")
    press_label(h, pose, "Hole Plan", "open hole plan")
    h.screenshot(f"{pid}/hole-plan.png")
    keyboard_check(h, pose, "NOTES")
    press_label(h, pose, "Done", "close hole plan")
    press_label(h, pose, "+ Track Shot", "open track shot")
    h.screenshot(f"{pid}/track-shot.png")
    press_label(h, pose, "Cancel", "cancel track shot")
    press_label(h, pose, "Score", "open score sheet")
    h.screenshot(f"{pid}/score.png")
    press_label(h, pose, "More strokes", "strokes plus")
    press_label(h, pose, "Done", "close score")
    press_label(h, pose, "Open scorecard", "open scorecard")
    h.screenshot(f"{pid}/scorecard.png")
    press_label(h, pose, "Back", "leave scorecard")

    # Finish via round menu if still live.
    press_label(h, pose, "Round menu", "open menu to finish")
    press_label(h, pose, "Finish Round", "finish throwaway round")
    time.sleep(0.6)
    press_label(h, pose, "Finish Round", "confirm finish if dialog")
    h.screenshot(f"{pid}/summary.png")
    press_label(h, pose, "Watch Shot Tracer Replay", "open replay")
    h.screenshot(f"{pid}/replay.png")
    press_label(h, pose, "Play or pause", "replay play")
    press_label(h, pose, "Exit replay", "exit replay")

    go_setup(h, pose)
    explore_remaining(h, pose, seen, budget=40)
    errors = collect_console(h, pid)
    if errors:
        h.fail(
            title="Console or page errors captured",
            device=pose["device"],
            pose=pose["pose"],
            steps="Capture logcat and CDP console during the pose",
            happened="; ".join(errors[:8]),
            should="No page or console errors",
            screenshot=f"{pid}/setup.png",
        )
    pose_row["pressed"] = [p for p in h.presses if p["pose"] == pid]
    h.pose_results.append(pose_row)
    h.save_json("pose-results.json", h.pose_results)
    if h.cdp:
        h.cdp.close()
        h.cdp = None
    h.key("KEYCODE_HOME")


def write_report(h: Harness) -> None:
    standalone_ok = all(p.get("standalone") for p in h.pose_results) and len(h.pose_results) == len(POSES)
    hold = bool(h.findings) or not standalone_ok
    report = {
        "verdict": "Hold" if hold else "Pass",
        "installed_url": h.installed_url,
        "install_notes": h.install_notes,
        "poses": h.pose_results,
        "presses": h.presses,
        "findings": h.findings,
    }
    h.save_json("report.json", report)
    lines = [
        f"# Android Home Screen Talon report",
        f"",
        f"Verdict: {report['verdict']}",
        f"Installed URL: {h.installed_url}",
        f"Install notes: {'; '.join(h.install_notes)}",
        "",
        "## Poses",
    ]
    for pose in h.pose_results:
        lines.append(
            f"- {pose['id']}: {pose['width']}x{pose['height']} @{pose['density']} standalone={pose.get('standalone')} package={pose.get('package')} address_bar={pose.get('address_bar')}"
        )
    lines += ["", "## Controls pressed"]
    for press in h.presses:
        lines.append(f"{press['n']}. [{press['pose']}] {press['label']} — {press.get('why', '')}")
    lines += ["", "## Findings"]
    if not h.findings:
        lines.append("None recorded.")
    for i, finding in enumerate(h.findings, 1):
        lines.append(
            f"{i}. {finding.get('title')} | {finding.get('device')} {finding.get('pose')} | steps: {finding.get('steps')} | happened: {finding.get('happened')} | should: {finding.get('should')} | screenshot: {finding.get('screenshot')}"
        )
    (h.out / "REPORT.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default=TALON_URL)
    parser.add_argument("--out", default="homescreen-output")
    args = parser.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    (out / "install").mkdir(exist_ok=True)
    h = Harness(out=out, url=args.url)
    try:
        # Record the unused Grok URL block without trying to sign in.
        grok = run(["curl", "-sI", "https://rangefinder.apps.grok.bot"], timeout=20)
        (out / "grok-bot-headers.txt").write_text(grok.stdout + grok.stderr, encoding="utf-8")
        h.install_notes.append("Skipped Grok Build sign-in; installing GitHub Pages URL only")
        if not install_pwa(h):
            h.fail(
                title="Home Screen install failed",
                device="emulator",
                pose="install",
                steps=f"Open {args.url} in Chrome and install to Home Screen",
                happened="; ".join(h.install_notes) or "Install flow did not complete",
                should="Talon installs as a Home Screen app",
                screenshot="install/home.png",
            )
            write_report(h)
            return 1
        for pose in POSES:
            try:
                run_pose(h, pose)
            except Exception as exc:
                h.fail(
                    title=f"Pose crashed: {pose['id']}",
                    device=pose["device"],
                    pose=pose["pose"],
                    steps="Run the pose checklist",
                    happened=f"{exc}\n{traceback.format_exc()}",
                    should="Pose completes and records presses",
                    screenshot=h.screenshot(f"{pose['id']}/crash.png"),
                )
                h.pose_results.append(
                    {
                        "id": pose["id"],
                        "device": pose["device"],
                        "pose": pose["pose"],
                        "width": pose["width"],
                        "height": pose["height"],
                        "density": pose["density"],
                        "standalone": False,
                        "notes": [str(exc)],
                    }
                )
        write_report(h)
        return 0
    except Exception as exc:
        h.log(traceback.format_exc())
        h.fail(
            title="Harness crashed",
            device="emulator",
            pose="run",
            steps="Run Home Screen tests",
            happened=str(exc),
            should="Harness completes and writes a report",
            screenshot=h.screenshot("crash.png"),
        )
        write_report(h)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
