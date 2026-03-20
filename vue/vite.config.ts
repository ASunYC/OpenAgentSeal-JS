import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      'open-agent-seal': resolve(__dirname, '../server/src/index.ts')
    },
    dedupe: ['vue']
  },
  optimizeDeps: {
    exclude: ['open-agent-seal']
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      external: ['child_process', 'fs', 'path', 'os', 'crypto', 'stream', 'util', 'http', 'https', 'net', 'tls', 'zlib', 'url', 'querystring', 'dgram', 'dns', 'module', 'vm', 'readline'],
    }
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true
      },
      '/anthropic': {
        target: 'https://api.anthropic.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/anthropic/, ''),
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            // 移除可能导致 CORS 问题的请求头
            proxyReq.removeHeader('x-stainless-os');
            proxyReq.removeHeader('x-stainless-arch');
            proxyReq.removeHeader('x-stainless-runtime');
            proxyReq.removeHeader('x-stainless-runtime-version');
            proxyReq.removeHeader('x-stainless-package-version');
          });
        }
      }
    }
  }
})
