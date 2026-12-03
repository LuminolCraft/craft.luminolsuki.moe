<!--
  Footer.vue —— 全站页脚

  版式（B 方案）：
  1. 像素横幅：像素字持续横向滚动，指针扫过会把方块挖掉再长回来（见 common/FooterPixelBanner）
  2. 目录式链接：三行 mono 标签 + 行内链接（站内 / 相关 / 推广）
  3. colophon：版本 · 已运行 · 字体 · 托管 · 头像 五格并排，标签在上值在下
  4. 法务行：版权与免责声明

  背景透明：深色模式下让 body 那层网格一路铺到页脚，收尾不留色块。
  版本号走构建期注入 + /.netlify/functions/version；运行天数从开服日算。
-->
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FooterPixelBanner from '@/components/common/FooterPixelBanner.vue'
import CountUp from '@/components/bits/CountUp.vue'
import { appConfig } from '@/config/app-config'

const { t } = useI18n()

/** 构建期注入的版本号（vite define）。必须写裸标识符：define 在编译期替换的是标识符本身，
 *  写成 `globalThis.__APP_VERSION__` 是属性访问，不会被替换，运行时永远是 undefined，
 *  接口一旦失败页脚就会回落成 unknown（env.d.ts 已声明全局 var，类型直接可用） */
const APP_VERSION = __APP_VERSION__

interface FootLink {
  label: string
  href: string
  /** 外链：新窗口打开 */
  out?: boolean
}

interface ColophonCell {
  key: string
  label: string
  value?: string
  href?: string
  count?: number
  act?: boolean
}

const websiteVersion = ref('加载中...')
const websiteFullHash = ref('')
const websiteBranch = ref('main')
const websiteUptime = ref(0)

const canClickVersion = computed(
  () => websiteVersion.value !== '加载中...' && websiteVersion.value !== '计算中...',
)

const displayVersion = computed(() => {
  const v = websiteVersion.value
  if (v === '加载中...' || v === '计算中...') return v
  return v.slice(0, 7)
})

const fetchVersion = async () => {
  const isLocalDev =
    window.location.hostname.includes('localhost') || window.location.hostname.includes('127.0.0.1')

  if (isLocalDev) {
    websiteVersion.value = 'dev'
    websiteFullHash.value = 'dev'
    return
  }

  try {
    const response = await fetch('/.netlify/functions/version', {
      headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
    })
    if (response.ok) {
      const data = await response.json()
      if (data.version && data.version !== 'unknown') {
        websiteVersion.value = data.version
        websiteFullHash.value = data.fullHash || data.version
        websiteBranch.value = data.branch || 'main'
      } else {
        websiteVersion.value = APP_VERSION
        websiteFullHash.value = APP_VERSION
      }
    }
  } catch (error) {
    console.error('获取版本失败:', error)
    websiteVersion.value = APP_VERSION
    websiteFullHash.value = APP_VERSION
  }
}

const calculateUptime = () => {
  const start = new Date('2025-07-23T11:57:00+08:00')
  websiteUptime.value = Math.floor((Date.now() - start.getTime()) / 86400000)
}

const goToVersionCommit = () => {
  if (!canClickVersion.value) return
  const repo = 'https://github.com/LuminolCraft/craft.luminolsuki.moe'
  // 有完整 40 位 hash 时跳到那一次提交的 diff 页（直接看改了哪些文件）；
  // hash 不完整（本地 dev / 接口只给了短哈希）退回分支提交列表
  const hash = websiteFullHash.value
  const url = hash && hash.length >= 40 ? `${repo}/commit/${hash}` : `${repo}/commits/${websiteBranch.value || 'main'}`
  window.open(url, '_blank', 'noopener,noreferrer')
}

/** 三行目录：站内 / 相关 / 推广 */
const rows = computed<{ key: string; links: FootLink[] }[]>(() => [
  {
    key: 'site',
    links: [
      { label: t('common.home'), href: '/' },
      { label: t('common.rules'), href: '/SimpleRules' },
      { label: t('common.support'), href: '/Support' },
      { label: t('common.news'), href: '/news' },
      { label: t('common.assistant'), href: '/Luminol' },
    ],
  },
  {
    key: 'link',
    links: [
      { label: t('footer.qqGroup'), href: 'https://qm.qq.com/q/39rZKHurJe', out: true },
      { label: t('footer.minecraftServerList'), href: 'https://www.mczfw.cn/', out: true },
      { label: t('footer.afdian'), href: 'https://afdian.com/a/Luminol', out: true },
      { label: t('footer.github'), href: 'https://github.com/LuminolCraft/', out: true },
    ],
  },
  {
    key: 'post',
    links: [
      { label: 'MineBBS', href: 'https://www.minebbs.com/threads/luminolcraft.35730/', out: true },
      { label: 'mcmod 找服玩', href: 'https://play.mcmod.cn/sv20188263.html', out: true },
      { label: 'McFun', href: 'https://www.mcshuo.com/thread-3298-1-1.html', out: true },
      { label: 'Klpbbs', href: 'https://klpbbs.com/thread-162318-1-1.html', out: true },
    ],
  },
])

const colophon = computed<ColophonCell[]>(() => [
  { key: 'version', label: t('footer.version'), value: displayVersion.value, act: true },
  { key: 'uptime', label: t('footer.uptime'), count: websiteUptime.value },
  {
    key: 'font',
    label: t('footer.colFont'),
    value: 'MiSans',
    href: 'https://hyperos.mi.com/font/',
  },
  { key: 'host', label: t('footer.colHost'), value: 'Netlify', href: 'https://www.netlify.com/' },
  { key: 'avatar', label: t('footer.colAvatar'), value: 'MCHeads', href: 'https://mc-heads.net' },
])

onMounted(() => {
  fetchVersion()
  calculateUptime()
})
</script>

<template>
  <footer class="fm">
    <FooterPixelBanner />

    <div class="fm__wrap">
      <div class="fm__rows">
        <div v-for="r in rows" :key="r.key" class="fm__row">
          <span class="fm__label">{{ r.key }}</span>
          <div class="fm__links">
            <a
              v-for="l in r.links"
              :key="l.href"
              :href="l.href"
              :target="l.out ? '_blank' : undefined"
              :rel="l.out ? 'noopener noreferrer' : undefined"
            >
              {{ l.label }}
            </a>
          </div>
        </div>
      </div>

      <dl class="fm__colophon">
        <div v-for="c in colophon" :key="c.key">
          <dt>{{ c.label }}</dt>
          <dd>
            <button
              v-if="c.act"
              type="button"
              :class="{ 'is-clickable': canClickVersion }"
              @click="goToVersionCommit"
            >
              {{ c.value }}
            </button>
            <span v-else-if="c.count !== undefined"
              ><CountUp :to="c.count" :duration="1.2" /> {{ t('footer.upday') }}</span
            >
            <a v-else :href="c.href" target="_blank" rel="noopener noreferrer">{{ c.value }}</a>
          </dd>
        </div>
      </dl>

      <div v-if="appConfig.showFooterCopyright" class="fm__legal">
        <p>{{ t('footer.copyright', { year: '2025-2026' }) }}</p>
        <p class="fm__disclaimer">{{ t('footer.disclaimer') }}</p>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.fm {
  --fm-ink: color-mix(in srgb, var(--text-color) 90%, transparent);
  --fm-dim: color-mix(in srgb, var(--text-color) 58%, transparent);
  --fm-hair: color-mix(in srgb, var(--text-color) 8%, transparent);
  position: relative;
  padding: 34px 0 22px;
  border-top: 1px solid var(--fm-hair);
  /* 背景透明：让 body 那层网格一路铺到页脚，收尾不留色块 */
  background: transparent;
  color: var(--fm-dim);
  overflow: hidden;
}

.fm__wrap {
  max-width: 1120px;
  margin: 0 auto;
  padding: 0 32px;
}

/* —— 目录式链接 —— */
.fm__rows {
  margin-top: 12px;
  border-top: 1px solid var(--fm-hair);
}
.fm__row {
  display: grid;
  grid-template-columns: 84px 1fr;
  gap: 20px;
  align-items: baseline;
  padding: 13px 0;
  border-bottom: 1px solid color-mix(in srgb, var(--text-color) 6%, transparent);
}
.fm__label {
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--primary-color);
  opacity: 0.8;
}
.fm__links {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 22px;
}
.fm__links a {
  position: relative;
  font-size: 13px;
  color: var(--fm-dim);
  text-decoration: none;
  padding-bottom: 1px;
}
.fm__links a::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 1px;
  background: var(--primary-color);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}
.fm__links a:hover {
  color: var(--fm-ink);
}
.fm__links a:hover::after {
  transform: scaleX(1);
}

/* —— colophon —— */
.fm__colophon {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  margin: 0;
  padding: 16px 0 4px;
}
.fm__colophon > div {
  padding: 0 16px;
  border-left: 1px solid var(--fm-hair);
}
.fm__colophon > div:first-child {
  padding-left: 0;
  border-left: 0;
}
.fm__colophon dt {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--fm-dim);
  opacity: 0.75;
}
.fm__colophon dd {
  margin: 4px 0 0;
  font-size: 13.5px;
  color: var(--fm-ink);
  font-variant-numeric: tabular-nums;
}
.fm__colophon dd a,
.fm__colophon dd button {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: inherit;
  text-decoration: none;
  border-bottom: 1px solid color-mix(in srgb, currentColor 30%, transparent);
}
.fm__colophon dd button {
  cursor: default;
}
.fm__colophon dd button.is-clickable {
  cursor: pointer;
}
.fm__colophon dd a:hover,
.fm__colophon dd button.is-clickable:hover {
  color: var(--primary-color);
  border-bottom-color: color-mix(in srgb, var(--primary-color) 50%, transparent);
}

/* —— 法务 —— */
.fm__legal {
  margin: 14px 0 0;
  padding-top: 12px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 6%, transparent);
  font-size: 11.5px;
  color: var(--fm-dim);
}
.fm__legal p {
  margin: 0;
}
.fm__disclaimer {
  margin-top: 4px !important;
  opacity: 0.75;
  max-width: 88ch;
}

@media (max-width: 860px) {
  .fm__wrap {
    padding: 0 20px;
  }
  .fm__row {
    grid-template-columns: 1fr;
    gap: 6px;
  }
  .fm__colophon {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 0;
  }
  .fm__colophon > div:nth-child(odd) {
    padding-left: 0;
    border-left: 0;
  }
}
</style>
