import XCTest
@testable import __MODULE__

@MainActor
final class ArkzenSmokeTests: XCTestCase {
    func testNavKeepsABackStack() {
        let nav = Nav("/a")
        nav.push("/b")
        XCTAssertEqual(nav.current, "/b")
        XCTAssertTrue(nav.canGoBack)
        nav.replace("/c")
        XCTAssertEqual(nav.current, "/c")
        XCTAssertTrue(nav.back())
        XCTAssertEqual(nav.current, "/a")
        XCTAssertFalse(nav.back())
    }

    func testCacheKeyAndInvalidation() {
        XCTAssertEqual(ArkzenCache.key("/api/x", ["b": "2", "a": "1"]), "/api/x?a=1&b=2")
        ArkzenCache.put("/api/x", .string("v"))
        XCTAssertNotNil(ArkzenCache.peek("/api/x", ttlMs: 60_000))
        ArkzenCache.invalidatePrefix("/api/x")
        XCTAssertNil(ArkzenCache.peek("/api/x", ttlMs: 60_000))
    }

    func testHttpResolveAndParse() throws {
        XCTAssertTrue(ArkzenHttp.resolve("/api/x", ["page": "2"]).hasSuffix("/api/x?page=2"))
        let ok = try ArkzenHttp.parse(200, "{\"data\":[{\"title\":\"t\"}]}")
        XCTAssertEqual(ok["data"][0]["title"].string, "t")
        XCTAssertThrowsError(try ArkzenHttp.parse(404, "<html>")) { error in
            XCTAssertEqual((error as? ApiError)?.status, 404)
        }
    }

    func testJsonLiteralsRoundTrip() throws {
        let value: JSONValue = ["title": "Hello", "pinned": true, "count": 3]
        let again = try JSONValue.parse(value.description)
        XCTAssertEqual(again["title"].string, "Hello")
        XCTAssertEqual(again["pinned"].bool, true)
        XCTAssertEqual(again["count"].int, 3)
    }
}
