<!--
  HeroSection —— 首页头图调度

  两套头图完全独立，不共用布局与图形语言：
  - 深色：HeroDark —— 夜景体素岛（与浅色同一模型的夜晚版，自发光窗 + 暖点光，不摆任何读数）
  - 浅色：HeroLight —— 纸面排版 + 体素小屋微缩场景 + 可变字（暖白，模型感）
  硬套一套会两头都不对：深色需要「屏幕」，浅色需要「纸」。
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
