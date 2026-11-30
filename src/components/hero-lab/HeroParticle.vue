<!--
  HeroParticle —— 头图示例 A：粒子字 + 编辑排版

  排版：左对齐、上中下三层（kicker → 粒子品牌字 → 一句话 + 事实行），去掉全部按钮。
  技术：标题不是文本，是 Canvas 粒子 —— 进场时从上空聚拢，指针靠近会被推开，
        点击会整片炸开再重新聚回（ParticleText 内部逻辑）。
  数据：文案与开服天数沿用首页现有内容。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import ParticleText from '@/components/bits/ParticleText.vue'

defineProps<{ compact?: boolean }>()

const TITLE = '与朋友一起，建造属于我们的世界'
const SUB = 'Java 版 · 无需正版账号 · 管理长期活跃，随时可以进来一起玩。'

const DAYS = Math.floor((Date.now() - new Date('2025-07-23T11:57:00+08:00').getTime()) / 86400000)

/** 粒子字只在真正进入视口时才挂载：ParticleText 的聚拢动画跑在 mount 上，
    如果在不可见时挂载（或挂载后遭遇 resize），粒子会一直停在散开状态 */
const hostRef = ref<HTMLElement | null>(null)
const ready = ref(false)
let io: IntersectionObserver | null = null

onMounted(() => {
  const el = hostRef.value
  if (!el) return
  io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        ready.value = true
        io?.disconnect()
      }
    },
    { threshold: 0.25 },
  )
  io.observe(el)
})

onBeforeUnmount(() => io?.disconnect())

const facts = [
  { k: '子服', v: '2' },
  { k: '地图重置', v: '0' },
  { k: '已运行', v: `${DAYS}` },
]
</script>

<template>
  <section ref="hostRef" class="hp" :class="{ 'is-compact': compact }">
    <div class="hp__glow" aria-hidden="true" />

    <div class="hp__inner">
      <p class="hp__kicker">minecraft · 公益服务器</p>

      <div class="hp__brand">
        <ParticleText
          v-if="ready"
          text="LuminolCraft"
          :particle-size="1.6"
          :density="3.2"
          color="rgba(242, 238, 252, 0.92)"
          highlight-color="#a78bfa"
          :scatter="220"
          :gather-duration="1500"
          :stagger="380"
          :pointer-repel="70"
          :repel-radius="150"
          :idle-drift="0.6"
          font-size="clamp(56px, 9.6vw, 150px)"
          :font-weight="700"
          font-family="'MiSans VF', MiSans, -apple-system, 'PingFang SC', sans-serif"
          :glow="true"
        />
      </div>

      <h2 class="hp__title">{{ TITLE }}</h2>

      <div class="hp__rule" aria-hidden="true" />

      <p class="hp__sub">{{ SUB }}</p>

      <dl class="hp__facts">
        <div v-for="f in facts" :key="f.k">
          <dt>{{ f.k }}</dt>
          <dd>{{ f.v }}</dd>
        </div>
      </dl>
    </div>

    <p class="hp__hint" aria-hidden="true">移动指针推开粒子 · 点击炸开</p>
  </section>
</template>

<style scoped>
.hp {
  position: relative;
  min-height: 88vh;
  display: flex;
  align-items: center;
  padding: 120px 0 96px;
  overflow: hidden;
  background: var(--background-color);
}
.hp.is-compact {
  min-height: 0;
  padding: 64px 0 56px;
}

/* 一层很淡的紫光从左上压下来，给粒子字一个「有光源」的环境 */
.hp__glow {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(
      70% 60% at 22% 8%,
      color-mix(in srgb, var(--primary-color) 22%, transparent),
      transparent 70%
    ),
    radial-gradient(50% 40% at 92% 100%, rgba(56, 214, 168, 0.08), transparent 72%);
}

.hp__inner {
  position: relative;
  width: min(1200px, 100% - 64px);
  margin: 0 auto;
}

.hp__kicker {
  margin: 0 0 18px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--primary-color);
}

.hp__brand {
  height: clamp(96px, 15vh, 168px);
}
.hp.is-compact .hp__brand {
  height: clamp(84px, 12vh, 128px);
}

.hp__title {
  margin: 4px 0 0;
  max-width: 26ch;
  font-size: clamp(1.35rem, 2.4vw, 1.95rem);
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: -0.01em;
  color: var(--text-color);
}

.hp__rule {
  width: 96px;
  height: 1px;
  margin: 22px 0;
  background: linear-gradient(
    90deg,
    var(--primary-color),
    color-mix(in srgb, var(--primary-color) 10%, transparent)
  );
}

.hp__sub {
  margin: 0;
  max-width: 46ch;
  font-size: 15px;
  line-height: 1.7;
  color: color-mix(in srgb, var(--text-color) 62%, transparent);
}

.hp__facts {
  display: flex;
  gap: 40px;
  margin: 40px 0 0;
}
.hp__facts div {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.hp__facts dt {
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 45%, transparent);
}
.hp__facts dd {
  margin: 0;
  font-size: 26px;
  font-weight: 650;
  line-height: 1;
  color: var(--text-color);
  font-variant-numeric: tabular-nums;
}

.hp__hint {
  position: absolute;
  right: 32px;
  bottom: 28px;
  margin: 0;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.08em;
  color: color-mix(in srgb, var(--text-color) 40%, transparent);
}

@media (max-width: 900px) {
  .hp {
    padding: 96px 0 72px;
  }
  .hp__inner {
    width: min(1200px, 100% - 40px);
  }
  .hp__facts {
    gap: 26px;
    margin-top: 30px;
  }
  .hp__hint {
    display: none;
  }
}
</style>
