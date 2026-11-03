import SwiftUI
import UIKit
import WebKit

/// What the page asks the phone for. The page sends `window.webkit.messageHandlers.<name>.postMessage(body)`.
final class Shell: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    // The page's origin (scheme and host) is what its saved recipes are stored under: never change it.
    static let scheme = "destello"
    static let home = URL(string: "\(scheme)://app/index.html")!
    static let messages = ["share", "look", "haptic"]

    /// Runs before the page's own script: tells it that a shell is present, which iPhone this is, and which display
    /// settings are on in the iPhone's Settings, none of which WebKit reports to the page: Bold Text (the page starts
    /// bold, unless its own switch was set), Reduce Transparency (solid surfaces instead of glass), Button Shapes
    /// (text buttons underlined) and On/Off Labels (switches marked | and O).
    static var bootScript: String {
        let model = Device.model.filter { $0.isLetter || $0.isNumber || $0 == "," }
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
        return "window.destello = { native: true, model: \"\(model)\", version: \"\(version)\", \(display) };"
    }

    private static var display: String {
        "bold: \(UIAccessibility.isBoldTextEnabled), solid: \(UIAccessibility.isReduceTransparencyEnabled), " +
            "shapes: \(UIAccessibility.buttonShapesEnabled), labels: \(UIAccessibility.isOnOffSwitchLabelsEnabled)"
    }

    weak var web: WKWebView?

    override init() {
        super.init()
        for name in [UIAccessibility.boldTextStatusDidChangeNotification, UIAccessibility.reduceTransparencyStatusDidChangeNotification,
                     UIAccessibility.buttonShapesEnabledStatusDidChangeNotification, UIAccessibility.onOffSwitchLabelsDidChangeNotification] {
            NotificationCenter.default.addObserver(self, selector: #selector(displayChanged), name: name, object: nil)
        }
    }

    /// One of those settings switched in the iPhone's Settings while the app is open: the page follows at once.
    @objc private func displayChanged() {
        if let web { refreshBootScript(web) }
        web?.evaluateJavaScript("window.destello && (Object.assign(window.destello, { \(Shell.display) }), dispatchEvent(new Event('destellodisplay')))")
    }

    // MARK: Messages from the page

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        switch message.name {
        case "share":
            let body = message.body as? [String: Any]
            let text = body?["text"] as? String ?? ""
            if !text.isEmpty { share(text) }
        case "look":
            var style = UIUserInterfaceStyle.unspecified // System
            if let look = message.body as? String {
                if look == "dark" { style = .dark } else if look == "light" { style = .light }
            }
            setStyle(style)
        case "haptic": // a light tap per checked step, and the success pattern when every step is done
            if message.body as? String == "done" {
                UINotificationFeedbackGenerator().notificationOccurred(.success)
            } else {
                UIImpactFeedbackGenerator(style: .light).impactOccurred()
            }
        default:
            break
        }
    }

    /// Appearance chosen in the page, set on the window: the status bar, the share sheet and the page's own
    /// prefers-color-scheme all follow it, and .unspecified hands it back to the system.
    private func setStyle(_ style: UIUserInterfaceStyle) {
        for scene in UIApplication.shared.connectedScenes {
            guard let windows = (scene as? UIWindowScene)?.windows else { continue }
            for window in windows { window.overrideUserInterfaceStyle = style }
        }
    }

    private func share(_ text: String) {
        guard let web, let root = web.window?.rootViewController else { return }
        var top = root
        while let next = top.presentedViewController { top = next }
        let sheet = UIActivityViewController(activityItems: [text], applicationActivities: nil)
        // iPad compatibility mode shows a popover, which needs an anchor.
        sheet.popoverPresentationController?.sourceView = web
        sheet.popoverPresentationController?.sourceRect = CGRect(x: web.bounds.midX, y: web.bounds.minY + 120, width: 1, height: 1)
        top.present(sheet, animated: true)
    }

    // MARK: Navigation: the bundle stays inside, every other link goes to the system

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if url.scheme == Shell.scheme { return decisionHandler(.allow) }
        open(url)
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { open(url) } // target="_blank"
        return nil
    }

    private func open(_ url: URL) {
        guard let scheme = url.scheme?.lowercased(), ["http", "https", "mailto"].contains(scheme) else { return }
        UIApplication.shared.open(url)
    }

    /// If WebKit's content process is ever killed (memory pressure, most likely while you are in the Camera app), the
    /// page comes back where it was: the open recipe is in its URL and its ticks in the page's session storage. The boot
    /// script is renewed first, so the display settings are the current ones. A page that keeps crashing is reloaded
    /// at most three times a minute.
    private var restarts: [Date] = []
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        restarts = restarts.filter { $0.timeIntervalSinceNow > -60 } + [Date()]
        guard restarts.count <= 6 else { return } // a page that keeps crashing is not reloaded forever
        refreshBootScript(webView)
        // The page where it was, up to three times a minute; then the start page, never a blank screen.
        if restarts.count <= 3, let url = webView.url, url.scheme == Shell.scheme { webView.load(URLRequest(url: url)) } else { webView.load(URLRequest(url: Shell.home)) }
    }

    /// The boot script as it is now, for the next load (a reload after a crash, or after a display setting changed).
    private func refreshBootScript(_ webView: WKWebView) {
        let scripts = webView.configuration.userContentController
        scripts.removeAllUserScripts()
        scripts.addUserScript(WKUserScript(source: Shell.bootScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }
}
