import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const authProxy = { target: 'http://127.0.0.1:3001', changeOrigin: true }

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': authProxy } },
  preview: { proxy: { '/api': authProxy } },
})
