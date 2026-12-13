#!/usr/bin/env python3
"""Take Emberfall Tactics' screenshots: serve game/ locally, render each
?shot= scene in the headless Chromium shell, save PNGs under screenshots/.
Converts a shot to JPEG when it would exceed the 256 KiB cap.
Also runs the browser autopilot (?shot=play&auto=1) and prints its report."""
import glob
import http.server
import json
import os
import re
import socketserver
import subprocess
import threading

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, "game")
SHOTS = os.path.join(HERE, "screenshots")
PORT = 8943

CHROME = glob.glob(os.path.expanduser(
    "~/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell"))[0]


class Server(socketserver.TCPServer):
    allow_reuse_address = True


VIEWS = [
    ("1-cover.png", "?shot=cover&seed=1", 1280, 720),
    ("2-fireball.png", "?shot=ruins&seed=1", 1280, 720),
    ("3-boss.png", "?shot=boss&seed=1", 1280, 720),
    ("4-victory.png", "?shot=victory&seed=1", 1280, 720),
]


def take(name, query, w, h, budget=15000):
    out = os.path.join(SHOTS, name)
    r = subprocess.run([CHROME, "--no-sandbox", "--headless", "--disable-gpu",
                        f"--screenshot={out}", f"--window-size={w},{h}",
                        f"--virtual-time-budget={budget}", "--hide-scrollbars",
                        f"http://127.0.0.1:{PORT}/index.html{query}"],
                       capture_output=True, text=True, timeout=300)
    if not os.path.exists(out):
        print("FAILED", name, r.stderr[-500:])
        raise SystemExit(1)
    print("shot", name, os.path.getsize(out))
    if os.path.getsize(out) > 262144:
        from PIL import Image
        jpg = out[:-4] + ".jpg"
        Image.open(out).convert("RGB").save(jpg, quality=88)
        print("  -> converted to", jpg, os.path.getsize(jpg))
        os.remove(out)


def autopilot(seconds=90):
    """Run the game hands-free and read the autopilot's report out of the DOM."""
    out = "/tmp/emberfall-autopilot.html"
    r = subprocess.run([CHROME, "--no-sandbox", "--headless", "--disable-gpu",
                        "--dump-dom", "--window-size=1280,720",
                        f"--virtual-time-budget={int(seconds * 1000 * 2.5) + 30000}",
                        "--hide-scrollbars",
                        f"http://127.0.0.1:{PORT}/index.html?shot=play&seed=7&auto=1&autoSeconds={seconds}"],
                       capture_output=True, text=True, timeout=600)
    with open(out, "w") as f:
        f.write(r.stdout)
    m = re.search(r"AUTOPILOT ([^<]+)", r.stdout)
    print("autopilot:", m.group(1).strip() if m else "NO REPORT (see " + out + ")")
    if not m:
        raise SystemExit(1)


def main():
    os.makedirs(SHOTS, exist_ok=True)
    handler = lambda *a, **k: http.server.SimpleHTTPRequestHandler(*a, directory=APP, **k)
    httpd = Server(("127.0.0.1", PORT), handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    try:
        for name, query, w, h in VIEWS:
            take(name, query, w, h)
        autopilot(90)
    finally:
        httpd.shutdown()


if __name__ == "__main__":
    main()
