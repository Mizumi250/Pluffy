// ============================================================
// ARKZEN Nuxt — engine hub data (dev only)
// Answers GET /api/arkzen/registry from `nuxt dev` through a dev-server
// handler, so it never exists in `nuxt build` / exported projects and runs
// before the /api/** proxy route sees the request. Lives in a module (not a
// Nitro route) so the shared hub reader loads through Node/jiti instead of
// being bundled into the server.
// ============================================================
import { defineNuxtModule, addDevServerHandler } from '@nuxt/kit'
import { defineEventHandler, createError, setResponseHeader } from 'h3'
import path from 'node:path'
import { readHubRegistry } from '../../../shared/arkzen/hub/registry'

export default defineNuxtModule({
  meta: { name: 'arkzen-hub-registry' },
  setup(_options, nuxt) {
    if (!nuxt.options.dev) return
    // rootDir = engine/frontend/nuxt/ ; arkzen.json lives at the repository root
    const repoRoot = path.resolve(nuxt.options.rootDir, '..', '..', '..')
    addDevServerHandler({
      route: '/api/arkzen/registry',
      handler: defineEventHandler((event) => {
        const registry = readHubRegistry(path.join(repoRoot, 'arkzen.json'), repoRoot)
        if (!registry) throw createError({ statusCode: 404, statusMessage: 'Registry not found' })
        setResponseHeader(event, 'Content-Type', 'application/json')
        return registry
      }),
    })
  },
})
