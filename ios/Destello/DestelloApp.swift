// Destello for the App Store: a native shell around the same app that runs on the web.
// The page is bundled (Web/) and served to a WKWebView through destello://app/ (BundleSchemeHandler).
// The shell adds what a web page cannot do on its own: it names the phone model, shows the share sheet,
// gives a light tap when a step is ticked, and keeps the status bar in step with Appearance.
import SwiftUI

@main
struct DestelloApp: App {
    @StateObject private var shell = Shell()

    var body: some Scene {
        WindowGroup {
            WebScreen(shell: shell)
                .ignoresSafeArea()
                .background(Color(uiColor: .destelloBackground))
        }
    }
}
