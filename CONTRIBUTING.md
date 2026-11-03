# Contributing to Destello

Destello is small, but every change passes the same checks: they keep the steps true on every
iPhone, in every language, at every text size. This guide shows how to make a change that passes
them.

## Ground rules

- **True on the phone it is for.** Every camera fact (a lens, a mode, a setting's name, a menu path)
  needs a source: Apple's spec pages or iPhone User Guide, or a reputable hands-on review. Name it
  in the commit's details. Where a fact cannot be confirmed, give advice that is right on every
  phone (a crop rather than a lens the phone may not have) and say so in the code's comment.
- **Plain words.** One action per step, in the order it is done, with the Camera app's own names.
  No jargon in anything people read; "Why?" explains in one sentence.
- **Every language.** A change to English text comes with its 32 translations, or waits in
  `tools/i18n-pending.json` until they are done (the app shows English meanwhile).
- **Accessible.** Touch targets of 44 pt, labels for VoiceOver, text that grows with Text Size,
  and nothing told by colour alone.
- **Private.** No network requests, analytics or runtime dependencies.
- **Version.** It stays 0.1 until the owner changes it; there is no changelog file.

## Setting up

```sh
npm install
```

The tests use Playwright with Chromium, found through the global npm root
(`npm install -g playwright` and `npx playwright install chromium` on a new machine). For the
screenshots, Arabic, Hebrew, Thai and the Indian languages need their Noto fonts.

## Making a change

1. Edit `src/` (and `tools/`, `ios/`, `site/` or `fastlane/` as needed), never `dist/`: it is built.
2. Run `node tools/test.mjs` while you work. It takes a few minutes and lists every failed check
   with a ✗ at the end.
3. Record the change as one iteration:

   ```sh
   node tools/iterate.mjs "Short summary" "What changed and why, in plain sentences."
   ```

   It lints, builds and runs every test, and commits only if all pass.
4. `git push`. GitHub checks every push to `main` and every pull request: lint, build, HTML validation and the
   full test suite.

### Commit messages

The iteration tool writes them: the subject is `Iteration N: <summary>`, at most 72 characters, and
the details become the body, wrapped at 72 columns. Write the summary as what changed for the
person using the app ("Own recipes keep the 3x and 5x lenses"), and the details as what, why and how
it was checked.

## Common changes

### An iPhone

1. Add its line to `DEVICES` in `src/data.js`. The fields are documented above the list: the lens
   buttons (`zoom`), the 1x focal length (`main`), and flags for what it has (`raw`, `macro`,
   `cine`, `act`, `np`, `fold` …) or how it differs (`x35`, `oldStyles`, `mp12`, `ppl`, `nomix`); the full
   list is the comment above `DEVICES`. Give every flag, and every notable feature the model lacks, a source in
   `tools/sources.json` (Apple's page and its words), then `node tools/sources.mjs` rewrites `docs/SOURCES.md`;
   the tests fail on a flag without one.
2. Add its hardware identifier (`utsname.machine`, such as `iPhone17,1`) to `MODELS`, checked
   against AppleDB or DeviceKit, so the App Store app recognises it.
3. Add its screen (points, short side x long side @ scale, such as `402x874@3`) to `SCREENS`: a size
   of its own makes the web app recognise it too (add it to the test that names the models with a
   screen of their own), and an existing size gains it in that size's short list. A test checks that
   every model has its screen.
4. Name it in `site/support.html` and in the listings' model list (`fastlane/metadata/*/description.txt`);
   tests check both.

The tests then open every recipe on it and check its steps.

### A recipe

1. Add an entry to `RAW` in `src/data.js`:
   `[name, note, 'tags…', { settings that differ from DEF, need: 'z8 raw' }, ...tips]`.
   `need` lists the hardware a phone must have to list it (see `NEED`).
   A tip about something some phones lack takes the same kind of flag (`['z8', 'Rest the phone on a wall…']`)
   and is left out on those phones; give general advice a tip of its own, so it shows on every phone.
2. Translate it in every `src/lang/*.json`: `"id": [name, note, [tips], "search words"]`, where the
   optional fourth entry holds words people type for it that its name and note lack. The English
   ones go in `WORDS`.
3. The data lint catches unknown tags, styles and lenses, and a test checks that its own name finds
   it among the first three results in every language.

### Text

English is in `EN` in `src/i18n.js`; each language's text is the `ui` object of its pack, with the
keys in the same order. `node tools/i18n-check.mjs src/lang/<code>.json <code>` checks a pack:
every key present, the same placeholders (`{dev}`, `{n}` …), one plural form per category of that
language (each with `{n}`), and the length limits of short labels. In right-to-left languages,
numbers with their units are kept in order automatically; add no direction marks by hand.

### Search words

Each choice's everyday words are its `kw.<tag>` list, in `src/i18n.js` and in every pack (`kw.indoor`
for Indoor, `kw.coast` for Coast …). `kw.skip` holds the words for taking a photo that search leaves
out when something else is typed ("photo", "how", fotografieren, 写真). Add words people really type;
leave out general ones that would let one recipe win ordinary searches.

## Reporting a problem

Open an issue with one of the templates: a wrong step, a translation, or an idea for a recipe. Name
the iPhone model, the language, the recipe and the step. Security problems are reported privately, as
[SECURITY.md](SECURITY.md) describes, not in an issue.
