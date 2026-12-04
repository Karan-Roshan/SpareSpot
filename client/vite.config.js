import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // MapLibre starts its worker as an ES module worker (see components/find/SpotsMap.jsx).
  worker: { format: 'es' },
  server: {
    proxy: { '/api': 'http://localhost:5000' },
  },
})
