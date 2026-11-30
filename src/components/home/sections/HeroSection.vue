<!--
  HeroSection —— 首页头图调度器

  按当前主题在两套完全不同的排版之间切换：
  - 深色：HeroDark  —— 截图轮播背景 + 三层立体字 + 指针倾斜（文字固定白，不跟主题）
  - 浅色：HeroPaper —— 纸面排版 + Canvas 地形剖面 + SplitText 逐字（居中 + 制图角标）

  为什么不共用一套：深色头图压在暗截图上，文字必须永远白；而浅色页面下方是浅底
  + 细网格，一块黑的头图怎么渐变都接不顺。与其调过渡，不如各给一套。

  主题由 useBitsTokens 驱动（reactive），切换 data-theme 时立即换排版，不等任何加载。
-->
<script setup lang="ts">
import { computed } from 'vue'
import { useBitsTokens } from '@/bits/bits-tokens'
import HeroDark from './HeroDark.vue'
import HeroPaper from './HeroPaper.vue'

const tokens = useBitsTokens()
const isDark = computed(() => tokens.isDark)
</script>

<template>
  <HeroDark v-if="isDark" />
  <HeroPaper v-else />
</template>
