#!/usr/bin/env python3
"""Draw the DevOps Diary launcher icons.

The mark is the site favicon: a white infinity loop — the DevOps figure-eight —
on the brand magenta (--magenta, #d6215f). Everything is rendered at 4x and
downsampled, because PIL's arc/ellipse have no antialiasing of their own.
"""
import math
import os

from PIL import Image, ImageDraw

MAGENTA = (214, 33, 95, 255)
WHITE = (255, 255, 255, 255)
SS = 4  # supersampling factor
DENSITIES = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
ROOT = os.path.dirname(os.path.abspath(__file__))


def draw_infinity(d, cx, cy, span, color, width):
    """A lemniscate of Bernoulli `span` px wide, centred on (cx, cy).

    Traced as a polyline rather than assembled from two circles: the loops then
    meet in a single crossing, the way the ∞ glyph in the site favicon does.
    """
    # Stamped as a dense run of dots rather than a wide polyline: the curve is
    # sampled unevenly in t, and PIL's line joints leave visible lumps where
    # the samples spread out. The union of the dots has a clean outline, which
    # the 4x downsample then antialiases.
    a = span / 2.0
    r = width / 2.0
    steps = 1600
    for i in range(steps):
        t = 2 * math.pi * i / steps
        k = 1 + math.sin(t) ** 2
        x = cx + a * math.cos(t) / k
        y = cy + a * math.sin(t) * math.cos(t) / k
        d.ellipse([x - r, y - r, x + r, y + r], fill=color)


def icon(size, shape="rect", fg_only=False, bg_only=False):
    """One icon layer.

    shape: "rect" rounded square (legacy), "circle" (round), "full" (adaptive
    background, which the launcher masks itself).
    """
    img = Image.new("RGBA", (size * SS, size * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    px = size * SS

    if not fg_only:
        if shape == "circle":
            d.ellipse([0, 0, px - 1, px - 1], fill=MAGENTA)
        elif shape == "full":
            d.rectangle([0, 0, px - 1, px - 1], fill=MAGENTA)
        else:
            d.rounded_rectangle([0, 0, px - 1, px - 1], radius=px * 0.20,
                                fill=MAGENTA)

    if not bg_only:
        # Adaptive foregrounds must keep their content inside the middle ~66%
        # of a 108dp canvas; legacy icons can use more of the tile.
        span = px * (0.40 if fg_only else 0.56)
        width = max(2, round(px * 0.052))
        draw_infinity(d, px / 2, px / 2, span, WHITE, width)

    return img.resize((size, size), Image.LANCZOS)


for density, base in DENSITIES.items():
    outdir = os.path.join(ROOT, "res", f"mipmap-{density}")
    os.makedirs(outdir, exist_ok=True)
    icon(base, shape="rect").save(os.path.join(outdir, "ic_launcher.png"))
    icon(base, shape="circle").save(os.path.join(outdir, "ic_launcher_round.png"))
    adaptive = round(base * 108 / 48)  # adaptive layers are 108dp on a 48dp grid
    icon(adaptive, shape="full", bg_only=True).save(
        os.path.join(outdir, "ic_launcher_background.png"))
    icon(adaptive, fg_only=True).save(
        os.path.join(outdir, "ic_launcher_foreground.png"))

print("icons written")
