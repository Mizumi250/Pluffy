import Foundation
import SwiftUI

private let tokenMapKey = "arkzen-auth-tokens"

private func readTokenMap() -> [String: String] {
    guard let raw = ArkzenPlatform.getString(tokenMapKey),
          let parsed = try? JSONValue.parse(raw),
          let map = parsed.object else { return [:] }
    var result: [String: String] = [:]
    for (key, value) in map { if let text = value.string { result[key] = text } }
    return result
}

private func writeTokenMap(_ map: [String: String]) {
    let object = JSONValue.object(map.mapValues { JSONValue.string($0) })
    ArkzenPlatform.putString(tokenMapKey, object.description)
}

/// Sign in state of one tatemono. The token is kept per tatemono (the same isolation as the Expo store), so
/// signing in to one tatemono never signs you in to another. Observe it (`@ObservedObject var auth: AuthStore`)
/// and the screen updates when the state changes.
@MainActor
final class AuthStore: ObservableObject {
    let slug: String

    @Published private(set) var user: JSONValue?
    @Published private(set) var token: String?
    @Published private(set) var isLoading = false
    /// True once the stored token has been checked against the backend (or there was none).
    @Published private(set) var ready = false

    private var readyTask: Task<Void, Never>?

    init(_ slug: String) {
        self.slug = slug
    }

    var isAuthenticated: Bool { token != nil && user != nil }

    private func base() -> String { "\(ArkzenHttp.baseUrl())/api/\(slug)/auth" }

    func currentToken() -> String? { token ?? readTokenMap()[slug] }

    private func store(_ newToken: String?, _ newUser: JSONValue?) {
        token = newToken
        user = newUser
        var map = readTokenMap()
        if let newToken = newToken { map[slug] = newToken } else { map.removeValue(forKey: slug) }
        writeTokenMap(map)
    }

    private func call(_ method: String, _ endpoint: String, _ body: JSONValue?, withToken: Bool) async throws -> JSONValue {
        let result = try await ArkzenHttp.send(method, base() + endpoint, body, withToken ? currentToken() : nil)
        return try ArkzenHttp.parse(result.status, result.text)
    }

    private func storeFrom(_ data: JSONValue) {
        let user = data["user"]
        store(data["token"].string, user.object == nil ? nil : user)
    }

    func login(_ email: String, _ password: String) async throws {
        isLoading = true
        defer { isLoading = false; ready = true }
        let data = try await call("POST", "/login", ["email": .string(email), "password": .string(password)], withToken: false)
        storeFrom(data)
    }

    func register(_ name: String, _ email: String, _ password: String, _ passwordConfirmation: String) async throws {
        isLoading = true
        defer { isLoading = false; ready = true }
        let data = try await call("POST", "/register", [
            "name": .string(name),
            "email": .string(email),
            "password": .string(password),
            "password_confirmation": .string(passwordConfirmation),
        ], withToken: false)
        storeFrom(data)
    }

    func logout() async {
        // sign out locally even if the request fails
        _ = try? await call("POST", "/logout", nil, withToken: true)
        store(nil, nil)
    }

    /// Checks the stored token. Safe to call from every guard: it runs once.
    func ensureReady() async {
        if ready { return }
        if let running = readyTask { await running.value; return }
        let task = Task { await self.fetchMe() }
        readyTask = task
        await task.value
        readyTask = nil
    }

    func fetchMe() async {
        guard let saved = readTokenMap()[slug] else {
            token = nil
            user = nil
            ready = true
            return
        }
        token = saved
        isLoading = true
        defer { isLoading = false; ready = true }
        do {
            let result = try await ArkzenHttp.send("GET", "\(base())/me", nil, saved)
            if result.status < 200 || result.status > 299 {
                store(nil, nil)
            } else {
                let parsed = try ArkzenHttp.parse(result.status, result.text)
                user = parsed.object == nil ? nil : parsed
            }
        } catch {
            // unreachable backend: keep the token, drop the user so a guard asks again
            user = nil
        }
    }

    func refreshUser() async { await fetchMe() }

    func setToken(_ newToken: String, _ newUser: JSONValue) { store(newToken, newUser) }
}
