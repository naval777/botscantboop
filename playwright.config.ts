import { defineConfig } from '@playwright/test'

const port = process.env.PORT || '5173'
const url = 'http://localhost:' + port

export default defineConfig({
  testDir: 'tests',
  use: { baseURL: url },
  webServer: {
    command: process.env.PORT ? `npx vite --port ${port} --strictPort` : 'npm run dev',
    url,
    reuseExistingServer: !process.env.PORT,
  },
  timeout: 30000,
})
