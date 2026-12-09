package arkzen

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.put

private const val TOKEN_MAP_KEY = "arkzen-auth-tokens"

private fun readTokenMap(): Map<String, String> {
    val raw = Platform.getString(TOKEN_MAP_KEY) ?: return emptyMap()
    return try {
        (ArkzenHttp.json.parseToJsonElement(raw) as? JsonObject)
            ?.mapNotNull { (key, value) -> (value as? JsonPrimitive)?.contentOrNull?.let { key to it } }
            ?.toMap() ?: emptyMap()
    } catch (e: Exception) {
        emptyMap()
    }
}

private fun writeTokenMap(map: Map<String, String>) {
    val json = JsonObject(map.mapValues { JsonPrimitive(it.value) as JsonElement })
    Platform.putString(TOKEN_MAP_KEY, json.toString())
}

/**
 * Sign in state of one tatemono. The token is kept per tatemono (the same isolation as the Expo store), so
 * signing in to one tatemono never signs you in to another. Every field is Compose state: read it in a screen
 * and the screen updates.
 */
class AuthStore(val slug: String) {
    var user by mutableStateOf<JsonObject?>(null)
        private set
    var token by mutableStateOf<String?>(null)
        private set
    var isLoading by mutableStateOf(false)
        private set
    /** True once the stored token has been checked against the backend (or there was none). */
    var ready by mutableStateOf(false)
        private set

    val isAuthenticated: Boolean get() = token != null && user != null

    private val readyLock = Mutex()
    private fun base(): String = ArkzenHttp.baseUrl() + "/api/" + slug + "/auth"

    fun token(): String? = token ?: readTokenMap()[slug]

    private fun store(newToken: String?, newUser: JsonObject?) {
        token = newToken
        user = newUser
        val map = readTokenMap().toMutableMap()
        if (newToken == null) map.remove(slug) else map[slug] = newToken
        writeTokenMap(map)
    }

    private suspend fun call(method: String, endpoint: String, body: JsonElement?, withToken: Boolean): JsonObject {
        val (status, text) = ArkzenHttp.send(method, base() + endpoint, body, if (withToken) token() else null)
        return ArkzenHttp.parse(status, text) as? JsonObject ?: JsonObject(emptyMap())
    }

    suspend fun login(email: String, password: String) {
        isLoading = true
        try {
            val data = call("POST", "/login", buildJsonObject { put("email", email); put("password", password) }, false)
            store((data["token"] as? JsonPrimitive)?.contentOrNull, data["user"] as? JsonObject)
        } finally {
            isLoading = false
            ready = true
        }
    }

    suspend fun register(name: String, email: String, password: String, passwordConfirmation: String) {
        isLoading = true
        try {
            val data = call(
                "POST", "/register",
                buildJsonObject {
                    put("name", name); put("email", email); put("password", password)
                    put("password_confirmation", passwordConfirmation)
                },
                false,
            )
            store((data["token"] as? JsonPrimitive)?.contentOrNull, data["user"] as? JsonObject)
        } finally {
            isLoading = false
            ready = true
        }
    }

    suspend fun logout() {
        try {
            call("POST", "/logout", null, true)
        } catch (e: Exception) {
            // sign out locally even if the request fails
        } finally {
            store(null, null)
        }
    }

    /** Checks the stored token. Safe to call from every guard: it runs once. */
    suspend fun ensureReady() {
        readyLock.withLock {
            if (ready) return
            fetchMe()
        }
    }

    suspend fun fetchMe() {
        val saved = readTokenMap()[slug]
        if (saved == null) {
            token = null; user = null; ready = true
            return
        }
        token = saved
        isLoading = true
        try {
            val (status, text) = ArkzenHttp.send("GET", base() + "/me", null, saved)
            if (status !in 200..299) {
                store(null, null)
            } else {
                user = ArkzenHttp.parse(status, text) as? JsonObject
            }
        } catch (e: Exception) {
            // unreachable backend: keep the token, drop the user so a guard asks again
            user = null
        } finally {
            isLoading = false
            ready = true
        }
    }

    suspend fun refreshUser() = fetchMe()

    fun setToken(newToken: String, newUser: JsonObject) = store(newToken, newUser)
}
