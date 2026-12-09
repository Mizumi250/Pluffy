package arkzen

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/** Thrown for every non 2xx answer and for an answer that is not JSON. `status` is 0 when the server was not reached. */
class ApiException(val status: Int, message: String, val body: JsonElement? = null) : Exception(message)

internal object ArkzenHttp {
    val json = Json { ignoreUnknownKeys = true; isLenient = true }

    fun baseUrl(): String = Platform.backendUrl().trimEnd('/')

    fun resolve(path: String, params: Map<String, String>): String {
        val base = if (path.startsWith("http://") || path.startsWith("https://")) path else baseUrl() + path
        if (params.isEmpty()) return base
        val query = params.entries.sortedBy { it.key }.joinToString("&") {
            URLEncoder.encode(it.key, "UTF-8") + "=" + URLEncoder.encode(it.value, "UTF-8")
        }
        return base + (if (base.contains("?")) "&" else "?") + query
    }

    /** Returns the status code and the raw body. Runs on the IO dispatcher, so it is safe to call from a screen. */
    suspend fun send(method: String, url: String, body: JsonElement?, token: String?): Pair<Int, String> =
        withContext(Dispatchers.IO) {
            val connection = try {
                URL(url).openConnection() as HttpURLConnection
            } catch (e: Exception) {
                throw ApiException(0, "Cannot reach the server. Is the backend running?")
            }
            try {
                // HttpURLConnection has no PATCH. Laravel and the other backends read the override header.
                val wire = if (method == "PATCH") "POST" else method
                connection.requestMethod = wire
                if (method == "PATCH") connection.setRequestProperty("X-HTTP-Method-Override", "PATCH")
                connection.connectTimeout = 15000
                connection.readTimeout = 30000
                connection.setRequestProperty("Accept", "application/json")
                if (token != null) connection.setRequestProperty("Authorization", "Bearer $token")
                if (body != null) {
                    connection.doOutput = true
                    connection.setRequestProperty("Content-Type", "application/json")
                    connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
                }
                val status = connection.responseCode
                val stream = if (status >= 400) connection.errorStream else connection.inputStream
                val text = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
                Pair(status, text)
            } catch (e: ApiException) {
                throw e
            } catch (e: Exception) {
                throw ApiException(0, "Cannot reach the server. Is the backend running?")
            } finally {
                connection.disconnect()
            }
        }

    /** Same messages as the web and Expo auth stores. */
    fun parse(status: Int, text: String): JsonElement {
        val element: JsonElement? = try {
            if (text.isBlank()) JsonNull else json.parseToJsonElement(text)
        } catch (e: Exception) {
            null
        }
        if (element == null) {
            throw when {
                status >= 500 -> ApiException(status, "Backend request failed ($status). Confirm the selected backend is running and check its logs.")
                status == 404 -> ApiException(status, "API route not found ($status). Check your backend routes.")
                else -> ApiException(status, "Unexpected server response ($status). Expected JSON but got HTML.")
            }
        }
        if (status !in 200..299) {
            val message = (element as? JsonObject)?.get("message")?.let { (it as? JsonPrimitive)?.contentOrNull }
            throw ApiException(status, message ?: "Request failed ($status).", element)
        }
        return element
    }
}

/**
 * HTTP client for one tatemono. Paths start with `/api/<tatemono>/...`; the backend address is the build setting
 * (Android: `arkzenBackendUrl` in gradle.properties, desktop: the ARKZEN_BACKEND_URL variable).
 * Every call sends `Authorization: Bearer <token>` while the user is signed in.
 */
class Api(val slug: String, private val auth: AuthStore) {
    suspend fun request(method: String, path: String, body: JsonElement? = null, params: Map<String, String> = emptyMap()): JsonElement {
        val (status, text) = ArkzenHttp.send(method, ArkzenHttp.resolve(path, params), body, auth.token())
        return ArkzenHttp.parse(status, text)
    }

    suspend fun get(path: String, params: Map<String, String> = emptyMap()): JsonElement = request("GET", path, null, params)
    suspend fun post(path: String, body: JsonElement? = null): JsonElement = request("POST", path, body)
    suspend fun put(path: String, body: JsonElement? = null): JsonElement = request("PUT", path, body)
    suspend fun patch(path: String, body: JsonElement? = null): JsonElement = request("PATCH", path, body)
    suspend fun delete(path: String): JsonElement = request("DELETE", path)
}
