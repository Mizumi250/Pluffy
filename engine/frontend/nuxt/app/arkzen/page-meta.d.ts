// Page meta the engine writes into every generated route file.
declare module '#app' {
  interface PageMeta {
    tatemono?: string
    auth?: boolean
  }
}
declare module 'vue-router' {
  interface RouteMeta {
    tatemono?: string
    auth?: boolean
  }
}
export {}
