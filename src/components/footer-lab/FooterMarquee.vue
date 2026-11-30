<!--
  页脚示例 B —— 像素横幅 + 目录式链接 + 版本信息

  横幅：FooterPixelBanner（像素字持续滚动，鼠标扫过会把方块挖掉再长回来，不打断滚动）
  链接：三行目录条目（mono 标签 + 行内链接），悬停时下划线从左展开
  colophon：版本 / 已运行 / 字体 / 托管 / 头像 五格并排、带分隔线 —— 比原来那串裸值好认，
            又不至于像 C 方案那样做成卡片
-->
<script setup lang="ts">
import CountUp from '@/components/bits/CountUp.vue'
import FooterPixelBanner from './FooterPixelBanner.vue'
import {
  COL_LINKS,
  COL_PROMO,
  COL_RELATED,
  CREDITS,
  SERVER_COMMITS,
  UPTIME_DAYS,
  VERSION,
} from './footer-data'

const rows = [
  { title: 'site', links: COL_LINKS },
  { title: 'link', links: COL_RELATED },
  { title: 'post', links: COL_PROMO },
]

const colophon = [
  { label: '版本', value: VERSION, href: SERVER_COMMITS },
  { label: '已运行', count: true },
  { label: '字体', value: 'MiSans', href: CREDITS[0]!.href },
  { label: '托管', value: 'Netlify', href: CREDITS[1]!.href },
  { label: '头像', value: 'MCHeads', href: CREDITS[2]!.href },
]
</script>

<template>
  <footer class="fm">
    <FooterPixelBanner />

    <div class="fm__wrap">
      <div class="fm__rows">
        <div v-for="r in rows" :key="r.title" class="fm__row">
          <span class="fm__label">{{ r.title }}</span>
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
        <div v-for="c in colophon" :key="c.label">
          <dt>{{ c.label }}</dt>
          <dd>
            <template v-if="c.count"><CountUp :to="UPTIME_DAYS" :duration="1.2" /> 天</template>
            <a v-else-if="c.href" :href="c.href" target="_blank" rel="noopener noreferrer">{{ c.value }}</a>
            <template v-else>{{ c.value }}</template>
          </dd>
        </div>
      </dl>

      <p class="fm__legal">© 2025–2026 LuminolCraft · 非 Mojang 官方站点，与 Mojang Studios 无关</p>
    </div>
  </footer>
</template>

<style scoped>
.fm {
  position: relative;
  padding: 34px 0 22px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 8%, transparent);
  /* 背景透明：让 body 那层网格一路铺到页脚，收尾不留色块 */
  background: transparent;
  color: var(--color-footer-text);
  overflow: hidden;
}

.fm__wrap {
  max-width: 1120px;
  margin: 0 auto;
  padding: 0 32px;
}

/* —— 链接行 —— */
.fm__rows {
  margin-top: 12px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 8%, transparent);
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
  color: var(--color-footer-text);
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
  color: var(--text-color);
}
.fm__links a:hover::after {
  transform: scaleX(1);
}

/* —— colophon：五格并排，标签在上、值在下 —— */
.fm__colophon {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  margin: 0;
  padding: 16px 0 4px;
}
.fm__colophon > div {
  padding: 0 16px;
  border-left: 1px solid color-mix(in srgb, var(--text-color) 8%, transparent);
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
  color: var(--color-footer-text);
  opacity: 0.5;
}
.fm__colophon dd {
  margin: 4px 0 0;
  font-size: 13.5px;
  color: var(--text-color);
  font-variant-numeric: tabular-nums;
}
.fm__colophon dd a {
  color: inherit;
  text-decoration: none;
  border-bottom: 1px solid color-mix(in srgb, currentColor 30%, transparent);
}
.fm__colophon dd a:hover {
  color: var(--primary-color);
  border-bottom-color: color-mix(in srgb, var(--primary-color) 50%, transparent);
}

.fm__legal {
  margin: 14px 0 0;
  padding-top: 12px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 6%, transparent);
  font-size: 11.5px;
  color: var(--color-footer-text);
  opacity: 0.55;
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
