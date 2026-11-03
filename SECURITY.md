# Security policy

## Supported versions

Destello is in development, at version 0.1. Fixes go to `main`, and only the latest version is supported.

## Reporting a problem

Please do not open a public issue for a security problem. Write to the developer privately, at the address on the
[support page](site/support.html), with:

- what the problem is, and what someone could do with it;
- how to reproduce it: the iPhone model, the iOS version, and whether it happens in the web app or the App Store app;
- a proof of concept, if you have one.

Reports are answered privately. Once a fix is published, you are credited if you wish.

## How Destello handles data

Destello runs on the iPhone. It has no account and no server, and it sends nothing anywhere: the web app loads
itself and then works offline, and the App Store app loads nothing from the network. What you save stays on the
phone (the preview that runs inside claude.ai also keeps a private copy in the viewer's claude.ai storage). The
[privacy policy](site/privacy.html) says the same for the App Store listing.

Where outside input reaches the app:

- **Shared recipes.** A recipe shared as a link carries its settings in the address and is added to Saved when it
  is opened. Everything it holds is checked before use (`clean()` and `safeSettings()` in `src/app.js`), and all text
  is escaped before it is shown (`esc()`).
- **The App Store app's bridge.** The page can ask the app for three things only: the share sheet, the light or dark
  appearance, and haptics (`Shell.messages` in `ios/Destello/Shell.swift`). The app serves the page from its own
  bundle (`BundleSchemeHandler.swift`), hands web and mail links to the system, and ignores any other link.
- **The offline cache.** The service worker (`src/sw.js`) keeps only files from the app's own address.
