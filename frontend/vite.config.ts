import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The end-to-end tests run their own servers on other ports, set through these variables.
const apiPort = process.env.API_PORT ?? '8000'
const webPort = Number(process.env.WEB_PORT ?? 5173)

export default defineConfig({
  plugins: [react()],
  server: {
    port: webPort,
    strictPort: true,
    proxy: { '/api': `http://127.0.0.1:${apiPort}` },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/test-setup.ts',
        'src/test-utils.tsx',
        'src/main.tsx',
      ],
      thresholds: { lines: 80 },
    },
  },
})
