<!--
  Three.js 头图对照页（临时，选定后删除本视图、路由与 src/components/hero-lab3d）

  进页面强制 data-theme=light，离开时还原：三个方案都是浅色纸底上的 3D，
  深色主题下看会失去意义。
-->
<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import Lab3DA from '@/components/hero-lab3d/Lab3DA.vue'
import Lab3DB from '@/components/hero-lab3d/Lab3DB.vue'
import Lab3DC from '@/components/hero-lab3d/Lab3DC.vue'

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
  { id: 'lab3d-a', tag: 'D', name: '体素区块' },
  { id: 'lab3d-b', tag: 'E', name: '体素星球' },
  { id: 'lab3d-c', tag: 'F', name: '建造现场' },
]
</script>

<template>
  <div class="h3">
    <nav class="h3__nav">
      <a v-for="it in ITEMS" :key="it.id" :href="`#${it.id}`">
        <b>{{ it.tag }}</b
        ><span>{{ it.name }}</span>
      </a>
    </nav>

    <section id="lab3d-a" class="h3__item"><Lab3DA /></section>
    <section id="lab3d-b" class="h3__item"><Lab3DB /></section>
    <section id="lab3d-c" class="h3__item"><Lab3DC /></section>
  </div>
</template>

<style scoped>
.h3 {
  background: #fafafa;
}

.h3__nav {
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
.h3__nav a {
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
.h3__nav a:hover {
  background: rgba(109, 79, 208, 0.1);
}
.h3__nav b {
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: #6d4fd0;
}

.h3__item {
  scroll-margin-top: 0;
}

@media (max-width: 560px) {
  .h3__nav {
    left: 50%;
    transform: translateX(-50%);
    bottom: 10px;
  }
  .h3__nav span {
    display: none;
  }
}
</style>
