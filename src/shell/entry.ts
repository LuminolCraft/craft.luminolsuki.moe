/**
 * 首屏静态壳的 SSR 入口（只用于构建期预渲染，不进客户端 bundle）。
 *
 * 由 vite.shell.config.ts 以 --ssr 方式打包到 .shell-ssr/，
 * scripts/inject-shell.mjs 在客户端构建之后 import 它，拿到
 *   - render(): 壳的 HTML 字符串
 *   - SHELL_CSS: 壳的关键 CSS
 * 再把两者分别替换进 dist/index.html 里预留的 SHELL 占位注释与 CSS 占位注释。
 */
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import HomeShell from './HomeShell.vue'
import { SHELL_CSS } from './shell-css'

export { SHELL_CSS }

export function render(): Promise<string> {
  return renderToString(createSSRApp(HomeShell))
}
