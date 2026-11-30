<!--
  HeroLab —— 头图三个方案的对照页（临时，不进导航）

  A 粒子字：Canvas 粒子标题，指针推开、点击炸开
  B 切片错位：标题按横条切片，指针拉扯
  C 立体字：三层叠字 + 指针倾斜，背后 Canvas 光带让路

  三版都不带按钮；选中一版后并进 HeroSection，本页删除。
-->
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import HeroParticle from '@/components/hero-lab/HeroParticle.vue'
import HeroSlices from '@/components/hero-lab/HeroSlices.vue'
import HeroTilt from '@/components/hero-lab/HeroTilt.vue'

const items = [
  { key: 'a', tag: 'A', name: '粒子字', hint: '指针推开粒子 · 点击炸开', comp: HeroParticle },
  { key: 'b', tag: 'B', name: '切片错位', hint: '指针拉扯标题 · 快速划过更明显', comp: HeroSlices },
  { key: 'c', tag: 'C', name: '立体字', hint: '指针倾斜三层字 · 光带让路', comp: HeroTilt },
]

const active = ref('a')
const rootRef = ref<HTMLElement | null>(null)

function go(key: string) {
  active.value = key
  document.getElementById(`hl-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

onMounted(() => {
  const el = rootRef.value
  if (!el) return
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          const k = (e.target as HTMLElement).dataset.key
          if (k) active.value = k
        }
      }
    },
    { threshold: 0.5 },
  )
  el.querySelectorAll('.hl__item').forEach((n) => io.observe(n))
})
</script>

<template>
  <div ref="rootRef" class="hl">
    <!-- 固定侧栏：三版之间跳转 -->
    <nav class="hl__nav" aria-label="方案切换">
      <button
        v-for="it in items"
        :key="it.key"
        type="button"
        :class="{ 'is-active': active === it.key }"
        @click="go(it.key)"
      >
        <span>{{ it.tag }}</span>{{ it.name }}
      </button>
    </nav>

    <section
      v-for="it in items"
      :id="`hl-${it.key}`"
      :key="it.key"
      class="hl__item"
      :data-key="it.key"
    >
      <div class="hl__bar">
        <span class="hl__tag">{{ it.tag }}</span>
        <b>{{ it.name }}</b>
        <span class="hl__hint">{{ it.hint }}</span>
      </div>
      <component :is="it.comp" />
    </section>

    <p class="hl__foot">
      三版都去掉了原有两个按钮，只留排版、标题技术与指针交互；全部为实时渲染，可直接操作。
    </p>
  </div>
</template>

<style scoped>
.hl {
  position: relative;
  background: var(--background-color);
}

.hl__nav {
  /* 放左下角：标题有的方案会压到左侧 120px 以内，居中竖排会挡字 */
  position: fixed;
  left: 24px;
  bottom: 24px;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.hl__nav button {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, var(--text-color) 12%, transparent);
  background: color-mix(in srgb, var(--background-color) 72%, transparent);
  color: color-mix(in srgb, var(--text-color) 62%, transparent);
  font-family: var(--font-primary);
  font-size: 12px;
  cursor: pointer;
  backdrop-filter: blur(8px);
  transition:
    color 0.18s,
    border-color 0.18s;
}
.hl__nav button span {
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--primary-color);
}
.hl__nav button.is-active {
  color: var(--text-color);
  border-color: color-mix(in srgb, var(--primary-color) 55%, transparent);
}

.hl__item {
  position: relative;
  scroll-margin-top: 0;
}

/* 每个方案顶部一条细信息栏，避免两版看不出分界 */
.hl__bar {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 14px 32px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 8%, transparent);
  border-bottom: 1px solid color-mix(in srgb, var(--text-color) 8%, transparent);
  font-size: 12.5px;
  color: color-mix(in srgb, var(--text-color) 55%, transparent);
}
.hl__tag {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 5px;
  border: 1px solid color-mix(in srgb, var(--primary-color) 40%, transparent);
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--primary-color);
}
.hl__bar b {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-color);
}
.hl__hint {
  margin-left: auto;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.04em;
}

.hl__foot {
  margin: 0;
  padding: 22px 32px 28px;
  border-top: 1px solid color-mix(in srgb, var(--text-color) 8%, transparent);
  font-family: var(--font-mono);
  font-size: 11px;
  color: color-mix(in srgb, var(--text-color) 40%, transparent);
}

@media (max-width: 900px) {
  .hl__nav {
    display: none;
  }
  .hl__bar {
    padding: 12px 20px;
  }
  .hl__hint {
    display: none;
  }
}
</style>
