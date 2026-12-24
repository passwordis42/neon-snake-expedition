"""压缩只当背景或横幅用的大图；角色和战斗精灵不动。需要 Pillow。重复运行会反复有损压缩，只对新放入的原图运行。"""
import glob
import io
import os
import sys

from PIL import Image

RULES = {
    "cutins/*.webp": 74,
    "bg/*_banner.webp": 72,
    "bg/hangar_hero.webp": 76,
    "bg/title_emblem.webp": 80,
    "portraits/*.webp": 80,
    "boss_cutins/*.webp": 78,
    "zones/*.webp": 78,
    "bosses_p2/*.webp": 82,
    "webp/cutins/*.webp": 78,
}
only = set(sys.argv[1:])
before = after = 0
for pattern, quality in RULES.items():
    for path in sorted(glob.glob(f"public/assets/{pattern}")):
        rel = os.path.relpath(path, "public/assets")
        if only and rel not in only:
            continue
        old = os.path.getsize(path)
        image = Image.open(path)
        image.load()
        out = io.BytesIO()
        image.save(out, "WEBP", quality=quality, method=6, alpha_quality=92)
        size = min(old, out.tell())
        if out.tell() < old:
            open(path, "wb").write(out.getvalue())
        before += old
        after += size
        print(f"{rel}: {old // 1024} -> {size // 1024} KB")
print(f"total {before // 1024} -> {after // 1024} KB")
