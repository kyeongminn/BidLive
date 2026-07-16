import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 8084,
    open: false
  },
  build: {
    outDir: '../backend/src/main/resources/dist',
    emptyOutDir: true,
    sourcemap: false
  }
})
