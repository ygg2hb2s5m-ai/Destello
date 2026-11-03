import SwiftUI
import UIKit
import WebKit

/// The one screen: a full-size web view showing the bundled app.
struct WebScreen: UIViewRepresentable {
    let shell: Shell

    func makeCoordinator() -> Shell { shell }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: Shell.scheme)
        config.websiteDataStore = .default() // saved recipes live in the page's localStorage
        config.allowsInlineMediaPlayback = true
        let scripts = config.userContentController
        scripts.addUserScript(WKUserScript(source: Shell.bootScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        for name in Shell.messages { scripts.add(WeakHandler(shell), name: name) }

        let web = EdgeWebView(frame: .zero, configuration: config)
        web.navigationDelegate = shell
        web.uiDelegate = shell
        web.isOpaque = false
        web.backgroundColor = .destelloBackground
        web.scrollView.backgroundColor = .destelloBackground
        web.scrollView.contentInsetAdjustmentBehavior = .never // the page lays itself out around the safe areas
        web.allowsBackForwardNavigationGestures = false
        web.allowsLinkPreview = false
        #if DEBUG
        web.isInspectable = true // Safari › Develop on a Mac
        #endif
        shell.web = web
        web.load(URLRequest(url: Shell.home))
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {}
}

/// The page lays itself out around the status bar and the home indicator through env(safe-area-inset-*), which WebKit
/// takes from the view's own safeAreaInsets. SwiftUI can hand a view under ignoresSafeArea() zero insets, so the
/// window's insets are used instead.
final class EdgeWebView: WKWebView {
    override var safeAreaInsets: UIEdgeInsets { window?.safeAreaInsets ?? super.safeAreaInsets }
    override func didMoveToWindow() {
        super.didMoveToWindow()
        setNeedsLayout()
    }
}

extension UIColor {
    /// The page's own background (--bg in style.css), so nothing flashes before the page paints.
    static let destelloBackground = UIColor { traits in
        traits.userInterfaceStyle == .dark
            ? UIColor(red: 11 / 255, green: 12 / 255, blue: 15 / 255, alpha: 1)
            : UIColor(red: 242 / 255, green: 243 / 255, blue: 245 / 255, alpha: 1)
    }
}

/// WKUserContentController holds its handlers strongly; this keeps the shell free to go away.
private final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}
