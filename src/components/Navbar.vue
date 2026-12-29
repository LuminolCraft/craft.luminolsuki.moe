<template>
  <nav ref="navRef" :class="{ 'navbar-fixed': appConfig.navbarFixed }">
    <!-- 抽屉开关：移动端汉堡与桌面右抽屉触发器共用这一个 checkbox（键盘可达，视觉隐藏） -->
    <input
      id="burger"
      ref="burgerInput"
      type="checkbox"
      class="burger-input"
      role="button"
      :aria-expanded="menuOpen"
      aria-controls="side-nav"
      aria-label="更多入口"
      @change="onBurgerChange"
      @keydown.enter.prevent="burgerInput?.click()"
    >
    <label class="burger" for="burger" ref="burger" aria-hidden="true">
      <span></span>
      <span></span>
      <span></span>
    </label>

    <!-- 抽屉：DOM 单套，断点差异全走 CSS（≤896 左侧 sheet 让开 64px 顶栏；≥897 右侧面板） -->
    <div
      id="side-nav"
      ref="sideNav"
      class="side-nav"
      role="dialog"
      aria-modal="true"
      aria-label="更多入口"
      tabindex="-1"
    >
      <!-- 关闭：仅桌面（移动端用顶栏汉堡→X） -->
      <button type="button" class="side-nav__close" aria-label="关闭" @click="closeSidebar()">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>

      <!-- 滚动区：LineSidebar 承载光标邻近高亮，slot 内带 data-nav-item 的条目自动参与 -->
      <LineSidebar class="side-nav__scroll">
        <!-- 身份卡：仅登录态；整卡进个人资料 -->
        <GlareHover
          v-if="auth.isAuthenticated"
          class="side-nav__id-wrap"
          bare
          :glare-opacity="0.18"
          :glare-size="220"
          :transition-duration="720"
          play-once
        >
          <router-link to="/settings/profile" class="side-nav__id" data-nav-item>
            <UserAvatar :mc-name="selfMcName" :name="auth.me?.username" :size="36" />
            <span class="side-nav__id-name">{{ auth.me?.username }}</span>
            <svg
              class="side-nav__id-chev"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />
            </svg>
          </router-link>
        </GlareHover>

        <!-- 公共导航组（5 项）：移动端抽屉承载；桌面顶栏已有 → ≥897 隐藏本组 -->
        <section class="side-nav__public">
          <ul class="side-nav__group">
            <li>
              <router-link to="/" class="side-nav__item" data-nav-item>
                <svg
                  class="side-nav__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 10.6 12 4l8 6.6V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19v-8.4Z" />
                  <path d="M9.6 20.5V14h4.8v6.5" />
                </svg>
                <span class="side-nav__label">{{ t('common.home') }}</span>
              </router-link>
            </li>
            <li>
              <router-link to="/SimpleRules" class="side-nav__item" data-nav-item>
                <svg
                  class="side-nav__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M7 3.6h7l4 4V20a1.4 1.4 0 0 1-1.4 1.4H7A1.4 1.4 0 0 1 5.6 20V5A1.4 1.4 0 0 1 7 3.6Z" />
                  <path d="M13.6 3.6V8H18" />
                  <path d="M9 12.6h6M9 16.2h4" />
                </svg>
                <span class="side-nav__label">{{ t('common.rules') }}</span>
              </router-link>
            </li>
            <li>
              <router-link to="/Support" class="side-nav__item" data-nav-item>
                <svg
                  class="side-nav__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M12 20.3 5.7 14a4.2 4.2 0 0 1 5.9-5.9l.4.4.4-.4a4.2 4.2 0 0 1 5.9 5.9L12 20.3Z"
                  />
                </svg>
                <span class="side-nav__label">{{ t('common.support') }}</span>
              </router-link>
            </li>
            <li>
              <router-link
                to="/news"
                class="side-nav__item"
                data-nav-item
                :class="{ 'router-link-active': isSectionActive('/news') }"
                :aria-current="isSectionActive('/news') ? 'page' : undefined"
              >
                <svg
                  class="side-nav__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4.4 6.6h11v10.4a2 2 0 0 1-2 2H6.4a2 2 0 0 1-2-2V6.6Z" />
                  <path d="M15.4 9.6H18.6a1 1 0 0 1 1 1v6.4a2 2 0 0 1-2 2" />
                  <path d="M7.4 9.8h5M7.4 13.2h5M7.4 16.4h3" />
                </svg>
                <span class="side-nav__label">{{ t('common.news') }}</span>
              </router-link>
            </li>
            <li>
              <router-link to="/Luminol" class="side-nav__item" data-nav-item>
                <svg
                  class="side-nav__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M20.4 11.8a7.4 7.4 0 0 1-10.9 6.5L4.4 20l1.6-4.6a7.4 7.4 0 1 1 14.4-3.6Z"
                  />
                  <path d="M9.4 11.6h5.2M9.4 14.6h3.2" />
                </svg>
                <span class="side-nav__label">{{ t('common.assistant') }}</span>
              </router-link>
            </li>
          </ul>
        </section>

        <!-- 登录态专属：服务 / 账号 / 社区 / 管理（未登录整块不渲染） -->
        <section v-if="auth.isAuthenticated" class="side-nav__account">
          <div class="side-nav__sep" role="separator"></div>
          <ul class="side-nav__group">
            <li>
              <router-link
                to="/tickets"
                class="side-nav__item"
                data-nav-item
                :class="{ 'router-link-active': isSectionActive('/tickets') }"
                :aria-current="isSectionActive('/tickets') ? 'page' : undefined"
              >
                <svg
                  class="side-nav__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M4 13h4l1.4 2.8h5.2L16 13h4" />
                  <path
                    d="M5.7 5.6 4 13v4.6A2.4 2.4 0 0 0 6.4 20h11.2A2.4 2.4 0 0 0 20 17.6V13l-1.7-7.4A2 2 0 0 0 16.4 4H7.6a2 2 0 0 0-1.9 1.6Z"
                  />
                </svg>
                <span class="side-nav__label">{{ t('common.tickets') }}</span>
              </router-link>
            </li>
            <li>
              <router-link to="/notifications" class="side-nav__item" data-nav-item>
                <svg
                  class="side-nav__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 8.5a6 6 0 1 0-12 0c0 6.5-2 7.5-2 7.5h16s-2-1-2-7.5Z" />
                  <path d="M13.7 19.5a2 2 0 0 1-3.4 0" />
                </svg>
                <span class="side-nav__label">{{ t('notification.center.title') }}</span>
              </router-link>
            </li>
          </ul>

          <div class="side-nav__sep" role="separator"></div>
          <ul class="side-nav__group">
            <li>
              <router-link to="/settings/minecraft" class="side-nav__item" data-nav-item>
                <svg
                  class="side-nav__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 3.2 20 7.6v8.8L12 20.8 4 16.4V7.6L12 3.2Z" />
                  <path d="M4 7.6 12 12l8-4.4M12 12v8.8" />
                </svg>
                <span class="side-nav__label">{{ t('settings.nav.minecraft') }}</span>
              </router-link>
            </li>
            <li>
              <router-link to="/settings/security" class="side-nav__item" data-nav-item>
                <svg
                  class="side-nav__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M12 3.2 5.2 6v5.4c0 4.2 2.8 7.5 6.8 9.4 4-1.9 6.8-5.2 6.8-9.4V6L12 3.2Z"
                  />
                  <path d="m9.4 12.3 1.9 1.9 3.4-3.6" />
                </svg>
                <span class="side-nav__label">{{ t('settings.nav.security') }}</span>
              </router-link>
            </li>
          </ul>

          <div class="side-nav__sep" role="separator"></div>
          <ul class="side-nav__group">
            <li>
              <router-link to="/report" class="side-nav__item" data-nav-item>
                <svg
                  class="side-nav__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5.4 3.6v16.8" />
                  <path d="M5.4 4.8h9.4l-1.5 3.5 1.5 3.5H5.4" />
                </svg>
                <span class="side-nav__label">{{ t('reports.nav.report') }}</span>
              </router-link>
            </li>
            <li>
              <router-link to="/me/reports" class="side-nav__item" data-nav-item>
                <svg
                  class="side-nav__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M8.4 7h10.8M8.4 12h10.8M8.4 17h6.6" />
                  <circle cx="4.7" cy="7" r="1" />
                  <circle cx="4.7" cy="12" r="1" />
                  <circle cx="4.7" cy="17" r="1" />
                </svg>
                <span class="side-nav__label">{{ t('reports.nav.mine') }}</span>
              </router-link>
            </li>
            <li v-if="authz.canManageReports()">
              <router-link to="/community/reports" class="side-nav__item" data-nav-item>
                <svg
                  class="side-nav__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="9.2" cy="8.6" r="3" />
                  <path d="M3.6 19.2c.7-2.8 2.9-4.4 5.6-4.4s4.9 1.6 5.6 4.4" />
                  <path d="M16.2 6.1a3 3 0 0 1 0 5.4" />
                  <path d="M17.6 14.9c1.6.6 2.8 2.1 3.2 4.3" />
                </svg>
                <span class="side-nav__label">{{ t('reports.nav.community') }}</span>
              </router-link>
            </li>
          </ul>

          <template v-if="authz.hasAnyRole(ADMIN_CONSOLE_ROLES)">
            <div class="side-nav__sep" role="separator"></div>
            <ul class="side-nav__group">
              <li>
                <router-link to="/admin/users" class="side-nav__item" data-nav-item>
                  <svg
                    class="side-nav__icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 7.5h9M19 7.5h1M4 12.5h3M11 12.5h9M4 17.5h10.5" />
                    <circle cx="16" cy="7.5" r="2" />
                    <circle cx="9" cy="12.5" r="2" />
                    <circle cx="17.5" cy="17.5" r="2" />
                  </svg>
                  <span class="side-nav__label">{{ t('auth.nav.admin') }}</span>
                </router-link>
              </li>
            </ul>
          </template>
        </section>
      </LineSidebar>

      <!-- 底部功能区：退出（仅登录态）+ 主题切换（两种状态都有），钉底不随列表滚动 -->
      <div class="side-nav__foot">
        <button
          v-if="auth.isAuthenticated"
          type="button"
          class="side-nav__logout"
          data-nav-item
          :disabled="loggingOut"
          @click="onDrawerLogout"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M10 4.6H7.2A2.4 2.4 0 0 0 4.8 7v10a2.4 2.4 0 0 0 2.4 2.4H10" />
            <path d="m16 8.4 3.6 3.6L16 15.6M19.6 12H9.8" />
          </svg>
          <span class="side-nav__label">
            {{ loggingOut ? t('auth.security.revoking') : t('auth.nav.logout') }}
          </span>
        </button>
        <div v-if="appConfig.showTocToggles" class="side-nav__toggles">
          <TocToggles />
        </div>
      </div>
    </div>

    <div class="side-nav-overlay" ref="overlay" aria-hidden="true"></div>

    <div class="logo-and-title">
      <div class="logo-container">
        <img
          src="https://img.luminolcraft.com/images/c25a955166388e1257c23d01c78a62e6.webp"
          alt="logo"
          loading="lazy"
        >
      </div>
      <div class="text-wrap">
        <a
          href="https://github.com/LuminolCraft"
          target="_blank"
          rel="noopener noreferrer"
          class="logo-and-text "
        ><span style="color: #818cf8;">Luminol</span>Craft
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            stroke="currentColor"
            stroke-width="1.5"
            class="external-link-icon"
            viewBox="0 0 24 24"
          ><path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
          /></svg>
        </a>
      </div>
    </div>

    <div class="AAA">
      <div class="nav-links">
        <router-link to="/" class="nav-link">
          {{ t('common.home') }}
        </router-link>

        <router-link to="/SimpleRules" class="nav-link">
          {{ t('common.rules') }}
        </router-link>
        <!-- <a href="https://docs.qq.com/pdf/DQUZYS0FKenFmYWZx" target="_blank" rel="noopener noreferrer" class="nav-link">{{ t('common.detailedRules') }}
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="1.5" class="external-link-icon" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"></path></svg>
        </a> -->
        <router-link to="/Support" class="nav-link">
          {{ t('common.support') }}
        </router-link>
        <router-link to="/news" class="nav-link">
          {{ t('common.news') }}
        </router-link>
        <router-link to="/Luminol" class="nav-link">
          {{ t('common.assistant') }}
        </router-link>
      </div>
    </div>

    <!-- 右侧操作区：主题切换 + 通知铃铛 + 账号入口 + 登录按钮 + 桌面抽屉触发器 -->
    <div class="nav-actions">
      <TocToggles v-if="appConfig.showTocToggles" />
      <template v-if="auth.isAuthenticated">
        <NotificationBell />
        <router-link
          to="/settings/profile"
          class="nav-link nav-user"
          :title="auth.me?.username"
          :aria-label="auth.me?.username"
        >
          <UserAvatar :mc-name="selfMcName" :name="auth.me?.username" :size="24" />
          <span class="nav-user-name">{{ auth.me?.username }}</span>
        </router-link>
        <button
          type="button"
          class="nav-auth-btn nav-auth-logout"
          :disabled="loggingOut"
          @click="onLogout"
        >
          {{ loggingOut ? t('auth.security.revoking') : t('auth.nav.logout') }}
        </button>
      </template>
      <router-link v-else :to="loginTarget" class="nav-login-btn">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"
          />
        </svg>
        {{ t('auth.nav.login') }}
      </router-link>
      <label
        v-if="auth.isAuthenticated"
        class="nav-drawer-trigger"
        for="burger"
        aria-hidden="true"
        title="更多入口"
      >
        <span></span><span></span><span></span>
      </label>
    </div>
  </nav>
</template>
<style scoped>
  @import '../styles/desktop/navigation.css';
  @import '../styles/mobile/navigation-mobile.css';

  /* ===== 抽屉公共视觉（位置/尺寸的断点差异见 desktop 与 mobile 样式文件） ===== */
  .side-nav {
    /* 抽屉局部 token：全部由全站主题变量推导，不写死 hex */
    --d-surface: var(--vercel-white);
    --d-fg: var(--text-color);
    --d-fg-86: color-mix(in srgb, var(--text-color) 86%, transparent);
    --d-fg-72: color-mix(in srgb, var(--text-color) 72%, transparent);
    --d-ico: color-mix(in srgb, var(--text-color) 58%, transparent);
    --d-hover: color-mix(in srgb, var(--text-color) 6%, transparent);
    --d-active: color-mix(in srgb, var(--primary-color) 17%, transparent);
    /* 强调色：primary 原色在浅色只有 2.72:1，做非文本标记不达 3:1；与正文色混 68% 后浅色 4.10 / 深色 7.16 */
    --d-accent: color-mix(in srgb, var(--primary-color) 68%, var(--text-color));
    --d-danger-bg: color-mix(in srgb, var(--error-color) 10%, transparent);
    /* 退出 hover 图标：--error-color 在危险底色上深色仅 2.96:1 → 与正文色混 70%：深 4.58 / 浅 5.51 */
    --d-danger-ico: color-mix(in srgb, var(--error-color) 70%, var(--text-color));
    --d-card: color-mix(in srgb, var(--text-color) 4%, transparent);
    --d-card-hover: color-mix(in srgb, var(--text-color) 7%, transparent);

    --d-w: min(336px, 92vw);
    --d-row-h: 44px;
    --d-radius: 10px;
    --d-pad-x: 16px;

    /* display 由断点决定：≤896 恒为 flex（关闭态靠 opacity/visibility），≥897 未勾选是 display:none */
    flex-direction: column;
    overflow: hidden;
    background: var(--d-surface);
  }
  /* 深色面板用不透明卡片底色（浅色用实色 vercel-white，避免透出遮罩后的页面） */
  html[data-theme='dark'] .side-nav {
    --d-surface: var(--card-bg);
  }

  /* 关闭按钮：仅桌面（移动端顶栏汉堡→X 仍在视口内可见可点） */
  .side-nav .side-nav__close {
    display: none;
    flex: 0 0 auto;
    align-self: flex-end;
    position: relative;
    width: 36px;
    height: 36px;
    margin: 14px 14px 4px;
    padding: 0;
    border: 0;
    border-radius: 9px;
    background: transparent;
    color: var(--d-fg-72);
    cursor: pointer;
    transition:
      background-color 0.16s ease,
      color 0.16s ease;
  }
  @media (min-width: 897px) {
    .side-nav .side-nav__close {
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    /* 桌面滚动区顶部多留白：✕ 的 44px 触控面与下方身份卡（/settings/profile 链接）保持 ≥20px 间隔，避免误触跳转 */
    .side-nav .side-nav__scroll {
      padding-top: 22px;
    }
  }
  .side-nav__close svg {
    width: 18px;
    height: 18px;
  }
  .side-nav__close:hover {
    background: var(--d-hover);
    color: var(--d-fg);
  }
  .side-nav__close:focus-visible {
    outline: 2px solid var(--focus-ring-color);
    outline-offset: -2px;
  }
  /* 36px 视觉 → 44px 触控面（与 .nav-drawer-trigger 同法） */
  .side-nav__close::after,
  .nav-drawer-trigger::after {
    content: '';
    position: absolute;
    inset: -4px;
  }

  /* 滚动区：抽屉内只有这一层滚动 */
  .side-nav__scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    display: flex;
    flex-direction: column;
    padding: 6px 16px 14px;
    scrollbar-width: thin;
    scrollbar-color: color-mix(in srgb, var(--text-color) 22%, transparent) transparent;
  }
  .side-nav__scroll::-webkit-scrollbar {
    width: 6px;
  }
  .side-nav__scroll::-webkit-scrollbar-track {
    background: transparent;
  }
  .side-nav__scroll::-webkit-scrollbar-thumb {
    border-radius: 3px;
    background: color-mix(in srgb, var(--text-color) 22%, transparent);
  }
  .side-nav__scroll::-webkit-scrollbar-thumb:hover {
    background: color-mix(in srgb, var(--text-color) 34%, transparent);
  }
  /* 滚动区是 flex 列：子项不许被压缩（内容超出一屏时 flex-shrink 会把带 overflow:hidden 的身份卡压成 0 高） */
  .side-nav__scroll > * {
    flex: 0 0 auto;
  }

  /* 身份卡：GlareHover 光扫包裹（bare 模式只叠光层） */
  .side-nav .side-nav__id-wrap {
    border-radius: 12px;
  }
  .side-nav__id {
    position: relative;
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: 60px;
    padding: 10px 12px;
    margin-bottom: 14px;
    border-radius: 12px;
    background: var(--d-card);
    color: var(--d-fg);
    text-decoration: none;
    overflow: hidden;
    transition: background-color 0.16s ease;
  }
  .side-nav .side-nav__id {
    min-width: 0;
  }
  .side-nav__id:hover {
    background: var(--d-card-hover);
  }
  .side-nav__id:focus-visible {
    outline: 2px solid var(--focus-ring-color);
    outline-offset: -2px;
  }
  .side-nav__id-name {
    min-width: 0;
    flex: 1;
    font-size: 14px;
    font-weight: 600;
    line-height: 20px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .side-nav__id-chev {
    flex: 0 0 14px;
    width: 14px;
    height: 14px;
    color: color-mix(in srgb, var(--text-color) 45%, transparent);
    transition:
      transform 0.16s ease,
      color 0.16s ease;
  }
  .side-nav__id:hover .side-nav__id-chev {
    transform: translateX(2px);
    color: var(--primary-color);
  }

  /* 分组 + 分隔线：App.vue 的全局 section{padding:64px 0} 与 typography.css 的 li{margin-bottom}
     会渗进抽屉（这两块是导航分组不是内容章节），这里清零 */
  .side-nav__public,
  .side-nav__account {
    min-width: 0;
    padding: 0;
  }
  .side-nav__group {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .side-nav__group li {
    margin: 0;
    padding: 0;
    line-height: normal;
  }
  .side-nav__sep {
    height: 1px;
    margin: 10px 12px 10px 0;
    background: var(--border-color);
  }

  /* 条目：48px 行高密度、左侧 icon 列固定 18px，与 rail 中心对齐 */
  .side-nav__item {
    --fx: 0;
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: var(--d-row-h);
    padding: 0 12px 0 16px;
    border-radius: var(--d-radius);
    color: var(--d-fg-86);
    font-size: 14px;
    font-weight: 500;
    line-height: 20px;
    text-decoration: none;
    -webkit-tap-highlight-color: transparent;
    /* 光标邻近高亮：指针越近底色越亮（最亮 6%，与 hover 同值） */
    background: color-mix(in srgb, var(--text-color) calc(var(--fx) * 6%), transparent);
    transition:
      color 0.16s ease,
      background-color 0.16s ease;
  }
  /* ≤768 全局触控规则给 a/button 统一 16px 侧内边距与 44px 最小宽 → 用复合选择器压回 16/12 */
  .side-nav .side-nav__item {
    min-width: 0;
    padding: 0 12px 0 16px;
  }
  .side-nav__item + .side-nav__item {
    margin-top: 2px;
  }
  .side-nav__item:hover {
    background: var(--d-hover);
    color: var(--d-fg);
  }
  .side-nav__item:focus-visible {
    outline: 2px solid var(--focus-ring-color);
    outline-offset: -2px;
  }

  /* active 左侧 rail：这条 3px 竖条是「你在这里」的唯一标记，只属于 active */
  .side-nav__item::before {
    content: '';
    position: absolute;
    left: 4px;
    top: 50%;
    width: 3px;
    height: 18px;
    margin-top: -9px;
    border-radius: 2px;
    background: var(--d-accent);
    opacity: var(--on, 0);
    transform: scaleY(calc(0.62 + var(--on, 0) * 0.38));
    transition:
      opacity 0.18s ease,
      transform 0.18s ease;
  }
  .side-nav__item.router-link-active {
    --on: 1;
    background: var(--d-active);
    color: var(--d-fg);
    font-weight: 600;
  }

  .side-nav__icon {
    flex: 0 0 18px;
    width: 18px;
    height: 18px;
    color: color-mix(in srgb, var(--d-accent) calc(var(--fx) * 60%), var(--d-ico));
    transition: color 0.16s ease;
  }
  /* 键盘/指针 hover 时（邻近高亮未及处）给出与最大邻近强度同值的图标混色 */
  .side-nav__item:hover .side-nav__icon {
    color: color-mix(in srgb, var(--d-accent) 60%, var(--d-ico));
  }
  .side-nav__item.router-link-active .side-nav__icon {
    color: var(--d-accent);
  }
  .side-nav__label {
    transform: translateX(calc(var(--fx) * 4px));
  }

  /* 底部功能区：退出 + 主题切换合成一块钉底（在滚动区之外，列表滚动也不会滚走） */
  .side-nav__foot {
    flex: 0 0 auto;
    display: flex;
    flex-direction: column;
    padding: 8px var(--d-pad-x) 14px;
    border-top: 1px solid var(--border-color);
  }
  .side-nav__logout {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: var(--d-row-h);
    margin: 0;
    padding: 0 12px 0 16px;
    border: 0;
    border-radius: var(--d-radius);
    background: none;
    color: var(--d-fg-86);
    font-family: inherit;
    font-size: 14px;
    font-weight: 500;
    line-height: 20px;
    text-align: left;
    cursor: pointer;
    transition:
      background-color 0.16s ease,
      color 0.16s ease;
  }
  .side-nav .side-nav__logout {
    min-width: 0;
    padding: 0 12px 0 16px;
  }
  .side-nav__logout svg {
    flex: 0 0 18px;
    width: 18px;
    height: 18px;
    color: var(--d-ico);
    transition: color 0.16s ease;
  }
  .side-nav__logout:hover:not(:disabled) {
    background: var(--d-danger-bg);
    color: var(--d-fg);
  }
  .side-nav__logout:hover:not(:disabled) svg {
    color: var(--d-danger-ico);
  }
  .side-nav__logout:focus-visible {
    outline: 2px solid var(--focus-ring-color);
    outline-offset: -2px;
  }
  .side-nav__logout:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .side-nav__toggles {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 2px 0 0 3px;
  }
  /* TocToggles 自身 .theme-toggle{all:unset;width:32px;height:32px} 会把 min-width 复位成 auto，
     所以 width/height/min-width/min-height 四个属性一起写；(0,3,0) 压得住其 (0,2,0)，无需 !important */
  .side-nav :deep(.theme-toggle) {
    width: 44px;
    height: 44px;
    min-width: 44px;
    min-height: 44px;
    flex: 0 0 auto;
    border-radius: 10px;
  }
  .side-nav__toggles :deep(.theme-toggle) {
    color: var(--d-fg-72);
    transition:
      background-color 0.16s ease,
      color 0.16s ease,
      transform 0.15s ease;
  }
  /* hover 只写 background / color，不写 transform（避免盖掉 TocToggles 的 :active{transform:scale(.92)}） */
  .side-nav__toggles :deep(.theme-toggle:hover) {
    background: var(--d-hover);
    color: var(--primary-color);
  }

  /* 桌面抽屉触发器：36px 视觉 + ::after 扩到 44px 触控面（::after 见 .side-nav__close 那组规则） */
  .nav-drawer-trigger {
    display: none;
    position: relative;
    width: 36px;
    height: 36px;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: 5px;
    margin-left: 4px;
    border-radius: 8px;
    color: var(--text-secondary);
    cursor: pointer;
    transition:
      background-color 160ms ease,
      color 160ms ease;
  }
  .nav-drawer-trigger:hover {
    color: var(--primary-color);
    background: var(--glass-bg);
  }
  .nav-drawer-trigger span {
    display: block;
    width: 18px;
    height: 1.5px;
    border-radius: 2px;
    background: currentColor;
  }
  @media (min-width: 897px) {
    .nav-drawer-trigger {
      display: inline-flex;
    }
  }

  /* 减少动态：抽屉相关过渡全部关掉（主题按钮在子组件里，必须 :deep） */
  @media (prefers-reduced-motion: reduce) {
    .side-nav,
    .side-nav-overlay,
    .side-nav__id::after,
    .side-nav__id-chev,
    .side-nav__item,
    .side-nav__item::before,
    .side-nav__id,
    .side-nav__close,
    .side-nav__logout,
    .side-nav__toggles :deep(.theme-toggle) {
      transition: none !important;
    }
  }

  /* 认证入口：退出登录按钮（在右侧操作区内，间距由 .nav-actions gap 控制） */
  .nav-auth-btn {
    display: inline-block;
    background: none;
    border: none;
    padding: 0;
    color: white;
    font-size: 1.1em;
    font-family: inherit;
    cursor: pointer;
    transition: color 0.3s;
  }
  .nav-auth-btn:hover {
    color: var(--button-hover);
  }
  .nav-auth-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .nav-auth-btn:focus-visible {
    outline: 2px solid var(--focus-ring-color, var(--vercel-focus-blue));
    outline-offset: 2px;
  }

  /* 登录入口：品牌色主按钮（右侧操作区内，间距由 .nav-actions gap 控制） */
  .nav-login-btn {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 8px 18px;
    background: var(--primary-color);
    color: var(--vercel-white);
    border-radius: 10px;
    font-size: 1em;
    font-weight: 600;
    line-height: 1;
    text-decoration: none;
    cursor: pointer;
    box-shadow: 0 2px 12px color-mix(in srgb, var(--primary-color) 40%, transparent);
    transition:
      filter 0.2s ease,
      transform 0.15s ease,
      box-shadow 0.2s ease;
  }
  .nav-login-btn:hover {
    color: var(--vercel-white);
    filter: brightness(1.12);
    transform: translateY(-1px);
    box-shadow: 0 4px 18px color-mix(in srgb, var(--primary-color) 55%, transparent);
  }
  .nav-login-btn:active {
    transform: translateY(0) scale(0.98);
  }
  .nav-login-btn:focus-visible {
    outline: 2px solid var(--focus-ring-color, var(--vercel-focus-blue));
    outline-offset: 2px;
  }
  .nav-login-btn svg {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
  }

  /* 用户入口：头像 + 用户名 */
  .nav-user {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .nav-user span {
    max-width: 10em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import TocToggles from './TocToggles.vue'
import UserAvatar from './UserAvatar.vue'
import NotificationBell from './NotificationBell.vue'
import GlareHover from './bits/GlareHover.vue'
import LineSidebar from './bits/LineSidebar.vue'
import { appConfig } from '../config/app-config'
import { useGsap } from '@/composables/useGsap'
import { useAuthStore } from '@/stores/auth'
import { ADMIN_CONSOLE_ROLES, useAuthorizationStore } from '@/stores/authorization'
import { useSelfMinecraftName } from '@/composables/useSelfMinecraftName'
import { lenisInstances } from '@/utils/lenisInstances'

/** 断点与 CSS 一致：≤896 左侧 sheet（汉堡），≥897 右侧面板（触发器） */
const MOBILE_QUERY = '(max-width: 896px)'
const DESKTOP_QUERY = '(min-width: 897px)'
/** 抽屉内可聚焦元素（用 offsetParent 之外再兜底 getClientRects，兼容 display:none 过滤） */
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

const { t } = useI18n()
const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const authz = useAuthorizationStore()
/** 主账号 MC 名：头像按名查皮肤（站点用户名允许中文，不能当 MC 名用） */
const selfMcName = useSelfMinecraftName()

const loggingOut = ref(false)

/** 登录入口：携带当前页路径，登录成功后回跳（站内路径由 store 校验） */
const loginTarget = computed(() => {
  if (route.path === '/login') return { path: '/login' }
  return { path: '/login', query: { redirect: route.fullPath } }
})

/** 子路径也算 section active（/tickets/:id、/news/:slug）；/tickets/manage 是处理队列，另算 */
function isSectionActive(path: string): boolean {
  if (path === '/tickets') {
    return (
      route.path === '/tickets' ||
      (route.path.startsWith('/tickets/') && !route.path.startsWith('/tickets/manage'))
    )
  }
  if (path === '/news') return route.path === '/news' || route.path.startsWith('/news/')
  return false
}

const burgerInput = ref<HTMLInputElement | null>(null)
const sideNav = ref<HTMLElement | null>(null)
const burger = ref<HTMLElement | null>(null)
const overlay = ref<HTMLElement | null>(null)
const navRef = ref<HTMLElement | null>(null)

const menuOpen = ref(false)

const { create, reduceMotion } = useGsap({ scope: navRef })

let sidebarTimeline: gsap.core.Timeline | null = null
/** 关闭专属 timeline：open 用 expo.out 快速入场；收回单独用 power2.in（否则 reverse(expo.out) 会「先停住再猛甩」） */
let closeTimeline: gsap.core.Timeline | null = null
let itemsTween: gsap.core.Tween | null = null

function isVisibleEl(el: HTMLElement): boolean {
  if (el.offsetParent !== null) return true
  // jsdom / display:flex 下的 fixed 子项：offsetParent 可能不可靠，用布局矩形兜底
  return typeof el.getClientRects === 'function' && el.getClientRects().length > 0
}

function focusablesIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(isVisibleEl)
}

/** 打开后聚焦首个可见可聚焦项（桌面=✕，移动登录态=身份卡，移动未登录=首条公共链接），兜底抽屉自身 */
function focusFirstInSideNav() {
  const root = sideNav.value
  if (!root) return
  const first = focusablesIn(root)[0]
  if (first) first.focus({ preventScroll: true })
  else root.focus({ preventScroll: true })
}

/** 开合瞬间的定态（reduce-motion 与断点切换兜底）；方向由当前断点决定 */
function setMenuInstant(open: boolean) {
  const root = sideNav.value
  const mask = overlay.value
  if (!root || !mask) return
  const isDesktop =
    typeof window.matchMedia === 'function' && window.matchMedia(DESKTOP_QUERY).matches
  const lines =
    typeof gsap.utils?.toArray === 'function' ? gsap.utils.toArray<HTMLElement>('.burger span') : []
  if (open) {
    gsap.set(mask, { autoAlpha: 1 })
    gsap.set(root, { xPercent: 0, autoAlpha: 1 })
    if (lines.length >= 3) {
      gsap.set(lines[0]!, { rotate: 45, y: 7 })
      gsap.set(lines[1]!, { autoAlpha: 0, scale: 0 })
      gsap.set(lines[2]!, { rotate: -45, y: -7 })
    }
  } else {
    gsap.set(mask, { autoAlpha: 0 })
    gsap.set(root, { xPercent: isDesktop ? 100 : -100, autoAlpha: 0 })
    if (lines.length >= 3) {
      gsap.set(lines[0]!, { rotate: 0, y: 0 })
      gsap.set(lines[1]!, { autoAlpha: 1, scale: 1 })
      gsap.set(lines[2]!, { rotate: 0, y: 0 })
    }
  }
}

/** 清除条目入场残留（透明/位移绝不留在 DOM 上） */
function resetNavItems() {
  itemsTween?.kill()
  itemsTween = null
  const root = sideNav.value
  if (!root) return
  root.querySelectorAll<HTMLElement>('[data-nav-item]').forEach((el) => {
    if (el.style.opacity !== '' || el.style.transform !== '') {
      gsap.set(el, { clearProps: 'opacity,transform' })
    }
  })
}

/** 条目交错入场：只对当前可见条目（桌面公共组 display:none 会自动落选） */
function playItemsIn() {
  const root = sideNav.value
  if (!root) return
  const items = Array.from(root.querySelectorAll<HTMLElement>('[data-nav-item]')).filter(isVisibleEl)
  if (!items.length) return
  itemsTween?.kill()
  // 先把 from 态落到元素上（否则 delay 期间条目会先亮后灭）；mount 阶段不调用本函数
  gsap.set(items, { opacity: 0, x: -8 })
  itemsTween = gsap.fromTo(
    items,
    { opacity: 0, x: -8 },
    {
      opacity: 1,
      x: 0,
      duration: 0.28,
      stagger: 0.022,
      ease: 'power2.out',
      delay: 0.12,
      immediateRender: false,
      onComplete: () => {
        gsap.set(items, { clearProps: 'opacity,transform' })
        itemsTween = null
      },
      onInterrupt: () => {
        gsap.set(items, { clearProps: 'opacity,transform' })
        itemsTween = null
      },
    },
  )
}

function onBurgerChange() {
  const open = burgerInput.value?.checked ?? false
  menuOpen.value = open
  if (open) {
    // 抽屉打开前先放开 visibility，焦点才能落进抽屉
    if (sideNav.value) gsap.set(sideNav.value, { visibility: 'inherit' })
  }
  if (reduceMotion()) {
    setMenuInstant(open)
    if (open) {
      resetNavItems()
      focusFirstInSideNav()
    } else {
      resetNavItems()
    }
    return
  }
  if (open) {
    closeTimeline?.pause()
    sidebarTimeline?.restart()
    playItemsIn()
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => focusFirstInSideNav())
    }
  } else {
    sidebarTimeline?.pause()
    playCloseTl()
    resetNavItems()
  }
}

/** 播关闭动画：从当前状态（含开合中途）起播，invalidate 重读起始值 */
function playCloseTl() {
  if (!closeTimeline) {
    sidebarTimeline?.reverse()
    return
  }
  closeTimeline.invalidate().restart()
}

/**
 * 关闭抽屉。
 * restoreFocus 默认 true（Esc / ✕ / 遮罩 / 点击外部）→ 焦点回到 #burger；
 * 路由变化与点条目传 false（router/navigation-ux.ts 的 afterEach 会把焦点移到 main）。
 */
function closeSidebar(opts: { restoreFocus?: boolean } = {}) {
  const { restoreFocus = true } = opts
  const wasOpen = menuOpen.value || burgerInput.value?.checked === true
  if (wasOpen) {
    if (burgerInput.value) burgerInput.value.checked = false
    menuOpen.value = false
    resetNavItems()
    if (reduceMotion()) setMenuInstant(false)
    else playCloseTl()
  }
  if (wasOpen && restoreFocus) burgerInput.value?.focus({ preventScroll: true })
}

async function onLogout() {
  if (loggingOut.value) return
  loggingOut.value = true
  try {
    await auth.signOut()
  } finally {
    loggingOut.value = false
    router.replace('/login')
  }
}

/** 抽屉内退出：先收起抽屉（焦点交给后续跳转），再走与顶栏一致的退出逻辑 */
function onDrawerLogout() {
  closeSidebar({ restoreFocus: false })
  void onLogout()
}

// ---------- 滚动锁：html overflow + 所有 Lenis 实例（口径同 WorldOverlay / TicketRequestOverlay） ----------
let savedHtmlOverflow: string | null = null

function lockScroll() {
  if (savedHtmlOverflow !== null) return
  savedHtmlOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  lenisInstances.forEach((instance) => instance.stop())
}

function unlockScroll() {
  if (savedHtmlOverflow === null) return
  document.documentElement.style.overflow = savedHtmlOverflow
  savedHtmlOverflow = null
  lenisInstances.forEach((instance) => instance.start())
}

// ---------- 抽屉内键盘：Esc 关闭 + 轻量 Tab 环 ----------
function onDocKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    if (menuOpen.value) {
      event.preventDefault()
      closeSidebar()
    }
    return
  }
  if (event.key !== 'Tab' || !menuOpen.value) return
  const root = sideNav.value
  if (!root) return
  const list = focusablesIn(root)
  // 移动端 X 在抽屉外（顶栏汉堡），环里补上 #burger，否则键盘用户被困在抽屉里
  const isMobile =
    typeof window.matchMedia === 'function' && window.matchMedia(MOBILE_QUERY).matches
  if (isMobile && burgerInput.value) list.push(burgerInput.value)
  if (!list.length) return

  const active = document.activeElement as HTMLElement | null
  const current = active ? list.indexOf(active) : -1
  const nextIndex =
    current === -1
      ? event.shiftKey
        ? list.length - 1
        : 0
      : (current + (event.shiftKey ? -1 : 1) + list.length) % list.length
  const next = list[nextIndex]
  if (!next) return
  event.preventDefault()
  next.focus({ preventScroll: true })
}

watch(menuOpen, (open) => {
  if (open) {
    lockScroll()
    document.addEventListener('keydown', onDocKeydown)
  } else {
    unlockScroll()
    document.removeEventListener('keydown', onDocKeydown)
  }
})

const handleClickOutside = (event: MouseEvent) => {
  if (!burgerInput.value || !sideNav.value || !burger.value) return
  if (
    !sideNav.value.contains(event.target as Node) &&
    !burger.value.contains(event.target as Node) &&
    !(event.target instanceof Element && event.target.closest('.nav-drawer-trigger')) &&
    event.target !== burgerInput.value
  ) {
    closeSidebar()
  }
  if (overlay.value && overlay.value.contains(event.target as Node)) {
    closeSidebar()
  }
}

const handleSideNavClick = (event: Event) => {
  const target = event.target
  if (!(target instanceof Element)) return
  if (!target.closest('a[href]')) return
  window.setTimeout(() => closeSidebar({ restoreFocus: false }), 100)
}

// 路由变化收起抽屉：不抢焦点（navigation-ux 的 afterEach 会把焦点移到 main）
watch(
  () => router.currentRoute.value.fullPath,
  () => {
    closeSidebar({ restoreFocus: false })
  },
)

// 断点跨越时收起，避免抽屉卡在半开状态
const onBreakpointChange = () => {
  closeSidebar({ restoreFocus: false })
}
let mobileMql: MediaQueryList | null = null

onMounted(() => {
  create((g) => {
    const mm = g.matchMedia()

    // --- 桌面端：滚动感知背景（保持不变） ---
    mm.add('(min-width: 1024px)', () => {
      ScrollTrigger.create({
        start: 'top -50px',
        end: 99999,
        onUpdate: (self) => {
          const progress = Math.min(1, self.progress * 3)
          g.to('.navbar-glass-bg', {
            '--nav-alpha': progress,
            duration: 0.1,
          })
        },
      })
    })

    // --- 移动端（≤896）：左侧 sheet 从左边滑入，汉堡三条线变形 ---
    mm.add(MOBILE_QUERY, () => {
      const root = sideNav.value
      const mask = overlay.value
      if (!root || !mask) return
      const lines = g.utils.toArray<HTMLElement>('.burger span')

      g.set(mask, { autoAlpha: 0 })
      g.set(root, { xPercent: -100, autoAlpha: 0 })

      const tl = g
        .timeline({ paused: true, defaults: { ease: 'power2.out' } })
        .to(mask, { autoAlpha: 1, duration: 0.24, ease: 'power2.out' }, 0)
        .fromTo(
          root,
          { xPercent: -100, autoAlpha: 0 },
          { xPercent: 0, autoAlpha: 1, duration: 0.34, ease: 'expo.out' },
          0,
        )
      if (lines.length >= 3) {
        tl.to(lines[0]!, { rotate: 45, y: 7, duration: 0.2 }, 0.02)
          .to(lines[1]!, { autoAlpha: 0, scale: 0.4, duration: 0.15 }, 0.06)
          .to(lines[2]!, { rotate: -45, y: -7, duration: 0.2 }, 0.1)
      }
      tl.timeScale(1.1)
      sidebarTimeline = tl

      // 收回：面板左滑淡出 + 遮罩淡出 + 汉堡线复位（独立 ease，避免反向 expo.out 先停住再猛甩）
      const closeTl = g
        .timeline({ paused: true })
        .to(mask, { autoAlpha: 0, duration: 0.18, ease: 'power1.out' }, 0)
        .to(root, { xPercent: -100, autoAlpha: 0, duration: 0.22, ease: 'power2.in' }, 0)
      if (lines.length >= 3) {
        closeTl
          .to(lines[0]!, { rotate: 0, y: 0, duration: 0.2, ease: 'power2.out' }, 0)
          .to(lines[1]!, { autoAlpha: 1, scale: 1, duration: 0.2, ease: 'power2.out' }, 0)
          .to(lines[2]!, { rotate: 0, y: 0, duration: 0.2, ease: 'power2.out' }, 0)
      }
      closeTimeline = closeTl
      return () => {
        if (sidebarTimeline === tl) sidebarTimeline = null
        if (closeTimeline === closeTl) closeTimeline = null
      }
    })

    // --- 桌面端（≥897）：右侧面板从右边滑入（关闭态 CSS 是 display:none，先设初值再跑 timeline） ---
    mm.add(DESKTOP_QUERY, () => {
      const root = sideNav.value
      const mask = overlay.value
      if (!root || !mask) return

      g.set(root, { xPercent: 100, autoAlpha: 0 })
      g.set(mask, { autoAlpha: 0 })

      const tl = g
        .timeline({ paused: true })
        .to(mask, { autoAlpha: 1, duration: 0.24, ease: 'power2.out' }, 0)
        .fromTo(
          root,
          { xPercent: 100, autoAlpha: 0 },
          { xPercent: 0, autoAlpha: 1, duration: 0.34, ease: 'expo.out' },
          0,
        )
      sidebarTimeline = tl

      // 收回：面板右滑淡出 + 遮罩淡出
      const closeTl = g
        .timeline({ paused: true })
        .to(mask, { autoAlpha: 0, duration: 0.18, ease: 'power1.out' }, 0)
        .to(root, { xPercent: 100, autoAlpha: 0, duration: 0.22, ease: 'power2.in' }, 0)
      closeTimeline = closeTl
      return () => {
        if (sidebarTimeline === tl) sidebarTimeline = null
        if (closeTimeline === closeTl) closeTimeline = null
      }
    })
  })

  if (typeof window.matchMedia === 'function') {
    mobileMql = window.matchMedia(MOBILE_QUERY)
    mobileMql.addEventListener('change', onBreakpointChange)
  }

  document.addEventListener('click', handleClickOutside)
  if (sideNav.value) {
    sideNav.value.addEventListener('click', handleSideNavClick)
  }
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', onDocKeydown)
  if (sideNav.value) {
    sideNav.value.removeEventListener('click', handleSideNavClick)
  }
  mobileMql?.removeEventListener('change', onBreakpointChange)
  mobileMql = null
  resetNavItems()
  unlockScroll()
})
</script>
