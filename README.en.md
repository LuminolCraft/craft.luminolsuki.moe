# LuminolCraft

<div align="center">

![Vue 3](https://img.shields.io/badge/Vue-3.5.25-42b883?style=flat-square&logo=vue.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9.0-3178c6?style=flat-square&logo=typescript)
![Vite](https://img.shields.io/badge/Vite-7.2.4-646cff?style=flat-square&logo=vite)
![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.19.0-339933?style=flat-square&logo=node.js)
![pnpm](https://img.shields.io/badge/pnpm-recommended-F69220?style=flat-square&logo=pnpm)
![License](https://img.shields.io/badge/License-AGPL_v3-blue?style=flat-square)

[English](README.en.md) | [简体中文](README.zh-CN.md)

</div>

---

LuminolCraft is the official website of the LuminolMC-affiliated Minecraft server, a modern Single Page Application (SPA) built with Vue 3. The website provides server status monitoring, news, server rules, and support information, and adds a full account system (email + OAuth registration/login, a user center, and an admin console) on top of the GSAP professional animation system, Lenis inertia scrolling, multi-language and dual-theme support, with deep responsive adaptation for desktop and mobile devices.

---

## Table of Contents

- [1. Project Overview](#1-project-overview)
- [2. Core Features](#2-core-features)
- [3. Technology Stack](#3-technology-stack)
- [4. Environment Configuration](#4-environment-configuration)
- [5. Quick Start](#5-quick-start)
- [6. Project Structure](#6-project-structure)
- [7. Core Module Introduction](#7-core-module-introduction)
  - [7.1 Homepage Layout System](#71-homepage-layout-system)
  - [7.2 GSAP Animation System](#72-gsap-animation-system)
  - [7.3 Internationalization (i18n)](#73-internationalization-i18n)
  - [7.4 Theme System](#74-theme-system)
  - [7.5 Routing & Navigation Guards](#75-routing--navigation-guards)
  - [7.6 Server Status Monitoring](#76-server-status-monitoring)
  - [7.7 News System](#77-news-system)
  - [7.8 Markdown Rendering Pipeline](#78-markdown-rendering-pipeline)
  - [7.9 SEO Optimization](#79-seo-optimization)
- [8. API Conventions (Frontend-Visible Behavior)](#8-api-conventions-frontend-visible-behavior)
- [9. Local Storage & Cookies](#9-local-storage--cookies)
- [10. Configuration Reference](#10-configuration-reference)
- [11. Development Guidelines](#11-development-guidelines)
- [12. Testing Strategy](#12-testing-strategy)
- [13. Build & Deployment](#13-build--deployment)
- [14. FAQ](#14-faq)
- [15. Maintenance Notes](#15-maintenance-notes)
- [16. Contributing Guide](#16-contributing-guide)
- [17. License](#17-license)
- [18. Acknowledgments](#18-acknowledgments)
- [19. Contact](#19-contact)

---

## 1. Project Overview

### 1.1 Introduction

LuminolCraft is the official website of the LuminolMC-affiliated Minecraft server. Built with Vue 3 + TypeScript + Vite, it is a fully-featured modern Single Page Application (SPA) that provides real-time server status monitoring, a server-driven news system (server-side paging/search with HTTP caching), rule explanations, support channels, and — since the introduction of the Nexus account system — email/OAuth authentication, a user center (`/settings`), and an admin console (`/admin`).

### 1.2 Background

The LuminolCraft Minecraft server needed a modern, high-performance web platform for its player community: real-time server information, news updates, account and Minecraft-identity management, and support resources — with an emphasis on visual appeal and interactive experience.

### 1.3 Project Positioning

This project is a modern SPA that provides the following capabilities:

- Real-time server status monitoring (online players, running status)
- Dynamic news system (server-side paging / filtering / search + unified/remark/rehype rendering + KaTeX + syntax highlighting + month archive)
- In-site notification center (inbox-style reading pane, SSE realtime push, announcement bell)
- Luminol community assistant (`/Luminol` AI chat)
- Account system: email/OAuth sign-in, email verification, password reset, session management, account linking
- User center: profile editing, Minecraft binding with in-game verification, personal ban records
- Admin console: user/role management, notification publishing, ban management with evidence, audit logs
- Server rules and support information display
- Multi-language (Chinese/English) and dual-theme (light/dark, default dark) support
- Deep responsive adaptation for desktop and mobile
- GSAP animations (Pin-Scrub storytelling, entrance animations, View Transitions theme toggle)
- SEO optimization (Open Graph tags, per-route static meta pages, Sitemap generation, Canonical URLs)

### 1.4 Business Goals

- **Community Engagement**: Foster an active player community through real-time information and news
- **Server Transparency**: Provide visualization of server status and player counts
- **Identity & Moderation**: Let players bind their Minecraft identities and let staff manage bans with evidence
- **Donation Support**: Maintain server operations through a dedicated support page

### 1.5 Technical Goals

- **High Performance**: Code splitting, terser minification, CSS code splitting, build-time SSR first-screen shell (FCP independent of JS), bootstrap chunk modulepreload, on-demand English locale, first-screen size budget gate (`pnpm check:budget`), HTTP-level news caching (ETag + stale-while-revalidate) instead of a hand-rolled client cache
- **Type Safety**: Complete TypeScript coverage with `vue-tsc` type checking
- **Responsive Design**: Separate CSS for desktop and mobile
- **Internationalization**: Built-in Chinese and English, `localStorage` persistence
- **Security Model**: No token ever stored in JavaScript; the session lives in an HttpOnly cookie; the login-state source of truth is always the server
- **SEO**: Per-route Open Graph tags, build-time static meta pages, automatic Sitemap generation, Canonical URLs
- **Animation Experience**: GSAP Pin-Scrub storytelling + Lenis inertia scrolling, with touch/reduceMotion degradation

### 1.6 Target Audience

- LuminolCraft Minecraft server players
- Project maintainers and contributors
- Minecraft community members interested in server status
- Frontend developers looking to learn Vue 3 + GSAP animation architecture

---

## 2. Core Features

### 2.1 Server Status Monitoring

Real-time server online status and player count via the mcstatus.io API for `luminolcraft.com`, shown in a status band directly below the Hero (`StatusSection.vue`): a live player count with count-up animation, two server-version cells, and an online/offline indicator. Details in [§7.6](#76-server-status-monitoring).

### 2.2 News System

Dynamic news list and detail pages with a full unified/remark/rehype rendering pipeline, KaTeX math formulas, syntax highlighting, server-side pagination, category and tag filtering, full-text search, and a GSAP Flip image lightbox. Details in [§7.7](#77-news-system) and [§7.8](#78-markdown-rendering-pipeline).

### 2.3 Homepage Layout

`Home.vue` statically imports only the must-have first frame — `HeroSection` (theme-dependent `HeroDark` / `HeroLight`) and `StatusSection`. Everything below the fold (connect flow → section breaks → public bans → showcase → gallery → world contour → timeline → compare → team) is wrapped in `AsyncSection`: the shell renders immediately with a reserved height, the chunk is fetched when within 1600px of the viewport, and remaining sections backfill in DOM order after `window load`, fading in with opacity only.

The former Bento shell (`LayoutCSections.vue` + `FeaturesSection` / `ServersSection` + the `TeamArtistic` / `TeamCinema` / `TeamBento` style pool) is **no longer mounted** — kept only as reference; the team section is a single `TeamSection.vue`. Team member data still comes from `src/config/team-members.ts`.

### 2.4 Multi-language Support

Built-in Chinese (`zh`) and English (`en`) internationalization based on `vue-i18n` Composition API (`legacy: false`). Language choice persists to `localStorage` (key: `locale`), defaults to Chinese, falls back to English. The English bundle (54KB source) is **loaded on demand** via `ensureEnLocale()` (dynamic `import`) — Chinese users never pay for it. The language toggle button in `TocToggles.vue` is currently hidden (`display: none`); the i18n logic is fully retained. Details in [§7.3](#73-internationalization-i18n).

### 2.5 Theme Switching

Light/dark dual themes, **defaulting to dark** — an inline script in `index.html` sets `data-theme` before CSS/JS run, so first paint never flashes light (a `theme=light` cookie is respected). The dark-mode carrier is the `html[data-theme="dark"]` attribute; the theme toggle animation uses the **View Transitions API** with a pixelated circular mask driven by GSAP (with an overlay fade fallback). The choice persists in a `theme` cookie for 1 year. Details in [§7.4](#74-theme-system).

### 2.6 GSAP Animation System

The project integrates GSAP with 8 registered plugins, `gsap.matchMedia()` responsive degradation (dual breakpoints + reduce-motion branches), and Lenis inertia scrolling driven by a single shared ticker. Details in [§7.2](#72-gsap-animation-system).

### 2.7 SEO Optimization

- Per-route independent Open Graph tags (title/description/image/type/url)
- Twitter Card support
- Canonical URLs (query strings removed)
- Automatic Sitemap generation (`generate-sitemap.ts`) **and build-time static meta pages** for every route and news item (`generate-meta-pages.ts` writes `dist/<path>/index.html` with real title/description/OG so crawlers and IM previews never see SPA placeholders)
- `robots: index, follow`

### 2.8 Responsive Design

Separate CSS files for desktop and mobile (`src/styles/desktop/` and `src/styles/mobile/`). Mobile simplifies animations and layout for a smooth touch experience. Animation degradation thresholds are `769px` (interactions & Lenis) and `1024px` (pin-type scroll animations) — see [§7.2.3](#723-matchmedia-degradation-strategy).

### 2.9 Analytics

Integrated Umami privacy-first analytics platform, injected via `@unhead/vue` in `src/bootstrap.ts` — **production builds only** (dev must not pollute live statistics).

### 2.10 Authentication & Account Security

The site ships a complete account system (Nexus), built on Better Auth:

- **Email/password registration and login**, with structured error branching
- **Email verification gate**: unverified accounts cannot sign in; the login page offers a resend button with a **60-second cooldown**; registration shows an in-page success state that polls verification status and auto-signs-in once the email link is clicked (any browser, 15-minute window)
- **GitHub OAuth sign-in** (full-page redirect flow)
- **QQ OAuth sign-in is currently disabled** (greyed-out placeholder); only QQ *account linking* is retained
- **Remember me** (extended session lifetime)
- **Forgot/reset password** via email links (tokens never persisted client-side)
- **Session & device management**: list sessions, revoke individual sessions remotely, sign out everywhere; revoking the current session invalidates local state immediately
- **Account linking/unlinking** for QQ and GitHub (last login method cannot be unlinked)
- **OAuth "shell" account completion**: QQ-created accounts without a verified email can set/change their email and set a password
- **Account deletion** (self-service, irreversible) with multi-step confirmation; requires the account password or an explicit confirm depending on login method
- **Cross-tab login-state sync**: sign-in/out in one tab broadcasts a `localStorage` signal; other tabs revalidate the server session and correct their route
- **No tokens in JavaScript**: the session is an HttpOnly cookie managed by the server; the Pinia auth store is a UI cache only

### 2.11 User Center (`/settings`)

A sidebar-layout shell with three sub-routes (requires sign-in):

- **Profile**: edit username and email; the avatar is derived from the user's Minecraft skin (via mc-heads.net)
- **Minecraft binding** (Java Edition only):
  - Input only the in-game player name (3–16 chars, letters/digits/underscore, **case-sensitive** as submitted)
  - Two-step verification: submitting issues a **6-digit code**; the player runs `/v <code>` in the server lobby to confirm; valid for about **10 minutes**
  - Single-pending enforcement: a second submit while one is active shows a conflict guide; canceling is idempotent and allows immediate re-submit
  - The pending state is mirrored to `localStorage`, so other tabs/reloads restore the guide
- **Security**: the session/device list, linked login methods, and account deletion (see §2.10)

### 2.12 Admin Console (`/admin`)

An immersive console (independent layout shell, no site navigation) gated by `requiresAuth` + `requiresPermission('admin:access')`:

- **User management**: paginated user list (20/page) and user detail; grant/revoke roles — the **owner** role grant is only visible to owners
- **Minecraft administration**: force-unbind a user's Minecraft account
- **Notification publishing**: compose announcements/warnings to everyone or selected users (`/admin/notifications`), review and delete sent batches (`/admin/notifications/sent`)
- **Ban management**: search candidates by in-game name or UUID, create/modify/revoke bans (permanent or expiring) in a side drawer, with **evidence upload re-encoded client-side** (JPEG/PNG/WebP/AVIF → AVIF/WebP, GIF/MP4/WebM → animated AVIF via ffmpeg wasm; ≤ 5 MiB) and in-session evidence preview/download
- **Audit log**: filterable record of sensitive operations; **owner-only archive trigger**
- **`/admin/forbidden`**: a dedicated 403 view for users without the admin permission

> The frontend permission check exists purely as a UI experience (entry visibility, route guard). **Real authorization is always enforced by the backend API.**

---

## 3. Technology Stack

### 3.1 Runtime Dependencies

| Library                                                      | Version  | Purpose                                                    |
| ------------------------------------------------------------ | -------- | ---------------------------------------------------------- |
| vue                                                          | ^3.5.25  | Progressive JavaScript framework                           |
| vue-router                                                   | ^4.6.3   | Official router for Vue.js                                 |
| pinia                                                        | ^3.0.4   | State management                                           |
| vue-i18n                                                     | ^9.14.4  | Internationalization                                       |
| @unhead/vue                                                  | ^1.9.5   | Head tag management (SEO/Umami)                            |
| @vueuse/core                                                 | ^14.4.0  | Vue composition utilities (e.g. `useMediaQuery`)           |
| better-auth                                                  | ^1.7.2   | Authentication client (email + OAuth)                      |
| axios                                                        | ^1.20.0  | Nexus business API client                                  |
| gsap                                                         | ^3.15.0  | Professional animation library                             |
| lenis                                                        | ^1.3.25  | Inertia scrolling library                                  |
| unified                                                      | ^11.0.5  | Markdown rendering pipeline core                           |
| remark-parse / -gfm / -math / -directive                     | ^11–^4   | Markdown parsing (GFM, math, directives)                   |
| remark-rehype                                                | ^11.1.2  | mdast → hast conversion                                    |
| rehype-slug / -autolink-headings                             | ^6–^7    | Heading ids + anchor links                                 |
| rehype-katex                                                 | ^7.0.1   | Math formula rendering (KaTeX ^0.16.27)                    |
| rehype-highlight                                             | ^7.0.2   | Syntax highlighting (via lowlight → highlight.js ^11.11.1) |
| rehype-sanitize                                              | ^6.0.0   | XSS whitelist sanitization                                 |
| rehype-stringify                                             | ^10.0.1  | hast → HTML string                                         |
| unist-util-visit                                             | ^5.1.0   | Tree traversal for custom rehype plugins                   |
| lodash                                                       | ^4.17.21 | Utility functions (e.g. debounce in the news manager)      |

Legacy / unused runtime dependencies (kept in `package.json` but not part of the active path):

| Library     | Version  | Status                                                                 |
| ----------- | -------- | ---------------------------------------------------------------------- |
| marked      | ^17.0.1  | Legacy: only referenced by the news manager's legacy renderer path     |
| chart.js    | ^4.5.1   | Legacy: only referenced by `MarkdownRenderer.vue`, which is not mounted|
| @unhead/ssr | ^2.0.19  | Unused (SSR utilities in a pure-SPA project)                           |
| hast        | ^1.0.0   | Unused (hast types come from `@types/hast`)                            |

### 3.2 Dev Dependencies

| Library                        | Version | Purpose                          |
| ------------------------------ | ------- | -------------------------------- |
| vite                           | ^7.2.4  | Build tool                       |
| @vitejs/plugin-vue             | ^6.0.2  | Vue SFC support                  |
| vite-plugin-vue-devtools       | ^8.0.5  | Developer tools                  |
| typescript                     | ~5.9.0  | Type checking                    |
| vue-tsc                        | ^3.2.1  | Vue type checking                |
| vitest                         | ^4.0.14 | Unit testing framework           |
| @vue/test-utils                | ^2.4.6  | Vue testing utilities            |
| jsdom                          | ^27.2.0 | Test DOM environment             |
| eslint                         | ^9.39.1 | Code linting                     |
| eslint-plugin-vue              | ~10.5.1 | Vue ESLint rules                 |
| @vitest/eslint-plugin          | ^1.5.0  | Vitest ESLint rules              |
| @vue/eslint-config-typescript  | ^14.6.0 | TS ESLint config                 |
| @vue/eslint-config-prettier    | ^10.2.0 | Prettier/ESLint integration      |
| prettier                       | 3.6.2   | Code formatting                  |
| terser                         | ^5.44.1 | JS minification                  |
| tsx                            | ^4.21.0 | TypeScript execution (sitemap)   |
| sitemap                        | ^9.0.0  | Sitemap generation               |
| npm-run-all2                   | ^8.0.4  | Parallel script runner           |
| unhead                         | 2.1.1   | Unhead peer/tooling              |
| jiti                           | ^2.6.1  | TS config loader                 |
| @tsconfig/node24 / @vue/tsconfig | —     | Shared TS configs                |
| @types/node / @types/hast / @types/jsdom | — | Type definitions      |

### 3.3 GSAP Plugins

The following plugins are registered in `src/gsap/plugin-setup.ts`:

| Plugin            | Purpose                              | Currently used by views?          |
| ----------------- | ------------------------------------ | --------------------------------- |
| ScrollTrigger     | Scroll-triggered animations (core)   | Yes                               |
| ScrollToPlugin    | Smooth scroll animations             | No (registered, reserved)         |
| SplitText         | Text splitting animations            | Yes                               |
| Flip              | Layout transition animations         | No (registered, reserved)         |
| CustomEase        | Custom easing curves                 | Yes                               |
| DrawSVGPlugin     | SVG drawing animations               | No (registered, reserved)         |
| MotionPathPlugin  | Path-based motion animations         | Yes                               |
| MorphSVGPlugin    | SVG morphing animations              | No (registered, reserved)         |

> `SplitText`, `CustomEase`, `DrawSVGPlugin`, and `MorphSVGPlugin` were formerly paid Club plugins; since GSAP 3.13 they ship free with the official npm package.

---

## 4. Environment Configuration

### 4.1 Prerequisites

| Requirement     | Version                                            | Notes                              |
| --------------- | -------------------------------------------------- | ---------------------------------- |
| Node.js         | `^20.19.0` or `>=22.12.0`                          | See `package.json` `engines` field |
| Package Manager | pnpm (recommended) or npm                          | pnpm is faster and uses less disk  |
| Git / Browser   | Any / modern evergreen browser                     | Version control; dev and testing   |

### 4.2 Development Environment Setup

```bash
# 1. Clone the repository
git clone https://github.com/LuminolCraft/craft.luminolsuki.moe.git
cd craft.luminolsuki.moe

# 2. Install dependencies (pnpm recommended)
pnpm install
```

### 4.3 Verify Environment

```bash
node -v    # Expected: v20.19.0 or higher
pnpm -v    # Expected: 9.x or higher (if installed)
```

---

## 5. Quick Start

### 5.1 Start Development Server

```bash
pnpm dev
```

**Expected output:**

```
  VITE v7.2.4  ready in 320 ms

  ➜  Local:   http://127.0.0.1:51640/
  ➜  Network: use --host to expose
  ➜  press h + enter to show help
```

> **Note**: The dev server port is **51640**, bound to **127.0.0.1** (configured in `vite.config.ts` `server.host` / `server.port` — an explicit IPv4 loopback avoids `localhost` resolving to `::1` or a fake-ip hijack); the browser opens automatically.

### 5.2 Complete Command Reference

| Command                 | Description                                       |
| ----------------------- | ------------------------------------------------- |
| `pnpm dev`              | Start dev server (127.0.0.1:51640, auto-opens browser) |
| `pnpm build`            | Type check + build (client + SSR shell) + Sitemap + meta pages |
| `pnpm build-only`       | Build only (no type check or Sitemap/meta pages) |
| `pnpm build:shell`      | Build the first-screen SSR shell + inject into `dist/index.html` |
| `pnpm preview`          | Preview production build                          |
| `pnpm test:unit`        | Run unit tests (Vitest)                           |
| `pnpm type-check`       | TypeScript type checking (vue-tsc)                |
| `pnpm lint`             | ESLint check and auto-fix                         |
| `pnpm format`           | Prettier format `src/`                            |
| `pnpm generate-sitemap` | Generate Sitemap only                             |
| `pnpm check:budget`     | First-screen JS size gate (run after `build-only`) |

### 5.3 Build for Production

```bash
pnpm build
```

**Expected output (end):**

```
✓ built in 8.42s
Sitemap generated successfully!
```

Build flow: `type-check` and `build-only` run in parallel (`run-p`), then the Sitemap and per-route/news meta pages are generated. `build-only` = `vite build` (client) + `pnpm build:shell` (SSR shell, injected into `dist/index.html` by `scripts/inject-shell.mjs`). The `prebuild` hook fetches the ffmpeg wasm core used for evidence-video transcoding.

### 5.4 Run Tests

```bash
# Run once
pnpm test:unit

# Watch mode
pnpm test:unit -- --watch
```

> Unit tests are colocated as `*.test.ts` (Vitest picks them up automatically); `vitest.setup.ts` polyfills `window.matchMedia` for jsdom. See [§12](#12-testing-strategy).

### 5.5 Lint and Format

```bash
# ESLint check and fix
pnpm lint

# Prettier format
pnpm format
```

---

## 6. Project Structure

### 6.1 Directory Tree

```
craft.luminolsuki.moe/
├── public/                      # images/ (WebP/AVIF) · favicon.ico
├── src/
│   ├── components/
│   │   ├── auth/                # AuthSplitLayout · AuthField · AuthButton · LinkedAccounts · SessionListItem
│   │   ├── account/             # DangerZone (delete flow) · MergeGuideBanner
│   │   ├── settings/            # SettingsLayout.vue (user center shell)
│   │   ├── admin/               # AdminLayout.vue (admin console shell)
│   │   ├── home/
│   │   │   ├── hero/            # HeroDark · HeroLight (theme-dependent voxel scenes)
│   │   │   ├── sections/        # Hero · Status · ConnectFlow · BansPublic · Showcase · Gallery · Contour · Timeline · Compare · Team
│   │   │   ├── team/            # TeamArtistic · TeamCinema · TeamBento (legacy pool, unmounted)
│   │   │   └── fx/              # Home-scoped visual effects
│   │   ├── common/              # AsyncSection · ToastHost · MagneticCornerFrame · ImageSkeleton · RevealCard
│   │   ├── ai/                  # AiChatPopover · AiMessageContent (Luminol assistant)
│   │   ├── news/                # NewsCard · NewsSearch · NewsPagination · NewsSkeleton · LayoutToggle
│   │   ├── Navbar.vue           # Navigation bar
│   │   ├── Footer.vue           # Footer (consumes netlify/functions/version.js / __APP_VERSION__)
│   │   ├── NotificationBell.vue # Announcement bell (news-backed)
│   │   ├── SidebarToc.vue       # News detail table of contents
│   │   ├── TocToggles.vue       # Theme toggle (language button hidden)
│   │   └── UserAvatar.vue       # Avatar rendering
│   ├── composables/             # 25 composables (see 6.3)
│   ├── config/                  # app-config.ts · home-content.ts · home-layout.ts · team-members.ts · evidence-upload.ts · world-map.ts · ui-fx.ts
│   ├── directives/
│   │   └── lenisScroll.ts       # v-lenis-scroll directive (per-container Lenis)
│   ├── gsap/
│   │   ├── config/              # durations.ts · easings.ts · staggers.ts
│   │   ├── defaults.ts          # Default animation config
│   │   ├── index.ts             # Module entry
│   │   ├── match-media.ts       # Global matchMedia registry
│   │   └── plugin-setup.ts      # Plugin registration (8 plugins)
│   ├── i18n/
│   │   ├── locales/             # zh.ts · en.ts (22 top-level modules; en loaded on demand)
│   │   └── index.ts             # i18n configuration
│   ├── lib/                     # api-base · api · auth-client · admin-user · ai-chat/markdown/url · audit · birthday · confetti · contour · evidence-image · minecraft · skin · username · reserved-username · paged · email-domain
│   ├── router/
│   │   └── index.ts             # Vue Router config + auth/permission guards
│   ├── shell/                   # Build-time SSR first-screen shell (HomeShell · entry · shell-css)
│   ├── stores/
│   │   ├── auth.ts              # Session UI cache + cross-tab sync
│   │   ├── authorization.ts     # RBAC store (roles/permissions)
│   │   ├── nexus.ts             # User-domain data (MC accounts, bans, links)
│   │   ├── notifications.ts     # In-site notifications (SSE + REST + BroadcastChannel)
│   │   ├── toast.ts             # Global toast queue
│   │   └── counter.ts           # (legacy scaffold)
│   ├── styles/
│   │   ├── desktop/             # home / news / news-detail / navigation / monitoring / support / markdown-body
│   │   ├── mobile/              # home / news-detail / navigation / monitoring / notfound / support
│   │   ├── fonts.css · gsap-splittext.css · responsive.css
│   │   ├── theme-colors.css     # Theme color variables (3-layer system)
│   │   └── typography.css · vercel-design-system.css
│   ├── types/                   # auth.ts · news.ts · nexus.ts · notification.ts
│   ├── utils/
│   │   ├── generate-sitemap.ts · generate-meta-pages.ts · internalPath.ts
│   │   ├── idle-activity.ts · dom-snapshot.ts · lenisInstances.ts · utils.ts
│   │   ├── markdown/            # renderer.ts (unified pipeline) · toc.ts (max 3 levels)
│   │   └── news/                # news-api.ts (HTTP) · news-query.ts (URL ↔ typed query)
│   ├── views/
│   │   ├── Home.vue             # Homepage (Hero + Status + AsyncSection below-fold blocks)
│   │   ├── News.vue · NewsDetail.vue · NewsArchive.vue
│   │   ├── NotificationsView.vue  # Inbox-style notification center
│   │   ├── LuminolChat.vue      # Luminol community assistant (/Luminol)
│   │   ├── SimpleRules.vue      # Server rules (imports locale files directly)
│   │   ├── Support.vue · Archive.vue (placeholder shell) · NotFound.vue
│   │   ├── Login.vue · Register.vue · ForgotPassword.vue · ResetPassword.vue
│   │   ├── VerifyEmail.vue      # Email verification landing
│   │   ├── AccountSecurity.vue  # Sessions / linked accounts / danger zone
│   │   ├── HeroLab.vue · HeroLab3D.vue   # Temporary hero comparison pages (/lab/*)
│   │   ├── auth/
│   │   │   └── LinkAccountError.vue   # OAuth link-failure landing (/auth/link-error)
│   │   ├── settings/
│   │   │   └── ProfileView.vue · MinecraftView.vue
│   │   └── admin/
│   │       ├── UsersView.vue · UserDetail.vue · BansView.vue
│   │       ├── NotificationComposeView.vue · SentNotificationsView.vue
│   │       ├── AuditView.vue · ForbiddenView.vue (403)
│   │       └── admin-shared.css
│   ├── legacy-notice.ts         # Old-domain static migration notice (no SPA boot)
│   ├── bootstrap.ts             # App bootstrap (GSAP, Lenis, SEO, Umami) — dynamically imported
│   ├── App.vue                  # Root component (hideChrome, cross-tab sync listener)
│   └── main.ts                  # Entry: legacy-host split → dynamic import('./bootstrap')
├── netlify/functions/           # version.js (Footer version endpoint)
├── scripts/                     # inject-shell · fetch-ffmpeg-core · check-perf-budget
├── .editorconfig · .prettierrc.json · eslint.config.ts · index.html
├── netlify.toml · package.json · tsconfig.json · vite.config.ts · vite.shell.config.ts · vitest.config.ts
```

### 6.2 Architecture Diagram

```mermaid
graph TB
    subgraph View["View Layer (views/)"]
        Home["Home.vue"]
        News["News.vue / NewsDetail.vue"]
        Auth["Login / Register / ForgotPassword /<br/>ResetPassword / VerifyEmail / AccountSecurity"]
        Settings["settings/ (Profile · Minecraft)"]
        Admin["admin/ (Users · UserDetail · Bans · Audit)"]
        Static["SimpleRules / Support / Archive / NotFound"]
    end

    subgraph Component["Component Layer (components/)"]
        Chrome["Navbar · Footer"]
        LayoutC["home/sections/<br/>Hero · Status · AsyncSection blocks"]
        Team["home/team/ (Artistic · Cinema · Bento)"]
        NewsUI["news/* · SidebarToc"]
        AuthUI["auth/* · account/* UI kit"]
    end

    subgraph State["State Layer (stores/)"]
        AuthStore["auth.ts<br/>(session UI cache)"]
        AuthzStore["authorization.ts<br/>(roles / permissions)"]
        NexusStore["nexus.ts<br/>(MC accounts / bans / links)"]
    end

    subgraph Lib["Client Layer (lib/)"]
        AuthClient["auth-client.ts<br/>(Better Auth client)"]
        ApiClient["api.ts<br/>(Nexus axios client)"]
        ApiBase["api-base.ts<br/>(same-origin /api/* base)"]
    end

    subgraph Data["Data Sources"]
        HttpCache[("HTTP cache<br/>ETag / max-age")]
        NewsCDN["Nexus proxy /api/v1/news<br/>(manifest + article markdown)"]
        McSrv["mcstatus.io API"]
        ApiSvc["API service<br/>(via same-origin proxy)"]
    end

    subgraph Tool["Tool Layer"]
        GSAP["gsap/"]
        Composables["composables/"]
        I18n["i18n/"]
        Styles["styles/theme-colors.css"]
        Renderer["utils/markdown/renderer.ts"]
    end

    Home --> LayoutC --> Team
    Home --> McSrv
    News --> NewsUI --> Composables
    Composables --> NexusStore
    Composables --> HttpCache
    Composables --> NewsCDN
    NewsDetail --> Renderer
    Settings --> NexusStore
    Admin --> NexusStore
    Auth --> AuthUI --> AuthStore
    AuthStore --> AuthClient
    AuthzStore --> ApiClient
    NexusStore --> ApiClient
    AuthClient --> ApiBase
    ApiClient --> ApiBase
    ApiBase --> ApiSvc
    Router["router guards"] --> AuthStore
    Router --> AuthzStore
    LayoutC --> GSAP
    LayoutC --> Styles
    Chrome --> I18n
```

### 6.3 Key Directory Notes

| Directory                | Description                                                                      |
| ------------------------ | -------------------------------------------------------------------------------- |
| `src/lib/`               | Two API clients (Better Auth + Nexus axios), base URL resolution, helpers        |
| `src/stores/`            | `auth` (session UI cache), `authorization` (RBAC), `nexus` (user-domain data)    |
| `src/types/`             | Shared domain types (`auth`, `news`, `nexus`)                                    |
| `src/composables/`       | 25 composables: GSAP (`useGsap`, `useEntranceAnimation`, `useHoverAnimation`, `useScrollTrigger`, `useSplitText`), home (`useHomeAnimations`), news (`useNewsData`, `useNewsFilter`, `useNewsPagination`, `useNewsDetail`), UX (`useCookieConsent`, `useLastViewedCookie`, `useLightbox`, `useReadingProgress`, `useArticleAnimations`), domain (`useServerStatus`, `useAiChat`, `useComposeDraft`, `useActivityTrail`), i18n (`useI18n`) |
| `src/config/`            | Centralized config: team style, team data, app config                            |
| `src/gsap/`              | GSAP module: plugin registration, defaults, matchMedia                           |
| `src/utils/markdown/`    | The unified rendering pipeline and TOC builder                                   |
| `src/utils/news/`        | News HTTP layer + URL query ↔ typed query conversion (no client-side cache)       |
| `src/styles/desktop/` & `mobile/` | Desktop/mobile separated styles                                         |
| `src/i18n/locales/`      | Chinese/English translation files (22 top-level modules; en loaded on demand) |

---

## 7. Core Module Introduction

### 7.1 Homepage Layout System

The homepage is composed in `Home.vue` as a **must-have first frame + below-the-fold async blocks**. There is no overall layout switcher anymore (the old Bento shell `LayoutCSections.vue` and its `FeaturesSection` / `ServersSection` / team-style pool are unmounted reference code).

#### 7.1.1 How It Works

Only the first frame is statically imported — it renders in the same frame as the Navbar/Footer (no lazy-load blank flash):

```vue
<!-- src/views/Home.vue -->
<HeroSection />   <!-- HeroDark / HeroLight by theme -->
<StatusSection /> <!-- live status band (mcstatus.io) -->
```

Everything below the fold is wrapped in `AsyncSection`, which renders a reserved-height shell immediately (no CLS) and mounts the real component on demand:

```vue
<AsyncSection :loader="loadConnectFlow" :on-section-mounted="registerLateSection" />
<!-- ConnectFlow → SectionBreak → BansPublic → Showcase → Gallery →
     SvgContour → SvgTimeline → Compare → Team (SectionBreak ×4 between) -->
```

Loading rules (`src/components/common/AsyncSection.vue`):

- Prefetch when the shell is **within 1600px** of the viewport; after `window load`, remaining blocks backfill **in DOM order** (one per idle slot) so a fast scrollbar drag never lands on an empty shell
- Mounting is never deferred because the user is scrolling; the fade-in is **opacity only, 180ms**
- Slow network: after 10s show a retry button; if the module arrives later anyway, it mounts directly
- `prefers-reduced-motion`: no fade, content renders immediately
- After mount, `onSectionMounted` registers `[data-reveal]` elements incrementally (`useHomeReveal`) — in-viewport blocks go straight to their final state, never double-animating

#### 7.1.2 Hero Themes

`HeroSection.vue` dispatches by theme: **HeroDark** (isometric voxel platform + HUD readouts, cold palette) and **HeroLight** (paper typography + voxel cottage miniature, warm white). They share no layout or graphic language — a dark screen vs. a sheet of paper. Both read copy from the single source `src/config/home-content.ts` (`HERO_COPY`), which the build-time SSR shell also consumes.

#### 7.1.3 Team Members Shared Data

Team member data is centralized in `src/config/team-members.ts` (fields: `name`, `avatar`, `roleKey` → `home.team.roles.<key>`, `githubHref`, `githubLabel`, `isOwner`, optional `extraLinks` of `qq`/`email`) for unified import by all team components:

```typescript
export const contributors: Contributor[] = [
    { name: 'MrHua269', roleKey: 'owner', isOwner: true },
    // ... 6 members total
]
```

The mounted team section is a single `TeamSection.vue` (pixel-dissolve avatar hover); the legacy `TeamArtistic` / `TeamCinema` / `TeamBento` components and `CURRENT_TEAM_STYLE` in `src/config/home-layout.ts` are kept but **not mounted**.

---

### 7.2 GSAP Animation System

The project deeply integrates GSAP, building a complete animation system with plugin registration, responsive degradation, inertia scrolling, and Pin-Scrub scroll storytelling.

#### 7.2.1 Plugin Registration

All GSAP plugins are registered centrally in `src/gsap/plugin-setup.ts`:

```typescript
// src/gsap/plugin-setup.ts
export function registerGsapPlugins(): void {
  gsap.registerPlugin(
    ScrollTrigger, ScrollToPlugin, SplitText, Flip,
    CustomEase, DrawSVGPlugin, MotionPathPlugin, MorphSVGPlugin,
  )
}
```

Called via `setupGsap()` in `bootstrap.ts` (dynamically imported by `main.ts`). Global defaults (`src/gsap/defaults.ts`):

```typescript
gsap.defaults({
  duration: 0.6,
  ease: 'power2.out',
  overwrite: 'auto',
})
```

#### 7.2.2 Lenis Inertia Scrolling

`bootstrap.ts` initializes the global (window) Lenis with `gsap.matchMedia()` degradation:

```typescript
// src/bootstrap.ts (simplified)
lenisMm.add(
  {
    isDesktop: '(min-width: 769px) and (pointer: fine)',
    reduceMotion: '(prefers-reduced-motion: reduce)',
  },
  (context) => {
    const { isDesktop, reduceMotion } = context.conditions!
    if (!isDesktop || reduceMotion) return // skip on touch or reduceMotion

    globalLenis = new Lenis({
      duration: 1.2,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1.2,
      touchMultiplier: 1.5,
      // Key: the global Lenis never handles wheel events inside scrollable
      // containers — they keep native scroll (or their own Lenis instance)
      prevent: (node) => { /* walks up the DOM for overflow:auto|scroll containers */ },
    })

    globalLenis.on('scroll', ScrollTrigger.update)
    lenisInstances.push(globalLenis)

    // One shared gsap.ticker callback drives ALL Lenis instances
    // (global + per-container instances created by v-lenis-scroll)
    gsap.ticker.add((time) => {
      lenisInstances.forEach((instance) => instance.raf(time * 1000))
    })

    return () => { /* remove ticker, destroy global + directive instances */ }
  },
)
```

**Configuration:**

| Parameter         | Value                                            | Description                                      |
| ----------------- | ------------------------------------------------ | ------------------------------------------------ |
| `duration`        | `1.2`                                            | Scroll animation duration (seconds)              |
| `easing`          | `t => Math.min(1, 1.001 - Math.pow(2, -10 * t))` | Exponential easing, smoother reverse scrolling   |
| `smoothWheel`     | `true`                                           | Enable smooth mouse wheel                        |
| `wheelMultiplier` | `1.2`                                            | Wheel speed multiplier                           |
| `touchMultiplier` | `1.5`                                            | Touch speed multiplier                           |
| `prevent`         | callback                                         | Inner scrollable containers escape global Lenis  |

The `v-lenis-scroll` directive creates per-container Lenis instances (e.g. the news grid) and registers them in the shared `lenisInstances` registry so a single `gsap.ticker` drives everything.

#### 7.2.3 matchMedia Degradation Strategy

Two breakpoints coexist — interactions/Lenis at **769px**, pin-type scroll animations at **1024px** — and every branch has a reduce-motion fallback:

```mermaid
flowchart TD
    A["gsap.matchMedia()"] --> B{Condition check}
    B -->|"min-width: 769px<br/>and pointer: fine"| C["Desktop interactions<br/>+ Lenis inertia scrolling"]
    B -->|"min-width: 1024px<br/>and pointer: fine"| D["Desktop pin animations<br/>(TeamArtistic / TeamCinema)"]
    B -->|"below breakpoint<br/>or pointer: coarse"| E["Touch/Mobile<br/>entrance animations only (once)"]
    B -->|"prefers-reduced-motion: reduce"| F["reduceMotion<br/>skip all non-essential animations"]
    C --> C1["Lenis smooth scroll<br/>hover / entrance / stagger"]
    D --> D1["pin: true + scrub<br/>continuous element transformation"]
    E --> E1["no pin, no Lenis<br/>triggers once on viewport enter"]
    F --> F1["final states applied directly<br/>animation duration 0"]
```

> Pin-Scrub exists only in the legacy (currently unmounted) `TeamArtistic` / `TeamCinema` and in `ServersSection`; the mounted homepage sections have no pin.

#### 7.2.4 Pin-Scrub Design Principles

- **Continuous visual feedback**: elements transform continuously during pin (translate/rotate/fade), avoiding a "stuck" feeling
- GSAP rotation end values match CSS design values, preserving the layout after pin release; section offset uses `margin` (never `transform`, which would conflict with the pin), card offsets use `transform`

#### 7.2.5 Tuning Point Comment Convention

Code contains `微调点：` (tuning point) comments marking adjustable values — card rotation angles, Pin-Scrub scroll distances (`end: '+=N%'`), stagger intervals, etc. Search for `微调点：` to quickly locate all adjustable parameters.

---

### 7.3 Internationalization (i18n)

#### 7.3.1 Configuration

```typescript
// src/i18n/index.ts
const savedLocale = localStorage.getItem('locale')
const defaultLocale = savedLocale === 'en' ? 'en' : 'zh'

const i18n = createI18n({
  legacy: false,          // use Composition API
  locale: defaultLocale,  // default Chinese
  fallbackLocale: 'en',   // fallback English
  messages: { zh },       // en loaded on demand via ensureEnLocale()
})
```

The English bundle is **not** in the initial payload: `ensureEnLocale()` dynamic-imports `locales/en` the first time it is needed (saved locale is `en`, or the user toggles the language) — a ~45KB bootstrap saving for the overwhelmingly Chinese audience.

#### 7.3.2 Language File Structure

```
src/i18n/locales/
├── zh.ts    # Chinese translations
└── en.ts    # English translations
```

Both locale files expose **22 top-level module keys**:

`birthday` · `auth` · `common` · `hero` · `status` · `features` · `servers` · `team` · `footer` · `colorScheme` · `notFound` · `language` · `rules` · `support` · `news` · `cookieConsent` · `home` · `settings` · `minecraft` · `notification` · `resume` · `admin`

Components consume them via `t('module.key')`.

> **Exception**: `SimpleRules.vue` imports the locale objects **directly** (`import zh from '../i18n/locales/zh'`) instead of going through `t()`. New rules content must be added to *both* locale files or one language will silently miss it.

#### 7.3.3 Persistence and Switching

- Language choice stored in `localStorage` (key: `locale`)
- Switching logic lives in `TocToggles.vue` but its button is currently hidden via `display: none`; the i18n machinery remains fully wired

#### 7.3.4 Adding New i18n Keys Example

```typescript
// src/i18n/locales/zh.ts
home: {
  team: {
    roles: {
      owner: '服主',            // new
      survivalAdmin: '生存管理',
    },
  },
}

// src/i18n/locales/en.ts
home: {
  team: {
    roles: {
      owner: 'Owner',           // corresponding English
      survivalAdmin: 'Survival Admin',
    },
  },
}
```

---

### 7.4 Theme System

#### 7.4.1 Theme Color Variables

Theme-related CSS variables are centralized in `src/styles/theme-colors.css` as a **three-layer system**:

| Layer                        | Content                                                                     |
| ---------------------------- | --------------------------------------------------------------------------- |
| `--vercel-*`                 | Vercel/Geist neutral scale + accent colors (also duplicated in `vercel-design-system.css`) |
| `--bases-*` / `--bases-dark-*` | Project light palette (purple primary `#a78bfa`) and its dark counterparts |
| Semantic mapping             | `:root` maps light values onto semantic names (`--text-color`, `--background-color`, …); `html[data-theme="dark"]` remaps them to the `--bases-dark-*` values |

```css
:root {
  --text-color: var(--bases-text-color);      /* semantic light mapping */
  --background-color: var(--bases-bg);
}

html[data-theme='dark'] {
  --text-color: var(--bases-dark-text-color); /* remapped to dark palette */
  --background-color: var(--bases-dark-bg);
}
```

> The `data-vt` attribute is **not** a dark-mode carrier — it is set only for the duration of a View Transition to freeze CSS `transition`s while the theme swap is snapshotted. The dark-mode carrier is `data-theme`.

#### 7.4.2 Theme Toggle Animation

The toggle (in `TocToggles.vue`) uses the **View Transitions API** with a pixelated circular reveal:

1. A **32×32 pixelated SVG circle** is generated as the `mask-image` of `::view-transition-new(root)`
2. GSAP animates `--reveal-size` from `0` to `maxDist × 2` (farthest viewport corner distance) over **0.8 s**, expanding the mask from the click point
3. Clicking again mid-animation reverses the tween instead of double-flipping; `prefers-reduced-motion` switches instantly
4. **Fallback**: when the View Transitions API is unavailable, an overlay tinted with the old background fades out instead

The choice persists in a **`theme` cookie for 1 year** (`theme=light|dark; path=/; max-age=31536000`). **Default is dark**: the inline head script in `index.html` applies `data-theme` before any CSS/JS runs — only an explicit `theme=light` cookie wins, so there is no light-flash on first paint.

#### 7.4.3 What Does NOT Exist

- **No color-scheme switching feature**: `ColorSchemeSwitcher.vue` is unreferenced legacy and no `data-color-scheme` CSS rules exist
- The language toggle button is hidden (`display: none`) — see §7.3.3

---

### 7.5 Routing & Navigation Guards

#### 7.5.1 Route Table

| Route                    | Name             | Component                          | Meta                                            | Description                                                                       |
| ------------------------ | ---------------- | ---------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------- |
| `/`                      | Home             | `Home.vue` (**static import**)     | `og`                                            | Homepage (Hero + Status first frame, below-fold sections via AsyncSection); static import keeps it in the same frame as Navbar/Footer, eliminating the lazy-load blank flash |
| `/SimpleRules`           | SimpleRules      | `SimpleRules.vue`                  | `og`                                            | Server rules                                                                      |
| `/Support`               | support          | `Support.vue`                      | `og`                                            | Support page                                                                      |
| `/Luminol`               | luminol          | `LuminolChat.vue`                  | `title`, `description`, `og`                    | Luminol community assistant (AI chat)                                             |
| `/news`                  | news             | `News.vue`                         | `og`                                            | News list (server-side paging/filter/search); alias `/News`                       |
| `/news/archive`          | news-archive     | `NewsArchive.vue`                  | `og`                                            | Month-grouped archive timeline (declared before `/news/:slug`)                    |
| `/news/:slug`            | news-detail      | `NewsDetail.vue`                   | `og`                                            | Permanent-slug detail page                                                       |
| `/NewsDetail`            | newsdetail       | `NewsDetail.vue`                   | `og`                                            | Legacy detail route: `props` from `route.query.id`; aliases `/news-detail`, `/news-detail.html`, `/NewsDetail.html`; `replace()`d to the slug after load |
| `/notifications`         | Notifications    | `NotificationsView.vue`            | `requiresAuth`                                  | Inbox-style notification center (list + reading pane)                            |
| `/Archive`               | Archive          | `Archive.vue`                      | `og`                                            | Placeholder shell (reserved for monitoring)                                       |
| `/login`                 | Login            | `Login.vue`                        | `hideChrome`, `guestOnly`                       | Email + GitHub sign-in                                                            |
| `/register`              | Register         | `Register.vue`                     | `hideChrome`, `guestOnly`                       | Email registration                                                                |
| `/forgot-password`       | ForgotPassword   | `ForgotPassword.vue`               | `hideChrome`, `guestOnly`                       | Password reset request                                                            |
| `/reset-password`        | ResetPassword    | `ResetPassword.vue`                | `hideChrome`, `guestOnly`                       | Password reset landing                                                            |
| `/verify-email`          | VerifyEmail      | `VerifyEmail.vue`                  | `hideChrome`                                    | Email verification landing                                                        |
| `/auth/link-error`       | AuthLinkError    | `auth/LinkAccountError.vue`        | `hideChrome`                                    | OAuth link-failure landing (QQ/GitHub)                                            |
| `/settings`              | —                | `settings/SettingsLayout.vue`      | `requiresAuth`                                  | User center shell; redirects to `profile`                                        |
| `/settings/profile`      | SettingsProfile  | `settings/ProfileView.vue`         | `requiresAuth`                                  | Profile editing                                                                   |
| `/settings/minecraft`    | SettingsMinecraft| `settings/MinecraftView.vue`       | `requiresAuth`                                  | Minecraft binding                                                                 |
| `/settings/security`     | AccountSecurity  | `AccountSecurity.vue`              | `requiresAuth`                                  | Sessions / linked accounts / danger zone                                          |
| `/admin`                 | —                | `admin/AdminLayout.vue`            | `requiresAuth`, `requiresPermission('admin:access')`, `hideChrome` | Admin console shell; redirects to `users`                                   |
| `/admin/users`           | AdminUsers       | `admin/UsersView.vue`              | as parent                                       | User list                                                                         |
| `/admin/users/:id`       | AdminUserDetail  | `admin/UserDetail.vue`             | as parent                                       | User detail (read-only ban list included)                                        |
| `/admin/notifications`   | AdminNotifications | `admin/NotificationComposeView.vue` | as parent                                     | Compose announcements/warnings (everyone or selected users)                       |
| `/admin/notifications/sent` | AdminSentNotifications | `admin/SentNotificationsView.vue` | as parent                                     | Review and delete sent batches                                                    |
| `/admin/bans`            | AdminBans        | `admin/BansView.vue`               | as parent                                       | Ban management (name/UUID search, drawer creation, evidence re-encoding)          |
| `/admin/audit`           | AdminAudit       | `admin/AuditView.vue`              | as parent                                       | Audit logs                                                                        |
| `/admin/forbidden`       | AdminForbidden   | `admin/ForbiddenView.vue`          | `requiresAuth`, `hideChrome`                    | 403 view — deliberately **without** `requiresPermission` to avoid a guard loop    |
| `/lab/hero3d` · `/lab/hero` | HeroLab3D · HeroLab | `HeroLab3D.vue` · `HeroLab.vue` | `title`                                     | Temporary hero comparison pages (not in navigation)                               |
| `/:pathMatch(.*)*`       | NotFound         | `NotFound.vue`                     | `title`                                         | 404 fallback                                                                      |

All pages except `/` are lazy-loaded via dynamic `import()` for code splitting.

#### 7.5.2 Guard Flow

The login-state **source of truth is the server-side Better Auth session** (an HttpOnly cookie); the Pinia store is only a UI cache.

```mermaid
flowchart TD
    A["router.beforeEach"] --> B{"auth.initialized?"}
    B -->|"no + requiresAuth/guestOnly"| C["await auth.initialize()<br/>(blocking — protected & guest pages)"]
    B -->|"no + public route"| D["auth.initialize() in background<br/>(never blocks navigation)"]
    B -->|"yes"| E
    C --> E{"requiresAuth<br/>and not authenticated?"}
    D --> E
    E -->|"yes"| F["→ /login?redirect=fullPath"]
    E -->|"no"| G{"guestOnly<br/>and authenticated?"}
    G -->|"yes"| H["→ /"]
    G -->|"no"| I{"requiresPermission?"}
    I -->|"yes"| J["ensure authorization loaded<br/>(retry once on network failure)"]
    J --> K{"hasPermission?"}
    K -->|"no"| L["→ /admin/forbidden?from=fullPath"]
    K -->|"yes"| M["navigate"]
    I -->|"no"| M
```

- Public routes never wait for auth initialization (a slow network cannot blank the page); the Navbar updates automatically once the store is ready
- `guestOnly` pages await initialization so a signed-in user refreshing `/login` never sees the form flash
- **Open-redirect protection**: every `redirect` query param is validated by `resolveInternalPath()` — only a single leading `/`, no protocol, no `//`, no backslash, no whitespace, length ≤ 256; anything else falls back to `/`

#### 7.5.3 Scroll Behavior

`scrollBehavior` restores `savedPosition` when present, smooth-scrolls to `to.hash` anchors, and otherwise jumps to the top with `behavior: 'instant'` (resolved inside a `setTimeout(0)`).

#### 7.5.4 Cross-Tab Sync

`App.vue` listens for `storage` events on the `nexus-auth-event` key. When another tab signs in/out, this tab revalidates the server session and corrects its route (guest page + authenticated → `/`; protected page + unauthenticated → `/login?redirect=…`).

---

### 7.6 Server Status Monitoring

The homepage status band (`StatusSection.vue`, directly below the Hero) fetches data via the mcstatus.io `/v2/status/java` API for `luminolcraft.com`:

- **Player count**: `online/max` with a CountUp animation (plays on viewport enter)
- **Server versions**: two hardcoded cells (`"26.3"` pure survival, `"1.21.7/8"` hybrid survival) in `StatusSection.vue` — update manually when versions change
- **Running status**: green/red status dot + label (在线 / 服务器离线 / 检测中)

- 8-second `AbortSignal.timeout`; on failure the cells show offline/`N/A`
- Polled every **30 seconds** via `setInterval`
- The first fetch is **non-blocking**: Hero rendering and animation initialization never wait for the external API
- Accessibility: the band carries **no `aria-live`** on the animated counters (CountUp rewrites `textContent` every frame); a separate `sr-only` region announces one complete sentence only when values actually change

> The `/Archive` route is currently an **empty placeholder shell** (no charts). Chart.js is only referenced by the unmounted legacy `MarkdownRenderer.vue`.

---

### 7.7 News System

#### 7.7.1 News List (`/news`)

- **URL is the single source of truth** for pagination, category, tag, search and `important` — every filtered view is shareable and survives refresh / back-forward
- Server-side pagination (6 items/page), six fixed categories, tag filter, full-text search (`?q=`); the list-page “important only” toggle was removed (the `important` query param is still honored when present in the URL)
- **List/grid layout toggle**, persisted in `localStorage` (`news_layout_mode`); desktop defaults to list, mobile to grid
- Sorting (pinned → published desc) happens in SQL, so paging never repeats or skips items
- Cards show the category pill, important badge, word count and reading time, plus the read count when available
- Skeleton, empty and error states are distinct: empty tells you to clear filters, error offers a retry

#### 7.7.2 Caching Strategy (HTTP, no IndexedDB)

The previous IndexedDB layer (`news-manager.ts` / `news-cache.ts` / `news-sync.ts`) is gone. Both read endpoints carry `ETag`, so the browser performs revalidation:

| Aspect | Behavior |
| --- | --- |
| List | `public, max-age=0, must-revalidate` + ETag keyed by the query — unchanged filters cost one 304 |
| Detail | `public, max-age=60, stale-while-revalidate=600` + ETag keyed by `id` / `updatedAt` |
| Read counts | `private, no-cache`; fetched separately so a read never invalidates the article cache |

#### 7.7.3 News Detail (`/news/:slug`)

- Permanent slug URL; the legacy `/NewsDetail?id=N` still works and is `replace()`d to the slug after load
- Three distinct states: loading, **not found** (`NEWS_NOT_FOUND`) and **load failure** (retryable)
- Renders Markdown through the unified pipeline (§7.8); the `v-html` target receives **only the sanitized output**
- Sidebar TOC (max 3 levels), reading progress bar, entrance animations
- Shows word count / reading time, and an "updated at" line only when the article was actually revised
- Tag chips link to `/news?tag=…`; the recently-viewed record is written to the `last_viewed_news` cookie (30 days)

#### 7.7.4 Archive (`/news/archive`)

Month-grouped timeline of every published item, reusing the category badge and word count. Data comes from `GET /api/v1/news?limit=50`.

#### 7.7.5 Data Source

- All content comes from the Nexus API: `GET /api/v1/news` (list), `/news/:slug` (detail), `/news/tags`, `/news/categories`, `/news/archive`, `/news/read-counts`, `POST /news/:id/read`
- `src/utils/news/news-api.ts` is the only HTTP layer (reuses `src/lib/api.ts`); `news-query.ts` converts URL query ↔ typed query and is unit-testable
- Drafts and scheduled items (future `publishedAt`) are filtered in SQL — they never reach any client
- RSS (`/api/v1/news/rss`) and the news sitemap (`/sitemap-news.xml`, proxied by Netlify to the Worker) are generated from the same query

#### 7.7.6 Announcements in the Notification Bell

Publishing a news item makes it an announcement for at most **72 hours** (important ones can be given a longer `noticeExpiresAt`). The bell pins up to 3 important announcements (2 on narrow screens); reading one moves it into the regular list until it expires. There is no separate KV list or webhook — the bell reads the news table.

---

### 7.8 Markdown Rendering Pipeline

News bodies are rendered by a **unified + remark + rehype** pipeline (`src/utils/markdown/renderer.ts`), replacing the legacy `marked` + regex approach:

```mermaid
flowchart LR
    A["Markdown source"] --> B["remark-parse"]
    B --> C["remark-gfm<br/>(tables / strikethrough / tasks)"]
    C --> D["remark-math<br/>(formula nodes)"]
    D --> E["remark-directive"]
    E --> F["remark-rehype<br/>allowDangerousHtml: false<br/>(raw HTML dropped)"]
    F --> G["rehype-slug<br/>(heading ids)"]
    G --> H["rehype-autolink-headings<br/>(# anchors)"]
    H --> I["rehype-katex"]
    I --> J["rehype-highlight<br/>(lowlight)"]
    J --> K["rehype-external-links<br/>(custom)"]
    K --> L["rehype-figure<br/>(custom)"]
    L --> M["rehype-sanitize<br/>(Git schema + KaTeX MathML)"]
    M --> N["rehype-stringify"]
    N --> O["HTML string"]
    M -.-> P["TOC extraction<br/>(h1–h6, pipeline end)"]
```

Key behaviors:

- **`allowDangerousHtml: false`** — raw HTML in Markdown is dropped at the remark-rehype boundary
- **Sanitization**: `rehype-sanitize` with the GitHub schema extended for KaTeX MathML elements/attributes, highlight.js classes, heading anchor classes, external-link SVG icons, and image attributes (`src`, `alt`, `title`, `loading`, `decoding`)
- **External links** (`http(s)` only, off-site) get `target="_blank"`, `rel="noopener noreferrer"`, an `external-link` class, and an injected SVG icon
- **Images with meaningful alt text** are wrapped in `<figure>` + `<figcaption>`; URL-like alt text produces no caption
- **TOC extraction** runs at the end of the pipeline (after slugs/anchors exist); `toc.ts` flattens it to at most **3 levels** relative to the shallowest heading
- The detail page injects the **sanitized** HTML via `v-html`
- The processor instance is cached and reused across renders

---

### 7.9 SEO Optimization

#### 7.9.1 Open Graph Tags

Each route configures independent Open Graph tags via `meta.og`, injected in `bootstrap.ts` `router.beforeEach`:

```typescript
router.beforeEach((to) => {
  const og = to.meta.og as any
  if (!og) return

  head.push({
    title: og.title,
    meta: [
      { name: 'description', content: og.description },
      { property: 'og:title', content: og.title },
      { property: 'og:description', content: og.description },
      { property: 'og:image', content: og.image.url },
      { property: 'og:image:width', content: og.image.width || 1200 },
      { property: 'og:image:height', content: og.image.height || 630 },
      { property: 'og:type', content: to.name === 'newsdetail' ? 'article' : 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
      // ... og:description, og:image:width/height, og:site_name, og:url, twitter:*
    ],
    link: [{ rel: 'canonical', href: currentUrl.split('?')[0] }],
  })
})
```

`App.vue` additionally pushes a fallback `title`/`description` (route `meta.title` or i18n hero copy) via `useHead`.

#### 7.9.2 Sitemap Generation

Automatically runs `src/utils/generate-sitemap.ts` after build, generating `dist/sitemap.xml` for the public routes (`/`, `/Luminol`, `/Archive`, `/SimpleRules`, `/Support`, `/news`, `/news/archive`). Then `src/utils/generate-meta-pages.ts` writes a static `dist/<path>/index.html` per route **and per news item** (real title/description/OG, pulled from the production API for news; API failure degrades to static routes only — the build never fails on it), so crawlers and IM link previews never see SPA placeholders.

#### 7.9.3 Canonical URL

Each page sets a canonical URL (query strings removed) to avoid duplicate content.

---

## 8. API Conventions (Frontend-Visible Behavior)

The frontend talks to the backend through **two independent client layers**, both resolving their base URL via `src/lib/api-base.ts`. In production the base is the site's own origin — the browser only ever talks to `luminolcraft.com`, and `/api/*` is reverse-proxied to the API service (see [§13](#13-build--deployment)). The retired domain `craft.luminolsuki.moe` serves only a static migration notice (`src/legacy-notice.ts`) and never boots the SPA. No endpoint paths are listed here by design.

### 8.1 Two Client Layers

| Aspect         | Better Auth client (`src/lib/auth-client.ts`)             | Nexus axios client (`src/lib/api.ts`)                          |
| -------------- | --------------------------------------------------------- | --------------------------------------------------------------- |
| Scope          | Registration, sign-in/out, email verification, password reset, OAuth, account linking | Business data: profile, Minecraft accounts, bans, admin |
| Response format| Better Auth native format                                 | Unified envelope `{ success, data | error, requestId }`          |
| Credentials    | `credentials: 'include'`                                  | `withCredentials: true`                                          |
| Timeout        | —                                                         | 15 s                                                             |
| Error shape    | Normalized to `AppError` via `toAppError()`               | Interceptor unwraps the envelope / throws structured `AppError`  |

### 8.2 Error Model

Both layers surface the same `AppError` shape, so pages branch uniformly on `error.code`:

```typescript
interface AppError {
  code: string
  message?: string
  details?: unknown
  requestId?: string
}
```

- **Better Auth error normalization** (`toAppError`): native codes map to documented business codes — invalid credentials → `AUTH_INVALID_CREDENTIALS`, unverified email → `EMAIL_VERIFICATION_REQUIRED`, `USER_ALREADY_EXISTS` passes through (a native 422 "already exists" body maps there too)
- **Rate limiting**: a 429 from either layer becomes `RATE_LIMITED`; the Better Auth native `resetAt` (epoch ms) is carried in `details.resetAt`, readable via `errorToResetAt()` so pages can render a retry-at timestamp
- **Unauthenticated detection**: the 401-family codes (`AUTH_REQUIRED`, `UNAUTHORIZED`, `AUTH_SESSION_EXPIRED`, `AUTH_SESSION_REVOKED`) always clear local user state; other errors (e.g. network) never wipe the session cache
- No JSON response / network failure falls back to `{ code: 'NETWORK_ERROR' }`

### 8.3 Pagination Protocol

- Request: `page` + `limit` query params (admin list default `limit=20`)
- Response: `{ items, total, page, limit }`; `normalizePaged()` also tolerates **bare arrays** and common aliases (`list`, `rows`)
- `hasMore` falls back to "full page implies more" when `total` is absent

### 8.4 Session & Permission Boundary

- The session is an **HttpOnly cookie**; the frontend never reads, stores, or transmits tokens
- The auth store's `me`/permissions are **in-memory caches only** — never persisted to `localStorage`/`sessionStorage`
- `hasPermission()` (e.g. `admin:access`) gates UI and routes only; **the backend re-checks every privileged request**

---

## 9. Local Storage & Cookies

All client-side persistence used by the site:

| Key                              | Storage                                | Lifetime            | Purpose                                                                          |
| -------------------------------- | -------------------------------------- | ------------------- | -------------------------------------------------------------------------------- |
| `locale`                         | localStorage                           | persistent          | UI language (`zh` default, `en` fallback)                                        |
| `theme`                          | cookie                                 | 1 year              | Light/dark theme (`light` / `dark`; **default dark** — set pre-paint by an inline `index.html` script) |
| `cookie_consent`                 | localStorage (`accepted`) + sessionStorage (`declined`) | persistent / session | Cookie banner decision; "decline" intentionally survives only the session     |
| `nexus-auth-event`               | localStorage                           | timestamp           | Cross-tab login-state sync signal (written on sign-in/out; other tabs revalidate) |
| `oauth-provider-label`           | sessionStorage                         | session             | Label of the last OAuth provider (QQ/GitHub) for callback UX                     |
| `qq-merge-hint-dismissed:<uid>`  | localStorage                           | persistent          | Dismissal state of the QQ merge guide banner, per user id                        |
| `mc-pending-bind`                | localStorage                           | until expiry/cancel | Pending Minecraft bind guide (code + name), restores across tabs/reloads         |
| `last_viewed_news`               | cookie                                 | 30 days             | Recently-viewed news popup data; written only after cookie consent               |
| `news_layout_mode`               | localStorage                           | persistent          | News list/grid layout preference                                                 |

> The auth session, roles, and permissions are **never** persisted — they live only in Pinia memory and the HttpOnly session cookie.

---

## 10. Configuration Reference

### 10.1 home-layout.ts (Team Style Config)

> **Legacy / unmounted**: `CURRENT_TEAM_STYLE` only feeds `LayoutCSections.vue`, which the homepage no longer mounts (see [§7.1](#71-homepage-layout-system)). Kept as reference for a possible future re-enable.

| Config               | Type        | Options                                            | Default     | Description                                              |
| -------------------- | ----------- | -------------------------------------------------- | ----------- | -------------------------------------------------------- |
| `CURRENT_TEAM_STYLE` | `TeamStyle` | `'artistic'` / `'cinema'` / `'bento'` / `'random'` | `'random'`  | Team section style; `random` re-rolls on each full reload |

### 10.2 app-config.ts (Application Config)

```typescript
// src/config/app-config.ts
export const appConfig: AppConfig = {
  showTocToggles: true,
  navbarFixed: true,
  showFooterCopyright: true,
  newsPagination: {
    desktopItemsPerPage: 6,
    mobileItemsPerPage: 6,
    maxDisplayedPages: 5,
  },
};

export const newsLayoutConfig = {
  defaultMode: 'list',        // desktop default
  mobileDefaultMode: 'grid',  // mobile default
  coverPosition: 'right',
  grid: { columnWidth: 320, coverFullWidth: false },
};
```

### 10.3 team-members.ts (Team Members Data)

```typescript
// src/config/team-members.ts
export interface Contributor {
  name: string
  avatar: string
  roleKey: string
  githubHref: string
  githubLabel: string
  isOwner: boolean
  extraLinks?: Array<{ type: 'qq' | 'email'; href: string }>
}
export const contributors: Contributor[] = [
  /* 6 members */
]
```

### 10.4 vite.config.ts Key Config

```typescript
// vite.config.ts (key items)
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion), // Git short hash
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    minify: 'terser',
    rollupOptions: {
      output: {
        manualChunks: {
          'vue-vendor': ['vue', 'vue-router', 'vue-i18n', 'pinia'],
          'markdown': ['marked'],
          'highlight': ['highlight.js'],
        },
      },
    },
    cssCodeSplit: true,
    sourcemap: false,
  },
  server: {
    port: 51640, // dev server port
    open: true, // auto-open browser
  },
})
```

> The `highlight` chunk is populated by the `lowlight` dependency graph underneath `rehype-highlight` (not by direct `highlight.js` imports). The `markdown` chunk bundles `marked`, which now only serves the legacy renderer path.

### 10.5 Environment Variables

Build-time globals injected via Vite `define`:

| Variable          | Source                                                            | Description                                             |
| ----------------- | ----------------------------------------------------------------- | ------------------------------------------------------- |
| `__APP_VERSION__` | `COMMIT_REF` / `CF_PAGES_COMMIT_SHA` / `GIT_COMMIT` / git command | Git short hash (consumed by `Footer.vue`)               |
| `__BUILD_TIME__`  | `new Date().toISOString()`                                        | Build timestamp (**defined but currently not consumed**) |

**`VITE_API_BASE_URL`** (optional, configure in `.env.*` copied from `.env.example` or the Netlify dashboard): unset → dev falls back to `http://127.0.0.1:8787` (IPv4 loopback, not `localhost` — see `src/lib/api-base.ts`); production build uses the **same origin** (recommended, and what `netlify.toml` sets). Never place backend secrets in env files. Netlify also sets `NODE_VERSION=22` and `PNPM_VERSION=12.8.1` (see `netlify.toml`).

---

## 11. Development Guidelines

### 11.1 Code Style

The project uses ESLint + Prettier for consistent code style:

```bash
# Check and fix
pnpm lint

# Format
pnpm format
```

- **ESLint config**: `eslint.config.ts`, integrating `eslint-plugin-vue` and `@vue/eslint-config-typescript`
- **Prettier config**: `.prettierrc.json`
- **Editor config**: `.editorconfig`

### 11.2 Naming Conventions

| Type             | Convention              | Example                                |
| ---------------- | ----------------------- | -------------------------------------- |
| Component files  | PascalCase.vue          | `Home.vue`, `Navbar.vue`               |
| Composables      | camelCase, use prefix   | `useGsap.ts`, `useNewsData.ts`         |
| Config files     | kebab-case.ts           | `home-layout.ts`, `app-config.ts`      |
| CSS classes      | kebab-case              | `.hero-section`, `.status__cell`       |
| TypeScript types | PascalCase              | `TeamStyle`, `Contributor`, `AppError` |
| Constants        | UPPER_SNAKE_CASE        | `CURRENT_TEAM_STYLE`, `ADMIN_ACCESS_PERMISSION` |
| Route names      | PascalCase or camelCase | `Home`, `newsdetail`                   |

### 11.3 Commit Convention

Recommended [Conventional Commits](https://www.conventionalcommits.org/) format:

```
<type>(<scope>): <subject>

<body>
```

| type       | Description                               |
| ---------- | ----------------------------------------- |
| `feat`     | New feature                               |
| `fix`      | Bug fix                                   |
| `docs`     | Documentation changes                     |
| `style`    | Code formatting (no functional change)    |
| `refactor` | Refactoring (neither new feature nor fix) |
| `perf`     | Performance improvement                   |
| `test`     | Test related                              |
| `chore`    | Build/tooling changes                     |

**Examples:**

```
feat(auth): add GitHub OAuth sign-in
fix(news): keep cached articles when manifest sync fails
docs(readme): rewrite README to match the auth-era architecture
```

### 11.4 GSAP Usage Guidelines

1. **Centralized plugin registration**: All plugins registered in `plugin-setup.ts`; do not register in components
2. **Use gsap.context() for isolation**: Wrap component animations via `useGsap`, call `revert()` on `onUnmounted`
3. **matchMedia degradation**: scroll animations use `gsap.matchMedia()`; pin-type animations at `(min-width: 1024px) and (pointer: fine)`, interactions/Lenis at `(min-width: 769px) and (pointer: fine)`; always add a reduce-motion branch
4. **Pin-Scrub principles**: continuous visual transformation during pin; GSAP rotation end values match CSS design values; section offset uses `margin`, card offset/rotation uses `transform`
5. **Lenis config is fixed**: `duration: 1.2` + exponential easing + `wheelMultiplier: 1.2`; register per-container instances through `v-lenis-scroll` so the shared ticker drives them

### 11.5 Tuning Point Comment Convention

Adjustable values are marked with `微调点：` (tuning point) comments — see [§7.2.5](#725-tuning-point-comment-convention) for examples. Search `微调点：` to iterate all adjustable parameters.

### 11.6 Directory Organization Principles

- **Centralized config** in `src/config/`; **client layer separation** in `src/lib/` (never mix the two response formats); **reusable logic** in `src/composables/`
- **Style separation**: desktop/mobile styles in `src/styles/desktop/` / `mobile/`; theme variables centralized in `theme-colors.css`; GSAP config/plugins/defaults centralized in `src/gsap/`

---

## 12. Testing Strategy

> **Current state**: the repo ships **22 `*.test.ts` files (~215 tests)** colocated with the code they cover. `vitest.setup.ts` polyfills `window.matchMedia` (jsdom lacks it and `src/gsap/match-media.ts` builds a `gsap.matchMedia()` instance at module load).

### 12.1 Unit Testing

- **Framework**: Vitest 4.0.14 + jsdom 27 environment
- **Config**: `vitest.config.ts` (merges vite config, jsdom environment, excludes `e2e/**`)
- **Utilities**: `@vue/test-utils`

```bash
# Run tests
pnpm test:unit

# Watch mode
pnpm test:unit -- --watch
```

Colocated tests are picked up automatically:

```typescript
// src/utils/internalPath.test.ts
import { describe, expect, it } from 'vitest'
import { resolveInternalPath } from './internalPath'

describe('resolveInternalPath', () => {
  it('rejects open redirects', () => {
    expect(resolveInternalPath('//evil')).toBe('/')
  })
})
```

Coverage today: pure utilities (`internalPath`, `news-query`, `minecraft`, `username`, `audit`, `evidence-image`, `skin`, `ai-*`, `legacy-notice`), stores/components (`UserAvatar`, `SegmentedControl`, `NewsPagination`, `PasswordField`, `ChangePassword`, `BirthdayGreeting`), and admin views (`UsersView`, `UserDetail`, `BansView`, `NotificationComposeView`). Good first targets: error normalization in `lib/auth-client.ts` and store logic with mocked clients.

### 12.2 Type Checking

Uses `vue-tsc` for Vue + TypeScript type checking (`pnpm type-check`). It is part of the build flow and currently serves as the primary regression gate.

### 12.3 Build Verification

```bash
pnpm build   # full verification: type check + build + Sitemap + meta pages
```

When build fails, check:

1. TypeScript type errors → `pnpm type-check` for details
2. Vite build errors → check import paths and syntax
3. Sitemap/meta-page generation failure → check `src/utils/generate-sitemap.ts` / `src/utils/generate-meta-pages.ts`

---

## 13. Build & Deployment

### 13.1 Build Flow

```bash
pnpm build
```

```mermaid
flowchart LR
    A["Source src/"] --> P["prebuild<br/>fetch ffmpeg core"]
    A --> B["type-check<br/>vue-tsc"]
    A --> C["build-only<br/>vite build + build:shell"]
    B --> D{Parallel done?}
    C --> D
    D --> E["generate-sitemap<br/>+ generate-meta-pages (tsx)"]
    E --> F["dist/ output<br/>(SSR shell injected)"]

    style B fill:#3178c6,color:#fff
    style C fill:#646cff,color:#fff
    style E fill:#f69220,color:#fff
    style F fill:#42b883,color:#fff
```

`build:shell` runs `vite build -c vite.shell.config.ts` (SSR → `.shell-ssr/shell.mjs`) and `scripts/inject-shell.mjs` injects the pre-rendered first-screen HTML/CSS into `dist/index.html`, so FCP no longer waits for JS on a cold load. `scripts/check-perf-budget.mjs` (`pnpm check:budget`) gates the first-screen JS size (entry + bootstrap + modulepreload set + English locale) so it cannot creep back up.

### 13.2 Build Output

```
dist/
├── index.html                 # HTML entry (SSR first-screen shell injected)
├── sitemap.xml                # Sitemap
├── <route>/index.html         # Per-route meta pages (generate-meta-pages.ts)
├── assets/
│   ├── vue-vendor-[hash].js   # Vue family (vue/router/i18n/pinia)
│   ├── three-[hash].js · gsap-[hash].js   # Split-off stable large libs
│   ├── markdown-[hash].js     # marked (legacy renderer path)
│   ├── highlight-[hash].js    # highlight.js family (via lowlight dependency graph)
│   ├── index-[hash].js        # Application code
│   └── *.css                  # Split CSS
├── images/ · favicon.ico      # Static assets
```

**Optimizations:** `terser` minification · `manualChunks` splitting (vue-vendor / three / gsap / markdown / highlight) · `bootstrap` chunk modulepreload injected at build time · English locale loaded on demand · `cssCodeSplit: true` · `sourcemap: false` in production.

### 13.3 Deployment Platforms

#### Netlify

Config file: `netlify.toml`

```toml
[build]
  command = "pnpm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "22"
  # Empty API base = same origin: the browser only talks to this site;
  # /api/* is reverse-proxied to the API service below (first-party cookies)
  VITE_API_BASE_URL = ""

# Cache headers: css/js → "public, max-age=0, must-revalidate";
# index.html → "no-cache, no-store, must-revalidate" (+ Pragma/Expires)

# API same-origin reverse proxy — must be declared BEFORE the SPA fallback
# (redirects apply first match in order; force=true wins over static files;
# status=200 proxies request/response incl. Set-Cookie, so all cookies stay
# first-party from the browser's perspective)
[[redirects]]
  from = "/api/*"
  to = "<same-origin /api/* proxy to the API service>"
  status = 200
  force = true

# SPA fallback
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

Key points:

- **Node version**: 22; **API base** `VITE_API_BASE_URL=""` → the client uses the site's own origin and `/api/*` is a same-origin proxy to the API service (never a cross-origin API domain, keeping session cookies first-party)
- **Redirect order matters**: `/api/*` must precede the `/*` SPA rewrite; **cache**: hashed `css`/`js` revalidate per request, `index.html` is never cached

#### Other Platforms

The build output is standard static files, deployable to any static hosting platform **provided an equivalent same-origin `/api/*` reverse proxy to the API service exists** (session cookies depend on it): run `pnpm build`, upload `dist/`, and configure the `/api/*` proxy before the SPA fallback.

### 13.4 Preview Build Locally

```bash
pnpm preview
```

---

## 14. FAQ

### Q1: The dev server port isn't 3000?

The dev server port is **51640**, bound to **127.0.0.1** (configured in `vite.config.ts` `server.host` / `server.port`). Visit `http://127.0.0.1:51640/`.

### Q2: `pnpm install` fails with Node version incompatibility?

The project requires Node `^20.19.0` or `>=22.12.0` (see `package.json` `engines` field). Use `nvm` or `fnm` to switch Node versions:

```bash
nvm install 22
nvm use 22
```

### Q3: Build reports TypeScript type errors?

Run type checking separately for details:

```bash
pnpm type-check
```

Common causes:

- Wrong import path (confirm using `@/` alias pointing to `src/`)
- Missing type definitions (check `tsconfig.app.json` `include`)
- Vue SFC `<script setup lang="ts">` syntax errors

### Q4: GSAP animations not working?

Checklist:

1. Plugins are registered (`src/gsap/plugin-setup.ts`) and `setupGsap()` runs in `bootstrap.ts`
2. `gsap.context()` wraps the animation logic
3. The **correct breakpoint**: pin-type animations need `(min-width: 1024px) and (pointer: fine)`; interactions/Lenis need `(min-width: 769px) and (pointer: fine)`
4. The OS does not have "reduce motion" enabled
5. Element selectors are correct (check DOM rendering)

### Q5: Lenis inertia scrolling not working?

Lenis only activates on **desktop** (`min-width: 769px` and `pointer: fine`) and **non-reduceMotion**. Touch devices and systems with "reduce motion" enabled skip Lenis. Inner scrollable containers intentionally keep native scroll via the `prevent` callback.

### Q6: The homepage layout doesn't change?

The homepage composition is fixed in `Home.vue`: Hero + Status as the synchronous first frame, everything below the fold mounted through `AsyncSection` (see [§7.1](#71-homepage-layout-system)). The old `CURRENT_TEAM_STYLE` switch only feeds the unmounted `LayoutCSections` and no longer affects the page.

### Q7: Below-the-fold sections pop in late or show empty shells?

Expected behavior of `AsyncSection`: the shell renders immediately with a reserved height, the chunk loads when within 1600px of the viewport, and remaining blocks backfill in DOM order after `window load`. If a shell shows a retry button, the network took >10s — the module still mounts when it eventually arrives. Ensure `--lazy-min-h` matches the block's final height to avoid CLS.

### Q8: Element flickers during theme toggle?

Known issue: `will-change: transform` and `contain: layout style paint` may cause flickering. Solutions:

- Remove `will-change: transform`
- Use `contain: layout style` (not `paint`, which acts like overflow:hidden and clips overflow)

### Q9: Pin-Scrub scrolling feels "stuck"?

Pin-Scrub requires **continuous visual transformation** during pin. If only pinning without transformation, users perceive a "stuck" feeling. Ensure the timeline has element translate/rotate/fade. (Pin-Scrub exists only in the legacy, currently unmounted `TeamArtistic` / `TeamCinema` / `ServersSection`.)

### Q10: Sitemap or meta pages not generated after build?

Both run as separate `tsx` steps after the Vite build. If not generated:

1. Confirm `pnpm build` completed fully (including the last steps)
2. Run `pnpm generate-sitemap` separately to check errors
3. Check `dist/` directory permissions

### Q11: Mobile animations laggy?

Mobile already degrades via `matchMedia`, keeping only essential animations. If still laggy:

1. Check if desktop styles are loaded (media query should be `max-width: 768px` for mobile CSS)
2. Reduce the number of simultaneously animated elements
3. Use `will-change` to hint the browser (use cautiously, may cause flickering)

### Q12: The page briefly shows logged-out UI on a public route?

Auth initialization on public routes is **deliberately non-blocking** (a slow network must never blank the page). The Navbar updates automatically once the session check completes. Protected (`requiresAuth`) and guest (`guestOnly`) routes **do** wait for initialization.

### Q13: A request failed with 429 / RATE_LIMITED — what does the UI do?

Both API layers normalize 429 responses to `RATE_LIMITED` with a `resetAt` timestamp in `details`. Affected pages (login resend, MC binding, admin actions) display a retry-at time derived from `errorToResetAt()` instead of a generic error.

### Q14: Are there tests?

Yes — 22 colocated `*.test.ts` files (~215 tests) run with `pnpm test:unit` (Vitest + jsdom + `@vue/test-utils`). `pnpm type-check` + `pnpm build` remain the primary regression gates; see [§12](#12-testing-strategy).

---

## 15. Maintenance Notes

### 15.1 Adding a New Server

Server-related content lives in two places:

- **Status band versions**: hardcoded cells in `src/components/home/sections/StatusSection.vue` (update manually when the server version changes)
- **Server address / copy**: `SERVER_ADDRESS` and shared copy in `src/config/home-content.ts`

The old `ServersSection.vue` CSS-counter grid (`server-panel` nodes) belongs to the unmounted `LayoutCSections` and is kept only as reference.

### 15.2 Adding a New Team Member

Edit `src/config/team-members.ts`, add a new object to the `contributors` array (fields: `name`, `avatar`, `roleKey` → `home.team.roles.<key>`, `githubHref`, `githubLabel`, `isOwner`, optional `extraLinks` of `qq`/`email`). Also add the corresponding `roleKey` translation in both `src/i18n/locales/zh.ts` and `en.ts` (if new role).

### 15.3 Adding a New Team Style

> The style pool is currently **unmounted** (the homepage renders a single `TeamSection.vue`). To revive it:

1. Create `src/components/home/team/TeamX.vue` (reference `TeamArtistic` / `TeamCinema` / `TeamBento`)
2. Add the new value to the `TeamStyle` literal and `TEAM_STYLE_OPTIONS` in `src/config/home-layout.ts`:
   ```typescript
   export type TeamStyle = 'artistic' | 'cinema' | 'bento' | 'random' | 'newStyle'
   ```
3. Add the component mapping in `LayoutCSections.vue`'s `TEAM_STYLE_COMPONENT_MAP` — TypeScript errors on the missing key until you do
4. Set `CURRENT_TEAM_STYLE` to the new value (or leave `'random'` — new styles automatically join the random pool)
5. Re-mount `LayoutCSections` (or the new style) from `Home.vue`

### 15.4 Adding New i18n Keys

1. Add Chinese in `src/i18n/locales/zh.ts`
2. Add corresponding English in `src/i18n/locales/en.ts`
3. Call via `t('module.key')` in components
4. **Caveat**: `SimpleRules.vue` imports the locale objects directly (not via `t()`); rules content must be updated in *both* files
5. The locale trees currently have 22 top-level modules (see [§7.3.2](#732-language-file-structure)) — add new top-level modules to both files in sync

### 15.5 GSAP Tuning Point Modifications

Adjustable values are marked with `微调点：` comments — see [§7.2.5](#725-tuning-point-comment-convention). Search `微调点：` (editor global search) to locate all of them; each notes its purpose.

### 15.6 Dependency Updates

```bash
pnpm outdated      # check outdated dependencies
pnpm update        # update (cautiously, watch for breaking changes)
pnpm update vue    # update a single package
```

**GSAP upgrade notes:** check the [GSAP Changelog](https://gsap.com/docs/v3/AllPlugins/) for breaking changes; confirm plugin registration (`plugin-setup.ts`) and `matchMedia` API compatibility; run `pnpm type-check` and `pnpm build` to verify.

**unified/remark/rehype upgrade notes:** these packages move together (installed: unified 11 / remark-parse 11 / remark-rehype 11 / rehype-* 7–10) — upgrade as a set, and re-verify the sanitize schema afterwards (new default tags may be dropped or newly allowed).

### 15.7 Lenis Configuration Adjustment

Lenis config is in `src/bootstrap.ts`; adjust parameters:

| Parameter         | Current | Adjustment Tip                                             |
| ----------------- | ------- | ---------------------------------------------------------- |
| `duration`        | `1.2`   | Increase for slower/smoother, decrease for more responsive |
| `wheelMultiplier` | `1.2`   | Increase for faster scrolling                              |
| `touchMultiplier` | `1.5`   | Touch scroll speed                                         |

---

## 16. Contributing Guide

### 16.1 Development Workflow

1. **Fork** the repository to your GitHub account
2. **Clone** the fork locally and `cd craft.luminolsuki.moe`
3. **Install dependencies**: `pnpm install`
4. **Create a branch**: `git checkout -b feat/your-feature`
5. **Develop**: Start dev server `pnpm dev`
6. **Test**: `pnpm test:unit && pnpm type-check && pnpm build`
7. **Commit** (follow Conventional Commits): `git commit -m "feat(home): add new feature description"`
8. **Push** and open a **Pull Request**

### 16.2 PR Guidelines

- PR title follows Conventional Commits
- Describe changes and purpose clearly
- Ensure `pnpm type-check` and `pnpm build` pass
- Attach screenshots for UI changes
- Never introduce backend secrets, API domains, or endpoint paths into the frontend code or docs

### 16.3 Code Review Standards

- Complete TypeScript types; follow ESLint + Prettier rules
- Animations include matchMedia degradation (touch/reduceMotion)
- Config centralized in `src/config/`; reusable logic in `src/composables/`
- Auth/session state only via the stores; no tokens in `localStorage`/`sessionStorage`
- Frontend permission checks never replace backend enforcement

---

## 17. License

This project is open-sourced under the [AGPL v3](https://www.gnu.org/licenses/agpl-3.0.html) license.

```
LuminolCraft - Official website of the LuminolMC-affiliated Minecraft server
Copyright (C) LuminolCraft Team

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published
by the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.
```

---

## 18. Acknowledgments

- [Vue.js](https://vuejs.org/) · [Vite](https://vite.dev/) · [TypeScript](https://www.typescriptlang.org/) · [Vue Router](https://router.vuejs.org/) · [Pinia](https://pinia.vuejs.org/) · [vue-i18n](https://vue-i18n.intlify.dev/)
- [GSAP](https://gsap.com/) - Professional web animation platform
- [Lenis](https://lenis.darkroom.engineering/) - Smooth scrolling library
- [Better Auth](https://www.better-auth.com/) - Authentication framework
- [unified / remark / rehype](https://unifiedjs.com/) - Markdown rendering pipeline
- [KaTeX](https://katex.org/) · [highlight.js](https://highlightjs.org/) · [Umami](https://umami.is/) · [mc-heads.net](https://mc-heads.net/)
- [LuminolMC](https://github.com/LuminolMC) - Affiliated Minecraft server

---

## 19. Contact

- **Repository**: [craft.luminolsuki.moe](https://github.com/LuminolCraft/craft.luminolsuki.moe)
- **Team**: [LuminolCraft GitHub](https://github.com/LuminolCraft)
- **QQ Group**: [Join our adventure](https://qm.qq.com/q/M29Eyniu8S)
- **Owner**: MrHua269 - [GitHub](https://github.com/MrHua269)

---

<div align="center">

**LuminolCraft** · Built with Vue 3 + GSAP · AGPL v3

</div>
