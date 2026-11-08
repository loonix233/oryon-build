import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3001,
    host: true,
    allowedHosts: ['neural-junior-dates-adelaide.trycloudflare.com'],
    proxy: {
      '/api': {
        target: process.env.ORYON_API_URL ?? 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@/components': path.resolve(__dirname, 'src/components'),
      '@/lib': path.resolve(__dirname, 'src/lib'),
      // Acceso opcional al código compartido del proyecto Next.
      '@oryon': path.resolve(__dirname, '../src'),
      '@oryon/components': path.resolve(__dirname, '../src/components'),
      '@oryon/lib': path.resolve(__dirname, '../src/lib'),
    },
  },
})