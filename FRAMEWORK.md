# Destello — Development Framework

Destello (Spanish for a flash of light; the name was chosen for being unused by other apps) is a
minimalist iPhone app of camera "recipes": ready-made Camera app settings for a
place, time of day, weather and look (modern or retro), adapted to the exact
iPhone model (iPhone 15 and later).

This file is the plan we build against. Every iteration updates the
**Milestones** checkboxes.

---

## 1. Goals

| # | Goal | Measure of done |
|---|------|-----------------|
| G1 | Show camera settings as simple steps | A recipe opens as numbered steps, one change each, in the order you make them, for the chosen iPhone |
| G2 | Cover iPhone 15 and later | Device picker; every recipe adapts to the selected model's lenses and features |
| G3 | Categorize | Two questions, What (eleven everyday subjects) and When (Now and four kinds of light); the other tags count in search |
| G4 | Usable on iPhone | Installs to Home Screen, full-screen, works offline, respects safe areas |
| G5 | Simple for all ages | Plain words, clear text, few choices: anyone can follow a recipe without knowing photography |

Non-goals (for now): controlling the camera directly, cloud sync, accounts.

## 2. Platform decision

**Progressive Web App (PWA), plain HTML/CSS/JS, one app file plus one small file per language.**

- A native SwiftUI app needs Xcode on a Mac plus Apple signing. A PWA runs on
  iPhone today: open https://ygg2hb2s5m-ai.github.io/Destello/ in Safari → Share (iOS 26: ⋯ → Share) →
  *Add to Home Screen*. It then launches full-screen with its own icon and works offline. In Safari, a card on
  Recipes (until closed) and a line in Settings › About say how; every push to `main` publishes the site.
- One HTML file with inline CSS/JS (and English) = one request, easy to cache, easy to host
  (GitHub Pages, Netlify, any static host). Other languages are `lang/<code>.json` files, loaded by the page only
  when used; the service worker stores all of them at install, so any language works offline from the first visit
  (33 languages would not fit in one file).
- The data model and UI spec below are platform-neutral, so a later SwiftUI
  port can reuse them (see §9).
- **App Store (October 2026):** the same built page ships inside a native shell (`ios/`): a
  SwiftUI app with one WKWebView, the files served from the bundle through a `destello://app/`
  scheme handler (so `fetch` and `localStorage` work with no network), and a small bridge
  (`window.destello`, `webkit.messageHandlers.share|look|haptic`) for what a page cannot do:
  read the iPhone model, show the share sheet, give a tap per tick, keep the status bar in step.
  `node tools/build.mjs` refreshes `ios/Destello/Web/`; `APPSTORE.md` has the release steps.
  The shell turns with the phone every way (all four orientations, and no full-screen demand, so the Duo's inner
  display can share it with another app in Split View) and hands the page the window's safe areas, on every side. Built with
  the iOS 27.1 SDK (Xcode 27.1 or newer: the upload workflow's default computer, and it warns about an older one), it fills the
  iPhone Duo's inner display, which turns with the phone whatever an app asks; built with an older
  SDK it runs there in a smaller window. Its App Store screenshots include the Duo's inner display
  held wide (2853 × 2007).

## 3. Architecture

```
destello/
├── README.md, CONTRIBUTING.md, SECURITY.md  ← what it is, how to change it, how to report a security problem
├── FRAMEWORK.md        ← this plan
├── APPSTORE.md         ← the App Store release guide
├── iterations.json     ← one entry per iteration: number, summary, details
├── size.json           ← the last build's size report
├── src/
│   ├── index.html      ← markup shell (placeholders for CSS/JS)
│   ├── style.css       ← design tokens + components
│   ├── data.js         ← iPhone profiles and hardware identifiers, taxonomy, recipes and their search words (pure data)
│   ├── i18n.js         ← English text, the 33-language list, pack loader, t() / tr(), plural rules
│   ├── lang/<code>.json ← one pack per language: { name, plural, ui, recipes }
│   ├── tz.js           ← a point per time zone for Now: its main city, or in a wide zone where most people live and its edges
│   ├── icon-*.png      ← the app icons (rendered by tools/icons.mjs)
│   ├── app.js          ← state, the steps for each iPhone, search, rendering, storage
│   ├── sw.js           ← offline cache (service worker)
│   └── manifest.webmanifest
├── tools/
│   ├── build.mjs       ← bundle + minify → dist/ (and the App Store app's copy), prints the size report
│   ├── test.mjs        ← every check an iteration must pass (§8)
│   ├── iterate.mjs     ← lint, build, test, then commit one iteration
│   ├── i18n-check.mjs  ← checks one language pack; i18n-pending.json lists text waiting for translation
│   ├── screens.mjs, screens.py ← QA screenshots, media/overview.jpg and media/duo.jpg
│   ├── store-screens.mjs, store-screens.py ← the App Store screenshots
│   ├── icon.svg, icons.mjs ← the app icon (source), rendered to every size
│   └── tz.mjs          ← writes src/tz.js from the system's time-zone database
├── ios/                ← the App Store app (SwiftUI + WKWebView); Web/ holds the built app
├── fastlane/           ← App Store listings in 33 languages, and their screenshots
├── site/               ← the privacy policy and the support page
├── media/              ← images for the README
├── .github/            ← workflows (checks and the Pages deploy, App Store upload), issue and pull request templates
└── dist/               ← build output (deploy this folder), committed
    ├── index.html      ← installable PWA (full document)
    ├── app.html        ← same app as a fragment (for embedded preview)
    ├── sw.js, manifest.webmanifest, icon-*.png, lang/
```

Runtime flow: `data.js` → `app.js` builds state `{device, filters, tab, saved,
mine}` → `render()` redraws the list from state → events mutate state →
`render()`. No virtual DOM; the list is small (< 100 items), so a full
re-render via `innerHTML` is fast and keeps the code tiny.

`src/app.js`, section by section (each starts with a `// ---- name` line):

| Section | What it does |
| --- | --- |
| (top) | Storage, the toast, the shell bridge (`window.destello`), state `S`, sync of Saved |
| formatting | Numbers and names as the Camera app shows them (EV, ƒ, styles, modes), and the editor's fields |
| lenses + device adaptation | `adapt(r, d)`: a recipe's settings on this iPhone, and the notes that say what changed |
| how-to steps | `plan(r, s, d)`: the steps, one action each, and the Settings switches to set first |
| recipe sheet | `open(id)`: the recipe, its checklist and ticks, Save, Share, Make my version, Delete |
| which iPhone | `seen()`: what this iPhone is (the App Store app's identifier; on the web a screen only one model has: the Air, the Duo), otherwise the question with only the models of this screen (Show all models); Automatic, like Language; a model chosen by hand always wins; an Automatic model carried to an iPhone that rules it out (its identifier or its screen) is forgotten and the question asks again; another tab's choice is followed. Then from the phone's name or Settings › My iPhone |
| editor | Make my version and New recipe: only the fields that exist for the mode and the phone |
| "Now" | The light where you are, from the sun's height at this time and time zone |
| sheets | Pull down from the top to close |
| search | `fold()`, `typed()`, `scores()`: words in 33 languages, slips, compounds, words written without spaces |
| list, filters, tabs | `render()`: the choices, the list and its order, Saved, the count |
| static text, language, appearance | Text that is not rebuilt with the list; language and light or dark |
| Settings › Text Size | Apple's Dynamic Type sizes, Bold Text, and the large titles |
| (end) | Start-up: links to a recipe (`#id`, `#r=…`), the first visit, the language file, the offline cache |

Storage: `localStorage` (wrapped in try/catch) for selected device (`sr.dev`, with `sr.auto`: what it was
recognised from while it follows the iPhone, false once chosen by hand), saved recipes and user recipes. The app works fully if storage is blocked.

Language: every UI string has a key; English lives in `i18n.js` and every other language in
`src/lang/<code>.json` (`t(key, vars)`, `{x}` placeholders, plural forms separated by `|` in the order the
pack's `plural` names, picked with `Intl.PluralRules`). Built-in recipe text is translated per language
(`tr(recipe)`); user recipes stay as written. Settings › Language: **Automatic** (default) picks the first of
the phone's languages that has a pack (`navigator.languages`, re-read on `languagechange`); choosing a
language overrides it and is remembered. 33 languages: the display languages of the major platforms (English, French, German,
Hindi, Indonesian, Italian, Japanese, Korean, Portuguese (Brazil), Russian, Spanish, Simplified and
Traditional Chinese) plus the most-spoken languages iPhones support (Arabic, Bengali, Czech, Dutch, Greek,
Gujarati, Hebrew, Hungarian, Malay, Marathi, Polish, Romanian, Swedish, Tamil, Telugu, Thai, Turkish,
Ukrainian, Urdu, Vietnamese). Arabic, Hebrew and Urdu run right to left (`dir="rtl"`, logical CSS
properties, numbers isolated left to right); Urdu, set in Nastaliq on iPhone, gets taller lines, and a Hebrew
prefix (ל-iPhone) never ends a line apart from its word. `tools/i18n-check.mjs` checks each pack: every key and
recipe, placeholders, plural forms, and length limits for labels in chips, cells and the navigation bar.

## 4. Data model

### 4.1 Devices (capability profiles, verified October 2026 for iOS 27)

Every flag below, on every model, has a source in `docs/SOURCES.md` (written by `tools/sources.mjs` from
`tools/sources.json`; the test suite fails on a flag without one, an unverified entry or a stale document).

| Field | Meaning |
|---|---|
| `zoom` / `lab` / `main` | lens buttons (Pro multipliers; the Air and the Duo label 28/35 mm 1.1x/1.4x), 1x focal length (24 mm on Pro models, 26 mm on the others); 3x is 77 mm (15 Pro) |
| `raw` | ProRAW (Pro models) · `macro` Ultra Wide macro (16, 17, Duo and the Pro models) · `macro48` macro at 48 MP (16 Pro, 17, Duo and the 17 and 18 Pro models: a 48 MP Ultra Wide) |
| `cine` | Cinematic mode max format: 4K30 (15, 16, 17 and their Pro models), 4K60 (18 Pro, Duo); absent on the 16e, 17e and Air, which list only Cinematic video stabilization |
| `v120` / `slo4k` | 4K 120 fps video / 4K Slo-mo (16 Pro and later Pro models, Duo) · `dual` Dual Capture (17, Air, Duo, 17 Pro and 18 Pro models) |
| `cs` | Center Stage front camera (17, Air, Duo, 17 Pro and 18 Pro models) · `act` Action mode (all but the 16e and 17e) |
| `ap` | aperture stops (18 Pro) · `man` Pro controls: shutter 1/1600–1 s, white balance presets (18 Pro) · `tex` Texture (18 Pro, Duo) |
| `oldStyles` | earlier Photographic Styles (15 family, 16e, 17e) · `x35` no 28/35 mm options, so a crop (all but the Air, the Duo and the Pro models) · `mcam` their Settings say Main Camera, not Fusion Camera (15 Pro models) |
| `mp12` | lens buttons that save 12 MP (the 15 and 16 Ultra Wide, the 15 Pro telephoto, the 16 Pro 5x) · `ppl` Portrait mode with people only (16e) · `nomix` no Audio Mix (15 family) |
| `np` | Night mode in Portrait mode (the 15 Pro and 16 Pro models, as Apple lists; the 17 Pro and 18 Pro models lost it); elsewhere the app says it does not |
| `fold` | a foldable (Duo): it stands half-folded on its own, takes selfies with the back cameras framed on the outer display, and its Camera controls move with the way it is held, so the step that opens them names no corner |

Verified models (Oct 2026): iPhone 15, 15 Plus, 15 Pro, 15 Pro Max, 16e, 16, 16 Plus, 16 Pro,
16 Pro Max, 17e, 17, Air, 17 Pro, 17 Pro Max, 18 Pro, 18 Pro Max, and the foldable iPhone Duo (its 28/35 mm lenses,
Cinematic 4K 60 fps and identifier confirmed on Apple's pages after its release); adding a model is one line in `data.js`,
plus its hardware identifier in `MODELS` and its screen in `SCREENS`.

Recognition (`MODELS`, `SCREENS`, `OLDER`): the App Store app reads the hardware identifier and knows the model. A web
page knows only its screen (points, short x long @ scale; WebKit gives it in portrait, fixed for the page's life). Of the
17 models only the Air (420x912) and the Duo (466x678, its outer display, which WebKit reports in every pose; 669x951 inner) have a size of their own and are
named without asking; the other sizes are each shared by two to four models (and some by iPhone 12-14), so the question
lists only those. Display Zoom (320x693, 375x812 at 3x), Safari's fingerprinting sizes (Private Browsing: 414x896 for
every wider iPhone), page zoom (a ratio that is not a whole number), iPads and the desktop site (a Mac user agent) and
computers are not recognised: they get the full list, as before. Nothing read leaves the phone. Not used, because they
are identical on every iPhone, need a permission or break in Lockdown Mode and the claude.ai frame: the GPU name, AV1
decoding, safe-area insets, the user agent's iOS version, camera labels.

### 4.2 Recipe

Stored compactly (v0.3) and expanded at load:

```
[name, note, 'day city clear modern', { only settings that differ from DEF }, ...tips]
        ↓ decode: id = slug(name), tags split into the four groups, norm(settings)
{ id, name, note, time[], place[], weather[], look[],
  s: { mode, zoom, style:[name, tone, color, palette], ev, grid, …mode-specific }, tips[] }
```

`DEF` holds defaults; `FOR` says which modes each setting applies to. `norm()` is
shared by built-in recipes, the editor and stored user recipes, so they cannot drift.

**Device adaptation rules** (applied at render, never stored):

1. `mm` → nearest available lens on a log scale; show "closest on this phone"
   when it differs.
2. `fmt: raw48` on a non-Pro → HEIF Max 48 MP.
3. `macro` on a phone without Ultra Wide → hidden, tip explains why.
4. `ap` / `shutter` shown only when the device has `ap` / `man`.
5. Portrait + night → note that these models have no Night mode portraits.
6. `video: 4K120` without `v120` → 4K 60.
7. A tip about something some phones lack is written with its need flag (`['z8', 'tip']`, the flags of
   `NEED`) and is left out on a phone without it, in the sheet, the shared text and Make my version. A tip
   for the phones *without* a feature takes the opposite flag (`nocs`: the front camera before Center Stage,
   which has no rotate icon). The test fails a tip that names a control (Center Stage's rotate icon, Dual
   Capture's small window, 60 fps, 8x, ProRAW, Smart Take…) on a phone that lacks it.

### 4.3 Taxonomy (modelled on Lightroom/VSCO preset categories and Samsung/Pixel scene lists)

- **Subject**: Landscape · People · Street · Architecture · Sky · Action · Detail · Events · Interiors · Kids · Pets · Food · Product (eleven are the What choices, the most common first: People, Kids, Pets, Food, Landscape, Sky, Events, Action, Detail, Street, Architecture; Interiors and Product are found by search)
- **Time**: Day · Sunrise & sunset · Dusk & dawn · Night
- **Place**: City · Coast · Indoor · Mountain · Forest · Snowfield · Desert
- **Light**: Soft · Low light · Hard sun · Backlight · Artificial · Neon
- **Weather**: Clear · Cloudy · Rain · Fog · Snow
- **Type**: Photo · Video (derived from the mode)
- **Look**: Modern · Retro

Only Subject and Time are choices on Home (What and When); the other groups count in search. Every tag has at
least 3 recipes (enforced by the data lint).

Filters: one choice per group (a new chip replaces the old one; tap again to clear), AND across groups. "Now" picks the time group
automatically from the sun's elevation (from the time zone and the clock, never asking for the location):
above 6° day · −4° to 6° golden · −6° to −4° blue · below −6° night.

## 5. UI spec (simple for all ages)

Written for someone who knows no photography words: plain language, one action per step, every
choice visible, text that grows with the iPhone's Text Size.

- **Header**: the large title and one line, "Step-by-step camera settings for your *iPhone 17 Pro*";
  the phone name is a button that opens **Which iPhone do you have?**
- **First visit**: a recognised iPhone (the App Store app; the Air or the Duo on the web) is named with no question.
  Otherwise that question opens by itself with one large button per model this screen could be (all of them when
  the screen says nothing), none preselected, then **Show all models**, then the hints (Settings › General › About ›
  Model Name; which to choose when yours is not listed, only where the three models it names are listed). Closing it without an answer uses iPhone 17 Pro (or 17 Pro
  Max, or the first model listed) for that visit and asks again next time.
- **Recipes** (home): search (placeholder suggests words), then two questions as wrapping buttons,
  so nothing hides off-screen: **What are you shooting?** (on phones with at least three of them, first **Made
  for my iPhone**: the recipes built around that model's own hardware; then eleven everyday subjects) and **When?**
  (Now, Daytime, Sunrise & sunset, Dusk & dawn, Night). Now reads the sun's position for the time zone (its main
  city, or in a wide zone where most people live and its edges; never asking for location) and says one sentence:
  "It's sunset light until about 7:56 PM."
  Place, light, weather, type and look are not choices any more; search still finds them.
  Choices that would give no results are muted; best matches come first; a count and **Clear**.
  The last action wins: typing searches every recipe (it clears the choices); a choice clears the search.
  After a choice the count scrolls into view above the navigation bar. Recipes a phone cannot make at
  all (their `need` flags, or macro, Dual Capture, a Center Stage selfie, or a Portrait recipe for pets or things on
  the iPhone 16e, whose Portrait mode works with people only) are left out of its list.
  While a search is typed, the two questions step aside so the results sit right under the field.
  Between visits the app remembers the phone, the Settings, Saved and your own recipes; each visit starts on
  Recipes with nothing chosen. A reload (Safari reloads a tab after a trip to the Camera app) keeps the choices,
  Now, and the open recipe with its ticked steps; the installed app also reopens that recipe within three hours
  when iOS has closed it meanwhile.
- **Recipe card**: name and one sentence, a star when saved, a small tag for modes other than
  Photo and for your own recipes. No settings codes.
- **Recipe sheet** (pull down to close): name, sentence, **Save** and **Share** at the top; notes for
  the chosen phone; **Before you start** (folded) for switches in the Settings app; then **How to set it**:
  numbered tick-off steps that say only what to change from the Camera app's normal state, one action
  each, each with an optional **Why?** sentence; a last step puts a Photographic Style back to Standard.
  Switches that are on by default (Prioritize Faster Shooting, Lens Correction, Wind Noise Reduction)
  never appear. Phone notes say what to do, never what to research. What makes a recipe what it is, is a step, not a
  tip: the Duo's back-camera selfie starts "Open your iPhone Duo and turn it around…", and its selfies start with the
  phone closed (one action, the camera explained under Why?).
  Then tips, and **Make my version** (or Edit / Delete with Undo for your own). `#recipe-id` links open it.
- **Saved** lists your saved recipes and your own ones first. **New recipe** (at the top) opens the editor on a blank
  photo recipe named “My recipe” (numbered when one exists); each of your own cards carries **Edit**, which opens the
  editor directly and, on Save, updates the card in place without opening the recipe.
- **Editor** ("My version", closes only from its header): name, note, the main settings (mode, lens —
  only this phone's —, style, exposure, timer, flash, Night mode, and the mode's own format or depth),
  tips, and everything else folded under **More settings**. Tags come from the recipe it copies.
- **Saved**: your own recipes, then the starred ones; no search or filters.
- **Sharing**: a built-in recipe shares as `#recipe-id`; your own as `#r=…`, a link that carries the
  recipe, so opening it adds it to Saved (installed app; the preview has no Share).
- **Navigation**: one floating Liquid Glass capsule (Recipes · Saved · Settings), inset from the edges and centred
  between the safe areas; the chosen entry sits on a soft inner capsule. On the iPhone Duo it is a column at the right
  edge, in the side column below the status bar, as in the Duo's own apps: on the outer display, and on the inner display
  held wide or shared with another app; open and tall, it is at the bottom; its labels are measured as text (bold, like
  the current one, so their size holds from tab to tab), never cut and never under 10 px, the letters drawn a little
  closer if they must (Greek). **Settings**: My iPhone (**Automatic · iPhone Air** while it follows a recognised iPhone; a model chosen by hand
  instead, with "Steps are for iPhone 15, not this iPhone." when this iPhone cannot be it), **Text Size**, Language
  (Automatic, then 33 languages by their own names), Appearance (System · Light · Dark), About (sources, version).
- **Text Size** works like the iPhone's: a sample line, a slider between a small and a large A with Apple's
  seven sizes (xSmall … xxxLarge; the readout shows the size against Apple's standard, 80–135 %), **Larger
  Accessibility Sizes** adding Apple's five (AX1–AX5, up to 310 %), and **Bold Text** (every weight one step
  heavier). Each text style (Large Title, Title 1–3, Headline, Body, Callout, Subheadline, Footnote, Captions)
  takes Apple's Dynamic Type point size for the chosen size. Until a size is chosen, Destello follows the
  iPhone's own Text Size but never goes below xLarge (Body 19 pt), one size above Apple's standard. While the
  slider moves only its readout changes; the size applies when the finger lifts, and a drag that starts at an
  accessibility size keeps the twelve-step scale. Large titles keep Apple's Large Title size and shrink only
  to keep a long word whole; side padding stays fixed, as iOS margins do, so the text gets the room; the
  search hint shortens to one word ("Search"), ending in "…" only where even that does not fit. At the
  accessibility sizes switches move under their labels, tags under card titles, list numbers start the line,
  and the navigation labels stop at 14 pt (as iOS tab bars do), so no screen ever scrolls sideways. A word
  longer than a whole line (only at the largest sizes on the smallest phones) is hyphenated by Safari.
  **Toast**: a glass capsule above the bar, for confirmations and Undo. A message without a button stays 4 to 7 s by
  its length; one with a button waits for the next tap. At the accessibility sizes it reads at 28 px at most, and a
  long message takes the whole width with its button under it, so the button is always on screen. A dimmed choice says
  which choice has nothing ("None of the recipes made for your iPhone fits this choice."). With Reduce Transparency the
  glass turns solid; with Increase Contrast its edge strengthens.
- Visual: system fonts (SF Pro / SF Pro Rounded on iPhone); light and dark, chosen by the phone or in
  the app; one blue accent for things you can tap.
- Access: Apple's text styles and sizes (see Text Size), tab labels capped at 14 pt; 44 pt touch areas;
  AA contrast in both themes; `prefers-reduced-motion` honoured.

## 6. Milestones

- [x] **M0** Framework (this file)
- [x] **M1** v0.1 MVP — data, device picker, filters, cards, detail sheet
- [x] **M2** Tooling — build (bundle + minify + size report), Playwright test
- [x] **M3** v0.2 — Saved, Now, Mine (editor), PWA (manifest, SW, icons)
- [x] **M4** v0.3 — size pass: compact data, dedupe CSS/JS, measure
- [x] **M5** QA at iPhone sizes, light/dark, publish, package
- [ ] **M6** Verify on a real iPhone in Safari + Home Screen mode (the container only has Chromium, not WebKit): that
  `screen.width` × `screen.height` @ `devicePixelRatio` reads as in `SCREENS` on each model, in Safari, a Home Screen web
  app and the claude.ai preview (Safari and the Claude app), on the Duo closed and open; Private Browsing and Display
  Zoom get the full list
- [x] **M7** Share a recipe as a link (your own recipes travel inside the link) without accounts
- [x] **M8** Confirm the iPhone Duo's 28/35 mm, Cinematic 4K 60 fps and identifier on Apple's own pages (done 28 Oct
  2026: its User Guide for iOS 27.1 and spec pages)
- [ ] **M10** Recheck Camera app wording on each iOS release
- [x] **M11** Audit every model's profile and steps against Apple's pages (done 29 Oct 2026: two verified rounds over
  the 17 models and the Camera app wording on iOS 26 and 27; the profiles held, six tips and steps were put right,
  and the Palette tab and the name Depth Control were checked and left as they are)
- [x] **M12** Apple's submission requirements, read December 2026: the iOS 27 SDK and iOS 15 target from April 2027,
  the iPhone Duo checklist and the Accessibility Nutrition Labels (APPSTORE.md; the tests guard the target, the Swift
  shell's APIs and the accessibility page)
- [ ] **M9** (later) SwiftUI port (§9)

## 7. Size

Size is no longer a design constraint: clarity and ease of use come first. The whole app may
use up to 100 MB (`node tools/build.mjs` reports the total and fails above that). Today it is
about 2.6 MB: one app file plus one file per language, all stored for offline use at install.

## 8. Quality gates (every iteration, enforced by `tools/iterate.mjs`)

- `eslint .` clean
- `node tools/build.mjs` under the 100 MB limit
- `node tools/test.mjs`:
  - data lint (tags, styles, ranges, lenses; every tag ≥ 3 recipes); every language pack complete
    and within its label limits (strings listed in `tools/i18n-pending.json` wait for translation)
  - App Store package: a listing per language within Apple's limits, with the app's privacy and help
    addresses; the property lists, the privacy manifest against the Swift code, the Xcode project, the bundled
    web app, the icon and the screenshots; then the placeholders still to fill in (a reminder, not a failure)
  - every recipe's sheet reads cleanly, with steps, on all 17 phones; no tip names a control the phone lacks
  - the web app's address: the Deploy app workflow publishes on every push once Pages is on, at the address spelled
    as the repository is named; in Safari on an iPhone, the Add to Home Screen card (after the phone question, until
    closed, never on the Home Screen) and its line in Settings › About
  - messages at the largest text size keep their button on screen (German, Hungarian, Tamil; the Duo too); the Duo's
    column cuts no label in eleven languages at two sizes, whichever tab is current; a dimmed choice's message
  - recognising the iPhone: the screen table (every model has its screen, only the Air and the Duo one of their own,
    no Display Zoom or fingerprinting size), each screen's short list, the full list where nothing is known, Show
    all models, Automatic and a choice by hand, a choice kept when recognition lapses, an Automatic model forgotten on
    an iPhone that rules it out (identifier or screen), the App Store app following a new iPhone, two tabs, the Duo's
    column following the iPhone in hand, blocked storage, German, the largest text, axe
  - features: the two questions, search (word starts, names first, everyday words, slips forgiven), best match, the phone question
    (first visit, header, Settings), steps that say only what changes, Before you start, Why?, Save,
    Saved without filters, the short editor, Undo, Now (time zone, clock, the edges of wide zones), links, Share
    (own recipes as a link that adds itself; hostile and broken links), offline in any language,
    version, claude.ai sync (stand-in), manifest
  - axe accessibility: list, Settings, recipe, editor, phone list, Saved with your own recipe and a search that
    comes close, in light and dark
  - HTML validation of the built file and the live page in four states
  - layout at 375–440 pt in light and dark: no horizontal scroll
  - Text Size: the slider, Larger Accessibility Sizes, Bold Text, memory, following a larger iPhone size;
    all twelve sizes at 375 pt with the list, a recipe, the editor, Settings and the phone list: nothing
    scrolls sideways and the navigation bar stays tappable
  - every language at 375 pt: navigation labels fit, choices wrap on screen, sheets and the editor
    render without missing strings; the language switch, its memory, Automatic, right-to-left
- Not covered here (Chromium only): Safari/WebKit behaviour on a real iPhone (M6)

## 9. Future native port (SwiftUI)

`data.js` → `Recipes.json` (same schema). Views map 1:1: `RecipeList`,
`FilterRail`, `RecipeCard(indicators)`, `RecipeSheet`, `Editor`. Storage →
`@AppStorage` / SwiftData. A later version could deep-link to the Camera app,
but it cannot set Camera app settings programmatically; a custom AVFoundation
camera could apply recipes directly.

## 10. Version

- The app is in development at **version 0.1**, shown in Settings › About. It changes only when
  the owner asks; there are no release notes or changelog during development.
- **Iteration** = one change that builds, passes every test (data lint + browser checks on all
  17 phones and every language), and is committed locally:
  `node tools/iterate.mjs "Short summary" "Details"` (the subject at most 72 characters, the details as the body).
- `git push` sends an iteration to GitHub, which checks every push to `main` (the Checks workflow); publishing
  to GitHub Pages is started by hand (Deploy app).
