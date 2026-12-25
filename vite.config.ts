import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  root: resolve(import.meta.dirname, 'src/renderer'),
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@renderer': resolve(import.meta.dirname, 'src/renderer/src') } },
  clearScreen: false,
  server: { port: 5173, strictPort: true },
  worker: { format: 'es' },
  build: {
    outDir: resolve(import.meta.dirname, 'dist-web'),
    emptyOutDir: true,
    target: 'safari16',
    rollupOptions: {
      input: [resolve(import.meta.dirname, 'src/renderer/index.html'), resolve(import.meta.dirname, 'src/renderer/forms.html')],
      output: {
        manualChunks(id: string) {
          if (id.includes('@codemirror') || id.includes('@lezer')) return 'codemirror'
          if (id.includes('pdfjs-dist')) return 'pdfjs'
          if (id.includes('/docx/')) return 'docx'
          return undefined
        }
      }
    }
  }
})
