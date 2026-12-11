import Foundation
import SwiftUI

/// Back stack of paths such as `/notes/dashboard`. Observe it and the router redraws when it changes.
@MainActor
final class Nav: ObservableObject {
    @Published private(set) var stack: [String]

    init(_ start: String) {
        stack = [start]
    }

    var current: String { stack[stack.count - 1] }
    var canGoBack: Bool { stack.count > 1 }

    func push(_ path: String) { stack.append(path) }

    func replace(_ path: String) { stack[stack.count - 1] = path }

    @discardableResult
    func back() -> Bool {
        if stack.count <= 1 { return false }
        stack.removeLast()
        return true
    }
}

typealias ArkzenRouteBuilder = @MainActor (Nav) -> AnyView
typealias ArkzenErrorBuilder = @MainActor (Nav, @escaping () -> Void) -> AnyView

/// A screen with its layouts and guards already wrapped around it.
struct ArkzenRoute {
    let path: String
    let builder: ArkzenRouteBuilder

    init(_ path: String, _ builder: @escaping ArkzenRouteBuilder) {
        self.path = path
        self.builder = builder
    }
}

/// Everything one tatemono contributes. The generator writes one of these per tatemono.
struct ArkzenTatemono {
    let slug: String
    let routes: [ArkzenRoute]
    /// Path to path. `/notes` to `/notes/login` when there is no index page.
    var redirects: [String: String] = [:]
    var notFound: ArkzenRouteBuilder?
    var error: ArkzenErrorBuilder?
}

/// Shared helpers every screen can use.
@MainActor
enum Arkzen {
    private static var auths: [String: AuthStore] = [:]
    private static var apis: [String: Api] = [:]

    static func auth(_ slug: String) -> AuthStore {
        if let existing = auths[slug] { return existing }
        let created = AuthStore(slug)
        auths[slug] = created
        return created
    }

    static func api(_ slug: String) -> Api {
        if let existing = apis[slug] { return existing }
        let created = Api(slug, auth(slug))
        apis[slug] = created
        return created
    }
}

/// A screen that wants the tatemono's `ErrorScreen` calls `ArkzenErrors.crash(error)` (for example from a failed
/// request); `reset()` clears it. Errors that Swift cannot catch (a crash) are not shown here.
@MainActor
final class ArkzenErrors: ObservableObject {
    static let shared = ArkzenErrors()

    @Published private(set) var current: String?

    static func crash(_ error: Error) { shared.current = error.localizedDescription }
    static func crash(_ message: String) { shared.current = message }
    static func reset() { shared.current = nil }
}

private func slugOf(_ path: String) -> String {
    let trimmed = path.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
    return trimmed.split(separator: "/", omittingEmptySubsequences: true).first.map(String.init) ?? ""
}

/// Draws the screen for `nav.current`: redirects, the tatemono's 404 and error screens, a short fade between screens.
struct ArkzenRouter: View {
    @ObservedObject var nav: Nav
    let tatemonos: [ArkzenTatemono]
    @ObservedObject private var errors = ArkzenErrors.shared

    init(nav: Nav, tatemonos: [ArkzenTatemono]) {
        self.nav = nav
        self.tatemonos = tatemonos
    }

    @MainActor
    private func content(for path: String) -> AnyView {
        let tatemono = tatemonos.first { $0.slug == slugOf(path) }

        if let redirect = tatemono?.redirects[path] {
            return AnyView(Color.clear.onAppear {
                if nav.current == path { nav.replace(redirect) }
            })
        }

        if let tatemono = tatemono, let crash = errors.current {
            if let builder = tatemono.error { return builder(nav, { ArkzenErrors.reset() }) }
            return AnyView(ArkzenFallback(title: "Something went wrong", detail: crash, retry: { ArkzenErrors.reset() }))
        }

        if let route = tatemono?.routes.first(where: { $0.path == path }) { return route.builder(nav) }
        if let notFound = tatemono?.notFound { return notFound(nav) }
        return AnyView(ArkzenFallback(title: "Page not found", detail: path, retry: nil))
    }

    var body: some View {
        let path = nav.current
        ZStack {
            content(for: path)
                .id("\(path)|\(errors.current != nil)")
                .transition(.opacity)
        }
        .animation(.easeInOut(duration: 0.18), value: path)
    }
}

struct ArkzenFallback: View {
    let title: String
    let detail: String
    let retry: (() -> Void)?

    var body: some View {
        VStack(spacing: 8) {
            Text(title).font(.headline)
            Text(detail)
            if let retry = retry { Button("Try again", action: retry) }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
