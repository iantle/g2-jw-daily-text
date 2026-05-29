import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api/daily': {
        target: 'https://ilev.in',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/daily/, '/daily/json.php'),
      },
    },
  },
})
