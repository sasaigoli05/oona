/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "1" in the static demo build: use the in-browser data layer, not an API. */
  readonly VITE_DEMO?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module '*.json' {
  const value: any
  export default value
}
