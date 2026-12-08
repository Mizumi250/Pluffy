// ARKZEN SvelteKit — ambient module declarations (kept apart from app.d.ts, which is a module)
declare module '*.module.css' {
  const classes: Record<string, string>
  export default classes
}
