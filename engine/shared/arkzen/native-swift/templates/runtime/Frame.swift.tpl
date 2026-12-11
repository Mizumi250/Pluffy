import SwiftUI

/// Default chrome: the screens fill the window. Write a `@arkzen:native:frame:ios` block to replace it
/// (NavigationStack, TabView, toolbar, ...).
struct Frame<Content: View>: View {
    let content: Content

    init(@ViewBuilder content: () -> Content) {
        self.content = content()
    }

    var body: some View { content }
}
