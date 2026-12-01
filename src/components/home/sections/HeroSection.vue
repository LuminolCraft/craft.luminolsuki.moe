<!--
  HeroSection —— 首页头图调度

  两套头图完全独立，不共用布局与图形语言：
  - 深色：HeroDark —— 等距体素台 + HUD 读数（扫描/网格/数据，冷色）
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
