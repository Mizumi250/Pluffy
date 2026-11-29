// ext.api: calls to the tatemono's backend. Relative paths (/api/<slug>/...) go to the base URL the extension
// was built with, and the logged-in user's token is added. Returns parsed JSON and throws ApiError on a
// non-2xx answer. For the raw Response (streams, headers) use ext.api.fetch.
import { arkzenFetch, safeJson } from '../core/stores/authStore'
import { resolveApiUrl } from './config'

export class ApiError extends Error {
  status: number
  data:   unknown
  constructor(message: string, status: number, data: unknown) {
    super(message)
    this.name   = 'ApiError'
    this.status = status
    this.data   = data
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await arkzenFetch(path, {
    method,
    ...(body === undefined ? {} : { body: typeof FormData !== 'undefined' && body instanceof FormData ? body : JSON.stringify(body) }),
  })
  if (res.status === 204) return undefined as T

  const data = await safeJson<T & { message?: string }>(res)
  if (!res.ok) throw new ApiError((data as { message?: string } | null)?.message ?? `Request failed (${res.status})`, res.status, data)
  return data
}

export const api = {
  /** The absolute URL a path resolves to. */
  url:    resolveApiUrl,
  fetch:  arkzenFetch,
  get:    <T = unknown>(path: string)                 => request<T>('GET', path),
  post:   <T = unknown>(path: string, body?: unknown) => request<T>('POST', path, body),
  put:    <T = unknown>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch:  <T = unknown>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T = unknown>(path: string)                 => request<T>('DELETE', path),
}
