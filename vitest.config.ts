import { defineConfig } from 'vitest/config'

export default defineConfig({ test: { include: [process.env.FIRESTORE_EMULATOR_HOST ? 'test/firestore.test.ts' : 'test/logic.test.ts'], testTimeout: 20000 } })
