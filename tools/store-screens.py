# Adds an iPhone status bar (9:41, full signal, Wi-Fi, battery) above the raw App Store screenshots from
# tools/store-screens.mjs and writes the files App Store Connect takes: 1206 x 2622 px (medium display,
# the required size) and 1320 x 2868 px (large display). The iPhone Duo's (2853 x 2007 px, its inner display held
# wide) are kept as they are: its status bar and Dynamic Island are in a column at the side.
import shutil
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / 'qa/store/raw', ROOT / 'fastlane/screenshots'
S = 3                                                     # px per pt
SIZES = {'medium': (402, 874, 59), 'large': (440, 956, 62), 'duo': (951, 669, 0)}  # screen pt and status bar pt
# The status bar's font: Inter on Linux (fonts-inter), the Mac's own on macOS; stop here, before touching the output, if none.
FONTS = ['/usr/share/fonts/opentype/inter/Inter-SemiBold.otf', '/System/Library/Fonts/SFCompact.ttf', '/System/Library/Fonts/Helvetica.ttc']
FONT = next((f for f in FONTS if Path(f).exists()), None)
assert FONT, 'no status-bar font found: install fonts-inter (Linux) or run on a Mac'
p = lambda v: round(v * S)
DARK = {'6-settings'}

def status(SW, BAR, bg, fg):
    im = Image.new('RGB', (p(SW), p(BAR)), bg); d = ImageDraw.Draw(im)
    cx = (SW / 2 - 70) / 2; rx = SW - cx; y = BAR - 29
    d.text((p(cx), p(y)), '9:41', font=ImageFont.truetype(FONT, p(17)), fill=fg, anchor='mm')
    for i in range(4):
        h = 4 + i * 2.6; x = rx - 36 + i * 4.6
        d.rounded_rectangle([p(x), p(y + 5 - h), p(x + 3), p(y + 5)], radius=p(1), fill=fg)
    for r in (11, 7.3, 3.6):
        d.pieslice([p(rx + .5 - r), p(y + 6.5 - r), p(rx + .5 + r), p(y + 6.5 + r)], 225, 315, fill=fg)
        if r > 4: d.pieslice([p(rx + 2.6 - r), p(y + 8.6 - r), p(rx - 1.6 + r), p(y + 4.4 + r)], 225, 315, fill=bg)
    bx = rx + 15
    d.rounded_rectangle([p(bx), p(y - 7), p(bx + 25), p(y + 5)], radius=p(3.5), outline=fg, width=p(1))
    d.rounded_rectangle([p(bx + 2), p(y - 5), p(bx + 23), p(y + 3)], radius=p(2), fill=fg)
    d.rounded_rectangle([p(bx + 26), p(y - 3), p(bx + 27.5), p(y + 1)], radius=p(.7), fill=fg)
    d.rounded_rectangle([p((SW - 126) / 2), p(BAR - 49), p((SW + 126) / 2), p(BAR - 12)], radius=p(18.5), fill=(0, 0, 0))
    return im

for loc in sorted(d for d in RAW.iterdir() if d.is_dir()):
    # Rendered into a new folder first, so a failure part-way leaves the shipped screenshots as they were.
    dest, tmp = OUT / loc.name, OUT / (loc.name + '.new')
    if tmp.exists(): shutil.rmtree(tmp)
    tmp.mkdir(parents=True)
    for f in sorted(loc.glob('*.png')):
        size, name = f.stem.split('-', 1); SW, SH, BAR = SIZES[size]
        dark = name in DARK
        if not BAR:
            screen = Image.open(f).convert('RGB'); assert screen.size == (p(SW), p(SH)), screen.size
            screen.save(tmp / f'{f.stem}.png', optimize=True); print(loc.name, f.name, screen.size); continue
        bar = status(SW, BAR, (11, 12, 15), (236, 238, 241)) if dark else status(SW, BAR, (242, 243, 245), (21, 24, 28))
        screen = Image.new('RGB', (p(SW), p(SH)))
        screen.paste(bar, (0, 0)); screen.paste(Image.open(f).convert('RGB'), (0, p(BAR)))
        ImageDraw.Draw(screen).rounded_rectangle([p((SW - 134) / 2), p(SH - 13), p((SW + 134) / 2), p(SH - 8)], radius=p(2.5),
                                                  fill=(230, 230, 230) if dark else (21, 24, 28))
        assert screen.size in ((1206, 2622), (1320, 2868)), screen.size
        screen.save(tmp / f'{f.stem}.png', optimize=True)
        print(loc.name, f.name, screen.size)
    if dest.exists(): shutil.rmtree(dest)
    tmp.rename(dest)
