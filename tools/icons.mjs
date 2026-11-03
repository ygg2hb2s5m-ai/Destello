// Renders the app icon from tools/icon.svg into src/icon-180.png, icon-192.png and icon-512.png.
// Chromium rasterises the SVG at 1024 px (qa/icon-1024.png); Pillow then downsamples and quantises each size to keep the PNGs small.
// Usage: node tools/icons.mjs
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url).pathname;
const require = createRequire(execSync('npm root -g').toString().trim() + '/');
const { chromium } = require('playwright');
mkdirSync(root + 'qa', { recursive: true });
const svg = readFileSync(root + 'tools/icon.svg', 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
await page.setContent(`<!doctype html><html><head><style>html,body{margin:0}svg{display:block;width:1024px;height:1024px}</style></head><body>${svg}</body></html>`);
await page.screenshot({ path: root + 'qa/icon-1024.png' });
await browser.close();
execSync(`python3 - "${root}" <<'PY'
import sys
from pathlib import Path
from PIL import Image
root = Path(sys.argv[1]); img = Image.open(root / 'qa/icon-1024.png').convert('RGB')
for size in (180, 192, 512):
    out = img.resize((size, size), Image.LANCZOS).quantize(colors=64, method=Image.Quantize.MEDIANCUT)
    p = root / f'src/icon-{size}.png'; out.save(p, optimize=True); print(p.name, p.stat().st_size, 'bytes')
# The App Store app's icon set (1024 px, no transparency): light, dark (the same dark tile) and the
# tinted variant iOS colours itself (a grayscale image: the D in grey, the sun in white, on black).
ios = root / 'ios/Destello/Assets.xcassets/AppIcon.appiconset'; ios.mkdir(parents=True, exist_ok=True)
img.save(ios / 'icon.png', optimize=True); img.save(ios / 'icon-dark.png', optimize=True)
px = img.load(); tinted = Image.new('L', img.size, 0); tp = tinted.load()
for y in range(img.height):
    for x in range(img.width):
        r, g, b = px[x, y]
        tp[x, y] = 255 if r > 150 and g > 100 else 165 if b > 120 and r < 120 else 0  # sun, D, background
tinted.convert('RGB').save(ios / 'icon-tinted.png', optimize=True)
for n in ('icon.png', 'icon-dark.png', 'icon-tinted.png'): print(n, (ios / n).stat().st_size, 'bytes', Image.open(ios / n).mode)
PY`, { stdio: 'inherit' });
