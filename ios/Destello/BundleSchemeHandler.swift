import Foundation
import WebKit

/// Serves the files in the app bundle's Web/ folder as destello://app/<path>, so the page has a real origin:
/// fetch() for the language packs works, localStorage persists, and nothing is ever loaded from the network.
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    /// The Web folder is a folder reference in Xcode, so it keeps its lang/ sub-folder inside the bundle.
    private let root: URL = {
        let resources = Bundle.main.resourceURL!
        let web = resources.appendingPathComponent("Web", isDirectory: true)
        return (FileManager.default.fileExists(atPath: web.path) ? web : resources).standardizedFileURL
    }()
    private static let types = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "json": "application/json; charset=utf-8",
        "css": "text/css; charset=utf-8", "webmanifest": "application/manifest+json", "png": "image/png", "svg": "image/svg+xml",
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return task.didFailWithError(URLError(.badURL)) }
        let path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
        let file = root.appendingPathComponent(path).standardizedFileURL
        // Everything is answered here and now, before `stop` could ever be called for this task.
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            return task.didFailWithError(URLError(.fileDoesNotExist))
        }
        let type = Self.types[file.pathExtension.lowercased()] ?? "application/octet-stream"
        let headers = ["Content-Type": type, "Content-Length": String(data.count), "Cache-Control": "no-cache"]
        guard let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers) else {
            return task.didFailWithError(URLError(.badServerResponse))
        }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
