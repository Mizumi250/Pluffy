import Foundation

/// Thrown for every non 2xx answer and for an answer that is not JSON. `status` is 0 when the server was not reached.
struct ApiError: Error, LocalizedError, CustomStringConvertible {
    let status: Int
    let message: String
    let body: JSONValue?

    init(_ status: Int, _ message: String, _ body: JSONValue? = nil) {
        self.status = status
        self.message = message
        self.body = body
    }

    var errorDescription: String? { message }
    var description: String { message }
}

struct HttpResult {
    let status: Int
    let text: String
}

enum ArkzenHttp {
    static func baseUrl() -> String {
        var url = ArkzenConfig.backendUrl
        while url.hasSuffix("/") { url.removeLast() }
        return url
    }

    private static let queryAllowed: CharacterSet = {
        var set = CharacterSet.alphanumerics
        set.insert(charactersIn: "-._~")
        return set
    }()

    private static func encode(_ text: String) -> String {
        text.addingPercentEncoding(withAllowedCharacters: queryAllowed) ?? text
    }

    static func resolve(_ path: String, _ params: [String: String] = [:]) -> String {
        let base = path.hasPrefix("http://") || path.hasPrefix("https://") ? path : baseUrl() + path
        if params.isEmpty { return base }
        let query = params.keys.sorted().map { "\(encode($0))=\(encode(params[$0] ?? ""))" }.joined(separator: "&")
        return base + (base.contains("?") ? "&" : "?") + query
    }

    /// Returns the status code and the raw body. PATCH goes out as a real PATCH.
    static func send(_ method: String, _ url: String, _ body: JSONValue?, _ token: String?) async throws -> HttpResult {
        guard let target = URL(string: url) else { throw ApiError(0, "Invalid address: \(url)") }
        var request = URLRequest(url: target, timeoutInterval: 30)
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let token = token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let body = body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = body.encoded()
        }
        do {
            let (data, response) = try await URLSession.shared.data(for: request)
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            return HttpResult(status: status, text: String(decoding: data, as: UTF8.self))
        } catch {
            throw ApiError(0, "Cannot reach the server. Is the backend running?")
        }
    }

    /// Same messages as the web and Expo auth stores.
    static func parse(_ status: Int, _ text: String) throws -> JSONValue {
        var element: JSONValue = .null
        var isJson = true
        if !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            if let parsed = try? JSONValue.parse(text) { element = parsed } else { isJson = false }
        }
        if !isJson {
            if status >= 500 {
                throw ApiError(status, "Backend request failed (\(status)). Confirm the selected backend is running and check its logs.")
            }
            if status == 404 {
                throw ApiError(status, "API route not found (\(status)). Check your backend routes.")
            }
            throw ApiError(status, "Unexpected server response (\(status)). Expected JSON but got HTML.")
        }
        if status < 200 || status > 299 {
            throw ApiError(status, element["message"].string ?? "Request failed (\(status)).", element)
        }
        return element
    }
}

/// HTTP client for one tatemono. Paths start with `/api/<tatemono>/...`; the backend address is
/// `ArkzenConfig.backendUrl` (the `ARKZEN_BACKEND_URL` environment variable of the run, else the address baked in at generation).
/// Every call sends `Authorization: Bearer <token>` while the user is signed in.
/// Answers are decoded JSON (`JSONValue`).
@MainActor
final class Api {
    let slug: String
    private let auth: AuthStore

    init(_ slug: String, _ auth: AuthStore) {
        self.slug = slug
        self.auth = auth
    }

    func request(_ method: String, _ path: String, body: JSONValue? = nil, params: [String: String] = [:]) async throws -> JSONValue {
        let result = try await ArkzenHttp.send(method, ArkzenHttp.resolve(path, params), body, auth.currentToken())
        return try ArkzenHttp.parse(result.status, result.text)
    }

    func get(_ path: String, params: [String: String] = [:]) async throws -> JSONValue { try await request("GET", path, params: params) }
    func post(_ path: String, _ body: JSONValue? = nil) async throws -> JSONValue { try await request("POST", path, body: body) }
    func put(_ path: String, _ body: JSONValue? = nil) async throws -> JSONValue { try await request("PUT", path, body: body) }
    func patch(_ path: String, _ body: JSONValue? = nil) async throws -> JSONValue { try await request("PATCH", path, body: body) }
    func delete(_ path: String) async throws -> JSONValue { try await request("DELETE", path) }
}
