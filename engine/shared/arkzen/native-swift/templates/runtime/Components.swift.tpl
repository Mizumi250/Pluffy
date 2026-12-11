import Foundation
import SwiftUI

/// Centered spinner with an optional label.
struct ArkzenLoading: View {
    var label: String?

    var body: some View {
        VStack(spacing: 12) {
            ProgressView()
            if let label = label { Text(label).foregroundColor(C.muted) }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

/// Title, a line of text and an optional action, for a list with nothing in it.
struct ArkzenEmptyState<Action: View>: View {
    let title: String
    var message: String?
    @ViewBuilder let action: () -> Action

    var body: some View {
        VStack(spacing: 8) {
            Text(title).font(.headline).foregroundColor(C.text)
            if let message = message {
                Text(message).multilineTextAlignment(.center).foregroundColor(C.muted)
            }
            action()
        }
        .padding(24)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

extension ArkzenEmptyState where Action == EmptyView {
    init(title: String, message: String? = nil) {
        self.title = title
        self.message = message
        self.action = { EmptyView() }
    }
}

/// Text field with a label and an optional error line under it.
struct ArkzenField: View {
    let label: String
    @Binding var text: String
    var password = false
    var email = false
    var errorText: String?
    var onSubmit: (() -> Void)?

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Group {
                if password {
                    SecureField(label, text: $text)
                } else {
                    TextField(label, text: $text)
                        #if os(iOS)
                        .keyboardType(email ? .emailAddress : .default)
                        .textInputAutocapitalization(email ? .never : .sentences)
                        .autocorrectionDisabled(email)
                        #endif
                }
            }
            .textFieldStyle(.roundedBorder)
            .onSubmit { onSubmit?() }
            if let errorText = errorText {
                Text(errorText).font(.caption).foregroundColor(.red)
            }
        }
    }
}

/// Vertical stack with the standard spacing for a form.
struct ArkzenForm<Content: View>: View {
    var spacing: CGFloat = 12
    @ViewBuilder let content: () -> Content

    var body: some View {
        VStack(alignment: .leading, spacing: spacing, content: content)
    }
}

// MARK: Modal

/// A sheet with a title, content and a confirm button. `onConfirm` runs when the user confirms.
/// `cancellable` adds a Cancel button next to the confirm button.
///
///     .arkzenModal(isPresented: $adding, title: "New note", confirmLabel: "Add", onConfirm: { save() }) {
///         ArkzenField(label: "Title", text: $title)
///     }
extension View {
    func arkzenModal<Inner: View>(
        isPresented: Binding<Bool>,
        title: String,
        confirmLabel: String = "OK",
        cancellable: Bool = true,
        onConfirm: @escaping () -> Void,
        @ViewBuilder content: @escaping () -> Inner
    ) -> some View {
        sheet(isPresented: isPresented) {
            VStack(alignment: .leading, spacing: 16) {
                Text(title).font(.title3).bold()
                content()
                HStack {
                    Spacer()
                    if cancellable {
                        Button("Cancel") { isPresented.wrappedValue = false }
                    }
                    Button(confirmLabel) {
                        isPresented.wrappedValue = false
                        onConfirm()
                    }
                    .keyboardShortcut(.defaultAction)
                }
            }
            .padding(24)
            #if os(macOS)
            .frame(minWidth: 360)
            #endif
        }
    }
}

// MARK: Toasts

struct ToastMessage: Identifiable {
    let id: Int
    let text: String
    let error: Bool
}

/// `Toasts.show("Saved")` from any screen. The host is drawn once by the app.
@MainActor
final class Toasts: ObservableObject {
    static let shared = Toasts()
    static var durationMs = 2500

    @Published private(set) var items: [ToastMessage] = []
    private var next = 0

    static func show(_ text: String, error: Bool = false) {
        let message = ToastMessage(id: shared.next, text: text, error: error)
        shared.next += 1
        shared.items.append(message)
        Task {
            try? await Task.sleep(nanoseconds: UInt64(durationMs) * 1_000_000)
            shared.items.removeAll { $0.id == message.id }
        }
    }

    static func error(_ text: String) { show(text, error: true) }
}

struct ArkzenToastHost: View {
    @ObservedObject private var toasts = Toasts.shared

    var body: some View {
        VStack(spacing: 8) {
            Spacer()
            ForEach(toasts.items) { toast in
                Text(toast.text)
                    .foregroundColor(.white)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 10)
                    .background(toast.error ? Color(red: 0.70, green: 0.15, blue: 0.12) : Color(red: 0.12, green: 0.16, blue: 0.22))
                    .cornerRadius(12)
                    .transition(.opacity)
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .allowsHitTesting(false)
        .animation(.easeInOut(duration: 0.2), value: toasts.items.count)
    }
}

// MARK: Guards (the `+auth` and `+guest` layouts)

/// Shows the content only for a signed in user. Others are sent to `loginPath`.
struct ArkzenAuthGuard<Content: View>: View {
    @ObservedObject var auth: AuthStore
    let nav: Nav
    let loginPath: String
    @ViewBuilder let content: () -> Content

    var body: some View {
        Group {
            if auth.ready && auth.isAuthenticated {
                content()
            } else if auth.ready {
                ArkzenLoading().onAppear { nav.replace(loginPath) }
            } else {
                ArkzenLoading()
            }
        }
        .task { await auth.ensureReady() }
    }
}

/// Shows the content for guests. With `guestOnly` a signed in user is sent to `homePath`.
struct ArkzenGuestGuard<Content: View>: View {
    @ObservedObject var auth: AuthStore
    let nav: Nav
    let homePath: String
    let guestOnly: Bool
    @ViewBuilder let content: () -> Content

    var body: some View {
        if !guestOnly {
            content()
        } else {
            Group {
                if auth.ready && !auth.isAuthenticated {
                    content()
                } else if auth.ready {
                    ArkzenLoading().onAppear { nav.replace(homePath) }
                } else {
                    ArkzenLoading()
                }
            }
            .task { await auth.ensureReady() }
        }
    }
}
