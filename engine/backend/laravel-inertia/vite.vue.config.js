// ============================================================
// ARKZEN — Vite Config (Laravel+Inertia, Vue entry) v1.0
//
// Used by the vue-inertia stack. The React entry keeps vite.config.js;
// the two never run at the same time (one inertia stack is active).
//   input           resources/js/vue/app.ts (+ the shared app.css)
//   buildDirectory  public/build-vue — app.blade.php names it in @vite()
//   aliases         @/arkzen/core* → resources/js/vue/arkzen/core (synced by
//                   the vue-inertia builder), @ → resources/js/vue
// ============================================================
import { defineConfig } from 'vite'
import laravel from 'laravel-vite-plugin'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import wasm from 'vite-plugin-wasm'
import path from 'path'

export default defineConfig({
    plugins: [
        tailwindcss(),   // TW4 — must be before laravel()
        wasm(),
        laravel({
            input: ['resources/css/app.css', 'resources/js/vue/app.ts'],
            buildDirectory: 'build-vue',
            refresh: true,
        }),
        vue({
            template: {
                // Inertia/Laravel serve assets from public/: keep absolute URLs as-is
                transformAssetUrls: { base: null, includeAbsolute: false },
            },
        }),
    ],
    resolve: {
        alias: [
            {
                find: '@/arkzen/core/adapters',
                replacement: path.resolve(__dirname, 'resources/js/vue/arkzen/core/adapters'),
            },
            {
                find: '@/arkzen/core',
                replacement: path.resolve(__dirname, 'resources/js/vue/arkzen/core'),
            },
            {
                find: '@',
                replacement: path.resolve(__dirname, 'resources/js/vue'),
            },
        ],
    },
    server: {
        host: '0.0.0.0',
        port: 5173,
        origin: 'http://localhost:5173',
        cors: {
            origin: 'http://localhost:8000',
        },
        watch: {
            ignored: ['**/storage/framework/views/**', '**/vendor/**'],
        },
    },
})
