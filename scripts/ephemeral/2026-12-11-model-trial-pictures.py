# Model trial, second tool: one small page per drawing, so each can be turned into an image.
#
# Context (ADR-0011). The trial (2026-12-11-model-trial.ts) checked the drawings by counting
# characters; nobody had looked at them. This writes, for every drawing in results.json, a page
# that holds only that drawing with the page's light colours, and prints one line per drawing:
# the page's name, and the height in pixels at a width of 720. A headless browser can then take
# a picture of each (see the outcome below for the command that was used).
#
# A step drawing is shown on its last page: every step visible, earlier sentences not faded.
#
# Run:  python3 scripts/ephemeral/2026-12-11-model-trial-pictures.py
#
# Used once, on 2026-12-11. For each printed line "name height", Chrome on the Windows side
# was run from the pictures folder as:
#   chrome.exe --headless=new --disable-gpu --hide-scrollbars --user-data-dir=<a folder there>
#     --window-size=720,<height> --screenshot=<name>.png file:///<the folder>/<name>.html  </dev/null
# (without </dev/null a shell loop stops after the first picture, because Chrome reads the list).
# Outcome: 17 images. Colloquy 5.2 looked at 14: all readable, one caption (Haiku) leaves its
# frame, as the character count had predicted. What each model's pictures are like is in ADR-0011.
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out", "2026-12-11-model-trial")
PICTURES = os.path.join(OUT, "pictures")
COLOURS = "--ink:#1d1d1b;--muted:#6b6a65;--line:#b9b7ae;--panel:#ffffff;--accent:#c2410c;--wrong:#b91c1c;--right:#15803d"

os.makedirs(PICTURES, exist_ok=True)
with open(os.path.join(OUT, "results.json"), encoding="utf-8") as f:
    outcomes = json.load(f)

for o in outcomes:
    for i, d in enumerate(o["drawings"], start=1):
        if not d["clean"]:
            continue
        box = re.search(r'viewBox="([^"]+)"', d["clean"])
        parts = [float(x) for x in re.split(r"[\s,]+", box.group(1).strip())] if box else []
        height = round(720 * parts[3] / parts[2]) if len(parts) == 4 and parts[2] > 0 else 600
        name = "%s-%s-%d" % (o["model"].split("/")[1], o["case"], i)
        only = '[data-only]:not([data-only="%d"]){display:none}' % d["pages"] if d["steps"] else ""
        page = (
            '<!doctype html><meta charset="utf-8"><style>:root{%s}body{margin:0;background:#f6f5f1}'
            "svg{display:block;width:720px;height:auto}%s</style>%s" % (COLOURS, only, d["clean"])
        )
        with open(os.path.join(PICTURES, name + ".html"), "w", encoding="utf-8") as f:
            f.write(page)
        print(name, height)
