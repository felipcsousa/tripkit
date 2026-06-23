import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    include: ['src/**/__tests__/**/*.test.{js,mjs}', 'src/**/*.test.{js,mjs}'],
    exclude: ['node_modules', 'dist'],
  },
})
