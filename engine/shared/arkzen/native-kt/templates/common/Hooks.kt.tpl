package arkzen

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.serialization.json.JsonElement

/**
 * Same behavior as the web `lib/cache.ts`: a TTL per entry, one request in flight per key,
 * invalidation by key prefix. A key is the path plus the sorted parameters.
 */
object ArkzenCache {
    private class Entry(val value: JsonElement, val at: Long)

    private val entries = HashMap<String, Entry>()
    private val inflight = HashMap<String, Deferred<JsonElement>>()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val lock = Any()

    fun key(path: String, params: Map<String, String>): String =
        if (params.isEmpty()) path else path + "?" + params.entries.sortedBy { it.key }.joinToString("&") { it.key + "=" + it.value }

    fun fresh(key: String, ttlMs: Long): JsonElement? = synchronized(lock) {
        entries[key]?.takeIf { System.currentTimeMillis() - it.at < ttlMs }?.value
    }

    fun put(key: String, value: JsonElement) = synchronized(lock) { entries[key] = Entry(value, System.currentTimeMillis()) }

    fun invalidatePrefix(prefix: String) = synchronized(lock) {
        entries.keys.filter { it.startsWith(prefix) }.forEach { entries.remove(it) }
    }

    fun clear() = synchronized(lock) { entries.clear() }

    suspend fun load(key: String, loader: suspend () -> JsonElement): JsonElement {
        val job = synchronized(lock) {
            inflight.getOrPut(key) {
                scope.async {
                    try {
                        loader().also { put(key, it) }
                    } finally {
                        synchronized(lock) { inflight.remove(key) }
                    }
                }
            }
        }
        return job.await()
    }
}

@Stable
class QueryState(
    val data: JsonElement?,
    val isLoading: Boolean,
    val isFetching: Boolean,
    val isError: Boolean,
    val error: String?,
    val refetch: () -> Unit,
)

/**
 * `useQuery` for screens. `ttlMs` is how long a cached answer counts as fresh (default 5 minutes),
 * `retry` how often a failed request is repeated (the delay starts at `retryDelayMs` and doubles).
 * Nothing is fetched while `enabled` is false.
 */
@Composable
fun rememberQuery(
    api: Api,
    path: String,
    params: Map<String, String> = emptyMap(),
    ttlMs: Long = 300_000,
    enabled: Boolean = true,
    retry: Int = 3,
    retryDelayMs: Long = 1000,
): QueryState {
    val key = ArkzenCache.key(path, params)
    var data by remember(key) { mutableStateOf(ArkzenCache.fresh(key, ttlMs)) }
    var isFetching by remember(key) { mutableStateOf(false) }
    var error by remember(key) { mutableStateOf<String?>(null) }
    var version by remember(key) { mutableStateOf(0) }

    LaunchedEffect(key, enabled, version) {
        if (!enabled) return@LaunchedEffect
        if (version == 0 && ArkzenCache.fresh(key, ttlMs) != null) return@LaunchedEffect
        isFetching = true
        var attempt = 0
        var wait = retryDelayMs
        while (true) {
            try {
                data = ArkzenCache.load(key) { api.get(path, params) }
                error = null
                break
            } catch (e: ApiException) {
                // a 4xx answer will not change by asking again
                if (e.status in 400..499 || attempt >= retry) { error = e.message; break }
            } catch (e: kotlinx.coroutines.CancellationException) {
                throw e
            } catch (e: Exception) {
                if (attempt >= retry) { error = e.message ?: "Request failed"; break }
            }
            attempt += 1
            delay(wait)
            wait *= 2
        }
        isFetching = false
    }

    return QueryState(
        data = data,
        isLoading = enabled && data == null && error == null,
        isFetching = isFetching,
        isError = error != null,
        error = error,
        refetch = {
            ArkzenCache.invalidatePrefix(key)
            version += 1
        },
    )
}

@Stable
class MutationState(
    val isLoading: Boolean,
    val isError: Boolean,
    val isSuccess: Boolean,
    val error: String?,
    val data: JsonElement?,
    /** `mutate(path, body)`: sends the request with the hook's method. */
    val mutate: (String, JsonElement?) -> Unit,
    val reset: () -> Unit,
)

/**
 * `useMutation` for screens. `invalidates` lists cache key prefixes (paths) that are dropped after a success,
 * so a `rememberQuery` on the same path loads again the next time it is read.
 */
@Composable
fun rememberMutation(
    api: Api,
    method: String = "POST",
    invalidates: List<String> = emptyList(),
    onSuccess: (JsonElement?) -> Unit = {},
    onError: (String) -> Unit = {},
    onSettled: () -> Unit = {},
): MutationState {
    val scope = rememberCoroutineScope()
    var loading by remember { mutableStateOf(false) }
    var failed by remember { mutableStateOf<String?>(null) }
    var succeeded by remember { mutableStateOf(false) }
    var result by remember { mutableStateOf<JsonElement?>(null) }

    return MutationState(
        isLoading = loading,
        isError = failed != null,
        isSuccess = succeeded,
        error = failed,
        data = result,
        mutate = { path, body ->
            scope.launch {
                loading = true; failed = null; succeeded = false
                try {
                    val answer = api.request(method, path, body)
                    result = answer
                    succeeded = true
                    invalidates.forEach { ArkzenCache.invalidatePrefix(it) }
                    onSuccess(answer)
                } catch (e: kotlinx.coroutines.CancellationException) {
                    throw e
                } catch (e: Exception) {
                    failed = e.message ?: "Request failed"
                    onError(failed!!)
                } finally {
                    loading = false
                    onSettled()
                }
            }
        },
        reset = { loading = false; failed = null; succeeded = false; result = null },
    )
}
