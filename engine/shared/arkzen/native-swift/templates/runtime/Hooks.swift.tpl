import Foundation
import SwiftUI

/// Same behavior as the web `lib/cache.ts`: a TTL per entry, one request in flight per key,
/// invalidation by key prefix. A key is the path plus the sorted parameters.
@MainActor
enum ArkzenCache {
    struct Entry {
        let value: JSONValue
        let at: Date
    }

    private static var entries: [String: Entry] = [:]
    private static var inflight: [String: Task<JSONValue, Error>] = [:]

    static func key(_ path: String, _ params: [String: String]) -> String {
        if params.isEmpty { return path }
        return path + "?" + params.keys.sorted().map { "\($0)=\(params[$0] ?? "")" }.joined(separator: "&")
    }

    /// The cached entry when it is younger than `ttlMs`, else nil.
    static func peek(_ key: String, ttlMs: Int) -> Entry? {
        guard let entry = entries[key] else { return nil }
        return Date().timeIntervalSince(entry.at) * 1000 < Double(ttlMs) ? entry : nil
    }

    static func put(_ key: String, _ value: JSONValue) {
        entries[key] = Entry(value: value, at: Date())
    }

    static func invalidatePrefix(_ prefix: String) {
        for key in entries.keys where key.hasPrefix(prefix) { entries.removeValue(forKey: key) }
    }

    static func clear() { entries.removeAll() }

    static func load(_ key: String, _ loader: @escaping @MainActor () async throws -> JSONValue) async throws -> JSONValue {
        if let running = inflight[key] { return try await running.value }
        let task = Task { () async throws -> JSONValue in
            let value = try await loader()
            put(key, value)
            return value
        }
        inflight[key] = task
        defer { inflight.removeValue(forKey: key) }
        return try await task.value
    }
}

/// `useQuery`: one GET with a cache, a retry and a refetch. Keep it in a `@StateObject`, or let `ArkzenQueryView` own it.
/// `ttlMs` is how long a cached answer counts as fresh (default 5 minutes), `retry` how often a failed request
/// is repeated (the delay starts at `retryDelayMs` and doubles; a 4xx answer is never repeated).
@MainActor
final class ArkzenQuery: ObservableObject {
    @Published private(set) var data: JSONValue?
    @Published private(set) var isFetching = false
    @Published private(set) var error: String?

    private let api: Api
    private let path: String
    private let params: [String: String]
    private let ttlMs: Int
    private let enabled: Bool
    private let retry: Int
    private let retryDelayMs: Int
    private let cacheKey: String
    private var task: Task<Void, Never>?

    init(_ api: Api, _ path: String, params: [String: String] = [:], ttlMs: Int = 300_000, enabled: Bool = true,
         retry: Int = 3, retryDelayMs: Int = 1000) {
        self.api = api
        self.path = path
        self.params = params
        self.ttlMs = ttlMs
        self.enabled = enabled
        self.retry = retry
        self.retryDelayMs = retryDelayMs
        self.cacheKey = ArkzenCache.key(path, params)
        if let cached = ArkzenCache.peek(cacheKey, ttlMs: ttlMs) { data = cached.value }
        if enabled && data == nil { start(force: false) }
    }

    deinit { task?.cancel() }

    var isLoading: Bool { enabled && data == nil && error == nil }
    var isError: Bool { error != nil }

    /// Loads again, ignoring the cache. Await it, or call `reload()` from a button.
    func refetch() async {
        ArkzenCache.invalidatePrefix(cacheKey)
        await load(force: true)
    }

    func reload() {
        ArkzenCache.invalidatePrefix(cacheKey)
        start(force: true)
    }

    private func start(force: Bool) {
        task?.cancel()
        task = Task { [weak self] in await self?.load(force: force) }
    }

    private func load(force: Bool) async {
        if !force && ArkzenCache.peek(cacheKey, ttlMs: ttlMs) != nil { return }
        isFetching = true
        var attempt = 0
        var wait = retryDelayMs
        while true {
            do {
                let api = self.api, path = self.path, params = self.params
                data = try await ArkzenCache.load(cacheKey) { try await api.get(path, params: params) }
                error = nil
                break
            } catch let failure as ApiError {
                // a 4xx answer will not change by asking again
                if (failure.status >= 400 && failure.status < 500) || attempt >= retry {
                    error = failure.message
                    break
                }
            } catch {
                if attempt >= retry {
                    self.error = error.localizedDescription
                    break
                }
            }
            attempt += 1
            try? await Task.sleep(nanoseconds: UInt64(wait) * 1_000_000)
            wait *= 2
            if Task.isCancelled { return }
        }
        isFetching = false
    }
}

/// Owns an `ArkzenQuery` for the lifetime of the view and redraws when it changes.
/// A new path or new params start a new query.
struct ArkzenQueryView<Content: View>: View {
    let api: Api
    let path: String
    var params: [String: String] = [:]
    var ttlMs: Int = 300_000
    var enabled: Bool = true
    var retry: Int = 3
    var retryDelayMs: Int = 1000
    @ViewBuilder let content: (ArkzenQuery) -> Content

    private struct Host: View {
        @StateObject private var query: ArkzenQuery
        private let content: (ArkzenQuery) -> Content

        // the autoclosure keeps the query from being created again on every redraw
        init(_ make: @autoclosure @escaping () -> ArkzenQuery, content: @escaping (ArkzenQuery) -> Content) {
            _query = StateObject(wrappedValue: make())
            self.content = content
        }

        var body: some View { content(query) }
    }

    var body: some View {
        Host(ArkzenQuery(api, path, params: params, ttlMs: ttlMs, enabled: enabled, retry: retry, retryDelayMs: retryDelayMs),
             content: content)
            .id(ArkzenCache.key(path, params) + (enabled ? "|on" : "|off"))
    }
}

/// `useMutation`: one write request with a state. `invalidates` lists cache key prefixes (paths) that are
/// dropped after a success, so a query on the same path loads again the next time it is created or refetched.
/// `mutate(path, body)` sends the request with the mutation's method.
@MainActor
final class ArkzenMutation: ObservableObject {
    @Published private(set) var isLoading = false
    @Published private(set) var isSuccess = false
    @Published private(set) var error: String?
    @Published private(set) var data: JSONValue?

    private let api: Api
    private let method: String
    private let invalidates: [String]
    private let onSuccess: ((JSONValue) -> Void)?
    private let onError: ((String) -> Void)?
    private let onSettled: (() -> Void)?

    init(_ api: Api, method: String = "POST", invalidates: [String] = [], onSuccess: ((JSONValue) -> Void)? = nil,
         onError: ((String) -> Void)? = nil, onSettled: (() -> Void)? = nil) {
        self.api = api
        self.method = method
        self.invalidates = invalidates
        self.onSuccess = onSuccess
        self.onError = onError
        self.onSettled = onSettled
    }

    var isError: Bool { error != nil }

    func mutate(_ path: String, _ body: JSONValue? = nil) async {
        isLoading = true
        error = nil
        isSuccess = false
        do {
            let answer = try await api.request(method, path, body: body)
            data = answer
            isSuccess = true
            for prefix in invalidates { ArkzenCache.invalidatePrefix(prefix) }
            onSuccess?(answer)
        } catch {
            let text = (error as? ApiError)?.message ?? error.localizedDescription
            self.error = text
            onError?(text)
        }
        isLoading = false
        onSettled?()
    }

    /// Fire and forget, for a button action.
    func send(_ path: String, _ body: JSONValue? = nil) {
        Task { await mutate(path, body) }
    }

    func reset() {
        isLoading = false
        isSuccess = false
        error = nil
        data = nil
    }
}

/// Owns an `ArkzenMutation` for the lifetime of the view and redraws when it changes.
struct ArkzenMutationView<Content: View>: View {
    let api: Api
    var method: String = "POST"
    var invalidates: [String] = []
    var onSuccess: ((JSONValue) -> Void)?
    var onError: ((String) -> Void)?
    var onSettled: (() -> Void)?
    @ViewBuilder let content: (ArkzenMutation) -> Content

    private struct Host: View {
        @StateObject private var mutation: ArkzenMutation
        private let content: (ArkzenMutation) -> Content

        init(_ make: @autoclosure @escaping () -> ArkzenMutation, content: @escaping (ArkzenMutation) -> Content) {
            _mutation = StateObject(wrappedValue: make())
            self.content = content
        }

        var body: some View { content(mutation) }
    }

    var body: some View {
        Host(ArkzenMutation(api, method: method, invalidates: invalidates, onSuccess: onSuccess, onError: onError, onSettled: onSettled),
             content: content)
    }
}
