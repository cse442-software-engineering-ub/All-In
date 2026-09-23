import react from '@vitejs/plugin-react'
import { defineConfig, resolveConfig } from 'vite'

const urlBase = '/CSE442/2026-Fall/cse-442ae/'
//const urlBase = '/'

// https://vite.dev/config/
export default defineConfig({
  base: '/CSE442/2026-Fall/cse-442ae/',
  plugins: [react()],
  server:{
   '/api': {
    target: 'http://localhost',
    changeOrigin: true,
    secure: false,
   }
  }
})
