import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 首屏静态壳的 SSR 构建（只产出构建期预渲染用的模块，不进客户端 bundle）：
//   src/shell/entry.ts → .shell-ssr/shell.mjs
// 由 scripts/inject-shell.mjs 在客户端构建完成后 import 并注入 dist/index.html。
// 与主 vite.config.ts 隔离，避免 manualChunks / 插件影响。
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  logLevel: 'warn',
  build: {
    ssr: 'src/shell/entry.ts',
    outDir: '.shell-ssr',
    emptyOutDir: true,
    minify: false,
    target: 'node20',
    sourcemap: false,
    rollupOptions: {
      output: { format: 'es', entryFileNames: 'shell.mjs' },
    },
  },
})
