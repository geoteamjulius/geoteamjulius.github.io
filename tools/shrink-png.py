"""Reduces the PNG files of /maps/ to a palette: a map has only a few colors plus smoothed edges."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image


def shrink(p):
    im = Image.open(p)
    if im.mode != "P":
        im.convert("RGB").quantize(32, dither=Image.Dither.NONE).save(p, optimize=True)


with ThreadPoolExecutor(6) as pool:
    list(pool.map(shrink, (Path(__file__).parent.parent / "maps").glob("*/*.png")))
