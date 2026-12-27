"""PNG iš /zip-code-map/ PDF failų (1600 taškų pločio). .venv/Scripts/python tools/zip-city-png.py"""
import pathlib
from concurrent.futures import ProcessPoolExecutor
import pypdfium2 as p
def one(f):
    q = p.PdfDocument(f)[0]; i = q.render(scale=1600 / q.get_width()).to_pil().convert("RGB"); o = pathlib.Path(f).with_suffix(".png"); i.quantize(128).save(o, optimize=True); return o.stat().st_size
if __name__ == "__main__":
    l = sorted(map(str, (pathlib.Path(__file__).resolve().parents[1] / "zip-code-map").glob("*/*.pdf")))
    with ProcessPoolExecutor(4) as x: s = list(x.map(one, l))
    print(len(s), "PNG,", sum(s) // 1024 // 1024, "MB, didžiausias", max(s) // 1024, "KB")
