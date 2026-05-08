/// <reference types="vite/client" />

// Type the Vite-injected env we actually consume so consumers get
// autocomplete + a compile-time error if the build forgets VITE_API_URL.
interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
