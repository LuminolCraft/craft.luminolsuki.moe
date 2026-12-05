/**
 * 把构建期 SSR 出来的首屏静态壳注入 dist/index.html。
 *
 * 前置：1) `vite build`（客户端）2) `vite build -c vite.shell.config.ts`（SSR → .shell-ssr/）
 * 本脚本 import .shell-ssr/shell.mjs，拿到 render() 与 SHELL_CSS，
 * 替换 dist/index.html 里预留的两个标记：
 *   - CSS 占位注释 → 壳的关键 CSS
 *   - HTML 占位注释 → 壳的 SSR HTML
 *
 * 标记缺失（例如有人绕过脚本直接 vite build）时给出警告并按现状退出，不阻断任何流程；
 * dev 不走本脚本，首页壳在 dev 下不存在，页面由 #app 正常渲染（`#shell ~ #app` 选择器未命中）。
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const INDEX = path.resolve('dist/index.html')
const SSR_ENTRY = path.resolve('.shell-ssr/shell.mjs')
const SHELL_MARK = '<!--SHELL-->'
const CSS_MARK = '/*__SHELL_CSS__*/'

if (!fs.existsSync(SSR_ENTRY)) {
  console.warn('[inject-shell] 缺少 .shell-ssr/shell.mjs，跳过壳注入（先跑 vite build -c vite.shell.config.ts）')
  process.exit(0)
}
if (!fs.existsSync(INDEX)) {
  console.warn('[inject-shell] 缺少 dist/index.html，跳过')
  process.exit(0)
}

const mod = await import(pathToFileURL(SSR_ENTRY).href)
const html = await mod.render()
const css = mod.SHELL_CSS

let page = fs.readFileSync(INDEX, 'utf8')
if (!page.includes(SHELL_MARK) || !page.includes(CSS_MARK)) {
  console.warn('[inject-shell] index.html 里没找到壳占位标记（可能已注入或标记被移除），跳过')
  process.exit(0)
}

page = page.replace(CSS_MARK, css).replace(SHELL_MARK, html)
fs.writeFileSync(INDEX, page)
console.log(`[inject-shell] 已注入首屏壳：html ${html.length}B / css ${css.length}B`)
