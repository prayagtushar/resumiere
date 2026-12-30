import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    testTimeout: 90_000,
    globalSetup: 'tests/helpers/ownTemp.ts',
    projects: [
      { extends: true, test: { name: 'node', include: ['tests/**/*.test.ts'] } },
      { extends: true, test: { name: 'dom', include: ['tests/**/*.test.tsx'], environment: 'happy-dom' } }
    ]
  }
})
