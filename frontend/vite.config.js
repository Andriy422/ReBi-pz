import { posts } from './src/domain/entities/defaultPosts.js'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'public-blog-content',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'blog-posts.json', source: JSON.stringify(posts) })
      },
    },
  ],
  server: {
    proxy: {
      '/uploads': 'http://127.0.0.1:5001',
      '/api': {
        target: 'http://127.0.0.1:5001',
        changeOrigin: true,
      },
    },
  },
})
