import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  esbuild: {
    loader: 'tsx',
    include: /src\/.*\.[jt]sx?$/,
    exclude: [],
  },
  server: {
    proxy: {
      '/api/amazon-complete': {
        target: 'https://completion.amazon.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/amazon-complete/, '/search/complete'),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      },
      '/api/amazon-product': {
        target: 'https://www.amazon.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/amazon-product/, '/dp'),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      }
    }
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'next/link': path.resolve(__dirname, './src/lib/mocks/next-link.jsx'),
      'next/image': path.resolve(__dirname, './src/lib/mocks/next-image.jsx'),
      'next/navigation': path.resolve(__dirname, './src/lib/mocks/next-navigation.js')
    },
  },
})
