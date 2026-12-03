#!/usr/bin/env node
/**
 * 首屏体积门禁。
 *
 * 背景：首页优化过两轮（3D 异步、折叠线以下区块异步、字体表非阻塞、bootstrap 拆包），
 * 但仓库里没有任何东西挡住回潮——随便往 bootstrap 的 import 图里加个大依赖，
 * 明年又回到 690KB 也没人发现。
 *
 * 口径只锁「首屏必然要下的 JS」：entry（index.html 里 <script type="module"> 指的那个）
 * + bootstrap + 被入口 modulepreload 一起拉下来的 vue-vendor / gsap + 英文语言包。
 * 必须异步的大件（three / NewsDetail / 各种区块 chunk）不设上限，它们不在首屏路径上。
 *
 * 用法：pnpm build-only && pnpm check:budget
 * 阈值按 2026-12-03 实测留约 10% 余量（bootstrap 452KB / 165.8KB gz，首屏合计 ~700KB / 232KB gz）。
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const ASSETS = 'dist/assets'
const HTML = 'dist/index.html'
const KB = 1024

/** 按文件名前缀认块，单个文件上限（raw / gzip，单位 KB） */
const FILE_BUDGET = {
  'bootstrap-': { raw: 520, gzip: 190 },
  'vue-vendor-': { raw: 180, gzip: 65 },
  'gsap-': { raw: 80, gzip: 32 },
  'en-': { raw: 60, gzip: 20 },
}

/** 首屏全部块合计（raw / gzip，单位 KB；en 语言包中文用户不下，不计入合计） */
const FIRST_SCREEN_BUDGET = { raw: 720, gzip: 262 }

const html = readFileSync(HTML, 'utf-8')
const entry = html.match(/<script type="module"[^>]*src="\/assets\/([^"]+)"/)?.[1]
if (!entry) {
  console.error(`${HTML} 里没找到入口 script，先跑 pnpm build-only`)
  process.exit(1)
}

const files = readdirSync(ASSETS).filter((f) => f.endsWith('.js'))
const firstScreen = [entry, ...files.filter((f) => f !== entry && Object.keys(FILE_BUDGET).some((p) => f.startsWith(p)))]

let failed = false
const rows = []
let totalRaw = 0
let totalGzip = 0

for (const file of firstScreen) {
  const path = join(ASSETS, file)
  const source = readFileSync(path)
  const raw = statSync(path).size / KB
  const gzip = gzipSync(source).length / KB
  const budget = file === entry
    ? { raw: 20, gzip: 10 }
    : FILE_BUDGET[Object.keys(FILE_BUDGET).find((p) => file.startsWith(p))]

  if (!file.startsWith('en-')) {
    totalRaw += raw
    totalGzip += gzip
  }

  const over = raw > budget.raw || gzip > budget.gzip
  if (over) failed = true
  rows.push({
    file,
    raw: raw.toFixed(1),
    gzip: gzip.toFixed(1),
    budget: `${budget.raw} / ${budget.gzip}`,
    status: over ? 'FAIL' : 'ok',
  })
}

console.table(rows)

const total = {
  file: '首屏合计',
  raw: totalRaw.toFixed(1),
  gzip: totalGzip.toFixed(1),
  budget: `${FIRST_SCREEN_BUDGET.raw} / ${FIRST_SCREEN_BUDGET.gzip}`,
  status: totalRaw > FIRST_SCREEN_BUDGET.raw || totalGzip > FIRST_SCREEN_BUDGET.gzip ? 'FAIL' : 'ok',
}
console.table([total])
if (total.status === 'FAIL') failed = true

if (failed) {
  console.error('首屏体积超预算。先确认新依赖是不是该进 bootstrap，再决定抬阈值。')
  process.exit(1)
}
console.log('首屏体积在预算内。')
