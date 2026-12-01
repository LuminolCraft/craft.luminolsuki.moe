<!--
  浅色头图对照页（临时，选定后删除本视图、路由与 src/components/hero-lab）

  进页面强制 data-theme=light，离开时还原：三个方案都是浅色排版，
  在深色主题下看会失去意义。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import LabA from '@/components/hero-lab/LabA.vue'
import LabB from '@/components/hero-lab/LabB.vue'
import LabC from '@/components/hero-lab/LabC.vue'

let previous: string | null = null

onMounted(() => {
  const root = document.documentElement
  previous = root.getAttribute('data-theme')
  root.setAttribute('data-theme', 'light')
  root.style.background = '#fafafa'
})

onBeforeUnmount(() => {
  const root = document.documentElement
  if (previous) root.setAttribute('data-theme', previous)
  else root.removeAttribute('data-theme')
  root.style.background = ''
})

const ITEMS = [
  { id: 'lab-a', tag: 'A', name: '矢量图版' },
  { id: 'lab-b', tag: 'B', name: '线框方块' },
  { id: 'lab-c', tag: 'C', name: '可变字排版' },
]
</script>

<template>
  <div class="hl">
    <nav class="hl__nav">
      <a v-for="it in ITEMS" :key="it.id" :href="`#${it.id}`">
        <b>{{ it.tag }}</b
        >{{ it.name }}
      </a>
    </nav>

    <section id="lab-a" class="hl__item"><LabA /></section>
    <section id="lab-b" class="hl__item"><LabB /></section>
    <section id="lab-c" class="hl__item"><LabC /></section>
  </div>
</template>

<style scoped>
.hl {
  background: #fafafa;
}

/* 固定在左下角的小导航，只在本页出现 */
.hl__nav {
  position: fixed;
  left: 18px;
  bottom: 18px;
  z-index: 50;
  display: flex;
  gap: 6px;
  padding: 6px;
  border: 1px solid rgba(25, 20, 35, 0.12);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 24px -12px rgba(25, 20, 35, 0.28);
}
.hl__nav a {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 7px 13px;
  border-radius: 999px;
  font-size: 12px;
  color: #4a4358;
  text-decoration: none;
  transition: background-color 0.16s ease;
}
.hl__nav a:hover {
  background: rgba(109, 79, 208, 0.1);
}
.hl__nav b {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: #6d4fd0;
}

.hl__item {
  scroll-margin-top: 0;
}

@media (max-width: 560px) {
  .hl__nav {
    left: 50%;
    transform: translateX(-50%);
    bottom: 10px;
  }
}
</style>
