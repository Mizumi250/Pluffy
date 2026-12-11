import Foundation
import CoreText

/// Key value storage (UserDefaults) and the platform checks the runtime needs.
enum ArkzenPlatform {
    static func getString(_ key: String) -> String? {
        UserDefaults.standard.string(forKey: key)
    }

    static func putString(_ key: String, _ value: String) {
        UserDefaults.standard.set(value, forKey: key)
    }

    static var isDesktop: Bool {
        #if os(macOS)
        return true
        #else
        return false
        #endif
    }

    /// Registers the font files that the build copied into the app (from native:config fonts), so
    /// `Font.custom(F.body, size: 16)` finds them without an Info.plist entry. Runs once at launch.
    static func registerFonts() {
        for ext in ["ttf", "otf"] {
            for url in Bundle.main.urls(forResourcesWithExtension: ext, subdirectory: nil) ?? [] {
                CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
            }
        }
    }
}
