<!--
  LightLab —— 浅色头图三个方向的对照页（临时，不进导航）

  进页面强制切到浅色主题，离开时还原 —— 这三版都是给浅色做的，深色下看没有意义。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import LightDots from '@/components/hero-light/LightDots.vue'
import LightMagazine from '@/components/hero-light/LightMagazine.vue'
import LightBlocks from '@/components/hero-light/LightBlocks.vue'

const ITEMS = [
  { key: 'a', label: 'A · 点阵潮汐' },
  { key: 'b', label: 'B · 杂志封面' },
  { key: 'c', label: 'C · 方块矩阵' },
]

let prevTheme: string | null = null

onMounted(() => {
  prevTheme = document.documentElement.getAttribute('data-theme')
  document.documentElement.setAttribute('data-theme', 'light')
})

onBeforeUnmount(() => {
  if (prevTheme) document.documentElement.setAttribute('data-theme', prevTheme)
  else document.documentElement.removeAttribute('data-theme')
})

function jump(key: string) {
  document.getElementById(`ll-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>

<template>
  <div class="ll">
    <nav class="ll__nav">
      <button v-for="it in ITEMS" :key="it.key" type="button" @click="jump(it.key)">
        {{ it.label }}
      </button>
    </nav>

    <section id="ll-a" class="ll__item">
      <p class="ll__tag">A · 点阵潮汐 · Canvas 逐点物理</p>
      <LightDots />
    </section>

    <section id="ll-b" class="ll__item">
      <p class="ll__tag">B · 杂志封面 · CSS 3D + SplitText + GlareHover</p>
      <LightMagazine />
    </section>

    <section id="ll-c" class="ll__item">
      <p class="ll__tag">C · 方块矩阵 · Canvas 等距投影</p>
      <LightBlocks />
    </section>
  </div>
</template>

<style scoped>
.ll {
  background: var(--background-color);
  color: var(--text-color);
}
.ll__item {
  position: relative;
}
.ll__tag {
  position: absolute;
  z-index: 5;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  margin: 0;
  padding: 4px 10px;
  border-radius: 4px;
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: color-mix(in srgb, var(--text-color) 55%, transparent);
  background: color-mix(in srgb, var(--background-color) 80%, transparent);
  border: 1px solid color-mix(in srgb, var(--text-color) 12%, transparent);
  white-space: nowrap;
}
.ll__nav {
  position: fixed;
  left: 20px;
  bottom: 20px;
  z-index: 30;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ll__nav button {
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.1em;
  padding: 7px 11px;
  border-radius: 4px;
  border: 1px solid color-mix(in srgb, var(--text-color) 16%, transparent);
  background: color-mix(in srgb, var(--background-color) 88%, transparent);
  color: color-mix(in srgb, var(--text-color) 70%, transparent);
  cursor: pointer;
  text-align: left;
}
.ll__nav button:hover {
  border-color: color-mix(in srgb, var(--primary-color) 55%, transparent);
  color: var(--primary-color);
}
</style>
