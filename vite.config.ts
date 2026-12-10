import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // relative asset paths so the build works at /Personal-Website/ on GitHub Pages and on any later custom domain
  base: './',
  plugins: [react()],
})
