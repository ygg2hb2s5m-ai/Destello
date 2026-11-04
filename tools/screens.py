# Frames the raw screenshots from tools/screens.mjs in a generic phone (no brand marks) with a
# status bar and home indicator, then builds media/overview.jpg for the README; the two iPhone Duo
# screens (closed and open) get a plain rounded frame, a side column with the time, and media/duo.jpg.
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / 'qa/screens/raw', ROOT / 'qa/screens'
S, SW, SH, B, R, BAR = 3, 402, 874, 11, 55, 59     # px per pt, screen pt, bezel, corner radius, status bar
# The Inter font's folder: fonts-inter on Linux, or Inter installed for the user on a Mac; stop here if neither.
FONT = next((d for d in ('/usr/share/fonts/opentype/inter/', '/usr/local/share/fonts/inter/', str(Path.home() / 'Library/Fonts') + '/') if Path(d + 'Inter-SemiBold.otf').exists()), None)
assert FONT, 'the Inter font is needed: fonts-inter (Linux) or Inter in ~/Library/Fonts (Mac)'
p = lambda v: round(v * S)
DARK = {'09-dark'}
CAPTIONS = {'01-phone': 'Asks once: which iPhone?', '02-home': 'What are you shooting? When?',
            '03-mine': 'Made for my iPhone', '04-recipe': 'Save and share at the top',
            '05-steps': 'Steps you tick off, with Why?', '06-now': 'Now: one sentence about the light',
            '07-editor': 'Make your own version', '08-work': 'Work: your pay, by the second',
            '09-dark': 'Settings with Text Size', '10-spanish': 'Spanish, following the phone'}

def frame():
    pad = 4; W, H = p(SW + 2 * B + 2 * pad), p(SH + 2 * B); ox = p(pad)
    im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)
    for y, h in [(150, 30), (205, 58), (275, 58)]:
        d.rounded_rectangle([0, p(y), p(pad + 2), p(y + h)], radius=p(1.5), fill=(52, 54, 59))
    for y, h in [(225, 95), (560, 48)]:
        d.rounded_rectangle([W - p(pad + 2), p(y), W, p(y + h)], radius=p(1.5), fill=(52, 54, 59))
    for inset, fill in [(0, (74, 77, 84)), (1.2, (40, 42, 46)), (3, (6, 6, 8))]:
        d.rounded_rectangle([ox + p(inset), p(inset), ox + p(SW + 2 * B - inset), H - p(inset)], radius=p(R + B - inset), fill=fill)
    mask = Image.new('L', (W, H), 255)
    ImageDraw.Draw(mask).rounded_rectangle([ox + p(B), p(B), ox + p(B + SW), p(B + SH)], radius=p(R), fill=0)
    im.putalpha(Image.composite(im.getchannel('A'), Image.new('L', (W, H), 0), mask))
    return im, (ox + p(B), p(B))

def status(bg, fg):
    im = Image.new('RGBA', (p(SW), p(BAR)), bg); d = ImageDraw.Draw(im)
    cx = (SW / 2 - 63) / 2; rx = SW - cx
    d.text((p(cx), p(31)), '17:50', font=ImageFont.truetype(FONT + 'Inter-SemiBold.otf', p(17)), fill=fg, anchor='mm')
    for i in range(4):
        h = 4 + i * 2.6; x = rx - 33 + i * 4.6
        d.rounded_rectangle([p(x), p(36 - h), p(x + 3), p(36)], radius=p(1), fill=fg)
    for r in (11, 7.3, 3.6):
        d.pieslice([p(rx + .5 - r), p(37.5 - r), p(rx + .5 + r), p(37.5 + r)], 225, 315, fill=fg)
        if r > 4: d.pieslice([p(rx + 2.6 - r), p(39.6 - r), p(rx - 1.6 + r), p(35.4 + r)], 225, 315, fill=bg)
    bx = rx + 15
    d.rounded_rectangle([p(bx), p(26), p(bx + 25), p(38)], radius=p(3.5), outline=fg, width=p(1))
    d.rounded_rectangle([p(bx + 2), p(28), p(bx + 20), p(36)], radius=p(2), fill=fg)
    d.rounded_rectangle([p(bx + 26), p(30), p(bx + 27.5), p(34)], radius=p(.7), fill=fg)
    d.rounded_rectangle([p((SW - 126) / 2), p(11), p((SW + 126) / 2), p(48)], radius=p(18.5), fill=(0, 0, 0))
    return im

body, (sx, sy) = frame()
bars = {False: status((242, 243, 245), (21, 24, 28)), True: status((0, 0, 0), (236, 238, 241))}
framed = {}
for f in sorted(RAW.glob('*.png')):
    if f.stem.startswith('duo-'): continue
    dark = f.stem in DARK
    screen = Image.new('RGBA', (p(SW), p(SH)))
    screen.paste(bars[dark], (0, 0)); screen.paste(Image.open(f).convert('RGBA'), (0, p(BAR)))
    ImageDraw.Draw(screen).rounded_rectangle([p((SW - 134) / 2), p(SH - 13), p((SW + 134) / 2), p(SH - 8)], radius=p(2.5),
                                              fill=(230, 230, 230) if dark else (21, 24, 28))
    im = Image.new('RGBA', body.size); im.paste(screen, (sx, sy)); im.alpha_composite(body)
    im.save(OUT / f.name); framed[f.stem] = im

k, gap, top, cap, cols = 0.4, 90, 230, 120, 5
pw, ph = round(body.width * k), round(body.height * k)
rows = -(-len(framed) // cols)
CW, CH = cols * pw + (cols + 1) * gap, top + rows * (ph + cap + gap)
canvas = Image.new('RGBA', (CW, CH)); g = ImageDraw.Draw(canvas)
for y in range(CH):
    c = round(240 - 16 * y / CH); g.line([(0, y), (CW, y)], fill=(c, c + 1, c + 4, 255))
g.text((CW // 2, 100), 'Destello', font=ImageFont.truetype(FONT + 'Inter-Bold.otf', 84), fill=(21, 24, 28), anchor='mm')
g.text((CW // 2, 170), 'Step-by-step camera settings for iPhone 15 and later',
       font=ImageFont.truetype(FONT + 'Inter-Regular.otf', 40), fill=(95, 102, 112), anchor='mm')
capf = ImageFont.truetype(FONT + 'Inter-SemiBold.otf', 38)
for i, (name, im) in enumerate(framed.items()):
    r, c = divmod(i, cols); x, y = gap + c * (pw + gap), top + gap // 2 + r * (ph + cap + gap)
    sh = Image.new('RGBA', (pw + 80, ph + 80))
    ImageDraw.Draw(sh).rounded_rectangle([40, 50, pw + 40, ph + 40], radius=60, fill=(0, 0, 0, 70))
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(26)), (x - 40, y - 40))
    canvas.alpha_composite(im.resize((pw, ph), Image.LANCZOS), (x, y))
    g.text((x + pw // 2, y + ph + 62), CAPTIONS.get(name, name), font=capf, fill=(40, 44, 50), anchor='mm')
small = canvas.convert('RGB').resize((1800, round(CH * 1800 / CW)), Image.LANCZOS)
small.save(ROOT / 'media/overview.jpg', quality=84, optimize=True, progressive=True)
print(f'{len(framed)} framed screens in qa/screens; media/overview.jpg {(ROOT / "media/overview.jpg").stat().st_size // 1024} KB')

# The iPhone Duo: the page as the phone shows it, with the 84 pt column at the right edge that holds its status bar (the
# time, drawn upright as the phone does) and a bezel with the hinge side square. Closed (466 x 678) and open (951 x 669).
DUO = [('duo-closed', 466, 678, 'Closed: the outer display, navigation at the side'), ('duo-open', 951, 669, 'Open and held wide: a recipe’s steps')]
def duo_frame(name, w, h):
    raw = Image.open(RAW / f'{name}.png').convert('RGBA'); screen = Image.new('RGBA', (p(w), p(h)), (242, 243, 245, 255))
    screen.alpha_composite(raw.crop((0, 0, p(w), p(h))))
    d = ImageDraw.Draw(screen); fg = (21, 24, 28)
    # The column, drawn lying down and turned upright: the time at the top, the battery at the bottom, and the Dynamic
    # Island (the camera is at the top of that edge) just below the time.
    col = Image.new('RGBA', (p(h), p(84)), (0, 0, 0, 0)); cd = ImageDraw.Draw(col)
    cd.text((p(h) - p(cx0), p(42)), '17:50', font=ImageFont.truetype(FONT + 'Inter-SemiBold.otf', p(16)), fill=fg, anchor='mm')
    bx = p(cx0 - 2)
    cd.rounded_rectangle([bx, p(36), bx + p(24), p(48)], radius=p(3.5), outline=fg, width=p(1)); cd.rounded_rectangle([bx + p(2), p(38), bx + p(19), p(46)], radius=p(2), fill=fg)
    cd.rounded_rectangle([p(h - cx0 - 170), p(30), p(h - cx0 - 60), p(54)], radius=p(12), fill=(0, 0, 0))
    screen.alpha_composite(col.rotate(90, expand=True), (p(w - 84), 0))
    d.rounded_rectangle([p((w - 134) / 2 - 42), p(h - 13), p((w + 134) / 2 - 42), p(h - 8)], radius=p(2.5), fill=fg)
    bez = 10; im = Image.new('RGBA', (p(w + 2 * bez), p(h + 2 * bez))); dd = ImageDraw.Draw(im)
    dd.rounded_rectangle([0, 0, im.width - 1, im.height - 1], radius=p(44), fill=(6, 6, 8))
    dd.rectangle([0, 0, p(bez + 8), im.height - 1], fill=(6, 6, 8))  # the hinge side, squared off
    mask = Image.new('L', screen.size, 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, screen.width - 1, screen.height - 1], radius=p(36), fill=255)
    ImageDraw.Draw(mask).rectangle([0, 0, p(8), screen.height - 1], fill=255)
    im.paste(screen, (p(bez), p(bez)), mask); return im
cx0 = 30
duos = [(duo_frame(n, w, h), cap) for n, w, h, cap in DUO]
k2 = 0.42; hh = round(duos[0][0].height * k2); pics = [(im.resize((round(im.width * hh / im.height), hh), Image.LANCZOS), cap) for im, cap in duos]
cols2 = [max(im.width, round(capf.getlength(cap)) + 40) for im, cap in pics]  # a column is as wide as its picture or its caption
gap2 = 110; CW2 = sum(cols2) + 3 * gap2; CH2 = 200 + hh + 150
c2 = Image.new('RGBA', (CW2, CH2)); g2 = ImageDraw.Draw(c2)
for y in range(CH2):
    c = round(240 - 16 * y / CH2); g2.line([(0, y), (CW2, y)], fill=(c, c + 1, c + 4, 255))
g2.text((CW2 // 2, 95), 'Destello on iPhone Duo', font=ImageFont.truetype(FONT + 'Inter-Bold.otf', 72), fill=(21, 24, 28), anchor='mm')
x = gap2
for (im, cap), cw in zip(pics, cols2):
    px0 = x + (cw - im.width) // 2
    sh = Image.new('RGBA', (im.width + 80, im.height + 80)); ImageDraw.Draw(sh).rounded_rectangle([40, 50, im.width + 40, im.height + 40], radius=50, fill=(0, 0, 0, 70))
    c2.alpha_composite(sh.filter(ImageFilter.GaussianBlur(26)), (px0 - 40, 200 - 40)); c2.alpha_composite(im, (px0, 200))
    g2.text((x + cw // 2, 200 + hh + 70), cap, font=capf, fill=(40, 44, 50), anchor='mm'); x += cw + gap2
c2.convert('RGB').resize((1800, round(CH2 * 1800 / CW2)), Image.LANCZOS).save(ROOT / 'media/duo.jpg', quality=84, optimize=True, progressive=True)
print(f'media/duo.jpg {(ROOT / "media/duo.jpg").stat().st_size // 1024} KB')
