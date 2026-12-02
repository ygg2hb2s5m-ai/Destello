# Destello on the App Store

Everything the App Store needs is in this repository. This page is the order to do things in, checked against
Apple's own pages in October 2026. Where a step happens on Apple's site, the path is given.

## What is in the box

| Folder | What it is |
| --- | --- |
| `ios/Destello.xcodeproj` | The Xcode project: an iPhone app (iOS 26 and later) that shows the same app as the web version, from its own bundle, with no network. |
| `ios/Destello/` | Five short Swift files, `Info.plist`, the privacy manifest, the icon set and `Web/` (the built app; `node tools/build.mjs` refreshes it). |
| `fastlane/metadata/` | The App Store text in all 33 languages: name, subtitle, description, keywords, promotional text, URLs; plus category, copyright and the notes for App Review. |
| `fastlane/screenshots/` | App Store screenshots in English and Spanish at the required size (1206 × 2622), the large one (1320 × 2868) and the iPhone Duo's (2853 × 2007), made by `node tools/store-screens.mjs` (which makes them in any of the 33 store languages on request). |
| `site/privacy.html`, `site/support.html`, `site/sources.html` | The privacy policy and support page the App Store asks for, and the page that traces every setting to Apple's pages (the support page links to it). They are published with the app at `https://ygg2hb2s5m-ai.github.io/Destello/` (step 0). |
| `.github/workflows/ios.yml` | Builds and uploads the app from GitHub without a Mac (started by hand). |

`node tools/test.mjs` checks this package too, no Mac needed: the property lists parse, the privacy manifest covers
what the Swift code uses, the Xcode project is whole and set to version 0.1 for iPhone on iOS 26, the bundled web app
is the current build, the icon and screenshots have the sizes App Store Connect takes and no transparency, and every
listing is within Apple's limits and gives the app's own privacy and help addresses. It ends by naming the
placeholders of step 1 that are still to be filled in.

The native shell (`ios/Destello/`) adds what a web page cannot do by itself: it recognises the iPhone model so the
first question is skipped, opens the system share sheet with a recipe as text, gives a light tap when a step is
ticked, follows the iPhone's Bold Text, Reduce Transparency, Button Shapes and On/Off Labels (Text Size the page reads by itself), and keeps the status bar in step with Appearance. Saved recipes stay on the
phone. Nothing is ever loaded from the internet, which is what App Review wants to see from an app built with web
technology (Guidelines 2.5.2 and 4.2).

## Before you start

1. **An Apple Developer Program membership** (99 US$ a year): https://developer.apple.com/programs/enroll/ . Enrol as an
   **individual** with your Apple Account, under your exact legal name (it becomes the seller name on the App Store),
   paying with your own card; the identity check with a photo ID can take days, sometimes weeks, so start early.
   Nothing can be uploaded without it. After enrolling, open https://appstoreconnect.apple.com once and accept the
   agreements under Business (the Account Holder must do this before an app record can be created). A free app needs
   no Paid Apps Agreement, tax forms or bank details.
2. **A Mac with Xcode 27.1 or later** is the simplest way to build (Apple requires Xcode 26 or newer for uploads since
   April 2026 and the iOS 27 SDK from April 2027, and only the iOS 27.1 SDK in Xcode 27.1 lets the app fill the iPhone
   Duo's inner display; built with an older one, it runs there in a smaller window). **Without a Mac**, the GitHub workflow in this repository builds and uploads the app
   on GitHub's macOS computers (step 5B).
3. **Two web pages**: the privacy policy and the support page must be reachable by Apple's reviewers (Guideline 2.1
   rejects placeholder or dead links). The pages are published with the app at `https://ygg2hb2s5m-ai.github.io/Destello/`: make the
   repository **public** (Settings › General › Danger Zone › Change visibility; a private repository needs a paid plan
   for Pages), turn on **Settings › Pages › Source: GitHub Actions**, then run **Actions › Deploy app › Run workflow**,
   which builds the app and copies the three files from `site/` beside it. The addresses are then
   `https://ygg2hb2s5m-ai.github.io/Destello/privacy.html`, `…/support.html` and `…/sources.html`, which is what the app, the
   listings (`fastlane/metadata/*/privacy_url.txt`, `support_url.txt`) and the issue template already link to. If you host them
   elsewhere, change that address in `src/index.html` (the three links in Settings › About), in every
   `fastlane/metadata/*/privacy_url.txt` and `support_url.txt` and in `.github/ISSUE_TEMPLATE/config.yml`, and rebuild; the
   test suite checks that they agree.

## Step 1 – Replace the placeholders

| Where | Placeholder | Replace with |
| --- | --- | --- |
| `fastlane/metadata/copyright.txt` | `COPYRIGHT_HOLDER` | Your name, as it should appear under “Copyright”. |
| `site/privacy.html`, `site/support.html` | `CONTACT_EMAIL` (twice each) | An address you read: it is the pages' only way of contact, and App Review checks that the support page offers a working one. |
| `fastlane/metadata/review_information/` | the empty contact files | Your first name, last name, phone number in international format (`+34 …`) and e-mail (App Review may call). |
| `ios/Destello.xcodeproj/project.pbxproj` | `io.github.ygg2hb2s5m-ai.destello` | Keep it, or choose your own bundle identifier (reverse-domain style, unique on the App Store, cannot change after the first upload). |
| `fastlane/Appfile` | `io.github.ygg2hb2s5m-ai.destello` | The same bundle identifier as in `project.pbxproj`, for `fastlane deliver` (step 6); change the two together. |

## Step 2 – Create the app record (App Store Connect, in the browser)

1. https://developer.apple.com/account/resources/identifiers/list → **+** → App IDs → App → Description `Destello`,
   Bundle ID **Explicit** = the identifier above, no capabilities → Register.
2. https://appstoreconnect.apple.com → My Apps → **+** → New App: Platform iOS, Name **Destello**, Primary language
   English (U.S.), Bundle ID the one you registered, SKU `destello`, Full access.
   App names are unique per language across the App Store, and this dialog is the only reliable check: if
   “Destello” is taken, it says so here. Then pick a name such as “Destello Camera Recipes” (30 characters at most)
   and change `name.txt` in every `fastlane/metadata/*/` folder to match.
3. This record cannot be created by a tool or an API; everything after it can.
4. App Store Connect also asks every account once for its **EU Digital Services Act trader status** (Business ›
   Agreements › Compliance, or when you first submit). For a free app with no ads, no purchases and no company
   behind it, choose **This is not a trader account**; nothing more is needed. If you ever sell, show ads or publish
   as a business, choose trader and give the contact details Apple then publishes on EU product pages.

## Step 3 – Version and build number

The app reports version **0.1** (`MARKETING_VERSION`) and build **1** (`CURRENT_PROJECT_VERSION`) in
`project.pbxproj`. Two Apple rules to know:

- Every upload needs a build number higher than the previous upload of the same version. The GitHub workflow uses
  its run number; Xcode's Distribute step offers to manage it for you (“Manage Version and Build Number”).
- App Store Connect names the first version **1.0** when the app record is created. Change it to **0.1** on the
  version page (the version number field at the top) before you attach the build: a build can only be added to the
  App Store version with the same number.
- A later App Store **release** must carry a higher version number (0.1.1, 0.2 …) and a “What's New” text; Apple
  requires both for every version after the first. So “version fixed at 0.1” holds for the first release only.

## Step 4 – Screenshots and the icon

- `node tools/build.mjs && node tools/store-screens.mjs` writes `fastlane/screenshots/en-US/` and `es-ES/`: six
  screens each at **1206 × 2622** (the size App Store Connect requires, “iPhone with Dynamic Island (medium
  display)”), at 1320 × 2868 (the large display; Apple's table marks a large-display set, this one or the older Face ID 1284 × 2778,
  as required when the other is missing, so keep both sets) and
  at 2853 × 2007 for the iPhone Duo (its inner display held wide, with the navigation at the side; optional until
  Apple requires it, see “Later releases”).
  Other languages show the English screenshots unless they have their own: `node tools/store-screens.mjs fr-FR ja`
  makes them for the store languages named (the folder names in `fastlane/metadata/`). The status bar is drawn by
  `tools/store-screens.py` with Python 3 and Pillow (`pip3 install pillow`), in the Inter font on Linux
  (`fonts-inter`) or the Mac's own; without them the tool stops before touching the screenshots. A Mac has fonts for
  every script; on Linux, Arabic, Hebrew, Thai and the Indian languages need their Noto fonts installed first.
  Real screenshots from your iPhone 17 Pro or the Simulator are better still, because the fonts here are a stand-in
  for San Francisco. In the Simulator, `xcrun simctl status_bar booted override --time 9:41 --batteryLevel 100
  --cellularBars 4 --wifiBars 3` gives the usual status bar.
- The app recognises these models by their hardware identifiers (`MODELS` in `src/data.js`): iPhone 15, 15 Plus,
  15 Pro, 15 Pro Max, 16e, 16, 16 Plus, 16 Pro, 16 Pro Max, 17e, 17, Air, 17 Pro, 17 Pro Max, 18 Pro, both 18 Pro Max
  variants and the iPhone Duo (iPhone19,4, as AppleDB and The Apple Wiki give it; if a Duo reports another identifier,
  its screen size still names it). The recognised model shows as Automatic in Settings › My iPhone, follows the
  phone to a new iPhone (a backup restored), and gives way to any model chosen by hand; an iPhone 14 or earlier is
  asked, with the three models the “Not in the list?” hint names. A newer iPhone the app does not list yet is
  recognised or narrowed by its screen, as on the web, or else asked with every model. On a Mac, `xcrun simctl list devicetypes` shows
  the identifiers Xcode knows, should a new model need adding.
- The icon set is already in the project (`ios/Destello/Assets.xcassets/AppIcon.appiconset`: light, dark and tinted,
  1024 px, no transparency). App Store Connect takes the 1024 px icon from the uploaded build; nothing to upload.
  iOS 26 and 27 give it the glass edge automatically.

## Step 5A – Build and upload with Xcode (on a Mac)

1. `node tools/build.mjs` (refreshes `ios/Destello/Web/`), then open `ios/Destello.xcodeproj`.
2. Select the Destello target › Signing & Capabilities › tick **Automatically manage signing** and choose your
   **Team**.
3. Run it once on your iPhone or in the Simulator (Product › Run) and check: the phone model is already chosen, a
   recipe opens, Share opens the share sheet, a ticked step taps, Settings › About › Privacy Policy opens Safari.
4. Product › **Archive** (destination “Any iOS Device”). In the Organizer: **Distribute App › App Store Connect ›
   Upload**, keep the defaults (upload symbols, manage version and build number) → Upload. Optional: Control-click
   the archive › **Generate Privacy Report** to see that it lists no collected data.
5. If you save the project from **Xcode 27**, it may rewrite `objectVersion` in `project.pbxproj` to 110, a format
   Xcode 26 cannot open. The GitHub workflow builds with Xcode 27.1 unless you pick its `macos-26` computer (Xcode
   26), so before pushing for that one check `grep objectVersion ios/Destello.xcodeproj/project.pbxproj` (77 or 100
   are fine).

## Step 5B – Build and upload from GitHub (no Mac)

1. App Store Connect › Users and Access › **Integrations › App Store Connect API** › Team Keys › **Generate API
   Key**: name `GitHub`, access **Admin** (so the build computer can create the distribution certificate itself).
   Download the `.p8` file (possible only once) and note the **Key ID** and the **Issuer ID** at the top of the page.
2. Your **Team ID**: https://developer.apple.com/account → Membership details.
3. GitHub › the repository › Settings › Secrets and variables › Actions › **New repository secret**, four times:
   `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY` (paste the whole text of the `.p8` file), `APPLE_TEAM_ID`.
4. Actions › **Upload to App Store** › **Run workflow**. Leave the computer at `xcode-27` (macOS 27 with Xcode 27.1,
   whose iOS 27.1 SDK lets the app fill the iPhone Duo's inner display; generally available on GitHub since
   15 October 2026) or choose `macos-26` (Xcode 26.6) if that one is unavailable. The computer builds the app, signs it
   with a distribution certificate that Apple keeps for your team (nothing is stored on GitHub) and uploads it; about ten minutes
   later the build appears in App Store Connect › TestFlight (Apple's processing takes a few more minutes). The
   first run also registers the App ID if step 2.1 was skipped. macOS minutes count ten-fold against a
   private repository's free 2,000 minutes a month; one run uses roughly 100 of them.
5. If the run's summary warns that its Xcode is older than 27.1 (the `macos-26` computer), the build works
   everywhere but fills only part of the iPhone Duo's inner display: run it again on `xcode-27`.

## Step 6 – Fill in the App Store page

In App Store Connect › Destello › the version under **iOS App** (Prepare for Submission; set its number to 0.1
first, as in step 3):

| Section | What to enter | Source |
| --- | --- | --- |
| Previews and Screenshots › iPhone with Dynamic Island (medium display) | the six 1206 × 2622 images, the 1320 × 2868 ones under the large display (Apple wants a large-display set too) and the 2853 × 2007 ones under iPhone Duo (optional until April 2027) | `fastlane/screenshots/en-US` |
| Promotional Text, Description, Keywords, Support URL, Marketing URL (leave empty) | copy the text | `fastlane/metadata/en-US/*.txt` |
| Localizations (menu at the top right of the version page) | add each language and paste its texts and screenshots; every one of the app's 33 languages exists on the App Store | `fastlane/metadata/<locale>/` (folder names are App Store locale codes, e.g. `de-DE`, `pt-BR`, `zh-Hans`, `ur-PK`) |
| Build | select the uploaded build | |
| General › App Information | Name, Subtitle, Category **Photo & Video** (secondary **Reference**), Content Rights: no third-party content | `name.txt`, `subtitle.txt` |
| General › App Information › Age Rating | answer **None** / **No** to every question (including “Unrestricted Web Access”, the social-media questions, medical, gambling, loot boxes) → **4+** | |
| General › App Privacy | Privacy Policy URL; then Get Started › **No, we do not collect data from this app** › Publish (the label reads “Data Not Collected”) | |
| General › Pricing and Availability | Price **Free**; all countries; under “iPhone and iPad Apps on Apple Vision Pro” and “… on Apple Silicon Mac” you may untick availability (the app is laid out for iPhone) | |
| App Accessibility (Accessibility Nutrition Labels, iPhone) | **Yes**, then tick **Larger Text** (Text Size reaches 310%), **Dark Interface**, **Differentiate Without Color Alone** (chosen choices are filled, not only coloured: check once in Grayscale), **Sufficient Contrast** (contrast checked in light and dark; Bold Text, Increase Contrast and Reduce Transparency followed) and **Reduced Motion**. Tick **VoiceOver** and **Voice Control** only after doing the common tasks with each on your iPhone, as Apple's criteria ask: the tests check names, roles and focus, not the screen reader itself. Leave **Captions** and **Audio Descriptions** unticked (no video or audio). Accessibility URL: `https://ygg2hb2s5m-ai.github.io/Destello/support.html#accessibility`. Voluntary for now and required later; it can be published once a version is live. | Apple's “Overview of Accessibility Nutrition Labels” and evaluation criteria |
| App Review Information | contact name, phone (international format), e-mail; Sign-in required: **No**; Notes | `fastlane/metadata/review_information/notes.txt` |
| Version Release | Manually release, or automatically after review | |

Rules worth knowing while pasting: keywords are comma-separated with no spaces and the field takes about 100
characters (Apple's help page says 100 bytes, so a non-Latin language may need a shorter list; if the field refuses
the text, delete the last words until it accepts). After release, the description, promotional text and URLs can be
edited any time; the name, subtitle, keywords and screenshots change only with a new version.

With the `fastlane` tool (version 2.241.1 or newer, the first that takes iPhone Duo screenshots) installed on a Mac, `fastlane deliver --skip_binary_upload --force
--api_key_path key.json` in the repository root uploads all of `fastlane/metadata` and `fastlane/screenshots` in one
go instead of pasting (`fastlane/Appfile` names the app, so nothing is asked; `--force` skips the HTML preview question); `key.json` holds the same API key as step 5B (`{"key_id": "…", "issuer_id": "…",
"key": "-----BEGIN PRIVATE KEY-----\n…"}`).

## Step 7 – TestFlight, then review

1. TestFlight › the build › add yourself as an internal tester, install TestFlight on your iPhone, open the build:
   this is the real app, exactly as it will ship. Use it for a day; saved recipes must survive closing the app.
2. Back on the version page: **Add for Review › Submit to App Review**. Reviews mostly take a day or two. A rejection
   comes as a message in App Store Connect; most are fixed by replying there or adjusting one field. If the reply does
   not resolve it, there is one appeal per rejection at https://developer.apple.com/contact/app-store/?topic=appeal .

## If Apple asks why this is not “just a website” (Guideline 4.2)

Destello is a complete, offline catalogue with no website behind it; Guideline 4.2.2 exempts catalogues from the
“web clipping” rule. The notes for App Review (`review_information/notes.txt`) say so and list the native features:
phone-model recognition, system share sheet, haptics, Dynamic Type, appearance, 33 languages, all data on the
device. If a reviewer still objects, reply with those points in the Resolution Center; the documented reversals of
4.2 rejections came from exactly such an explanation plus the absence of any web-loaded content.

## Apple's iPhone Duo checklist

Apple's “Three steps to make your app shine on iPhone Duo” (developer.apple.com/iphone-duo/prepare, read December 2026),
and where Destello stands:

- **Build with the iOS 27.1 SDK.** The app then fills the whole display, with tab bars vertical below the status bar.
  The upload workflow builds with Xcode 27.1, and the page puts its navigation in a column at the right edge there.
- **Fix patterns.** The Swift shell uses none of `UIScreen.main`, device or interface orientation, idiom checks or fixed
  screen sizes; the test suite fails if one appears. The page lays out from its own window size and lays out again on
  every resize. Screen sizes are read only to recognise the iPhone model, which decides the camera steps, never the
  layout. The one model-based layout choice is the Duo's side column, chosen from the recognised model and the window's
  shape, because Safari keeps web pages out of the Duo's status column, so its safe-area insets cannot tell.
- **Test resizing** in the iPhone Duo simulator in Xcode 27.1, folding and unfolding (needs a Mac: M6 in FRAMEWORK.md).
- **Product page.** The 2853 × 2007 screenshots show the “optimized for iPhone Duo” badge. In a featuring nomination,
  Helpful Details can say the app is optimized for iPhone Duo, in every pose.

## Later releases

`node tools/build.mjs` refreshes `ios/Destello/Web/` from the current source; commit it with the rest. Raise
`MARKETING_VERSION` in `project.pbxproj`, upload a new build (step 5), write the “What's New” text, submit. From
April 2027 Apple requires iOS apps to be built with the iOS 27 SDK or later and to target iOS 15 or later
(developer.apple.com/app-store/submitting, December 2026): Destello builds with Xcode 27.1 and targets iOS 26, so it
meets both, and the test suite keeps the target at iOS 15 or later. Apple also requires iPhone Duo screenshots of every
app built with the iOS 27.1 SDK or newer; `fastlane/screenshots` already has them (App Store Connect takes the outer
display's 1398 × 2034 or the inner display's 2007 × 2853, upright or turned).
