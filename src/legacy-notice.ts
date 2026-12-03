/**
 * 旧域名换站通知页。
 *
 * `craft.luminolsuki.moe` 与 `luminolcraft.com` 指向同一个 Netlify 站点
 * （CNAME → luminolcraft.netlify.app），构建产物只有一份，托管层无法按域名
 * 分流（Netlify 的 `_redirects` 没有 host 条件）。因此由入口按 hostname 判断：
 * 旧域只渲染这张静态页，**不初始化 Vue 应用**——不挂路由、不发任何业务请求，
 * 等于停运，只留一句说明。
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
  body[data-legacy-notice] {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #0a0b10;
    color: #e8eaf2;
    font-family: "MiSans", -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans SC", sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  body[data-legacy-notice][data-theme="light"] {
    background: #f6f7fb;
    color: #16181f;
  }
  .lg-card {
    width: min(560px, calc(100vw - 48px));
    padding: 44px 40px 36px;
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.09);
    box-shadow: 0 24px 80px rgba(0, 0, 0, 0.45);
    text-align: center;
  }
  body[data-legacy-notice][data-theme="light"] .lg-card {
    background: #fff;
    border-color: rgba(16, 18, 28, 0.08);
    box-shadow: 0 18px 60px rgba(16, 18, 28, 0.1);
  }
  .lg-kicker {
    margin: 0 0 14px;
    font-size: 11px;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: #8b93ad;
  }
  .lg-title {
    margin: 0 0 16px;
    font-size: 26px;
    line-height: 1.35;
    font-weight: 600;
  }
  .lg-desc {
    margin: 0 0 28px;
    font-size: 14px;
    line-height: 1.9;
    color: #9aa2b8;
  }
  body[data-legacy-notice][data-theme="light"] .lg-desc { color: #5b6274; }
  .lg-desc strong { color: #cdd4ea; font-weight: 600; }
  body[data-legacy-notice][data-theme="light"] .lg-desc strong { color: #16181f; }
  .lg-btn {
    display: inline-block;
    padding: 13px 30px;
    border-radius: 999px;
    background: #e8eaf2;
    color: #0a0b10;
    font-size: 14px;
    font-weight: 600;
    text-decoration: none;
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }
  .lg-btn:hover { transform: translateY(-1px); box-shadow: 0 10px 28px rgba(232, 234, 242, 0.18); }
  .lg-foot {
    margin: 22px 0 0;
    font-size: 12px;
    color: #6c7488;
  }
</style>
<div class="lg-card">
  <p class="lg-kicker">Site moved</p>
  <h1 class="lg-title">站点已迁移至新域名</h1>
  <p class="lg-desc">
    LuminolCraft 官网已迁移到 <strong>luminolcraft.com</strong>。<br />
    这个旧地址即将停止服务，请更新你的书签。
  </p>
  <a class="lg-btn" href="https://luminolcraft.com">前往 luminolcraft.com</a>
  <p class="lg-foot">游戏内服务器地址同样是 luminolcraft.com</p>
</div>
`

export function mountLegacyNotice(): void {
  document.title = '站点已迁移 · LuminolCraft'
  // 沿用 index.html 里已判定的主题（避免通知页与用户选择冲突）
  document.body.dataset.legacyNotice = ''
  document.body.dataset.theme = document.documentElement.getAttribute('data-theme') ?? 'dark'
  document.body.innerHTML = NOTICE_HTML
}
