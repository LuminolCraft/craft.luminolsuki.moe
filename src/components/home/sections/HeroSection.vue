<!--
  HeroSection —— 首页头图调度器

  按当前主题在两套完全不同的排版之间切换：
  - 深色：HeroDark  —— 截图轮播背景 + 三层立体字 + 指针倾斜（文字固定白，不跟主题）
  - 浅色：HeroLight —— 截图轮播 + Canvas 点阵潮汐 + 白字居中（指针推开点、点击激波）

  为什么不共用一套：两套的图形语言完全不同 —— 深色是照片 + 立体字，浅色是照片 + 点阵交互；
  各自按主题的字色/对比度调过，硬套一套会两头都不对。

  主题由 useBitsTokens 驱动（reactive），切换 data-theme 时立即换排版，不等任何加载。
-->
<script setup lang="ts">
import { computed } from 'vue'
import { useBitsTokens } from '@/bits/bits-tokens'
import HeroDark from './HeroDark.vue'
import HeroLight from './HeroLight.vue'

const tokens = useBitsTokens()
const isDark = computed(() => tokens.isDark)
</script>

<template>
  <HeroDark v-if="isDark" />
  <HeroLight v-else />
</template>
