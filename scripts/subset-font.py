"""按源码里出现的汉字给标题字体做子集，拆成菜单用和战斗用两份。

    pip install fonttools brotli
    python3 scripts/subset-font.py <ZCOOLQingKeHuangYou-Regular.ttf>

原字体（SIL OFL 1.1）：https://github.com/google/fonts/tree/main/ofl/zcoolqingkehuangyou
漏掉的字会由 src/styles/font-full.css 的完整切片补上，新增文案后不重跑也不会缺字，只是会多下载切片。
"""
import glob
import re
import subprocess
import sys

OUT = "src/assets/fonts"
LATIN = {chr(c) for c in range(0x20, 0x7F)} | set("·×…—–“”‘’、。，：；！？（）《》「」％＋→←↑↓✓")


def strip_comments(text):
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    return re.sub(r"(?m)(^|\s)//.*$", "", text)


def han(text):
    return set(re.findall(r"[\u3400-\u9fff]", text))


def ranges(chars):
    codes = sorted(ord(c) for c in chars)
    out, start, prev = [], codes[0], codes[0]
    for c in codes[1:] + [None]:
        if c is not None and c == prev + 1:
            prev = c
            continue
        out.append(f"U+{start:x}" if start == prev else f"U+{start:x}-{prev:x}")
        start = prev = c
    return ",".join(out)


def main(ttf):
    game = strip_comments(open("src/engine/Game.ts", encoding="utf8").read())
    menu_src = game[game.index("  showMenu(): void {"):game.index("  bindSnakePager(): void {")]
    menu = han(menu_src) | han(open("index.html", encoding="utf8").read())
    menu |= han(open("src/config/snakes.ts", encoding="utf8").read())
    menu |= set("开始设置返回波次第章继续暂停")
    everything = set()
    for f in glob.glob("src/**/*.ts", recursive=True) + ["index.html"]:
        everything |= han(strip_comments(open(f, encoding="utf8").read()))
    css = ["/* 由 scripts/subset-font.py 生成 */"]
    for name, chars in (("menu", menu | LATIN), ("game", everything - menu)):
        path = f"{OUT}/zcool-{name}.woff2"
        subprocess.run(
            [sys.executable, "-m", "fontTools.subset", ttf, f"--text={''.join(sorted(chars))}", "--flavor=woff2", "--layout-features=", "--no-hinting", "--desubroutinize", f"--output-file={path}"],
            check=True,
        )
        css.append(
            f'@font-face {{ font-family: "ZCOOL Neon"; font-weight: 400; font-display: swap; src: url("../assets/fonts/zcool-{name}.woff2") format("woff2"); unicode-range: {ranges(chars)}; }}'
        )
        print(name, len(chars))
    open("src/styles/font.css", "w", encoding="utf8").write("\n".join(css) + "\n")


main(sys.argv[1])
