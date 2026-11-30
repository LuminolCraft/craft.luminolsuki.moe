<!--
  页脚示例 B —— 巨型字标 + 横向链接行

  结构：一条横铺的 LUMINOLCRAFT 字标（描边字，无限横向滚动，鼠标悬停暂停）
        → 三组链接横排（标签在左、链接在右，像目录条目）
        → 一条 meta 行
  特点：背景透明，接住上面那层网格；文字即图形，页脚本身成为版面收尾。
-->
<script setup lang="ts">
import CountUp from '@/components/bits/CountUp.vue'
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
</script>

<template>
  <footer class="fm">
    <!-- 字标：整行重复两遍，滚动位移 50% 就能无缝接上 -->
    <div class="fm__marquee" aria-hidden="true">
      <div class="fm__track">
        <span v-for="i in 2" :key="i" class="fm__word">
          LuminolCraft<i class="fm__dot" />since&nbsp;2025<i class="fm__dot" />
        </span>
      </div>
    </div>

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

      <div class="fm__meta">
        <div class="fm__facts">
          <span>版本 <a :href="SERVER_COMMITS" target="_blank" rel="noopener noreferrer">{{ VERSION }}</a></span>
          <span>已运行 <CountUp :to="UPTIME_DAYS" :duration="1.2" /> 天</span>
          <span>字体 <a :href="CREDITS[0]!.href" target="_blank" rel="noopener noreferrer">MiSans</a></span>
          <span>托管 <a :href="CREDITS[1]!.href" target="_blank" rel="noopener noreferrer">Netlify</a></span>
          <span>头像 <a :href="CREDITS[2]!.href" target="_blank" rel="noopener noreferrer">MCHeads</a></span>
        </div>
        <p class="fm__legal">© 2025–2026 LuminolCraft · 与 Mojang Studios 无关</p>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.fm {
  position: relative;
  padding: 40px 0 26px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 8%, transparent);
  /* 背景透明：让 body 那层网格一路铺到页脚，收尾不留色块 */
  background: transparent;
  color: var(--color-footer-text);
  overflow: hidden;
}

/* —— 巨型字标 —— */
.fm__marquee {
  position: relative;
  width: 100%;
  padding: 10px 0 6px;
  overflow: hidden;
  mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);
}
.fm__track {
  display: flex;
  width: max-content;
  animation: fm-scroll 38s linear infinite;
}
.fm__marquee:hover .fm__track {
  animation-play-state: paused;
}
.fm__word {
  display: inline-flex;
  align-items: baseline;
  gap: 0.18em;
  padding-right: 0.18em;
  font-size: clamp(56px, 11vw, 168px);
  font-weight: 700;
  letter-spacing: -0.04em;
  line-height: 1.18;
  white-space: nowrap;
  color: transparent;
  -webkit-text-stroke: 1px color-mix(in srgb, var(--text-color) 22%, transparent);
}
/* 用真圆点而不是「·」字形：字放大到 150px 时该字形会撑成方块 */
.fm__dot {
  align-self: center;
  width: 0.1em;
  height: 0.1em;
  border-radius: 50%;
  background: color-mix(in srgb, var(--primary-color) 60%, transparent);
}
@keyframes fm-scroll {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(-50%);
  }
}

/* —— 链接行 —— */
.fm__wrap {
  max-width: 1120px;
  margin: 0 auto;
  padding: 0 32px;
}
.fm__rows {
  margin-top: 26px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 8%, transparent);
}
.fm__row {
  display: grid;
  grid-template-columns: 84px 1fr;
  gap: 20px;
  align-items: baseline;
  padding: 14px 0;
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

/* —— meta —— */
.fm__meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 24px;
  padding-top: 16px;
  font-family: var(--font-mono);
  font-size: 11px;
  opacity: 0.58;
}
.fm__facts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
}
.fm__facts span {
  white-space: nowrap;
}
.fm__facts a {
  color: inherit;
  text-decoration: none;
}
.fm__facts a:hover {
  color: var(--primary-color);
  opacity: 0.9;
}
.fm__legal {
  margin: 0;
  font-family: var(--font-primary);
  font-size: 11.5px;
}

@media (max-width: 860px) {
  .fm__wrap {
    padding: 0 20px;
  }
  .fm__row {
    grid-template-columns: 1fr;
    gap: 6px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .fm__track {
    animation: none;
  }
}
</style>
