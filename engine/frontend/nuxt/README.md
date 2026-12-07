# Nuxt stack

Server rendered Vue (Nuxt 4) for Pluffy tatemonos with `web:*:vue` blocks. Same runtime (`vue-core`) as the `vue` stack.

- Dev: `PLUFF_BACKEND=express npm run dev` (port 3000)
- Server build: `npm run build`, then `npm start` (`node .output/server/index.mjs`)
- Static output: `npm run generate` (`.output/public`)
- Backend address: `BACKEND_URL`, read by the running server on every request

Details: `Documentation/Frontend-Stack-Contract.md`, section 6.10.
