// Live backend check for the generated Swift runtime. CI copies this into the
// exported project's Tests/ folder (replacing __MODULE__ and __SLUG__) and runs
// xcodebuild test with TEST_RUNNER_ARKZEN_LIVE=1 against a running backend that
// has the tatemono built.
import XCTest
@testable import __MODULE__

@MainActor
final class LiveBackendTests: XCTestCase {
    func testRuntimeReadsAndWritesThroughALiveBackend() async throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["ARKZEN_LIVE"] != nil, "set ARKZEN_LIVE=1 and run a backend")
        let slug = "__SLUG__"
        let auth = AuthStore(slug)
        let api = Api(slug, auth)
        let email = "ci-\(UInt64(Date().timeIntervalSince1970 * 1_000_000))@example.com"

        try await auth.register("CI", email, "password123", "password123")
        XCTAssertTrue(auth.isAuthenticated)

        let list = try await api.get("/api/\(slug)/notes", params: ["per_page": "5"])
        XCTAssertGreaterThanOrEqual(list["data"].array?.count ?? 0, 2)

        let created = try await api.post("/api/\(slug)/notes", .object(["title": .string("from swift")]))
        XCTAssertEqual(created["title"].string, "from swift")
        let id = created["id"].int ?? -1
        XCTAssertGreaterThan(id, 0)

        let updated = try await api.put("/api/\(slug)/notes/\(id)", .object(["pinned": .bool(true)]))
        XCTAssertEqual(updated["pinned"].bool, true)

        let query = ArkzenQuery(api, "/api/\(slug)/notes", params: ["per_page": "5"], retry: 0)
        await query.refetch()
        XCTAssertFalse(query.isError)
        XCTAssertNotNil(query.data)

        _ = try await api.delete("/api/\(slug)/notes/\(id)")

        await auth.logout()
        XCTAssertFalse(auth.isAuthenticated)
        do {
            _ = try await api.get("/api/\(slug)/notes")
            XCTFail("expected an ApiError after logout")
        } catch is ApiError {
        }

        try await auth.login(email, "password123")
        XCTAssertTrue(auth.isAuthenticated)
    }
}
