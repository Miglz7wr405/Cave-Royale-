import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig(({ mode }) => (mode === 'preview'
  ? { plugins: [react()], base: './', build: { outDir: 'dist-preview' } }
  : { plugins: [react()] }))
