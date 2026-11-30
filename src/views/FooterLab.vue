<!--
  FooterLab —— 页脚三个版式示例（临时对照页，不进导航）

  A 编辑部式四栏：左品牌 + 四条链接栏 + meta 行，StarBorder 包行动按钮
  B 巨型字标：横铺描边字 + 三行目录式链接 + meta 行，背景透明接住网格
  C 状态卡 + 链接卡：BorderGlow 状态卡 + GlareHover 扫光卡片 + 推广 + meta
  选定一版后并进 Footer.vue，本页随之删除。
-->
<script setup lang="ts">
import FooterEditorial from '@/components/footer-lab/FooterEditorial.vue'
import FooterMarquee from '@/components/footer-lab/FooterMarquee.vue'
import FooterCards from '@/components/footer-lab/FooterCards.vue'

const variants = [
  {
    tag: 'A',
    name: '编辑部式四栏',
    desc: '左对齐、栏目标题当眉批；法律信息收进最后一行。最稳，和正文的阅读节奏一致。',
    comp: FooterEditorial,
  },
  {
    tag: 'B',
    name: '巨型字标',
    desc: '整幅 LUMINOLCRAFT 描边字横滚，背景透明让网格铺到底；链接做成目录条目。最有收尾感。',
    comp: FooterMarquee,
  },
  {
    tag: 'C',
    name: '状态卡 + 链接卡',
    desc: '左边一张运行状态卡（天数计数 + BorderGlow 光边），右边八张 GlareHover 扫光入口卡。信息密度最高。',
    comp: FooterCards,
  },
]
</script>

<template>
  <main class="fl">
    <header class="fl__head">
      <p class="fl__kicker">lab / footer</p>
      <h1 class="fl__title">页脚三个版式</h1>
      <p class="fl__lead">
        用的都是现有页脚里的链接与文案，只重排结构与交互。三版背景处理不同：A 实底、B 透明接网格、C 卡片浮在底色上，
        往下滚看接缝更准。选定后我并进 <code>Footer.vue</code>。
      </p>
    </header>

    <section v-for="v in variants" :key="v.tag" class="fl__item">
      <div class="fl__meta">
        <span class="fl__tag">{{ v.tag }}</span>
        <div>
          <h2>{{ v.name }}</h2>
          <p>{{ v.desc }}</p>
        </div>
      </div>

      <div class="fl__demo">
        <div class="fl__tail">
          <p class="fl__tail-kicker">previous section</p>
          <p class="fl__tail-text">上一屏的内容收尾 —— 用来核对页脚接缝是否干净。</p>
        </div>
        <component :is="v.comp" />
      </div>
    </section>

    <p class="fl__foot">三版都只用了仓库里已有的 bits（StarBorder / BorderGlow / GlareHover / CountUp）。</p>
  </main>
</template>

<style scoped>
.fl {
  max-width: 1180px;
  margin: 0 auto;
  padding: 120px 0 120px;
}
.fl__head {
  padding: 0 32px;
}
.fl__kicker {
  margin: 0 0 10px;
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--primary-color);
}
.fl__title {
  margin: 0 0 14px;
  font-size: clamp(1.9rem, 3.4vw, 2.5rem);
  font-weight: 700;
  letter-spacing: -0.03em;
  color: var(--text-color);
}
.fl__lead {
  margin: 0;
  max-width: 62ch;
  font-size: 1rem;
  line-height: 1.85;
  color: var(--text-secondary);
}
.fl__lead code {
  font-family: var(--font-mono);
  font-size: 0.92em;
  color: var(--primary-color);
}

.fl__item {
  margin-top: 72px;
}
.fl__meta {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  padding: 26px 32px 18px;
  border-top: 1px solid var(--border-color);
}
.fl__tag {
  flex: none;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, var(--primary-color) 40%, transparent);
  color: var(--primary-color);
  font-family: var(--font-mono);
  font-size: 12px;
}
.fl__meta h2 {
  margin: 0 0 6px;
  font-size: 1.15rem;
  font-weight: 650;
  color: var(--text-color);
}
.fl__meta p {
  margin: 0;
  max-width: 70ch;
  font-size: 13.5px;
  line-height: 1.75;
  color: var(--text-secondary);
}

/* 示例舞台：背景留空，让页脚自己的底色/透明策略露出来 */
.fl__demo {
  margin: 0 32px;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  overflow: hidden;
}
.fl__tail {
  padding: 34px 32px 40px;
  background: color-mix(in srgb, var(--background-color) 55%, transparent);
}
.fl__tail-kicker {
  margin: 0 0 6px;
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--text-secondary);
  opacity: 0.6;
}
.fl__tail-text {
  margin: 0;
  font-size: 13px;
  color: var(--text-secondary);
  opacity: 0.75;
}

.fl__foot {
  margin: 64px 32px 0;
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-secondary);
  opacity: 0.7;
}

@media (max-width: 860px) {
  .fl {
    padding: 96px 0 88px;
  }
  .fl__head,
  .fl__meta {
    padding-left: 20px;
    padding-right: 20px;
  }
  .fl__demo {
    margin: 0 20px;
  }
  .fl__foot {
    margin-left: 20px;
    margin-right: 20px;
  }
}
</style>
