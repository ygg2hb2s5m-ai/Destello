# Destello

**Step-by-step iPhone Camera settings for what you are shooting, made for your exact iPhone.**

[![Checks](https://github.com/ygg2hb2s5m-ai/Destello/actions/workflows/checks.yml/badge.svg)](https://github.com/ygg2hb2s5m-ai/Destello/actions/workflows/checks.yml)

**Try it in your browser: [ygg2hb2s5m-ai.github.io/Destello](https://ygg2hb2s5m-ai.github.io/Destello/)** (on an
iPhone, open it in Safari and add it to the Home Screen; it then works offline).

Destello is a guide to the iPhone Camera app: 92 step-by-step camera settings ("recipes") for a
subject and a light, such as a birthday indoors, the dog running, a sunset or the stars. Pick what
you are shooting and when, or search in everyday words, then tick off the recipe's numbered steps
as you set the Camera app.

![Nine screens of Destello on an iPhone 18 Pro: the question "Which iPhone do you have?"; the home screen with the search field and the choices "What are you shooting?" and "When?"; the "Made for my iPhone" recipes; the Night Street recipe with Save and Share; its numbered steps with checkboxes and "Why?"; Now with the sentence about the light; the editor for your own version; Settings with My iPhone, Text Size and Language; a recipe in Spanish](media/overview.jpg)

![Destello on an iPhone Duo: closed, the home screen on the outer display with Recipes, Saved and Settings in a column at the right edge; open and held wide, the Golden Portrait recipe's steps](media/duo.jpg)

## Highlights

- **Made for your iPhone.** Destello recognises your iPhone (or narrows it down to the few models
  with its screen) and every recipe adapts to it, from the iPhone 15 on: its lenses, its generation of Photographic Styles, ProRAW, macro, Cinematic and Action modes. Each
  model lists the 65 to 91 recipes it can make, and 20 recipes are built around one model's own
  hardware, such as the 8x telephoto, the iPhone 18 Pro's shutter and aperture, or the iPhone Duo's
  fold, which stands it up on its own and takes selfies with the back cameras.
- **Steps, not jargon.** Each step changes one thing, in the order you do it, with an optional
  "Why?" in plain words. Ticked steps are kept while you switch to the Camera app.
- **Search in everyday words, in 33 languages.** Slips of the finger are forgiven, words for taking
  a photo are skipped ("how to photograph the moon"), phrases written without spaces are read word
  by word, and spellings typed both ways match.
- **Now.** One sentence about the light where you are, from the time and your time zone, with no
  location permission. In season, the recipes for the time of year come first.
- **Yours to keep.** Save recipes, make your own version of any of them or start a new one, and
  share it as a link or as text.
- **For everyone.** Text Size works as on iPhone (with Larger Accessibility Sizes and Bold Text),
  with VoiceOver, Reduce Motion and Increase Contrast; the App Store app also follows Reduce
  Transparency, Button Shapes and On/Off Labels.
- **Private by design.** No account, no ads, no tracking, and no network needed.

## Supported iPhones

| Family | Models |
| --- | --- |
| iPhone 18 | 18 Pro, 18 Pro Max |
| iPhone Duo | the foldable (0.5x, 1x with 28 and 35 mm, 2x; no telephoto or ProRAW) |
| iPhone 17 | 17e, 17, Air, 17 Pro, 17 Pro Max |
| iPhone 16 | 16e, 16, 16 Plus, 16 Pro, 16 Pro Max |
| iPhone 15 | 15, 15 Plus, 15 Pro, 15 Pro Max |

The App Store app recognises these models itself. On the web, Destello recognises the iPhone Air and
the iPhone Duo by their screens, which no other iPhone shares; on any other iPhone it asks once,
listing only the models with that screen (Show all models lists every one), and a phone it cannot
tell (Display Zoom, Private Browsing on most iPhones, an iPad or a computer) is asked with the full list. Settings ›
My iPhone reads Automatic while it follows the phone; a model you choose yourself is always kept,
so you can plan for someone else's iPhone. Nothing it reads leaves the phone. For an older iPhone,
choose the iPhone 16e if it has one camera on the back, the iPhone 15 if it has two, or the iPhone
15 Pro if it has three. Each model's camera facts were checked against Apple's spec pages and
reviews for iOS 26 and 27 (October 2026); they are the `DEVICES` list in `src/data.js`.

### Where the settings come from

Every capability flag of the 17 profiles, and every notable feature a model lacks, has a source in
[docs/SOURCES.md](docs/SOURCES.md) (and, for the app's users, [sources.html](https://ygg2hb2s5m-ai.github.io/Destello/sources.html) beside the support page): Apple's tech
specs, iPhone User Guide and newsroom first, a named review where Apple's page is silent, with the words quoted. A test
keeps the list complete and both pages current.

## Languages

English and 32 translations: Arabic, Bengali, Chinese (Simplified and Traditional), Czech, Dutch,
French, German, Greek, Gujarati, Hebrew, Hindi, Hungarian, Indonesian, Italian, Japanese, Korean,
Malay, Marathi, Polish, Portuguese (Brazil), Romanian, Russian, Spanish, Swedish, Tamil, Telugu,
Thai, Turkish, Ukrainian, Urdu and Vietnamese. The app follows the phone's language, or the one
chosen in Settings.

## Get it

- **In the browser.** Open [ygg2hb2s5m-ai.github.io/Destello](https://ygg2hb2s5m-ai.github.io/Destello/) in
  Safari on the iPhone, tap **Share** (on iOS 26 and later, **⋯ › Share**) **› Add to Home Screen**, and open it from
  the Home Screen. In Safari the app shows the same steps on its first screen until you close them. It
  runs full screen and works offline after the first visit. The support page, the privacy policy and
  [where the settings come from](https://ygg2hb2s5m-ai.github.io/Destello/sources.html) live at the same
  address. Every push to `main` and every pull request is checked on GitHub: lint, build, HTML
  validation and the full test suite (`.github/workflows/checks.yml`). The address is served by GitHub
  Pages from this repository: once **Settings › Pages › Source: GitHub Actions** is on, every push to `main`
  publishes the app there (`.github/workflows/pages.yml`; **Actions › Deploy app › Run workflow** does it by hand).
- **From the App Store.** `ios/Destello.xcodeproj` wraps the same app in a WKWebView served from
  the app bundle: it recognises the iPhone model and uses the system share sheet and haptics.
  [APPSTORE.md](APPSTORE.md) is the step-by-step release guide, from Apple Developer enrolment to
  the listing in all 33 languages (`fastlane/`) and the privacy and support pages (`site/`); the
  **Upload to App Store** workflow builds and uploads it without a Mac (`.github/workflows/ios.yml`).

## Development

Requirements: Node.js 22; Playwright with Chromium for the tests; Python 3 with Pillow for the screenshot
tools; Xcode for the App Store app (or the iOS workflow on GitHub Actions). The app itself has no runtime dependencies.

```sh
npm install                       # dev tools only: esbuild, ESLint, html-validate, axe-core (Python 3 with Pillow for the screenshot tools)
npm run lint                      # ESLint
node tools/build.mjs              # src/ → dist/, with a size report
node tools/test.mjs [dir]         # every check (below); screenshots to dir
npx serve dist                    # preview locally
node tools/screens.mjs            # qa/screens/*.png, media/overview.jpg and media/duo.jpg
node tools/store-screens.mjs [locale …]   # App Store screenshots (en-US and es-ES unless named)
node tools/icons.mjs              # render tools/icon.svg into the app icons
```

`dist/index.html` is the installable app; `dist/app.html` is the same app as an HTML fragment for
the embedded preview, without the service worker.

### Project layout

| Path | Contents |
| --- | --- |
| `src/app.js` | The app: choices, search, recipes and their steps for each iPhone, Now, Saved, the editor, Settings |
| `src/data.js` | The recipes, the iPhone profiles and hardware identifiers, the choices (tags) |
| `src/i18n.js`, `src/lang/` | English text and the language machinery; the 32 translations |
| `src/index.html`, `src/style.css`, `src/sw.js` | The page, its styles, the offline service worker |
| `tools/` | Build, tests, the iteration tool, icons and screenshots |
| `ios/` | The App Store app (Swift, WKWebView) |
| `fastlane/` | The App Store listings in 33 languages and their screenshots |
| `site/` | The support page, the privacy policy and where the settings come from, published beside the app |
| `dist/` | The built app, committed so every version can be opened as it was |

[FRAMEWORK.md](FRAMEWORK.md) describes the plan, the data model and the quality gates.

### Tests

`node tools/test.mjs` runs everything an iteration must pass: a data lint (tags, styles, lenses),
every language pack, every recipe on every iPhone, search in all 33 languages (every recipe's own
name must find it), accessibility with axe, HTML validation, layout at every text size, and the App
Store package (listings, screenshots, icons, the iOS project).

### Iterations

```sh
node tools/iterate.mjs "Short summary" "What changed and why."
```

Lints, builds, runs every test and, if all pass, commits one iteration locally with the summary as
the subject (`Iteration N: …`, at most 72 characters) and the details as the body; `git push`
sends it to GitHub, which runs the checks and publishes the web app (the Deploy app workflow). The version stays 0.1 during development and changes only when the owner asks; there
is no changelog beyond `iterations.json` and the commit history.

## Contributing

Adding a phone, a recipe, a translation or search words is described in
[CONTRIBUTING.md](CONTRIBUTING.md), with the checks each change must pass. To report a security problem privately,
see [SECURITY.md](SECURITY.md).

## Status

Version 0.1, in development. The [privacy policy](site/privacy.html) and the
[support page](site/support.html) are the pages the app and its App Store listing link to. No
license has been chosen yet; until one is added, all rights are reserved.
