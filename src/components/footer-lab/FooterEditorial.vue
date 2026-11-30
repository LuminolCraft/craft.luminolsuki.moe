<!--
  页脚示例 A —— 编辑部式四栏

  结构：品牌行（左：标识 + 一句话 / 右：StarBorder 包的行动按钮）
        → 四条链接栏（站内 / 相关 / 推广 / 关于）
        → 一条 meta 行（版本 · 运行天数 · 版权 · 致谢）
  特点：左对齐、栏目标题用 mono 小字当「眉批」，适合内容型站点；法律信息收在最后一行，不占主体。
-->
<script setup lang="ts">
import StarBorder from '@/components/bits/StarBorder.vue'
import CountUp from '@/components/bits/CountUp.vue'
import {
  COL_LINKS,
  COL_PROMO,
  COL_RELATED,
  CREDITS,
  QQ_GROUP,
  SERVER_COMMITS,
  UPTIME_DAYS,
  VERSION,
} from './footer-data'

const cols = [
  { title: 'site / 站内', links: COL_LINKS },
  { title: 'link / 相关', links: COL_RELATED },
  { title: 'post / 推广', links: COL_PROMO },
  { title: 'about / 关于', links: CREDITS },
]
</script>

<template>
  <footer class="fe">
    <div class="fe__wrap">
      <div class="fe__top">
        <div class="fe__brand">
          <p class="fe__mark">Luminol<span>Craft</span></p>
          <p class="fe__tag">两张地图，一台机器，三年未重置。</p>
        </div>
        <StarBorder
          as="a"
          :href="QQ_GROUP"
          target="_blank"
          rel="noopener noreferrer"
          color="var(--primary-color)"
          class="fe__cta"
        >
          加入 QQ 群
          <span aria-hidden="true">→</span>
        </StarBorder>
      </div>

      <div class="fe__cols">
        <div v-for="c in cols" :key="c.title" class="fe__col">
          <p class="fe__label">{{ c.title }}</p>
          <ul>
            <li v-for="l in c.links" :key="l.href">
              <a
                :href="l.href"
                :target="l.out ? '_blank' : undefined"
                :rel="l.out ? 'noopener noreferrer' : undefined"
              >
                {{ l.label }}
                <span v-if="l.out" class="fe__arrow" aria-hidden="true">↗</span>
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div class="fe__meta">
        <div class="fe__facts">
          <a :href="SERVER_COMMITS" target="_blank" rel="noopener noreferrer">版本 {{ VERSION }}</a>
          <span>已运行 <CountUp :to="UPTIME_DAYS" :duration="1.2" /> 天</span>
          <span>字体 MiSans · 托管 Netlify</span>
        </div>
        <p class="fe__legal">© 2025–2026 LuminolCraft · 非 Mojang 官方站点，与 Mojang Studios 无关</p>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.fe {
  position: relative;
  background: var(--bases-footer-background-color);
  color: var(--color-footer-text);
  padding: 64px 0 28px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 8%, transparent);
}
/* 顶部一点冷光，避免整块纯色像贴上去的 */
.fe::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: 220px;
  pointer-events: none;
  background: radial-gradient(
    70% 100% at 18% 0%,
    color-mix(in srgb, var(--primary-color) 12%, transparent),
    transparent 70%
  );
}

.fe__wrap {
  position: relative;
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 32px;
}

/* —— 品牌行 —— */
.fe__top {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 28px;
}
.fe__mark {
  margin: 0;
  font-size: 20px;
  font-weight: 650;
  letter-spacing: -0.02em;
  color: var(--text-color);
}
.fe__mark span {
  color: var(--primary-color);
}
.fe__tag {
  margin: 6px 0 0;
  font-size: 12.5px;
  color: var(--color-footer-text);
  opacity: 0.62;
}
.fe__cta {
  flex: none;
  text-decoration: none;
  /* StarBorder 内层样式走这三个变量，别直接改 padding —— 那层是 .star-content */
  --star-radius: 6px;
  --star-pad: 11px 20px;
  --star-ink: var(--text-color);
  --star-bg: color-mix(in srgb, var(--primary-color) 12%, var(--background-color));
  --star-border-color: color-mix(in srgb, var(--primary-color) 32%, transparent);
  transition: --star-bg 0.2s;
}
.fe__cta:hover {
  --star-bg: color-mix(in srgb, var(--primary-color) 20%, var(--background-color));
}

/* —— 四条链接栏 —— */
.fe__cols {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 32px;
  padding: 28px 0 30px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 8%, transparent);
}
.fe__label {
  margin: 0 0 12px;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--primary-color);
  opacity: 0.85;
}
.fe__col ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.fe__col li + li {
  margin-top: 2px;
}
.fe__col a {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 0;
  font-size: 13px;
  color: var(--color-footer-text);
  text-decoration: none;
  transition:
    color 0.18s,
    transform 0.18s;
}
.fe__col a:hover {
  color: var(--text-color);
  transform: translateX(3px);
}
.fe__arrow {
  font-size: 11px;
  opacity: 0;
  transform: translateX(-3px);
  transition:
    opacity 0.18s,
    transform 0.18s;
}
.fe__col a:hover .fe__arrow {
  opacity: 0.7;
  transform: translateX(0);
}

/* —— meta 行 —— */
.fe__meta {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 24px;
  padding-top: 18px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 8%, transparent);
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--color-footer-text);
  opacity: 0.62;
}
.fe__facts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 18px;
}
.fe__facts a {
  color: inherit;
  text-decoration: none;
  border-bottom: 1px solid color-mix(in srgb, currentColor 35%, transparent);
}
.fe__facts a:hover {
  color: var(--primary-color);
}
.fe__legal {
  margin: 0;
  font-family: var(--font-primary);
  font-size: 11.5px;
}

@media (max-width: 860px) {
  .fe {
    padding: 48px 0 24px;
  }
  .fe__wrap {
    padding: 0 20px;
  }
  .fe__top {
    align-items: flex-start;
    flex-direction: column;
  }
  .fe__cols {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 26px 20px;
  }
}
</style>
