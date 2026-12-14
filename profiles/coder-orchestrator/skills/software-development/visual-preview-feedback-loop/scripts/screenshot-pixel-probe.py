#!/usr/bin/env python3
"""Pixel-measured proof for CSS effects: spill, legibility, motion.

Screenshots an element's rect twice and reports, with numbers:
  - bright pixels in a ring just OUTSIDE the rect (should be 0 for a contained effect)
  - brightest fill pixel in text-free rows (low = sheen stays under the label)
  - pixels that differ between two captures (0 + a live animation = it never applied)

Needs: chromium (Playwright cache or system) + Pillow. No browser-automation daemon.

Usage:
  python3 screenshot-pixel-probe.py https://host/ '916,205,134,45' [--ring 8]
  python3 screenshot-pixel-probe.py https://host/ 'x,y,w,h' --delay 1300

Finding the rect: open the page once headless and locate indigo/accent-colored runs, or read it
from an annotated screenshot. Hardcoding a measured rect is fine — it is a regression probe for
one component, not a general layout checker. For layout/overflow questions use the CDP DOM probe
instead (scripts/cdp-dom-probe.mjs), which measures real geometry.
"""
import argparse
import glob
import os
import subprocess
import sys
import tempfile

from PIL import Image

BRIGHT = 150  # min(r,g,b) above this counts as "bright spill" outside the element


def chromium() -> str:
    for pat in (
        "~/.cache/ms-playwright/chromium-*/chrome-linux/chrome",
        "~/.cache/ms-playwright/chromium-*/chrome-linux64/chrome",
    ):
        hits = sorted(glob.glob(os.path.expanduser(pat)))
        if hits:
            # Prefer the cached binary: snap-packaged chromium writes screenshots into its sandbox,
            # not the --screenshot path you passed.
            return hits[-1]
    for p in ("/usr/bin/chromium-browser", "/usr/bin/chromium", "/usr/bin/google-chrome"):
        if os.path.exists(p):
            return p
    sys.exit("no chromium found")


def shot(url: str, out: str, size: str, budget: int) -> None:
    # NOTE: --virtual-time-budget does NOT advance @keyframes; it only settles page load.
    cmd = [
        chromium(), "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
        f"--window-size={size}", f"--screenshot={out}", f"--virtual-time-budget={budget}", url,
    ]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if not os.path.exists(out) or os.path.getsize(out) == 0:
        sys.exit(f"screenshot failed (exit {r.returncode}): {r.stderr[-400:]}")


def probe(path: str, rect: tuple[int, int, int, int], ring: int) -> dict:
    im = Image.open(path).convert("RGB")
    px = im.load()
    w, h = im.size
    x, y, rw, rh = rect
    out = []
    for xx in range(max(0, x - ring), min(w, x + rw + ring)):
        for yy in list(range(max(0, y - ring), y)) + list(range(y + rh, min(h, y + rh + ring))):
            out.append(px[xx, yy])
    for yy in range(max(0, y - ring), min(h, y + rh + ring)):
        for xx in list(range(max(0, x - ring), x)) + list(range(x + rw, min(w, x + rw + ring))):
            out.append(px[xx, yy])
    spill = [c for c in out if min(c) > BRIGHT]
    # fill brightness sampled just inside the top/bottom edges: below the glyphs
    fill = [
        px[xx, yy]
        for yy in (y + 3, y + 4, y + rh - 4, y + rh - 3)
        for xx in range(x + 4, min(w, x + rw - 4))
    ]
    peak = max(fill, key=sum) if fill else (0, 0, 0)
    return {"spill": len(spill), "ring_px": len(out), "fill_peak": peak}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("url")
    ap.add_argument("rect", help="x,y,w,h in CSS pixels")
    ap.add_argument("--ring", type=int, default=8)
    ap.add_argument("--size", default="1400,900")
    ap.add_argument("--delay", type=int, default=1200, help="virtual-time budget, ms")
    a = ap.parse_args()
    rect = tuple(int(v) for v in a.rect.split(","))
    if len(rect) != 4:
        sys.exit("rect must be x,y,w,h")
    with tempfile.TemporaryDirectory() as d:
        p1, p2 = os.path.join(d, "a.png"), os.path.join(d, "b.png")
        shot(a.url, p1, a.size, a.delay)
        shot(a.url, p2, a.size, a.delay)
        r1 = probe(p1, rect, a.ring)
        a_im, b_im = Image.open(p1).convert("RGB"), Image.open(p2).convert("RGB")
        x, y, rw, rh = rect
        diff = 0
        for yy in range(y + 3, y + rh - 3):
            for xx in range(x + 4, x + rw - 4):
                if a_im.getpixel((xx, yy)) != b_im.getpixel((xx, yy)):
                    diff += 1
        keep = os.path.join(tempfile.gettempdir(), "probe.png")
        Image.open(p2).crop((x - 10, y - 10, x + rw + 10, y + rh + 10)).resize(
            ((rw + 20) * 5, (rh + 20) * 5), Image.LANCZOS
        ).save(keep)
    print(f"spill outside rect : {r1['spill']} / {r1['ring_px']} ring px")
    print(f"fill peak (no glyph): {r1['fill_peak']}  (subtle sheen stays <~205)")
    print(f"differing px frame1↔frame2: {diff}")
    print(f"zoomed crop: {keep}")
    if r1["spill"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
