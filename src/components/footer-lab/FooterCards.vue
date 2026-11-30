<!--
  页脚示例 C —— 状态卡 + 链接卡网格

  结构：左边一张「服务器状态」卡（BorderGlow 跟随鼠标的光边，主数字用 CountUp）
        → 右边 8 张链接小卡（GlareHover 斜向扫光）
        → 一排推广帖 + 一条 meta 行
  特点：页脚不再是「一堆文字居中」，而是一块可扫读的信息区；状态卡给数字，卡片给入口。
-->
<script setup lang="ts">
import BorderGlow from '@/components/bits/BorderGlow.vue'
import GlareHover from '@/components/bits/GlareHover.vue'
import CountUp from '@/components/bits/CountUp.vue'
import {
  COL_PROMO,
  CREDITS,
  QQ_GROUP,
  SERVER_COMMITS,
  UPTIME_DAYS,
  VERSION,
} from './footer-data'

const cards = [
  { tag: '规则', label: '服务器规则', href: '/SimpleRules' },
  { tag: '支持', label: '支持我们', href: '/Support' },
  { tag: '动态', label: '新闻', href: '/news' },
  { tag: '助手', label: '社区助手', href: '/Luminol' },
  { tag: '社群', label: 'QQ 群', href: QQ_GROUP, out: true },
  { tag: '代码', label: 'GitHub', href: 'https://github.com/LuminolCraft/', out: true },
  { tag: '赞助', label: '爱发电', href: 'https://afdian.com/a/Luminol', out: true },
  { tag: '榜单', label: 'MC 服务器列表', href: 'https://www.mczfw.cn/', out: true },
]
</script>

<template>
  <footer class="fc">
    <div class="fc__wrap">
      <div class="fc__grid">
        <BorderGlow
          class="fc__status"
          :border-radius="8"
          background-color="color-mix(in srgb, var(--background-color) 72%, transparent)"
          glow-color="265 78 62"
          :glow-radius="42"
          :cone-spread="28"
        >
          <p class="fc__label">status / 运行状态</p>
          <p class="fc__big"><CountUp :to="UPTIME_DAYS" :duration="1.4" /><em>天</em></p>
          <dl class="fc__facts">
            <div><dt>子服</dt><dd>2</dd></div>
            <div><dt>地图重置</dt><dd>0</dd></div>
            <div><dt>版本</dt><dd>{{ VERSION }}</dd></div>
          </dl>
          <a class="fc__join" :href="QQ_GROUP" target="_blank" rel="noopener noreferrer">
            加入 QQ 群 <span aria-hidden="true">→</span>
          </a>
        </BorderGlow>

        <div class="fc__cards">
          <GlareHover
            v-for="c in cards"
            :key="c.href"
            bare
            :border-radius="'6px'"
            :glare-color="'#a78bfa'"
            :glare-opacity="0.22"
            :glare-size="220"
            class="fc__cardwrap"
          >
            <a
              class="fc__card"
              :href="c.href"
              :target="c.out ? '_blank' : undefined"
              :rel="c.out ? 'noopener noreferrer' : undefined"
            >
              <span class="fc__tag">{{ c.tag }}</span>
              <span class="fc__name">{{ c.label }}</span>
              <span class="fc__go" aria-hidden="true">↗</span>
            </a>
          </GlareHover>
        </div>
      </div>

      <div class="fc__promo">
        <span class="fc__label">post / 推广帖</span>
        <a
          v-for="p in COL_PROMO"
          :key="p.href"
          :href="p.href"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ p.label }}
        </a>
      </div>

      <div class="fc__meta">
        <div class="fc__credits">
          <span>版本 <a :href="SERVER_COMMITS" target="_blank" rel="noopener noreferrer">{{ VERSION }}</a></span>
          <span>字体 <a :href="CREDITS[0]!.href" target="_blank" rel="noopener noreferrer">MiSans</a></span>
          <span>托管 <a :href="CREDITS[1]!.href" target="_blank" rel="noopener noreferrer">Netlify</a></span>
          <span>头像 <a :href="CREDITS[2]!.href" target="_blank" rel="noopener noreferrer">MCHeads</a></span>
        </div>
        <p class="fc__legal">© 2025–2026 LuminolCraft · 非 Mojang 官方站点</p>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.fc {
  position: relative;
  padding: 48px 0 26px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 8%, transparent);
  background: transparent;
  color: var(--color-footer-text);
}
.fc__wrap {
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 32px;
}

.fc__grid {
  display: grid;
  grid-template-columns: 288px minmax(0, 1fr);
  align-items: start;
  gap: 16px;
}

/* —— 状态卡 —— */
.fc__status {
  padding: 18px;
  /* BorderGlow 只有悬停才亮边，静态下补一条基础描边 */
  border: 1px solid color-mix(in srgb, var(--text-color) 9%, transparent);
}
.fc__label {
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--primary-color);
  opacity: 0.85;
}
.fc__big {
  margin: 10px 0 12px;
  display: flex;
  align-items: baseline;
  gap: 6px;
  font-size: 40px;
  font-weight: 650;
  letter-spacing: -0.03em;
  line-height: 1;
  color: var(--text-color);
  font-variant-numeric: tabular-nums;
}
.fc__big em {
  font-style: normal;
  font-size: 13px;
  font-weight: 500;
  color: var(--color-footer-text);
  opacity: 0.65;
}
.fc__facts {
  margin: 0 0 16px;
  display: grid;
  gap: 4px;
  font-size: 12px;
}
.fc__facts > div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 3px 0;
  border-bottom: 1px dashed color-mix(in srgb, var(--text-color) 8%, transparent);
}
.fc__facts dt {
  color: var(--color-footer-text);
  opacity: 0.6;
}
.fc__facts dd {
  margin: 0;
  font-family: var(--font-mono);
  color: var(--text-color);
}
.fc__join {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 550;
  color: var(--primary-color);
  text-decoration: none;
}
.fc__join:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* —— 链接卡 —— */
.fc__cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  /* 两行固定高度，和左边状态卡差不多高；别让卡片被拉长成一张空表格 */
  grid-auto-rows: 96px;
  gap: 10px;
}
.fc__cardwrap {
  display: block;
  height: 100%;
}
.fc__card {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  height: 100%;
  min-height: 84px;
  padding: 12px 13px;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, var(--text-color) 9%, transparent);
  background: color-mix(in srgb, var(--background-color) 55%, transparent);
  text-decoration: none;
  transition:
    border-color 0.2s,
    transform 0.2s;
}
.fc__card:hover {
  border-color: color-mix(in srgb, var(--primary-color) 45%, transparent);
  transform: translateY(-2px);
}
.fc__tag {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: var(--text-secondary);
  opacity: 0.7;
}
.fc__name {
  padding-right: 20px;
  font-size: 13px;
  font-weight: 550;
  color: var(--text-color);
}
.fc__go {
  position: absolute;
  right: 12px;
  bottom: 10px;
  font-size: 12px;
  color: var(--primary-color);
  opacity: 0.35;
  transition:
    opacity 0.2s,
    transform 0.2s;
}
.fc__card:hover .fc__go {
  opacity: 0.9;
  transform: translate(1px, -1px);
}

/* —— 推广帖 —— */
.fc__promo {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 7%, transparent);
}
.fc__promo a {
  font-size: 12px;
  color: var(--color-footer-text);
  text-decoration: none;
}
.fc__promo a:hover {
  color: var(--primary-color);
}

/* —— meta —— */
.fc__meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 24px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 7%, transparent);
  font-family: var(--font-mono);
  font-size: 11px;
  opacity: 0.58;
}
.fc__credits {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
}
.fc__credits a {
  color: inherit;
  text-decoration: none;
}
.fc__credits a:hover {
  color: var(--primary-color);
  opacity: 0.9;
}
.fc__legal {
  margin: 0;
  font-family: var(--font-primary);
  font-size: 11.5px;
}

@media (max-width: 980px) {
  .fc__grid {
    grid-template-columns: 1fr;
  }
  .fc__cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 860px) {
  .fc {
    padding: 40px 0 22px;
  }
  .fc__wrap {
    padding: 0 20px;
  }
}
</style>
