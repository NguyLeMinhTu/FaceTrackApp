import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Cho phép truy cập từ LAN
    host: '0.0.0.0',
    port: 5173,

    // HTTPS cho camera hoạt động trên tất cả thiết bị
    https: {
      key: fs.readFileSync(path.join(__dirname, 'certs/server.key')),
      cert: fs.readFileSync(path.join(__dirname, 'certs/server.crt')),
    },

    // Proxy API calls to the backend to avoid CORS in dev
    proxy: {
      '/api': {
        target: 'http://192.168.1.75:8000',
        changeOrigin: true,
        secure: false,
        // do not rewrite path; keep /api prefix so backend routes like /api/v1/login work
      },
    },

    // Hot module replacement cho LAN
    hmr: {
      host: '192.168.1.75',
      port: 5173,
      protocol: 'wss',  // WebSocket Secure
    },
  },
})
