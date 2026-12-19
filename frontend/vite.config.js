import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'
import { posts } from './src/domain/entities/defaultPosts.js'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'compressed-assets',
      apply: 'build',
      enforce: 'post',
      writeBundle({ dir }, bundle) {
        for (const file of Object.values(bundle)) {
          if (!/\.(js|css)$/.test(file.fileName)) continue
          const target = join(dir, file.fileName)
          const data = readFileSync(target)
          if (data.length < 1024) continue
          const source = brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })
          writeFileSync(target + '.br', source)
        }
      },
    },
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
