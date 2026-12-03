/**
 * 旧域名换站通知页。
 *
 * `craft.luminolsuki.moe` 与 `luminolcraft.com` 指向同一个 Netlify 站点
 * （CNAME → luminolcraft.netlify.app），构建产物只有一份，托管层无法按域名
 * 分流（Netlify 的 `_redirects` 没有 host 条件）。因此由入口按 hostname 判断：
 * 旧域只渲染这张静态页，**不初始化 Vue 应用**——不挂路由、不发任何业务请求，
 * 等于停运，只留一句说明。
 *
 * 视觉与站内 404 页同源（纸 + 印章 + 像素点阵 + 等宽标注）：
 * 404 那张纸写「404 / 已作废」，这张写「301 / 已迁移」。
 * 但这里只有 HTML + CSS，不带 three.js / Vue —— 旧域不该为一张通知页下载 1 MB 脚本。
 * 点阵背景用两层 CSS 径向渐变近似 404 的 Dither（Bayer 抖动），不再引入 WebGL。
 *
 * 旧域正式下线后，删掉本文件与 `main.ts` 里的分流即可，没有其他耦合。
 */

/** 已停用的旧域名。精确匹配，不做后缀匹配（避免 x.craft.luminolsuki.moe.evil.com 之类误命中）。 */
export const LEGACY_HOSTS: readonly string[] = ['craft.luminolsuki.moe']

export function isLegacyHost(host: string = window.location.hostname): boolean {
  return LEGACY_HOSTS.includes(host)
}

const NOTICE_HTML = `
<style>
  html, body { margin: 0; padding: 0; }

  /* 色板与站内主题变量同值：浅色 #fafafa / #2c3e50 / #9370db，深色 #010102 / #f2eefc / #a78bfa */
  body[data-legacy-notice] {
    --lg-bg: #010102;
    --lg-ink: #f2eefc;
    --lg-ink-2: rgba(242, 238, 252, 0.64);
    --lg-ink-3: rgba(242, 238, 252, 0.36);
    --lg-accent: #a78bfa;
    --lg-line: rgba(167, 139, 250, 0.18);
    --lg-dot: rgba(167, 139, 250, 0.55);
    --lg-paper-shadow: 0 30px 90px rgba(0, 0, 0, 0.62);
    min-height: 100vh;
    min-height: 100dvh;
    display: flex;
    background: var(--lg-bg);
    color: var(--lg-ink);
    font-family: 'MiSans VF', 'MiSans', -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans SC', sans-serif;
    -webkit-font-smoothing: antialiased;
    overflow-x: hidden;
  }
  body[data-legacy-notice][data-theme='light'] {
    --lg-bg: #fafafa;
    --lg-ink: #2c3e50;
    --lg-ink-2: rgba(44, 62, 80, 0.66);
    --lg-ink-3: rgba(44, 62, 80, 0.42);
    --lg-accent: #9370db;
    --lg-line: rgba(147, 112, 219, 0.24);
    --lg-dot: rgba(147, 112, 219, 0.5);
    --lg-paper-shadow: 0 26px 64px rgba(44, 62, 80, 0.16);
  }

  .lg-shell {
    position: relative;
    flex: 1;
    /* 点阵铺到 shell 外一圈再让动画漂移，横向必须裁掉，否则整页会多出滚动条；
       纵向允许滚动：小屏（667 高）放不下一屏时不能把内容切掉 */
    overflow-x: hidden;
    overflow-y: auto;
    display: grid;
    grid-template-rows: auto 1fr auto;
    padding: 26px clamp(20px, 4vw, 48px) 24px;
  }

  /* ---------- 背景：像素点阵（近似 404 的 Dither），只在右半聚拢 ---------- */
  /* 固定定位：点阵是「背景纸纹」，不随内容滚动，也不会把 scrollHeight 撑出空白 */
  .lg-dither {
    position: fixed;
    inset: -10%;
    z-index: 0;
    pointer-events: none;
    opacity: 0.78;
    background: radial-gradient(52% 46% at 68% 42%, rgba(147, 112, 219, 0.16), transparent 72%);
    -webkit-mask-image: radial-gradient(64% 60% at 70% 40%, #000 0%, rgba(0, 0, 0, 0.5) 52%, transparent 82%);
    mask-image: radial-gradient(64% 60% at 70% 40%, #000 0%, rgba(0, 0, 0, 0.5) 52%, transparent 82%);
    animation: lg-drift 22s linear infinite;
  }
  .lg-dither::before,
  .lg-dither::after {
    content: '';
    position: absolute;
    inset: 0;
    background-image: radial-gradient(var(--lg-dot) 1px, transparent 1.15px);
    background-size: 9px 9px;
  }
  .lg-dither::before {
    opacity: 0.5;
    background-position: 0 0;
  }
  /* 第二层错开半格：两层交错才像抖动的疏密，而不是规整的网点 */
  .lg-dither::after {
    opacity: 0.32;
    background-size: 9px 9px, 9px 9px;
    background-position: 4.5px 4.5px;
  }
  @keyframes lg-drift {
    from { transform: translate3d(0, 0, 0); }
    to { transform: translate3d(-9px, 9px, 0); }
  }

  /* ---------- 顶部 / 底部等宽标注 ---------- */
  .lg-top,
  .lg-foot {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    font-size: 10.5px;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    font-variant-numeric: tabular-nums;
    color: var(--lg-ink-3);
  }
  .lg-top span:first-child {
    color: var(--lg-ink-2);
    letter-spacing: 0.26em;
  }

  /* ---------- 主区：左文案 / 右纸条 ---------- */
  .lg-main {
    position: relative;
    z-index: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 0.86fr);
    align-items: center;
    gap: clamp(36px, 5vw, 84px);
    width: min(1120px, 100%);
    margin: 0 auto;
    padding: clamp(28px, 5vh, 64px) 0;
  }

  .lg-kicker {
    margin: 0 0 18px;
    font-size: 11px;
    letter-spacing: 0.24em;
    text-transform: uppercase;
    color: var(--lg-accent);
  }

  .lg-title {
    margin: 0 0 20px;
    font-size: clamp(2rem, 3.6vw, 3.15rem);
    line-height: 1.16;
    font-weight: 600;
    letter-spacing: -0.02em;
  }

  .lg-desc {
    margin: 0 0 30px;
    max-width: 30em;
    font-size: 15px;
    line-height: 1.9;
    color: var(--lg-ink-2);
  }
  .lg-desc strong {
    color: var(--lg-ink);
    font-weight: 600;
  }

  .lg-btn {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 13px 26px;
    border-radius: 9999px;
    background: var(--lg-accent);
    color: #0b0714;
    font-size: 15px;
    font-weight: 600;
    text-decoration: none;
    box-shadow: 0 10px 30px color-mix(in srgb, var(--lg-accent) 32%, transparent);
    transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease;
  }
  .lg-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 16px 40px color-mix(in srgb, var(--lg-accent) 42%, transparent);
  }
  .lg-btn:focus-visible {
    outline: 2px solid var(--lg-accent);
    outline-offset: 3px;
  }
  .lg-btn .lg-arrow {
    font-size: 13px;
    transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .lg-btn:hover .lg-arrow {
    transform: translateX(3px);
  }

  .lg-note {
    margin: 22px 0 0;
    font-size: 12px;
    line-height: 1.7;
    letter-spacing: 0.02em;
    color: var(--lg-ink-3);
  }

  /* ---------- 纸条：404 那张「已作废」的兄弟，「已迁移」 ---------- */
  .lg-paper-wrap {
    display: flex;
    justify-content: center;
  }

  .lg-paper {
    position: relative;
    width: min(420px, 100%);
    padding: 22px 26px 18px;
    background: #fdfdfd;
    color: #1a1a1a;
    box-shadow: 0 1px 0 rgba(0, 0, 0, 0.06), var(--lg-paper-shadow);
    transform: rotate(-1.6deg);
    transform-origin: 50% 60%;
    animation: lg-paper-in 720ms cubic-bezier(0.22, 1, 0.36, 1) both;
    transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 320ms ease;
  }
  .lg-paper:hover {
    transform: rotate(-0.6deg) translateY(-4px);
    box-shadow: 0 1px 0 rgba(0, 0, 0, 0.06), 0 40px 100px rgba(0, 0, 0, 0.5);
  }
  /* 右下折角：纸是纸，不是卡片 */
  .lg-paper::after {
    content: '';
    position: absolute;
    right: 0;
    bottom: 0;
    width: 34px;
    height: 34px;
    background: linear-gradient(225deg, #ececec 0 48%, transparent 50%);
  }

  @keyframes lg-paper-in {
    from {
      opacity: 0;
      transform: rotate(-4deg) translateY(18px);
    }
    to {
      opacity: 1;
      transform: rotate(-1.6deg) translateY(0);
    }
  }

  .lg-paper__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 11px;
    border-bottom: 1px solid rgba(26, 26, 26, 0.85);
  }
  .lg-paper__brand {
    font-size: 10px;
    font-weight: 500;
    letter-spacing: 0.2em;
    text-transform: uppercase;
  }
  .lg-paper__stamp {
    padding: 2px 8px;
    border: 2px solid #1a1a1a;
    border-radius: 2px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.22em;
    transform: rotate(-6deg);
    opacity: 0.55;
  }

  .lg-paper__body {
    padding: 12px 0 10px;
  }
  .lg-paper__code {
    margin: 0;
    font-size: 58px;
    font-weight: 600;
    line-height: 1;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }
  .lg-paper__title {
    margin: 10px 0 0;
    font-size: 17px;
    font-weight: 600;
    line-height: 1.4;
  }
  .lg-paper__desc {
    margin: 6px 0 0;
    font-size: 12.5px;
    line-height: 1.75;
    opacity: 0.62;
    word-break: break-all;
  }
  .lg-paper__desc span {
    display: block;
    letter-spacing: 0.04em;
    font-variant-numeric: tabular-nums;
  }

  .lg-paper__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-top: 10px;
    border-top: 1px dashed rgba(26, 26, 26, 0.3);
    font-size: 9.5px;
    font-weight: 500;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    opacity: 0.55;
    font-variant-numeric: tabular-nums;
  }

  /* ---------- 窄屏：文案 → 纸条，居中 ---------- */
  @media (max-width: 900px) {
    .lg-shell {
      padding: 20px 20px 22px;
    }
    .lg-main {
      grid-template-columns: minmax(0, 1fr);
      gap: 32px;
      padding: 24px 0 28px;
      text-align: center;
      justify-items: center;
    }
    .lg-desc {
      margin-left: auto;
      margin-right: auto;
    }
    .lg-title {
      font-size: clamp(1.75rem, 7.4vw, 2.4rem);
    }
    .lg-desc {
      font-size: 14px;
    }
    .lg-paper {
      width: min(360px, 100%);
      padding: 18px 20px 16px;
      animation: none;
    }
    .lg-paper__code {
      font-size: 46px;
    }
    .lg-top,
    .lg-foot {
      font-size: 9.5px;
      letter-spacing: 0.14em;
    }
    .lg-foot span:first-child {
      max-width: 60%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .lg-dither,
    .lg-paper {
      animation: none;
    }
    .lg-btn,
    .lg-paper,
    .lg-btn .lg-arrow {
      transition: none;
    }
  }
</style>

<div class="lg-shell">
  <div class="lg-dither" aria-hidden="true"></div>

  <div class="lg-top">
    <span>LuminolCraft</span>
    <span>Legacy host · 301</span>
  </div>

  <main class="lg-main">
    <div class="lg-copy">
      <p class="lg-kicker">// Site moved</p>
      <h1 class="lg-title">站点已迁移至新域名</h1>
      <p class="lg-desc">
        LuminolCraft 官网已搬到 <strong>luminolcraft.com</strong>。<br />
        这个旧地址即将停止服务，请更新你的书签。
      </p>
      <a class="lg-btn" href="https://luminolcraft.com">
        前往 luminolcraft.com<span class="lg-arrow" aria-hidden="true">→</span>
      </a>
      <p class="lg-note">游戏内服务器地址同样是 luminolcraft.com</p>
    </div>

    <div class="lg-paper-wrap">
      <div class="lg-paper">
        <div class="lg-paper__head">
          <span class="lg-paper__brand">LuminolCraft</span>
          <span class="lg-paper__stamp">已迁移</span>
        </div>
        <div class="lg-paper__body">
          <p class="lg-paper__code">301</p>
          <p class="lg-paper__title">这个地址搬走了</p>
          <p class="lg-paper__desc">
            <span>HOST: craft.luminolsuki.moe</span>
            <span>MOVED TO: luminolcraft.com</span>
          </p>
        </div>
        <div class="lg-paper__foot">
          <span>Moved permanently</span>
          <span>ERR_HOST_RETIRED</span>
        </div>
      </div>
    </div>
  </main>

  <div class="lg-foot">
    <span>craft.luminolsuki.moe</span>
    <span>→ luminolcraft.com</span>
  </div>
</div>
`

export function mountLegacyNotice(): void {
  document.title = '站点已迁移 · LuminolCraft'
  // 沿用 index.html 里已判定的主题（避免通知页与用户选择冲突）
  document.body.dataset.legacyNotice = ''
  document.body.dataset.theme = document.documentElement.getAttribute('data-theme') ?? 'dark'
  document.body.innerHTML = NOTICE_HTML
}
