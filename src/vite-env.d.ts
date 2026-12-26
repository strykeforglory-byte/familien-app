/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Build the preview without login and server. */
  readonly VITE_DEMO?: string
  /** Use the local Firebase emulators. */
  readonly VITE_EMULATOR?: string
}
