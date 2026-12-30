/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_REMINDER_SERVICE?: string
  /** Build the preview without login and server. */
  readonly VITE_DEMO?: string
  /** Use the local Firebase emulators. */
  readonly VITE_EMULATOR?: string
}
