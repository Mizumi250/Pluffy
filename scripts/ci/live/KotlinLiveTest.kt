// Live backend check for the generated Kotlin runtime. CI copies this into
// the exported compose-desktop-notes project (app/src/test/kotlin/) and runs
// `./gradlew test` with ARKZEN_LIVE=1 against a running backend that has the
// compose-desktop-notes tatemono built.
import arkzen.Api
import arkzen.ApiException
import arkzen.AuthStore
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

class LiveBackendTest {
    @Test
    fun runtimeReadsAndWritesThroughALiveBackend() {
        if (System.getenv("ARKZEN_LIVE").isNullOrBlank()) return
        runBlocking {
            val slug = "compose-desktop-notes"
            val auth = AuthStore(slug)
            val api = Api(slug, auth)
            val email = "ci-${System.nanoTime()}@example.com"

            auth.register("CI", email, "password123", "password123")
            assertTrue(auth.isAuthenticated)

            val list = api.get("/api/$slug/notes", mapOf("per_page" to "5")).jsonObject
            assertTrue(list["data"]!!.jsonArray.size >= 2)

            val created = api.post("/api/$slug/notes", buildJsonObject { put("title", "from kotlin") }).jsonObject
            val id = created["id"]!!.jsonPrimitive.content
            assertEquals("from kotlin", created["title"]!!.jsonPrimitive.content)

            val updated = api.put("/api/$slug/notes/$id", buildJsonObject { put("pinned", true) }).jsonObject
            assertTrue(updated["pinned"]!!.jsonPrimitive.boolean)

            api.delete("/api/$slug/notes/$id")

            auth.logout()
            assertTrue(!auth.isAuthenticated)
            assertFailsWith<ApiException> { api.get("/api/$slug/notes") }

            auth.login(email, "password123")
            assertTrue(auth.isAuthenticated)
            assertNotNull(auth.token)
        }
    }
}
