/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative asset paths so the build works from any folder, not only a domain root.
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
  },
})
