<div align="center">

# LuminolCraft — Development Manual

The official website of the LuminolCraft Minecraft server

[English](DEVELOPMENT.md) · [简体中文](DEVELOPMENT.zh-CN.md) · [README](../README.md)

</div>

This manual documents the frontend repository as it is built today: what each page does, where the code lives, which conventions new code must follow, and how the site is built and deployed. It was written against the source tree, so when code and manual disagree, the code wins.

## Table of Contents

- [1. Project Overview](#1-project-overview)
- [2. Core Features](#2-core-features)
- [3. Technology Stack](#3-technology-stack)
- [4. Environment](#4-environment)
- [5. Quick Start](#5-quick-start)
- [6. Project Structure](#6-project-structure)
- [7. Core Modules](#7-core-modules)
  - [7.1 Homepage](#71-homepage)
  - [7.2 GSAP Animation System](#72-gsap-animation-system)
  - [7.3 Internationalization (i18n)](#73-internationalization-i18n)
  - [7.4 Theme System](#74-theme-system)
  - [7.5 Routing and Navigation Guards](#75-routing-and-navigation-guards)
  - [7.6 Server Status](#76-server-status)
  - [7.7 News System](#77-news-system)
  - [7.8 Markdown Rendering Pipeline](#78-markdown-rendering-pipeline)
  - [7.9 SEO](#79-seo)
- [8. API Conventions](#8-api-conventions)
- [9. Local Storage and Cookies](#9-local-storage-and-cookies)
- [10. Configuration Reference](#10-configuration-reference)
- [11. Development Guidelines](#11-development-guidelines)
- [12. Testing](#12-testing)
- [13. Build and Deployment](#13-build-and-deployment)
- [14. FAQ](#14-faq)
- [15. Maintenance Notes](#15-maintenance-notes)
- [16. Contributing](#16-contributing)
- [17. License](#17-license)
- [18. Acknowledgments](#18-acknowledgments)
- [19. Contact](#19-contact)

---

## 1. Project Overview

### 1.1 What This Is

LuminolCraft is the official website of the LuminolCraft Minecraft server, a LuminolMC-affiliated community server. It is a Vue 3 + TypeScript + Vite single-page application. The site shows live server status, publishes news, explains the rules and support options, and runs a full account system: sign-in, Minecraft binding, a user center, notifications, an admin console and a community assistant.

### 1.2 Capabilities

- Live server status: online players and online/offline state
- News: list, detail and archive pages with server-side paging, filters, search, Markdown rendering, KaTeX math and syntax highlighting
- Accounts: email/password sign-in, GitHub sign-in, email verification, password reset, session and device management, account linking, account deletion
- Minecraft binding verified by a command typed in the game
- User center (`/settings`): profile, Minecraft accounts, security
- Admin console (`/admin`): users and roles, bans with evidence, notifications, audit log
- In-app notifications (`/notifications`) with a navbar bell, server-sent events and cross-tab sync
- Community reports (`/report`, `/me/reports`, `/community/reports`): player submissions and tracking, staff voting, admin/owner resolution, realtime SSE queue/detail refresh
- Support tickets (`/tickets`, `/tickets/manage`, `/admin/tickets/stats`): personal tickets, group queues, attachments, status flow, admin stats, SSE sync and bell notifications
- Luminol community assistant (`/Luminol`): a full-page chat and a global popover
- Chinese and English UI, light and dark themes
- Separate desktop and mobile styles
- GSAP animations with Lenis inertia scrolling and reduced-motion fallbacks
- SEO: per-route Open Graph tags, canonical URLs, a generated sitemap and per-route meta pages

### 1.3 Technical Goals

- **Performance**: route-level code splitting, vendor chunks, terser minification, CSS code splitting, lazy homepage sections, a build-time first-paint shell, HTTP-level news caching (ETag and `stale-while-revalidate`)
- **Type safety**: strict TypeScript checked with `vue-tsc` on every build
- **Security model**: no token is ever stored in JavaScript; the session is an HttpOnly cookie and the server is the only source of truth for login state
- **Responsive design**: separate CSS for desktop and mobile, animation degradation by media query
- **Internationalization**: Chinese bundled, English loaded on demand, the choice persisted in `localStorage`
- **SEO**: Open Graph tags, canonical URLs, sitemap, per-route static meta pages

### 1.4 Audience

Maintainers and contributors of the site, and frontend developers who want to understand the Vue 3 + GSAP architecture.

---

## 2. Core Features

### 2.1 Server Status

`StatusSection.vue` sits directly below the hero on the homepage and shows whether the server is online and how many players are on it. `useServerStatus` polls the public mcstatus.io status API every 30 seconds with an 8-second timeout; the first request never blocks rendering. Details in [§7.6](#76-server-status).

### 2.2 News System

List (`/news`), detail (`/news/:slug`, legacy `/NewsDetail?id=`) and archive (`/news/archive`) pages. Server-side pagination (6 per page), six categories, tag filter, full-text search and an "important only" toggle, all stored in the URL. Bodies are rendered by a unified/remark/rehype pipeline with KaTeX and syntax highlighting. Images open in a lightbox animated with GSAP Flip. Details in [§7.7](#77-news-system) and [§7.8](#78-markdown-rendering-pipeline).

### 2.3 Homepage

`Home.vue` renders `HeroSection` and `StatusSection` synchronously. Everything below the fold is an `AsyncSection` shell that reserves height, prefetches its chunk when it comes within 1600 px of the viewport, and fills in with a 180 ms fade.

In DOM order the lazy sections are:

1. `ConnectFlowCanvas` — how to join: QQ group, server address, first steps
2. `SectionBreak` (motif `scale`)
3. `BansPublicSection` — public ban list
4. `SectionBreak` (motif `dots`)
5. `ShowcaseSection` — scroll story
6. `GallerySection` — screenshots
7. `SectionBreak` (motif `contour`)
8. `SvgContourSection` — world map with landmarks
9. `SvgTimelineSection` — server timeline
10. `SectionBreak` (motif `wave`)
11. `CompareSection` — before/after comparison
12. `TeamSection` — team members

Details in [§7.1](#71-homepage).

### 2.4 Multi-language Support

Chinese and English through the `vue-i18n` Composition API (`legacy: false`). The Chinese locale is bundled; the English locale is loaded on demand. The default is Chinese unless `localStorage.locale` is `en`, and missing keys fall back to English. `toggleLang()` in `src/composables/useI18n.ts` switches the language; the button that calls it lives in `TocToggles.vue` and is hidden for now. Details in [§7.3](#73-internationalization-i18n).

### 2.5 Theme Switching

Light and dark themes. The carrier is the `html[data-theme]` attribute; the page defaults to dark unless the `theme` cookie says `light`. The toggle uses the View Transitions API with a pixelated circular reveal, with an overlay fade as fallback. The choice is stored in a `theme` cookie for one year. Details in [§7.4](#74-theme-system).

### 2.6 GSAP Animation System

GSAP with 8 registered plugins (4 of them used by the live site), `gsap.matchMedia()` degradation for touch devices and reduced motion, and Lenis inertia scrolling driven by a single shared ticker. Details in [§7.2](#72-gsap-animation-system).

### 2.7 SEO

- Per-route Open Graph tags (title, description, image, type, URL) and Twitter cards, injected in `src/bootstrap.ts`
- Canonical URLs with the query string removed
- `robots: index, follow`
- Sitemap generation after the build (`src/utils/generate-sitemap.ts`)
- Per-route and per-news static meta pages after the build (`src/utils/generate-meta-pages.ts`)

Details in [§7.9](#79-seo).

### 2.8 Responsive Design

Separate CSS files for desktop and mobile (`src/styles/desktop/` and `src/styles/mobile/`). Animation thresholds are 769 px for interactions and Lenis, 1024 px for pin-type scroll animations, and every branch has a reduced-motion fallback.

### 2.9 Analytics

Umami analytics, injected through `@unhead/vue` in `src/bootstrap.ts`. The script is only added in production builds, so `pnpm dev` traffic never reaches the dashboard.

### 2.10 Authentication and Account Security

The account system is built on Better Auth (`src/lib/auth-client.ts`, `src/stores/auth.ts`):

- **Email/password registration and sign-in** with structured error branching
- **Email verification gate**: an unverified account cannot sign in; the login page offers a resend button with a 60-second cooldown; after registration the page polls every 4 seconds for up to 15 minutes and signs the user in once the email link has been opened
- **GitHub sign-in** through a full-page redirect
- **QQ sign-in** is a disabled placeholder on the login page; QQ is only available for account linking
- **Remember me** extends the session lifetime
- **Forgot / reset password** through email links; tokens are never stored client-side
- **Session and device management**: list sessions, revoke a single session, sign out everywhere; revoking the current session clears local state at once
- **Account linking and unlinking** for QQ and GitHub; the last sign-in method cannot be removed
- **Third-party account completion**: an account created through a provider without a password can set an email and a password
- **Account deletion**: self-service and irreversible, with a multi-step confirmation
- **Cross-tab sync**: signing in or out in one tab writes a `localStorage` signal; other tabs revalidate the session and correct their route
- **No tokens in JavaScript**: the session is an HttpOnly cookie managed by the server; the Pinia store is a UI cache

### 2.11 User Center (`/settings`)

A sidebar layout with three sub-routes, all requiring sign-in:

- **Profile**: edit username and email; the avatar comes from the skin of the main Minecraft account through mc-heads.net
- **Minecraft** (Java Edition only):
  - Enter the in-game name (3–16 characters, letters, digits and underscores, case-sensitive)
  - Two-step verification: submitting issues a binding ticket; the player joins the server lobby as that name and runs `/v <ticket>`; the ticket is valid for at most 10 minutes
  - Only one binding can be pending at a time; a second submit shows a conflict guide
  - The pending state is mirrored to `localStorage` (`mc-pending-bind`), so reloads and other tabs restore the guide
  - Cancelling is done by dragging the ticket into the shredder, or by focusing it and pressing Delete; a cancel that fails because of the network still closes the guide, and the server cleans up the pending ticket when it expires
  - The earliest bound Minecraft account is the main account: it provides the profile avatar
- **Security**: sessions and devices, linked sign-in methods, account deletion

### 2.12 Admin Console (`/admin`)

An independent console layout without the site navigation, gated by `requiresAuth` and `requiresPermission('admin:access')`:

- **Users**: paginated list (20 per page) and user detail; grant and revoke roles; force-unbind a user's Minecraft account
- **Bans**: create, edit and revoke bans (permanent or expiring) with evidence upload; the server accepts at most 5 MiB per file, the browser re-encodes to a 4.5 MiB target and rejects inputs above 20 MiB
- **Notifications**: compose an announcement or warning for everyone or selected users; review and delete sent batches
- **Audit log**: a filterable record of sensitive operations
- **`/admin/forbidden`**: a dedicated 403 view for users without the admin role

> The frontend check exists only for the UI (entry visibility, route guard). Real authorization is always enforced by the backend API.

The community report queue is not nested under the `/admin` parent: `/admin` remains limited to `admin` / `owner`, while `/community/reports` is a separate route for `staff` and above.

### 2.13 Notifications

A bell in the navbar and a notification center at `/notifications`. The store (`src/stores/notifications.ts`) receives server-sent events from `GET /api/v1/notifications/stream`, treats the REST endpoints (unread count, paged list, read receipts) as authoritative, and mirrors pushes and read states across tabs through a `BroadcastChannel`. The first page of the list also carries pinned announcements: news items that are unread, important and not yet expired, shown as a separate block (at most 3, or 2 on narrow screens). Publishing a news item makes it an announcement for at most 72 hours unless a longer `noticeExpiresAt` is set. Ticket and other business `inbox.changed` events are only lightweight refresh signals: the store debounces a REST reconciliation and never treats a signal as notification content. Server-generated `type: 'ticket'` items render in the same bell and notification center and open the related ticket; read and read-all states still come from the server.

### 2.14 Luminol Assistant

A community assistant with a full-page chat at `/Luminol` and a global popover (`AiChatPopover.vue`, mounted lazily by `App.vue`). Both use `src/lib/ai-chat.ts`, which reads the response stream with `fetch` and `ReadableStream` from the same-origin endpoint `/api/v1/ai/chat`; the frontend holds no keys. The composer draft, the activity trail and the last-visit marker are persisted in `localStorage`.

### 2.15 Community Reports

- **Player side**: `/report` submits a target player, category, description, optional external link and up to 3 attachments; `/me/reports` lists only the signed-in user's reports and reporter-visible resolution messages.
- **Submission order**: create the report with `POST /api/v1/me/reports`, then upload each attachment separately to `/api/v1/me/reports/:id/evidence`. An attachment failure does not roll back the report; the form retains failed attachments so it can retry only those without creating another report or re-uploading successful files.
- **Community queue**: `/community/reports` is independent of `/admin`. `staff` and above can view the queue, details and attachments and cast advisory votes; votes never cause automatic punishment. Only `admin` / `owner` see ban/reject controls; the old `moderator` role has been removed.
- **Realtime sync**: `src/lib/report-stream.ts` provides the SSE connection, event parsing, exponential backoff and low-frequency fallback while disconnected. `CommunityReportsView` subscribes to `GET /api/v1/reports/queue/stream` and the selected report's `GET /api/v1/reports/:id/stream`. Events carry only a minimal signal (`reportId`, `revision`, `event`, `occurredAt`), never report text, evidence, vote notes or internal notes. A higher revision triggers a debounced refresh of the queue, counts and detail without manual refreshing. A `REPORT_STATE_CONFLICT` from voting or resolution triggers a fresh fetch; background refresh keeps the current selection and resolution draft; an unavailable SSE stream degrades to polling.
- **Fields and privacy**: staff responses omit the target UUID, internal notes and individual vote details; only `admin` / `owner` may include fields needed for resolution. Private attachments are fetched through `/api/v1/media/report-evidence/:id` with the session cookie and are not persisted in browser storage. The backend remains authoritative for permissions, field filtering and event authorization.
- Statuses are `pending`, `banned` and `rejected`; categories are `cheat`, `steal`, `grief`, `insult`, `spam`, `exploit` and `other`. Implementation lives in `src/views/reports/`, `src/components/reports/`, `src/lib/report-stream.ts` and `src/types/nexus.ts`; tests cover creation/attachment retry, the personal list, staff/admin control boundaries and SSE refresh.

### 2.16 Support Tickets

- **Routes and entry**: `/tickets` (personal list, `requiresAuth`), `/tickets/:id` (personal detail), `/tickets/manage` (current responsible-group queue), `/tickets/manage/:id` (handling detail, `requiresRoles` for `admin/owner/ticket_*`); `/admin/tickets/stats` is admin-only. Handlers visiting `/tickets` are redirected to the handling queue; `/tickets?mine=1` explicitly opens the personal list, and the queue page links back to it.
- **Real API**: personal side uses `/me/tickets` for create/list/detail/public reply/confirm/reopen; handlers use `/tickets` for queue/detail, claim/release, replies (`visibility: public | internal`) and status transitions; admins assign/transfer and read `/admin/tickets/stats`. `src/lib/tickets.ts` is the single client layer for DTOs and error codes; successful writes replace local state with the returned detail and `revision`; unimplemented writes must never fake success locally.
- **Attachments**: up to 4 static images per ticket/message (20 MiB raw limit each). The picker first calls `POST /api/v1/me/ticket-attachments` for drafts and binds `attachmentIds` when creating/replying; content is fetched as a blob with the session cookie from `GET /api/v1/ticket-attachments/:id/content`; `DELETE /api/v1/me/ticket-attachments/:id` only removes the owner's unbound drafts. Surface real server errors for scanning, invalid images and storage failures; browser re-encoding is not antivirus and the UI never links directly to object storage.
- **Realtime sync**: `TicketDetail.vue` subscribes by perspective to `GET /api/v1/me/tickets/:id/stream` or `GET /api/v1/tickets/:id/stream`. Events only carry `ticketId/revision/event`; a higher revision triggers one coalesced silent detail fetch within about 80 ms, while stale/duplicate events are ignored. Disconnects use exponential backoff and a 30-second fallback poll only while visible; a working SSE stream stops the fallback. Write responses win over older GET/SSE data. An unavailable stream degrades silently without blocking writes.
- **Bell notifications**: ticket changes send a lightweight `inbox.changed` signal through the notification stream; the notification store reconciles through REST. Server-generated `type: 'ticket'` items appear alongside other notifications and link to ticket pages. The client never assembles sensitive content or writes every reply into a local notification array.
- **Roles and access**: `user` / `staff` can only operate their own tickets; `ticket_*` roles handle the union of their current responsible groups; `admin` / `owner` manage globally but do not automatically gain claiming rights for a group they do not hold. Role management uses the final eight roles (`user`, `staff`, `admin`, `owner` and four `ticket_*` roles); the removed `moderator` option must not reappear.
- **Code and tests**: implementation lives in `src/views/TicketsView.vue`, `src/views/admin/TicketStatsView.vue`, `src/components/tickets/` and `src/lib/tickets.ts`; tests cover `TicketPortal`, `TicketDetail` (including SSE/event coalescing), `TicketQueue`, `TicketAttachmentPicker`, `TicketRequestEntry/Overlay`, `TicketStatsView` and the tickets client. Tests use mocked APIs and are not a substitute for backend, mail or scanner deployment verification.

---

## 3. Technology Stack

### 3.1 Runtime Dependencies

| Library                                                     | Version          | Used for                                                            |
| ----------------------------------------------------------- | ---------------- | ------------------------------------------------------------------- |
| `vue`                                                       | ^3.5.25          | UI framework                                                        |
| `vue-router`                                                | ^4.6.3           | Routing                                                             |
| `pinia`                                                     | ^3.0.4           | State management                                                    |
| `vue-i18n`                                                  | ^9.14.4          | Internationalization                                                |
| `@unhead/vue`                                               | ^1.9.5           | `<head>` management: Open Graph tags, Umami script                  |
| `@vueuse/core`                                              | ^14.4.0          | Composition utilities (news list, notification bell, some `bits`)   |
| `better-auth`                                               | ^1.7.2           | Authentication client                                               |
| `axios`                                                     | ^1.20.0          | Business API client (`src/lib/api.ts`)                              |
| `gsap`                                                      | ^3.15.0          | Animation                                                           |
| `lenis`                                                     | ^1.3.25          | Inertia scrolling                                                   |
| `three`                                                     | ^0.187.0         | Hero dioramas, lab pages, `bits/PaperCrumple`                       |
| `ogl`                                                       | 1.0.11           | WebGL effects in `bits` and `home/fx`                               |
| `motion-v`                                                  | ^2.8.0           | Vue motion primitives in `bits` and `RevealCard`                    |
| `reka-ui`                                                   | ^2.10.5          | Headless UI primitives in the admin ban view                        |
| `v-calendar`                                                | ^3.1.2           | Date picker in the audit log (patched, see `patches/`)              |
| `@hugeicons/core-free-icons` · `@hugeicons/vue`             | ^4.3.5 / ^1.0.8  | Icons                                                               |
| `unified`                                                   | ^11.0.5          | Markdown pipeline core                                              |
| `remark-parse` · `remark-gfm` · `remark-math` · `remark-directive` | ^11 / ^4 / ^6 / ^4 | Markdown parsing (GFM, math, directives)                     |
| `remark-rehype`                                             | ^11.1.2          | mdast to hast                                                       |
| `rehype-slug` · `rehype-autolink-headings`                  | ^6.0.0 / ^7.1.0  | Heading ids and anchor links                                        |
| `rehype-katex`                                              | ^7.0.1           | Math rendering (KaTeX ^0.16.27)                                    |
| `rehype-highlight`                                          | ^7.0.2           | Syntax highlighting (highlight.js ^11.11.1 through lowlight)       |
| `rehype-sanitize`                                           | ^6.0.0           | HTML whitelist                                                     |
| `rehype-stringify`                                          | ^10.0.1          | hast to HTML                                                        |
| `unist-util-visit`                                          | ^5.1.0           | Tree traversal for the custom rehype plugins                        |
| `@ffmpeg/ffmpeg` · `@ffmpeg/util`                           | ^0.12.15 / ^0.12.2 | Video and GIF evidence transcoding in the browser (dynamic import) |
| `@jsquash/avif` · `@jsquash/webp`                           | ^2.1.1 / ^1.5.0  | Image re-encoding for evidence uploads (dynamic import)            |

Unused or legacy runtime dependencies, still listed in `package.json`:

| Library                    | Version   | Status                                                                                       |
| -------------------------- | --------- | -------------------------------------------------------------------------------------------- |
| `marked`                   | ^17.0.1   | Only imported by `MarkdownRenderer.vue`, which is not mounted                                |
| `chart.js`                 | ^4.5.1    | Only imported by `MarkdownRenderer.vue`                                                      |
| `katex` · `highlight.js`   | —         | Imported directly only by `MarkdownRenderer.vue`; the live pipeline reaches them through rehype plugins |
| `lodash`                   | ^4.17.21  | No runtime import; only a type shim in `src/shims-vue.d.ts`                                  |
| `hast`                     | ^1.0.0    | Types only (`import type … from 'hast'` in `renderer.ts`)                                    |
| `@unhead/ssr`              | ^2.0.19   | Not imported; the site is a pure SPA                                                         |

### 3.2 Dev Dependencies

| Library                                                   | Version   | Purpose                              |
| --------------------------------------------------------- | --------- | ------------------------------------ |
| `vite`                                                    | ^7.2.4    | Build tool                           |
| `@vitejs/plugin-vue`                                      | ^6.0.2    | Vue SFC support                      |
| `vite-plugin-vue-devtools`                                | ^8.0.5    | Developer tools                      |
| `typescript`                                              | ~5.9.0    | Type checking                        |
| `vue-tsc`                                                 | ^3.2.1    | Vue type checking                    |
| `vitest`                                                  | ^4.0.14   | Unit testing                         |
| `@vue/test-utils`                                         | ^2.4.6    | Vue testing utilities                |
| `jsdom` · `@types/jsdom`                                  | ^27.2.0   | Test DOM environment                 |
| `eslint` · `eslint-plugin-vue` · `@vitest/eslint-plugin`  | ^9.39.1   | Linting                              |
| `@vue/eslint-config-typescript` · `@vue/eslint-config-prettier` | ^14.6.0 / ^10.2.0 | ESLint presets              |
| `prettier`                                                | 3.6.2     | Formatting                           |
| `terser`                                                  | ^5.44.1   | Minification                         |
| `tsx`                                                     | ^4.21.0   | Running the sitemap and meta scripts |
| `sitemap`                                                 | ^9.0.0    | Sitemap generation                   |
| `npm-run-all2`                                            | ^8.0.4    | Parallel script runner (`run-p`)     |
| `unhead`                                                  | 2.1.1     | Unhead tooling                       |
| `jiti`                                                    | ^2.6.1    | TypeScript config loader             |
| `@tsconfig/node24` · `@vue/tsconfig`                      | —         | Shared TypeScript configs            |
| `@types/node` · `@types/hast` · `@types/three`            | —         | Type definitions                     |

### 3.3 GSAP Plugins

Registered centrally in `src/gsap/plugin-setup.ts`:

| Plugin           | Purpose                            | Used by the live site?            |
| ---------------- | ---------------------------------- | --------------------------------- |
| `ScrollTrigger`  | Scroll-triggered animations        | Yes                               |
| `ScrollToPlugin` | Smooth scroll animations           | No (registered only)              |
| `SplitText`      | Text splitting animations          | Yes (`useSplitText`)              |
| `Flip`           | Layout transition animations       | Yes (`useLightbox`)               |
| `CustomEase`     | Custom easing curves               | Yes (`src/gsap/config/easings.ts`) |
| `DrawSVGPlugin`  | SVG drawing animations             | No (registered only)              |
| `MotionPathPlugin` | Path-based motion animations     | No (registered only)              |
| `MorphSVGPlugin` | SVG morphing animations            | No (registered only)              |

> `SplitText`, `CustomEase`, `DrawSVGPlugin` and `MorphSVGPlugin` were formerly paid Club plugins; since GSAP 3.13 they ship free with the official npm package.

---

## 4. Environment

### 4.1 Prerequisites

| Requirement     | Version                       | Notes                                                                                   |
| --------------- | ----------------------------- | --------------------------------------------------------------------------------------- |
| Node.js         | `^20.19.0` or `>=22.12.0`     | `engines` field in `package.json`                                                       |
| Package manager | pnpm 11 or newer              | Deployment pins 12.8.1; `pnpm-workspace.yaml` holds `patchedDependencies` and `allowBuilds`, which pnpm reads from the workspace file from v11 |
| Git             | any                           |                                                                                         |
| Browser         | modern evergreen              |                                                                                         |

### 4.2 Setup

```bash
git clone https://github.com/LuminolCraft/craft.luminolsuki.moe.git
cd craft.luminolsuki.moe
pnpm install
```

`pnpm install` runs only the dependency build scripts listed in `allowBuilds` (`esbuild` and `vue-demi`) in `pnpm-workspace.yaml`. The lockfile is `lockfileVersion: 9.0`.

### 4.3 Verify

```bash
node -v    # v20.19.0 or newer
pnpm -v    # 11.x or newer
```

---

## 5. Quick Start

### 5.1 Start the Dev Server

```bash
pnpm dev
```

The server listens on `http://127.0.0.1:51640` and opens the browser automatically. Use `127.0.0.1`, not `localhost`: the host is pinned to the IPv4 loopback, and on Windows `localhost` often resolves to `::1` first, which the server does not listen on.

The frontend needs the API to show account, news and admin data. Without `VITE_API_BASE_URL` in `.env.development`, requests go to `http://127.0.0.1:8787` (see [§10.5](#105-environment-variables)).

### 5.2 Command Reference

| Command                     | What it does                                                                 |
| --------------------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`                  | Start the dev server on `127.0.0.1:51640`                                    |
| `pnpm build`                | Type-check, build the app and the first-paint shell, generate the sitemap and the meta pages |
| `pnpm preview`              | Preview the production build                                                  |
| `pnpm test:unit`            | Run the Vitest suite in watch mode (`pnpm test:unit -- --run` for a single run) |
| `pnpm type-check`           | TypeScript type checking (`vue-tsc --build`)                                 |
| `pnpm lint`                 | ESLint check with auto-fix                                                    |
| `pnpm format`               | Prettier format `src/`                                                        |
| `pnpm generate-sitemap`     | Generate the sitemap only                                                     |
| `pnpm build-only`           | Build without type check, sitemap or meta pages                               |
| `pnpm build:shell`          | Build the first-paint shell and inject it into `dist/index.html`              |
| `pnpm check:budget`         | First-screen JavaScript size gate (run after `pnpm build-only`)               |
| `pnpm check:home:*`         | Homepage regression scripts in `tools/home-check/` (capture, scroll, pointer, theme, corners, errors, cleanup) |

### 5.3 Build for Production

```bash
pnpm build
```

The build runs in this order:

1. `prebuild` — `scripts/fetch-ffmpeg-core.mjs` fetches or verifies the ffmpeg wasm core
2. `type-check` and `build-only` in parallel (`run-p`)
3. `build-only` = `vite build` (client) followed by `build:shell` (SSR build of `src/shell/entry.ts`, then `scripts/inject-shell.mjs`)
4. `tsx src/utils/generate-sitemap.ts` — `dist/sitemap.xml`
5. `tsx src/utils/generate-meta-pages.ts` — `dist/<route>/index.html` for static routes and news

See [§13](#13-build-and-deployment) for the details.

### 5.4 Run Tests

```bash
pnpm test:unit            # watch mode
pnpm test:unit -- --run   # single run
```

There are 22 test files; see [§12](#12-testing).

### 5.5 Lint and Format

```bash
pnpm lint     # ESLint check with auto-fix
pnpm format   # Prettier on src/
```

---

## 6. Project Structure

### 6.1 Directory Tree

```text
craft.luminolsuki.moe/
├── .github/workflows/         # build-ffmpeg-core.yml (manual or tag; builds the ffmpeg wasm core)
├── patches/                   # v-calendar@3.1.2.patch
├── public/                    # images/ (WebP, AVIF, worlds/, email/) · favicon.ico · robots.txt
│                              # ffmpeg/ is not tracked; prebuild fetches it
├── scripts/                   # fetch-ffmpeg-core.mjs · build-ffmpeg-core.sh · check-perf-budget.mjs · inject-shell.mjs
├── tools/home-check/          # homepage regression scripts
├── docs/                      # this manual (English and Chinese)
├── src/
│   ├── main.ts                # entry: legacy-host notice, otherwise dynamic import('./bootstrap')
│   ├── bootstrap.ts           # app bootstrap: i18n, GSAP, Lenis, plugins, Umami, Open Graph
│   ├── legacy-notice.ts       # static "we moved" page for the retired domain
│   ├── App.vue
│   ├── components/
│   │   ├── home/              # sections/ · fx/ · hero/ · team/ · HeroScrollCue.vue
│   │   ├── news/              # NewsCard · NewsSearch · NewsPagination · NewsSkeleton · LayoutToggle
│   │   ├── bits/              # Vue Bits-derived interactive components
│   │   ├── auth/              # AuthSplitLayout · AuthField · AuthButton · LinkedAccounts · SessionListItem
│   │   ├── account/           # DangerZone · MergeGuideBanner · ChangePassword · PasswordField
│   │   ├── admin/             # AdminLayout · BanListTable
│   │   ├── settings/          # SettingsLayout
│   │   ├── common/            # AsyncSection · CursorLayer · ToastHost · ImageSkeleton · RevealCard …
│   │   ├── ai/                # AiChatPopover · AiMessageContent · AiInlineTokens
│   │   ├── birthday/          # BirthdayCake · BirthdayGreeting
│   │   ├── hero-lab/ · hero-lab3d/   # temporary comparison pages
│   │   ├── Navbar.vue · Footer.vue · NotificationBell.vue · TocToggles.vue · SidebarToc.vue
│   │   ├── UserAvatar.vue · CookieConsentBanner.vue · SegmentedControl.vue
│   │   └── ColorSchemeSwitcher.vue · MarkdownRenderer.vue   # legacy, not referenced
│   ├── composables/           # 24 composables (see §6.3)
│   ├── config/                # app-config · home-content · team-members · ui-fx · world-map · evidence-upload
│   │                          # home-layout.ts belongs to the legacy layout chain
│   ├── directives/lenisScroll.ts
│   ├── gsap/                  # index · defaults · match-media · plugin-setup · config/(durations, easings, staggers)
│   ├── i18n/                  # index.ts · locales/(zh.ts, en.ts)
│   ├── lib/                   # api · api-base · auth-client · paged · minecraft · skin · audit · admin-user
│   │                          # ai-chat · ai-markdown · ai-url · evidence-image · confetti · contour · username …
│   ├── router/index.ts
│   ├── shell/                 # build-time SSR first-paint shell: HomeShell.vue · entry.ts · shell-css.ts
│   ├── stores/                # auth · authorization · nexus · notifications · toast · counter (legacy scaffold)
│   ├── styles/                # desktop/ · mobile/ · theme-colors.css · typography.css
│   │                          # vercel-design-system.css · fonts.css · gsap-splittext.css · responsive.css · grid-backdrop.css
│   ├── bits/                  # bits-tokens · bits-motion · fx-lost · BitsFxGate.vue · CountUp.vue
│   ├── types/                 # auth · news · nexus · notification
│   ├── utils/                 # generate-sitemap · generate-meta-pages · internalPath · lenisInstances
│   │                          # dom-snapshot · idle-activity · utils · markdown/(renderer, toc) · news/(news-api, news-query)
│   ├── vendor/                # canvas-confetti.esm.js and its type declaration
│   ├── views/                 # Home · News · NewsDetail · NewsArchive · SimpleRules · Support · Archive
│   │                          # LuminolChat · NotificationsView · NotFound · Login · Register · ForgotPassword
│   │                          # ResetPassword · VerifyEmail · AccountSecurity · HeroLab · HeroLab3D
│   │                          # auth/LinkAccountError · settings/(ProfileView, MinecraftView)
│   │                          # admin/(UsersView, UserDetail, BansView, AuditView, ForbiddenView,
│   │                          #         NotificationComposeView, SentNotificationsView)
│   ├── env.d.ts · shims-vue.d.ts
├── index.html · netlify.toml · package.json · pnpm-workspace.yaml
├── vite.config.ts · vite.shell.config.ts · vitest.config.ts · vitest.setup.ts
└── .env.example · .env.development · .env.production
```

### 6.2 Architecture Diagram

```mermaid
graph TB
    subgraph View["View layer (views/)"]
        Home["Home.vue<br/>Hero + Status + AsyncSection shells"]
        News["News · NewsDetail · NewsArchive"]
        Auth["Login · Register · ForgotPassword<br/>ResetPassword · VerifyEmail"]
        Settings["settings/ (Profile · Minecraft) · AccountSecurity"]
        Admin["admin/ (Users · Bans · Notifications · Audit)"]
        Misc["SimpleRules · Support · Archive · LuminolChat<br/>NotificationsView · NotFound"]
    end

    subgraph Component["Component layer (components/)"]
        Chrome["Navbar · Footer · NotificationBell · TocToggles"]
        HomeUI["home/sections · home/fx · home/hero · bits"]
        NewsUI["news/* · SidebarToc"]
        AuthUI["auth/* · account/*"]
        AiUI["ai/AiChatPopover"]
    end

    subgraph State["State layer (stores/)"]
        AuthStore["auth.ts<br/>(session UI cache)"]
        AuthzStore["authorization.ts<br/>(roles / permissions)"]
        NexusStore["nexus.ts<br/>(MC accounts / bans)"]
        NotifyStore["notifications.ts<br/>(SSE + REST + BroadcastChannel)"]
    end

    subgraph Lib["Client layer (lib/)"]
        AuthClient["auth-client.ts<br/>(Better Auth client)"]
        ApiClient["api.ts<br/>(axios client)"]
        ApiBase["api-base.ts<br/>(base URL resolution)"]
        AiClient["ai-chat.ts<br/>(fetch + SSE)"]
    end

    subgraph Data["Data sources"]
        ApiSvc["Same-origin /api/v1<br/>(business API, Better Auth, AI chat,<br/>notification stream)"]
        McSrv["mcstatus.io API"]
    end

    subgraph Tool["Tool layer"]
        GSAP["gsap/ · Lenis"]
        Composables["composables/"]
        I18n["i18n/"]
        Styles["styles/theme-colors.css"]
        Renderer["utils/markdown/renderer.ts"]
        Shell["shell/ (build-time first-paint shell)"]
    end

    Home --> HomeUI --> GSAP
    Home --> McSrv
    News --> NewsUI --> Composables
    News --> Renderer
    Settings --> NexusStore
    Admin --> NexusStore
    Auth --> AuthUI --> AuthStore
    Misc --> AiUI --> AiClient
    Chrome --> NotifyStore
    AuthStore --> AuthClient
    AuthzStore --> ApiClient
    NexusStore --> ApiClient
    NotifyStore --> ApiClient
    AuthClient --> ApiBase
    ApiClient --> ApiBase
    AiClient --> ApiBase
    ApiBase --> ApiSvc
    Router["router guards"] --> AuthStore
    Router --> AuthzStore
    Chrome --> I18n
    HomeUI --> Styles
```

### 6.3 Key Directory Notes

| Directory                          | Description                                                                                     |
| ---------------------------------- | ----------------------------------------------------------------------------------------------- |
| `src/lib/`                         | Two API clients (Better Auth and axios), base URL resolution, pagination normalization, Minecraft and skin helpers, audit helpers, evidence image compression, the AI chat client |
| `src/stores/`                      | `auth` (session UI cache), `authorization` (roles and permissions), `nexus` (user-domain data), `notifications`, `toast` |
| `src/types/`                       | Shared domain types: `auth`, `news`, `nexus`, `notification`                                    |
| `src/composables/`                 | 24 composables: GSAP and motion (`useGsap`, `useScrollTrigger`, `useSplitText`, `useLightbox`), homepage reveal (`useHomeAnimations`), news (`useNewsData`, `useNewsPagination`, `useNewsDetail`), server status (`useServerStatus`), cookies (`useCookieConsent`), UI effects (`useUiFx`, `useCustomCursor`, `useMagneticCornerHover`), AI chat (`useAiChat`, `useActivityTrail`, `useComposeDraft`), i18n (`useI18n`) |
| `src/config/`                      | Centralized configuration: app config, homepage content, team data, UI effects, world map landmarks, evidence upload |
| `src/gsap/`                        | GSAP module: plugin registration, defaults, matchMedia registry, durations, easings, staggers  |
| `src/shell/`                       | The first-paint shell, rendered at build time and injected into `dist/index.html`               |
| `src/utils/markdown/`              | The unified rendering pipeline and the table-of-contents builder                                |
| `src/utils/news/`                   | News HTTP layer and URL query to typed query conversion; there is no client-side cache          |
| `src/styles/desktop/` and `mobile/` | Desktop and mobile styles, kept in separate files                                              |
| `src/i18n/locales/`                | Chinese and English translation files, 23 top-level modules each                                |

---

## 7. Core Modules

### 7.1 Homepage

#### 7.1.1 Composition

`Home.vue` imports `HeroSection` and `StatusSection` statically, so the first frame renders them together with the navbar and footer. Every section below the fold is wrapped in `AsyncSection` (`src/components/common/AsyncSection.vue`).

#### 7.1.2 AsyncSection

- The shell renders in the first frame with a `min-height` taken from the `--lazy-min-h` variable set by `Home.vue`, so the layout does not shift when the content arrives
- The chunk is prefetched when the shell comes within 1600 px of the viewport; after `window.load` the remaining shells are loaded one after another in DOM order, so fast scrolling never meets an empty shell
- Loading shows a skeleton; there is no manual retry button
- A failed import is retried up to 3 times with backoff (600 ms, 1600 ms); if it still fails, the page reloads once, with a 60-second cooldown stored in `sessionStorage` so a missing chunk cannot cause a reload loop
- Content fades in over 180 ms; with `prefers-reduced-motion` the fade and the skeleton shimmer are skipped

#### 7.1.3 Reveal Animations

`useHomeReveal` (`src/composables/useHomeAnimations.ts`) scans the page for `[data-reveal]` and `[data-compare-img]` elements and registers them with ScrollTrigger. Late sections call `registerLateSection(el)` when they mount: elements still below the viewport get the normal scroll reveal, elements already in or above the viewport go straight to their final state, and a `WeakSet` prevents double registration.

#### 7.1.4 Content Sources

- `src/config/home-content.ts` — QQ group link, server address, hero copy (also used by the static shell), the screenshot pool, showcase stages
- `src/config/team-members.ts` — team members
- `src/config/world-map.ts` — landmarks for the contour map
- `src/i18n/locales/*` — section copy

#### 7.1.5 Legacy Layout Chain

`LayoutCSections.vue` is no longer imported anywhere. With it, `FeaturesSection.vue`, `ServersSection.vue`, `TeamArtistic.vue`, `TeamCinema.vue`, `TeamBento.vue` and `src/config/home-layout.ts` are out of the render path. `CtaSection.vue`, `RulesTocSection.vue` and `ConnectFlowSection.vue` are unreferenced as well. The legacy chain still contains the only pin-scrub animations in the repository. Re-wire or delete them before relying on anything in them.

### 7.2 GSAP Animation System

#### 7.2.1 Plugin Registration and Defaults

`setupGsap()` registers all plugins from `src/gsap/plugin-setup.ts` and is called once in `src/bootstrap.ts`. Global defaults (`src/gsap/defaults.ts`):

```typescript
gsap.defaults({
  duration: 0.6,
  ease: 'power2.out',
  overwrite: 'auto',
})
```

#### 7.2.2 Lenis Inertia Scrolling

`src/bootstrap.ts` creates the window-level Lenis instance inside `gsap.matchMedia()`:

```typescript
// src/bootstrap.ts (simplified)
lenisMm.add(
  {
    isDesktop: '(min-width: 769px) and (pointer: fine)',
    reduceMotion: '(prefers-reduced-motion: reduce)',
  },
  (context) => {
    const { isDesktop, reduceMotion } = context.conditions!
    if (!isDesktop || reduceMotion) return // touch devices and reduced motion keep native scroll

    globalLenis = new Lenis({
      duration: 1.2,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1.2,
      touchMultiplier: 1.5,
      prevent: (node) => { /* inner scrollable containers keep native scroll */ },
    })

    globalLenis.on('scroll', ScrollTrigger.update)
    lenisInstances.push(globalLenis)

    // One gsap.ticker callback drives every Lenis instance
    // (the global one and the per-container ones created by v-lenis-scroll)
    gsap.ticker.add((time) => {
      lenisInstances.forEach((instance) => instance.raf(time * 1000))
    })

    return () => { /* remove the ticker callback, destroy all instances */ }
  },
)
```

| Parameter         | Value                                            | Description                                     |
| ----------------- | ------------------------------------------------ | ----------------------------------------------- |
| `duration`        | `1.2`                                            | Scroll animation duration in seconds            |
| `easing`          | `t => Math.min(1, 1.001 - Math.pow(2, -10 * t))` | Exponential easing                              |
| `smoothWheel`     | `true`                                           | Smooth mouse wheel                              |
| `wheelMultiplier` | `1.2`                                            | Wheel speed multiplier                          |
| `touchMultiplier` | `1.5`                                            | Touch speed multiplier                          |
| `prevent`         | callback                                         | Inner scrollable containers escape the global Lenis |

The `v-lenis-scroll` directive (`src/directives/lenisScroll.ts`) creates per-container Lenis instances and registers them in `src/utils/lenisInstances.ts`, so the same ticker drives all of them.

#### 7.2.3 matchMedia Degradation

| Condition                                       | Behavior                                                   |
| ----------------------------------------------- | ---------------------------------------------------------- |
| `(min-width: 769px) and (pointer: fine)`        | Desktop interactions and Lenis                             |
| `(min-width: 1024px) and (pointer: fine)`       | Pin-type scroll animations                                 |
| Below the breakpoint, or `pointer: coarse`      | No Lenis, no pin; entrance animations run once             |
| `(prefers-reduced-motion: reduce)`              | Non-essential animations are skipped; final states are applied directly |

The live homepage has no pinned sections. Pin-scrub exists only in the legacy chain (`ServersSection`, `TeamArtistic`, `TeamCinema`).

#### 7.2.4 Pin-Scrub Principles

- Pin needs continuous visual transformation (translate, rotate, fade), otherwise it feels stuck
- GSAP rotation end values match the CSS design values, so the layout is preserved after the pin releases
- Section offsets use `margin`, card offsets use `transform`; never use `transform` for the pinned section itself

#### 7.2.5 Tuning Point Comments

Adjustable values are marked with `微调点：` comments (card angles, scroll distances, stagger intervals). Search for `微调点：` to find them all.

### 7.3 Internationalization (i18n)

#### 7.3.1 Configuration

```typescript
// src/i18n/index.ts
const savedLocale = localStorage.getItem('locale')
const defaultLocale = savedLocale === 'en' ? 'en' : 'zh'

const i18n = createI18n({
  legacy: false,        // Composition API
  locale: defaultLocale,
  fallbackLocale: 'en',
  messages: { zh },     // English is added on demand
})
```

`ensureEnLocale()` dynamically imports `en.ts` and registers it with `setLocaleMessage`. `bootstrap.ts` awaits it before mounting when the saved locale is `en`, so the first frame never shows raw keys.

#### 7.3.2 Language File Structure

```text
src/i18n/locales/
├── zh.ts    # Chinese translations (bundled)
└── en.ts    # English translations (loaded on demand)
```

Both files expose **23 top-level module keys**:

`404` · `birthday` · `auth` · `common` · `hero` · `status` · `features` · `servers` · `team` · `footer` · `colorScheme` · `notFound` · `language` · `rules` · `support` · `news` · `cookieConsent` · `home` · `settings` · `minecraft` · `notification` · `resume` · `admin`

Components consume them through `t('module.key')`.

> **Exception**: `SimpleRules.vue` imports the locale objects directly instead of calling `t()`. New rules content must be added to both files, or one language silently misses it.

#### 7.3.3 Persistence and Switching

- The choice is stored in `localStorage` under `locale`
- `toggleLang()` in `src/composables/useI18n.ts` loads the other locale when needed and writes the new value
- The language button in `TocToggles.vue` is hidden; the machinery stays wired

### 7.4 Theme System

#### 7.4.1 Theme Color Variables

Theme variables live in `src/styles/theme-colors.css` as a three-layer system:

| Layer                          | Content                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| `--vercel-*`                   | Vercel/Geist neutral scale and accent colors (also defined in `vercel-design-system.css`)   |
| `--bases-*` / `--bases-dark-*` | The project light palette (purple primary `#a78bfa`) and its dark counterparts              |
| Semantic mapping               | `:root` maps light values onto semantic names (`--text-color`, `--background-color`, …); `html[data-theme="dark"]` remaps them to the dark palette |

```css
:root {
  --text-color: var(--bases-text-color);
  --background-color: var(--bases-bg);
}

html[data-theme='dark'] {
  --text-color: var(--bases-dark-text-color);
  --background-color: var(--bases-dark-bg);
}
```

The inline script in `index.html` sets `data-theme` before any CSS or JS loads: dark by default, light only when the `theme` cookie says `light`. The `data-vt` attribute is not a theme carrier; it is set only for the duration of a View Transition.

#### 7.4.2 Theme Toggle Animation

The toggle in `TocToggles.vue` uses the View Transitions API with a pixelated circular reveal:

1. A 32×32 pixelated SVG circle is generated as the `mask-image` of `::view-transition-new(root)`
2. GSAP animates `--reveal-size` from `0` to twice the distance to the farthest viewport corner over 0.8 s, expanding the mask from the click point
3. Clicking again during the animation reverses the tween instead of flipping twice; `prefers-reduced-motion` switches instantly
4. Without the View Transitions API, an overlay tinted with the old background fades out over 0.4 s

The choice is stored in a `theme` cookie for one year.

#### 7.4.3 What Does Not Exist

- No color-scheme switch: `ColorSchemeSwitcher.vue` is unreferenced legacy and no `data-color-scheme` rules exist
- The language toggle button is hidden (see [§7.3.3](#733-persistence-and-switching))

### 7.5 Routing and Navigation Guards

#### 7.5.1 Route Table

| Route              | Name                    | Component                               | Meta                                                   | Description                                                   |
| ------------------ | ----------------------- | --------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------- |
| `/`                | `Home`                  | `Home.vue` (static import)              | `og`                                                   | Homepage                                                      |
| `/SimpleRules`     | `SimpleRules`           | `SimpleRules.vue`                       | `og`                                                   | Server rules                                                  |
| `/Support`         | `support`               | `Support.vue`                           | `og`                                                   | Support page                                                  |
| `/Luminol`         | `luminol`               | `LuminolChat.vue`                       | `title`, `description`, `og`                            | Luminol assistant, full-page chat                             |
| `/news`            | `news`                  | `News.vue`                              | `og`                                                   | News list; alias `/News`                                      |
| `/NewsDetail`      | `newsdetail`            | `NewsDetail.vue`                        | `og`                                                   | Legacy detail route; `id` comes from the query; aliases `/news-detail`, `/news-detail.html`, `/NewsDetail.html` |
| `/news/archive`    | `news-archive`          | `NewsArchive.vue`                       | `og`                                                   | Archive timeline; must stay declared before `/news/:slug`     |
| `/news/:slug`      | `news-detail`           | `NewsDetail.vue`                        | `og`                                                   | Permanent article URL                                         |
| `/Archive`         | `Archive`               | `Archive.vue`                           | `og`                                                   | Placeholder shell                                             |
| `/login`           | `Login`                 | `Login.vue`                             | `hideChrome`, `anonOnly`                               | Email and GitHub sign-in                                      |
| `/register`        | `Register`              | `Register.vue`                          | `hideChrome`, `anonOnly`                               | Email registration                                            |
| `/forgot-password` | `ForgotPassword`        | `ForgotPassword.vue`                    | `hideChrome`, `anonOnly`                               | Password reset request                                        |
| `/reset-password`  | `ResetPassword`         | `ResetPassword.vue`                     | `hideChrome`                                            | Password reset landing; no `anonOnly`, the token comes from the email |
| `/verify-email`    | `VerifyEmail`           | `VerifyEmail.vue`                       | `hideChrome`                                            | Email verification landing                                    |
| `/auth/link-error` | `AuthLinkError`         | `auth/LinkAccountError.vue`             | `hideChrome`                                            | OAuth link-failure landing                                    |
| `/notifications`   | `Notifications`         | `NotificationsView.vue`                 | `requiresAuth`, `og`                                    | Notification center                                           |
| `/report`          | `ReportCreate`          | `reports/ReportCreateView.vue`          | `requiresAuth`, `og`                                    | Submit a report                                                |
| `/me/reports`      | `MyReports`             | `reports/MyReportsView.vue`             | `requiresAuth`, `og`                                    | Current user's reports and outcomes                            |
| `/community/reports` | `CommunityReports`    | `reports/CommunityReportsView.vue`      | `requiresAuth`, `requiresRoles`, `og`                   | Staff+ queue; admin/owner can resolve; live over SSE           |
| `/tickets`           | `Tickets`               | `TicketsView.vue`                       | `requiresAuth`, `hideAiAssistant`, `nativeCursor`       | Personal list; handlers default to the handling queue          |
| `/tickets/:id`       | `TicketDetail`          | `TicketsView.vue`                       | `requiresAuth`, `hideAiAssistant`, `nativeCursor`       | Personal detail; excluded from public sitemap                  |
| `/tickets/manage`    | `TicketManage`          | `TicketsView.vue`                       | `requiresAuth`, `requiresRoles`, `hideAiAssistant`, `nativeCursor` | Group handling queue (`admin/owner/ticket_*`)        |
| `/tickets/manage/:id` | `TicketManageDetail`   | `TicketsView.vue`                       | same as above                                            | Handling detail with SSE sync                                  |
| `/admin/tickets/stats` | `AdminTicketStats`    | `admin/TicketStatsView.vue`             | inherited admin guard                                    | Anonymous admin statistics                                     |
| `/settings`        | —                       | `settings/SettingsLayout.vue`           | `requiresAuth`                                          | User center shell; redirects to `SettingsProfile`             |
| `/settings/profile` | `SettingsProfile`      | `settings/ProfileView.vue`              | `og`                                                   | Profile editing                                               |
| `/settings/minecraft` | `SettingsMinecraft`  | `settings/MinecraftView.vue`            | `og`                                                   | Minecraft binding                                             |
| `/settings/security` | `AccountSecurity`     | `AccountSecurity.vue`                   | `og`                                                   | Sessions, linked accounts, danger zone                        |
| `/admin`           | —                       | `admin/AdminLayout.vue`                 | `requiresAuth`, `requiresPermission('admin:access')`, `hideChrome` | Admin console shell; redirects to `AdminUsers`      |
| `/admin/users`     | `AdminUsers`            | `admin/UsersView.vue`                   | inherited                                               | User list                                                     |
| `/admin/users/:id` | `AdminUserDetail`       | `admin/UserDetail.vue`                  | inherited                                               | User detail                                                   |
| `/admin/notifications` | `AdminNotifications` | `admin/NotificationComposeView.vue`     | inherited                                               | Compose a notification                                       |
| `/admin/notifications/sent` | `AdminSentNotifications` | `admin/SentNotificationsView.vue` | inherited                                          | Sent notification batches                                     |
| `/admin/bans`      | `AdminBans`             | `admin/BansView.vue`                    | inherited                                               | Ban management                                                |
| `/admin/audit`     | `AdminAudit`            | `admin/AuditView.vue`                   | inherited                                               | Audit log                                                     |
| `/lab/hero3d`      | `HeroLab3D`             | `HeroLab3D.vue`                         | `title`, `description`                                  | Temporary Three.js hero comparison; not in navigation         |
| `/lab/hero`        | `HeroLab`               | `HeroLab.vue`                           | `title`, `description`                                  | Temporary light-theme hero comparison; not in navigation     |
| `/admin/forbidden` | `AdminForbidden`        | `admin/ForbiddenView.vue`               | `requiresAuth`, `hideChrome`                            | 403 view; deliberately without `requiresPermission` to avoid a guard loop |
| `/:pathMatch(.*)*` | `NotFound`              | `NotFound.vue`                          | `title`, `description`                                  | 404 fallback                                                  |

Every page except `/` is lazy-loaded through a dynamic `import()`.

#### 7.5.2 Guard Flow


```mermaid
flowchart TD
    A["router.beforeEach"] --> B{"auth.initialized?"}
    B -->|"no, requiresAuth or anonOnly"| C["await auth.initialize()"]
    B -->|"no, public route"| D["auth.initialize() in background"]
    B -->|"yes"| E
    C --> E{"requiresAuth and signed out?"}
    D --> E
    E -->|"yes"| F["/login?redirect=fullPath"]
    E -->|"no"| G{"anonOnly and signed in?"}
    G -->|"yes"| H["/"]
    G -->|"no"| I{"requiresRoles or requiresPermission?"}
    I -->|"no"| M["navigate"]
    I -->|"yes"| J["load authorization; retry after 300 ms if still not loaded"]
    J --> K{"required role or permission missing?"}
    K -->|"yes"| L["/admin/forbidden?from=fullPath"]
    K -->|"no"| M
```

- Public routes never wait for auth initialization, so a slow network cannot blank the page; the navbar updates once the store is ready
- `anonOnly` pages wait for initialization, so a signed-in user who refreshes `/login` never sees the form flash
- `requiresPermission` gates `/admin`; `requiresRoles` gates standalone role-based routes (`/community/reports` and `/tickets/manage*`). Authorization is fetched when not loaded and retried once after 300 ms; the report queue requires `staff`, `admin` or `owner`, while `canResolveReports()` limits resolution to `admin` / `owner`; ticket handling routes require `admin/owner` or one of the four `ticket_*` roles. Missing authorization or a role/permission mismatch lands on `/admin/forbidden`
- **Open-redirect protection**: every `redirect` query is validated by `resolveInternalPath()` — a single leading `/`, no protocol, no `//`, no backslash, no whitespace, at most 256 characters; anything else falls back to `/`

#### 7.5.3 Scroll Behavior

`scrollBehavior` restores `savedPosition` instantly when the browser provides one, smooth-scrolls to `to.hash`, and otherwise jumps to the top with `behavior: 'instant'`.

#### 7.5.4 Cross-Tab Sync

`App.vue` listens for `storage` events on the `nexus-auth-event` key. When another tab signs in or out, this tab revalidates the server session and corrects its route (auth-only page while signed in goes to `/`; protected page while signed out goes to `/login?redirect=…`).

### 7.6 Server Status

`useServerStatus` (`src/composables/useServerStatus.ts`) polls the public mcstatus.io API:

```typescript
const endpoint = `https://api.mcstatus.io/v2/status/java/${SERVER_ADDRESS}`
```

- Online state and player count
- An 8-second `AbortSignal.timeout`; on failure the card shows offline
- Polled every 30 seconds with `setInterval`
- The first request is non-blocking: rendering and animations never wait for the external API

`StatusSection.vue` renders the result as a status card with a count-up for the player count, directly below the hero. The server address is defined as `SERVER_ADDRESS` in the composable and in `src/config/home-content.ts`; it is not printed in this manual.

### 7.7 News System

#### 7.7.1 News List (`/news`)

- The URL is the single source of truth for page, category, tag, search and `important`; every filtered view is shareable and survives refresh and back/forward
- Server-side pagination (6 items per page), six categories, tag filter, full-text search (`?q=`) and an "important only" toggle
- List and grid layouts, persisted in `localStorage` (`news_layout_mode`); desktop defaults to list, mobile to grid
- Cards show the category, the important badge, word count, reading time and the read count when available
- Skeleton, empty and error states are distinct

#### 7.7.2 Caching Strategy

There is no IndexedDB or in-memory cache layer. Both read endpoints send an `ETag`, so the browser revalidates:

| Aspect      | Behavior                                                                 |
| ----------- | ------------------------------------------------------------------------ |
| List        | `public, max-age=0, must-revalidate` with an ETag keyed by the query     |
| Detail      | `public, max-age=60, stale-while-revalidate=600` with an ETag keyed by `id` and `updatedAt` |
| Aggregates  | `public, max-age=300` (tags, categories, feeds)                          |
| Read counts | `private, no-cache`; fetched separately so a read never invalidates the article cache |

#### 7.7.3 News Detail (`/news/:slug`)

- Permanent slug URL; the legacy `/NewsDetail?id=N` still works and is `replace()`d to the slug after loading
- Three states: loading, not found (`NEWS_NOT_FOUND`) and load failure (retryable)
- The body is rendered by the unified pipeline; the `v-html` target receives only sanitized output
- Sidebar table of contents (at most 3 levels), reading progress bar, entrance animations
- Word count, reading time, and an "updated at" line only when the article was revised
- Tag chips link to `/news?tag=…`

#### 7.7.4 Archive (`/news/archive`)

A month-grouped timeline of published items. The page calls `fetchNewsList({ page: 1, limit: 50 })`.

#### 7.7.5 Data Source

- All content comes from the same-origin API: `GET /api/v1/news` (list), `/news/:key` (detail), `/news/tags`, `/news/categories`, `/news/read-counts`, `POST /news/:id/read`
- `src/utils/news/news-api.ts` is the only HTTP layer (it reuses `src/lib/api.ts`); `news-query.ts` converts between the URL query and a typed query object
- Drafts and scheduled items are filtered by the server and never reach a client
- The RSS feed (`/api/v1/news/rss`) and the news sitemap (`/sitemap-news.xml`, rewritten by the host) are generated by the API from the same data

#### 7.7.6 Announcements in the Notification Bell

See [§2.13](#213-notifications).

### 7.8 Markdown Rendering Pipeline

News bodies are rendered by a unified + remark + rehype pipeline in `src/utils/markdown/renderer.ts`:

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
    L --> M["rehype-sanitize<br/>(GitHub schema + KaTeX MathML)"]
    M --> N["rehype-stringify"]
    N --> O["HTML string"]
    M -.-> P["TOC extraction<br/>(h1–h6, pipeline end)"]
```

Key behaviors:

- **`allowDangerousHtml: false`**: raw HTML in Markdown is dropped at the remark-rehype boundary
- **Sanitization**: `rehype-sanitize` with the GitHub schema, extended for KaTeX MathML elements and attributes, highlight.js classes, heading anchor classes, external-link icons and image attributes (`src`, `alt`, `title`, `loading`, `decoding`)
- **External links** (off-site `http(s)` only) get `target="_blank"`, `rel="noopener noreferrer"`, an `external-link` class and an injected SVG icon
- **Images with meaningful alt text** are wrapped in `<figure>` with a `<figcaption>`; URL-like alt text gets no caption
- **TOC extraction** runs at the end of the pipeline; `toc.ts` flattens it to at most 3 levels relative to the shallowest heading
- The detail page injects the sanitized HTML through `v-html`
- The processor instance is cached and reused across renders

### 7.9 SEO

#### 7.9.1 Open Graph Tags

Each route declares `meta.og`; a `router.beforeEach` in `src/bootstrap.ts` pushes the tags into the head:

```typescript
head.push({
  title: og.title || 'LuminolCraft',
  meta: [
    { name: 'description', content: og.description },
    { name: 'robots', content: 'index, follow' },
    { property: 'og:title', content: og.title },
    { property: 'og:description', content: og.description },
    { property: 'og:image', content: image.url },
    { property: 'og:image:width', content: image.width || 1200 },
    { property: 'og:image:height', content: image.height || 630 },
    { property: 'og:type', content: to.name === 'newsdetail' || to.name === 'news-detail' ? 'article' : 'website' },
    { property: 'og:site_name', content: 'LuminolCraft 服务器' },
    { property: 'og:url', content: currentUrl },
    { name: 'twitter:card', content: 'summary_large_image' },
    // twitter:title, twitter:description, twitter:image
  ],
  link: [{ rel: 'canonical', href: currentUrl.split('?')[0] }],
})
```

`App.vue` pushes a fallback title and description from the route `meta.title` or the hero copy.

#### 7.9.2 Sitemap

`src/utils/generate-sitemap.ts` runs after the build and writes `dist/sitemap.xml` for seven routes: `/`, `/Luminol`, `/Archive`, `/SimpleRules`, `/Support`, `/news`, `/news/archive`. The homepage has priority `1.0` and `daily`; the others `0.7` and `weekly`. The 404 route is excluded.

#### 7.9.3 Per-Route Meta Pages

`src/utils/generate-meta-pages.ts` runs after the sitemap step. It writes `dist/<path>/index.html` for the static routes listed in its `PAGE_META` table and for every news item returned by the production API (`https://luminolcraft.com/api/v1/news?limit=50`). Each copy carries its own title, description and cover image while reusing the same SPA bootstrap. If the API cannot be reached, only the static route pages are written and the build still succeeds.

#### 7.9.4 Canonical URL

Every page with `meta.og` gets a canonical link with the query string removed.

---

## 8. API Conventions

The frontend talks to the backend through **two independent client layers**. Both resolve their base URL in `src/lib/api-base.ts`:

```typescript
// src/lib/api-base.ts
VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8787' : window.location.origin)
```

In production the base is the site's own origin: the browser only talks to the site, and `/api/*` is reverse-proxied to the API service (see [§13](#13-build-and-deployment)).

### 8.1 Two Client Layers

| Aspect          | Better Auth client (`src/lib/auth-client.ts`)                    | axios client (`src/lib/api.ts`)                          |
| --------------- | ---------------------------------------------------------------- | -------------------------------------------------------- |
| Scope           | Registration, sign-in and sign-out, email verification, password reset, OAuth, account linking | Business data: profile, Minecraft accounts, bans, notifications, admin |
| Response format | Better Auth native format                                        | Unified envelope `{ success, data \| error, requestId }` |
| Credentials     | `credentials: 'include'`                                         | `withCredentials: true`                                  |
| Base URL       | resolved by `api-base.ts`                                       | `${API_BASE_URL}/api/v1`                                 |
| Timeout         | —                                                                | 15 s (uploads: 120 s)                                    |
| Error shape     | normalized to `AppError` by `toAppError()`                       | interceptor unwraps the envelope or throws an `AppError`  |

Two features bypass axios because they read a response stream frame by frame: the AI chat (`src/lib/ai-chat.ts`, `fetch` + `ReadableStream`) and the notification stream (`EventSource`).

### 8.2 Error Model

Both layers surface the same `AppError` shape, so pages branch on `error.code`:

```typescript
interface AppError {
  code: string
  message?: string
  details?: unknown
  requestId?: string
}
```

- **Better Auth normalization** (`toAppError`): native codes map to business codes — invalid credentials to `AUTH_INVALID_CREDENTIALS`, unverified email to `EMAIL_VERIFICATION_REQUIRED`, and a native 422 "already exists" body to `USER_ALREADY_EXISTS`
- **Rate limiting**: the Better Auth layer maps a 429 to `RATE_LIMITED` and carries the reset time in `details.resetAt`; `errorToResetAt()` reads it so pages can show a retry-at time. The axios layer has no 429 branch: a rate-limited business request surfaces the envelope error as it is
- **Unauthenticated detection**: the 401 family (`AUTH_REQUIRED`, `UNAUTHORIZED`, `AUTH_SESSION_EXPIRED`, `AUTH_SESSION_REVOKED`) always clears local user state; other errors, including network errors, never wipe the session cache
- A missing JSON response or a network failure becomes `{ code: 'NETWORK_ERROR' }`
- `api.upload` retries up to 3 times on network errors and 5xx responses, with backoff of 1 s and 3 s

### 8.3 Pagination Protocol

- Request: `page` and `limit` query parameters (admin lists default to `limit=20`)
- Response: `{ items, total, page, limit }`; `normalizePaged()` in `src/lib/paged.ts` also accepts bare arrays and the aliases `list` and `rows`

### 8.4 Session and Permission Boundary

- The session is an HttpOnly cookie; the frontend never reads, stores or transmits tokens
- The auth store's user and permissions are in-memory caches, never persisted to `localStorage` or `sessionStorage`
- Role and permission checks gate the UI and routes only; the backend re-checks every privileged request

### 8.5 Community Reports API

These paths are relative to the business client base `${API_BASE_URL}/api/v1`:

| Use | Request |
| --- | --- |
| Create a report | `POST /me/reports` |
| List the signed-in user's reports (20 per page) | `GET /me/reports?page=&limit=` |
| Upload one attachment | `POST /me/reports/:id/evidence` (multipart; optional `setId` / `setIndex`) |
| Staff queue | `GET /reports?page=&limit=&status=&q=` |
| Report details and role-filtered fields | `GET /reports/:id` |
| Advisory vote | `POST /reports/:id/vote` |
| Resolve (ban or reject) | `POST /admin/reports/:id/resolve` |
| Private attachment preview | `GET /media/report-evidence/:id` (session cookie; blob response) |
| Staff queue realtime stream | `GET /reports/queue/stream` (SSE, staff/admin/owner only) |
| Report detail realtime stream | `GET /reports/:id/stream` (SSE, staff permission; only reportId/revision/event signals) |

The backend decides role access, returned fields, evidence retention and action authorization. Frontend guards only control route access and visible controls. After a vote or resolution, queue and detail views receive SSE change signals and refetch authoritative REST data, ordered by `revision`, with conflict refresh on 409; push frames never carry business payloads. Report tests cover creation/attachment retry, the personal list, staff/admin control boundaries, SSE refresh and draft preservation.

### 8.6 Tickets API

These paths are relative to `${API_BASE_URL}/api/v1`; all use the session cookie and the unified envelope, except binary attachment content and SSE streams.

| Use | Request |
| --- | --- |
| Create / list / personal detail | `POST /me/tickets`, `GET /me/tickets`, `GET /me/tickets/:id` |
| Personal reply / confirm / reopen | `POST /me/tickets/:id/messages`, `POST /me/tickets/:id/confirm`, `POST /me/tickets/:id/reopen` |
| Handling queue / detail | `GET /tickets`, `GET /tickets/:id` |
| Claim / release claim | `POST /tickets/:id/claim`, `DELETE /tickets/:id/claim` |
| Handler reply / status transition | `POST /tickets/:id/messages` (`visibility: public \| internal`), `PATCH /tickets/:id/status` |
| Admin assignment / statistics | `PATCH /admin/tickets/:id/assignment`, `GET /admin/tickets/stats` |
| Attachment upload / content / draft delete | `POST /me/ticket-attachments`, `GET /ticket-attachments/:id/content`, `DELETE /me/ticket-attachments/:id` |
| Ticket detail realtime stream | `GET /me/tickets/:id/stream`, `GET /tickets/:id/stream` (SSE; authorized per perspective) |

Write responses return the latest `TicketDetailView` and `revision`. `attachmentIds` is optional (per request, at most 4 distinct drafts); attachment content is read only as a cookie-authenticated blob. SSE only signals that something changed; detail is always refetched by GET. See [§2.16](#216-support-tickets) for recovery, fallback and field rules.

---

## 9. Local Storage and Cookies

All client-side persistence used by the site:

| Key                             | Storage                                        | Lifetime            | Purpose                                                                       |
| ------------------------------- | ---------------------------------------------- | ------------------- | ----------------------------------------------------------------------------- |
| `locale`                        | localStorage                                   | persistent          | UI language (`zh` by default, `en` fallback)                                  |
| `theme`                         | cookie                                         | 1 year              | Light or dark theme                                                           |
| `cookie_consent`                | localStorage (`accepted`), sessionStorage (`declined`) | persistent / session | Cookie banner decision; a decline lasts only for the session            |
| `nexus-auth-event`              | localStorage                                   | timestamp           | Cross-tab login-state sync signal                                             |
| `oauth-provider-label`          | sessionStorage                                 | session             | Label of the last OAuth provider for the callback UI                          |
| `qq-merge-hint-dismissed:<uid>` | localStorage                                   | persistent          | Dismissal state of the QQ merge guide banner, per user id                     |
| `mc-pending-bind`               | localStorage                                   | until expiry or cancel | Pending Minecraft bind guide (ticket and name), restored across tabs and reloads |
| `mc-player-password-reset:<id>` | localStorage                                           | until the flow ends    | Player password reset pointer per MC account id; flow id only, no credentials    |
| `news_layout_mode`              | localStorage                                   | persistent          | News list or grid layout preference                                           |
| `async-section:reloaded-at`     | sessionStorage                                 | session             | Cooldown marker for the automatic page reload of `AsyncSection` (60 s)        |
| `luminol.activity.v1`           | localStorage                                   | persistent          | Luminol assistant activity trail                                              |
| `luminol.lastVisit.v1`          | localStorage                                   | persistent          | Luminol assistant last-visit marker                                           |
| `luminol.composeDraft.v1`       | localStorage                                   | persistent          | Luminol assistant composer draft                                              |
| `evidence_upload_overrides`     | localStorage                                   | persistent          | Admin evidence compression overrides (AVIF and WebP quality)                  |

> The auth session, roles and permissions are never persisted; they live only in Pinia memory and the HttpOnly session cookie.

---

## 10. Configuration Reference

### 10.1 app-config.ts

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

### 10.2 home-content.ts

Shared homepage content: the QQ group link, the server address, the hero copy (the single source for both the live hero and the static shell), the screenshot pool and the showcase stages.

### 10.3 team-members.ts

```typescript
// src/config/team-members.ts
export interface Contributor {
  name: string
  avatar: string
  roleKey: string            // i18n key: home.team.roles.<key>
  githubHref: string
  githubLabel: string
  isOwner: boolean
  extraLinks?: Array<{ type: 'qq' | 'email'; href: string }>
}
export const contributors: Contributor[] = [
  /* 6 members */
]
```

### 10.4 Other Config Files

| File                        | Purpose                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------- |
| `src/config/ui-fx.ts`       | Single switch for the custom cursor and the magnetic corner brackets: `enabled`, cursor parts, selectors, escape hatches, limits, geometry defaults |
| `src/config/world-map.ts`   | Landmarks for the contour map (coordinates in the SVG `viewBox` 1000 × 480)                 |
| `src/config/evidence-upload.ts` | AVIF and WebP quality, video transcode targets and the size ladder for admin evidence uploads; the UI can override a subset, persisted under `evidence_upload_overrides` |
| `src/config/home-layout.ts` | Legacy team-style switch; belongs to the unused layout chain                                 |

### 10.5 Environment Variables

Build-time globals injected through Vite `define`:

| Variable          | Source                                                            | Description                                   |
| ----------------- | ----------------------------------------------------------------- | --------------------------------------------- |
| `__APP_VERSION__` | `COMMIT_REF`, `CF_PAGES_COMMIT_SHA`, `GIT_COMMIT`, or `git rev-parse --short HEAD` (`dev` on failure) | Git short hash, shown by `Footer.vue` |
| `__BUILD_TIME__`  | `new Date().toISOString()`                                        | Build timestamp; defined but not consumed     |

| Variable             | Used by                        | Description                                                                 |
| -------------------- | ------------------------------ | --------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`  | `src/lib/api-base.ts`          | Optional. Unset: dev falls back to `http://127.0.0.1:8787`, a production build to `window.location.origin`. `.env.development` points at the local API, `.env.production` is empty (same origin) |
| `BROWSER`            | `vite.config.ts` (dev server)  | Browser used by `server.open`; `BROWSER=none` disables opening              |
| `FFMPEG_CORE_URL`, `FFMPEG_CORE_WASM_URL`, `FFMPEG_CORE_SHA256`, `FFMPEG_CORE_WASM_SHA256` | `scripts/fetch-ffmpeg-core.mjs` | Release URLs and checksums of the ffmpeg wasm core, fetched by `prebuild` |
| `FFMPEG_CORE_STRICT` | `scripts/fetch-ffmpeg-core.mjs` | `1` makes a missing core fail the build instead of only warning            |

Never place backend secrets in env files. Netlify sets `NODE_VERSION=22`, `PNPM_VERSION=12.8.1` and `VITE_API_BASE_URL=""` (see [§13.3](#133-netlify)).

### 10.6 vite.config.ts

```typescript
// vite.config.ts (key items)
export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  worker: { format: 'es' },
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
          'three': ['three'],
          'gsap': ['gsap'],
        },
      },
    },
    cssCodeSplit: true,
    sourcemap: false,
  },
  optimizeDeps: { holdUntilCrawlEnd: false },
  server: {
    host: '127.0.0.1',
    port: 51640,
    open: true,
  },
})
```

`worker.format: 'es'` is required because the wasm workers of `@jsquash/avif` and `@ffmpeg/ffmpeg` use dynamic imports. The `preloadBootstrapChunk` plugin injects `modulepreload` links for the bootstrap chunk into `index.html`, guarded so the retired domain does not fetch SPA assets.

---

## 11. Development Guidelines

### 11.1 Code Style

```bash
pnpm lint     # ESLint check with auto-fix
pnpm format   # Prettier on src/
```

- **ESLint**: `eslint.config.ts`, with `eslint-plugin-vue` and `@vue/eslint-config-typescript`
- **Prettier**: `.prettierrc.json`
- **Editor**: `.editorconfig`

### 11.2 Naming Conventions

| Type             | Convention                | Example                                  |
| ---------------- | ------------------------- | ---------------------------------------- |
| Component files  | PascalCase `.vue`         | `Home.vue`, `Navbar.vue`                 |
| Composables      | camelCase, `use` prefix   | `useGsap.ts`, `useNewsData.ts`           |
| Config files     | kebab-case `.ts`          | `home-content.ts`, `app-config.ts`       |
| CSS classes      | kebab-case                | `.home-page`, `.lazy-shell`              |
| TypeScript types | PascalCase                | `Contributor`, `AppError`                |
| Constants        | UPPER_SNAKE_CASE          | `ADMIN_ACCESS_PERMISSION`, `SERVER_ADDRESS` |
| Route names      | PascalCase or camelCase   | `Home`, `newsdetail`                     |

### 11.3 Commit Convention

[Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<scope>): <subject>

<body>
```

| Type       | Description                               |
| ---------- | ----------------------------------------- |
| `feat`     | New feature                               |
| `fix`      | Bug fix                                   |
| `docs`     | Documentation changes                     |
| `style`    | Code formatting, no functional change     |
| `refactor` | Refactoring, neither feature nor fix      |
| `perf`     | Performance improvement                   |
| `test`     | Tests                                     |
| `chore`    | Build, tooling, configuration             |

Examples:

```text
feat(auth): add GitHub sign-in
fix(news): keep the list layout when a filter changes
docs(readme): rewrite the storefront README
```

### 11.4 GSAP Usage Guidelines

1. **Centralized plugin registration**: register plugins only in `plugin-setup.ts`
2. **Use `gsap.context()` for isolation**: wrap component animations and revert on unmount
3. **matchMedia degradation**: scroll animations use `gsap.matchMedia()`; pin-type animations at `(min-width: 1024px) and (pointer: fine)`, interactions and Lenis at `(min-width: 769px) and (pointer: fine)`; always add a reduced-motion branch
4. **Pin-Scrub principles**: see [§7.2.4](#724-pin-scrub-principles)
5. **Lenis**: keep the global configuration in `bootstrap.ts`; register per-container instances through `v-lenis-scroll` so the shared ticker drives them

### 11.5 Tuning Point Comments

Adjustable values are marked with `微调点：` comments; see [§7.2.5](#725-tuning-point-comments).

### 11.6 Directory Organization

- **Configuration** in `src/config/`; **client layer** in `src/lib/` (never mix the two response formats); **reusable logic** in `src/composables/`
- **Styles**: desktop and mobile in `src/styles/desktop/` and `src/styles/mobile/`; theme variables in `theme-colors.css`; GSAP configuration in `src/gsap/`

### 11.7 Public Repository Rules

This repository is public. Everything committed to it is visible to anyone:

- Never commit secrets, backend domains, proxy internals, signing details or session credentials
- Never publish the Minecraft server address, in code comments, docs or examples; use `$SERVER_ADDR` as a placeholder
- Share the QQ group by its plain number or through the `/Support` page; never commit join links that carry tokens
- Put anything you are unsure about into the private backend documentation instead

---

## 12. Testing

### 12.1 Unit Tests

- **Framework**: Vitest 4 with the jsdom environment and `@vue/test-utils`
- **Config**: `vitest.config.ts` (merges the Vite config, jsdom environment, `vitest.setup.ts`, excludes `e2e/**`)

```bash
pnpm test:unit            # watch mode
pnpm test:unit -- --run   # single run
```

There are 41 `*.test.ts` files in the current working tree (counts follow the actual tree):

| Area         | Files                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------- |
| `src/lib/`   | `username`, `audit`, `birthday`, `admin-user`, `ai-markdown`, `ai-chat`, `ai-url`, `minecraft`, `skin`, `evidence-image`, `player-password-reset`, `tickets` |
| Components   | `BirthdayGreeting`, `LayoutToggle`, `SegmentedControl`, `PasswordField`, `ChangePassword`, `NewsPagination`, `UserAvatar`, `Navbar`, `PlayerPasswordResetDialog`, `MyReportDetail`, `ReportResolutionForm`, `TicketAttachmentPicker`, `TicketDetail`, `TicketPortal`, `TicketQueue`, `TicketRequestEntry`, `TicketRequestOverlay` |
| Views        | `NotificationComposeView`, `UsersView`, `UserDetail`, `BansView`, `ReportCreateView`, `ReportsReadViews`, `CommunityReportsView`, `TicketsView`, `TicketStatsView`, `AccountSecurity` |
| Entry        | `src/legacy-notice.test.ts`                                                                             |

Vitest picks up `*.test.ts` files automatically, so a new spec needs no registration.

### 12.2 Type Checking

`vue-tsc --build` through `pnpm type-check`. It runs as part of `pnpm build`.

### 12.3 Build Verification

```bash
pnpm build   # type check, app build, shell, sitemap, meta pages
```

When the build fails, check in this order:

1. TypeScript errors: `pnpm type-check`
2. Vite errors: import paths and syntax
3. Sitemap or meta pages: `src/utils/generate-sitemap.ts`, `src/utils/generate-meta-pages.ts`

### 12.4 Continuous Integration

There is no CI pipeline for tests or builds. The only workflow, `.github/workflows/build-ffmpeg-core.yml`, builds the ffmpeg wasm core on demand and is not a verification gate. Run the checks locally before opening a pull request.

---

## 13. Build and Deployment

### 13.1 Build Flow

```bash
pnpm build
```

```mermaid
flowchart LR
    A["pnpm build"] --> P["prebuild<br/>fetch-ffmpeg-core.mjs"]
    P --> B["type-check<br/>vue-tsc --build"]
    P --> C["build-only"]
    C --> C1["vite build<br/>client bundle"]
    C1 --> C2["build:shell<br/>SSR shell + inject-shell.mjs"]
    B --> D{"both done"}
    C2 --> D
    D --> E["generate-sitemap.ts"]
    E --> F["generate-meta-pages.ts"]
    F --> G["dist/"]
```

- **`prebuild`** runs automatically before `build`. It downloads the ffmpeg wasm core into `public/ffmpeg/` when the files are missing and the release URLs are configured; otherwise it only warns, unless `FFMPEG_CORE_STRICT=1`
- **`build-only`** = `vite build` followed by `pnpm build:shell`
- **`build:shell`** = `vite build -c vite.shell.config.ts` (SSR build of `src/shell/entry.ts` into `.shell-ssr/shell.mjs`) followed by `node scripts/inject-shell.mjs`, which replaces the `<!--SHELL-->` and `/*__SHELL_CSS__*/` markers in `dist/index.html` with the rendered shell and its critical CSS
- The shell is a navbar skeleton plus hero copy and status summary. `index.html` hides it on deep links, so a direct visit to `/news` never flashes the homepage

### 13.2 Build Output

```text
dist/
├── index.html                  # SPA entry with the injected first-paint shell
├── sitemap.xml                 # static routes
├── <route>/index.html          # meta pages for static routes and news items
├── assets/
│   ├── entry chunk             # legacy-host check, loads bootstrap
│   ├── bootstrap-[hash].js     # application bootstrap
│   ├── vue-vendor-[hash].js    # vue · vue-router · vue-i18n · pinia
│   ├── gsap-[hash].js · three-[hash].js
│   ├── markdown-[hash].js · highlight-[hash].js
│   ├── en-[hash].js            # English locale, loaded on demand
│   └── *.css
├── images/ · favicon.ico · robots.txt
└── ffmpeg/                     # only when prebuild fetched the core
```

**Optimizations**: terser minification, `manualChunks` splitting (vue-vendor, markdown, highlight, three, gsap), `cssCodeSplit: true`, no sourcemaps in production.

### 13.3 Netlify

Config file: `netlify.toml`

```toml
[build]
  command = "pnpm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "22"
  PNPM_VERSION = "12.8.1"
  VITE_API_BASE_URL = ""
```

Cache headers. Netlify `for` patterns only support a trailing wildcard, so the rules start with a global `no-cache` and override it for hashed assets:

| Path           | `Cache-Control`                                     |
| -------------- | --------------------------------------------------- |
| `/*`           | `no-cache`                                          |
| `/assets/*`    | `public, max-age=31536000, immutable`               |
| `/images/*`    | `public, max-age=31536000, immutable`               |
| `/ffmpeg/*`    | `public, max-age=604800`                            |
| `/favicon.ico` | `public, max-age=604800`                            |
| `/index.html`  | `no-cache, no-store, must-revalidate` (plus `Pragma: no-cache` and `Expires: 0`) |

Redirects, in order (the first match wins, so the API proxy must precede the SPA fallback). The real targets are in `netlify.toml`; they are shown as placeholders here:

```toml
[[redirects]]
  from = "/api/*"
  to = "https://<api-origin>/api/:splat"
  status = 200
  force = true

[[redirects]]
  from = "/sitemap-news.xml"
  to = "https://<api-origin>/api/v1/news/sitemap.xml"
  status = 200
  force = true

[[redirects]]
  from = "/img/*"
  to = "https://<image-host>/:splat"
  status = 200
  force = true

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

Key points:

- **Same origin**: an empty `VITE_API_BASE_URL` makes the client use the site's own origin, and `/api/*` is proxied with `status = 200`, so session and OAuth cookies stay first-party
- **Order matters**: `/api/*` must come before the `/*` rewrite
- **Cache**: hashed assets are immutable for a year, the HTML entry is never cached

### 13.4 Other Platforms

The output is standard static files and can be deployed to any static host, provided it offers an equivalent same-origin `/api/*` reverse proxy (session cookies depend on it). Run `pnpm build`, upload `dist/`, and configure the `/api/*` proxy before the SPA fallback.

### 13.5 Size Gate

```bash
pnpm build-only && pnpm check:budget
```

`scripts/check-perf-budget.mjs` fails when the JavaScript that the first screen must download exceeds its budget:

| Chunk         | Raw    | Gzip   |
| ------------- | ------ | ------ |
| `bootstrap-*` | 520 KB | 190 KB |
| `vue-vendor-*` | 180 KB | 65 KB |
| `gsap-*`      | 80 KB  | 32 KB  |
| `en-*`        | 60 KB  | 20 KB  |
| First screen total | 720 KB | 262 KB |

### 13.6 Preview Locally

```bash
pnpm preview
```

---

## 14. FAQ

### Q1: The dev server port is not 3000?

The dev server uses port **51640** (`server.port` in `vite.config.ts`) and listens on `http://127.0.0.1:51640`. Use the IP, not `localhost`; see Q15.

### Q2: `pnpm install` fails with a Node version error?

The project requires Node `^20.19.0` or `>=22.12.0` (`engines` in `package.json`). Switch versions with `nvm` or `fnm`:

```bash
nvm install 22
nvm use 22
```

### Q3: The build reports TypeScript errors?

Run the type check on its own for details:

```bash
pnpm type-check
```

Common causes:

- Wrong import path (the `@/` alias points to `src/`)
- Missing type definitions (check `include` in `tsconfig.app.json`)
- Syntax errors in a Vue SFC `<script setup lang="ts">`

### Q4: GSAP animations do not run?

Checklist:

1. Plugins are registered in `src/gsap/plugin-setup.ts` and `setupGsap()` runs in `src/bootstrap.ts`
2. `gsap.context()` wraps the animation logic
3. The breakpoint matches: pin-type animations need `(min-width: 1024px) and (pointer: fine)`, interactions and Lenis need `(min-width: 769px) and (pointer: fine)`
4. The OS does not have "reduce motion" enabled
5. The selectors match rendered elements

### Q5: Lenis inertia scrolling does not work?

Lenis only runs on desktop (`min-width: 769px` and `pointer: fine`) without reduced motion. Touch devices and systems with "reduce motion" keep native scroll. Inner scrollable containers keep native scroll through the `prevent` callback.

### Q6: A section below the fold stays a skeleton?

`AsyncSection` shows a skeleton while the chunk loads. A failed import is retried three times with backoff; if it still fails, the page reloads once (at most once per 60 seconds). The usual cause is an old page requesting a chunk hash that a new deployment removed. If the section never appears after a reload, check the network tab for a failing chunk.

### Q7: How do I add a homepage section?

Create the component under `src/components/home/sections/`, wrap it in an `AsyncSection` in `Home.vue` with a `loader`, and give the shell a `--lazy-min-h` estimate in `Home.vue`'s style block. See [§15.3](#153-adding-a-homepage-section).

### Q8: Elements flicker during the theme toggle?

Known issue: `will-change: transform` together with `contain: layout style paint` can flicker. Remove `will-change: transform`, or use `contain: layout style` without `paint` (`paint` clips overflow like `overflow: hidden`).

### Q9: Pin-Scrub scrolling feels stuck?

Pin needs continuous visual transformation; pinning without it feels stuck. The live homepage has no pinned section; the only pin-scrub code is in the legacy chain (`ServersSection`, `TeamArtistic`, `TeamCinema`).

### Q10: The sitemap or meta pages are missing after a build?

Both run as separate steps after the build:

1. Confirm `pnpm build` ran to the end
2. Run `pnpm generate-sitemap` on its own and read the error
3. Meta pages need the production news API; when it is unreachable only the static route pages are written, by design

### Q11: Animations lag on mobile?

Mobile already degrades through `matchMedia`. If it still lags:

1. Check that mobile CSS (`max-width: 768px`) is loaded instead of desktop styles
2. Reduce the number of elements animated at the same time
3. Use `will-change` sparingly; it can cause flicker

### Q12: A public page briefly shows the logged-out UI?

Auth initialization on public routes is deliberately non-blocking, so a slow network never blanks the page. The navbar updates once the session check completes. Protected (`requiresAuth`) and anonymous-only (`anonOnly`) routes do wait for initialization.

### Q13: A request failed with 429 — what does the UI show?

The Better Auth layer maps a 429 to `RATE_LIMITED` with `details.resetAt`, and affected pages show a retry-at time derived from `errorToResetAt()`. The axios layer does not special-case 429; a rate-limited business request surfaces the API's own error.

### Q14: Are there tests?

Yes: 41 Vitest files in the current working tree. `pnpm test:unit` starts watch mode; use `pnpm test:unit -- --run` for a single run. Report specs cover create/attachment retry, the personal list, staff/admin control boundaries and SSE refresh; ticket specs cover the client API, Portal/Detail/Queue, attachment picker, SSE coalescing and stats views. See [§12](#12-testing).

### Q15: `localhost:51640` refuses the connection?

The dev server binds to the IPv4 loopback only (`host: '127.0.0.1'`). Open `http://127.0.0.1:51640`. On Windows `localhost` often resolves to `::1` first, and a proxy in TUN mode can resolve `localhost` to a fake IP; a literal IP avoids both.

### Q16: `prebuild` warns about the ffmpeg core?

The ffmpeg wasm core is not stored in the repository. `scripts/fetch-ffmpeg-core.mjs` downloads it when the release URLs are configured; otherwise it warns and the build continues, because only the video evidence transcoding in the admin console needs it. Set `FFMPEG_CORE_STRICT=1` to make a missing core fail the build.

---

## 15. Maintenance Notes

### 15.1 Editing Homepage Content

- **Hero copy, screenshots, showcase stages, QQ group link**: `src/config/home-content.ts`. `HERO_COPY` also feeds the static shell (`src/shell/HomeShell.vue`), so both change together after a rebuild
- **Section copy**: `src/i18n/locales/zh.ts` and `en.ts`
- **Section order and section breaks**: `Home.vue`
- **Styles**: `src/styles/desktop/home-styles.css`, `home-sections.css`, `src/styles/mobile/home-mobile.css`

### 15.2 Adding a Team Member

Add an object to `contributors` in `src/config/team-members.ts` (fields: `name`, `avatar`, `roleKey` for `home.team.roles.<key>`, `githubHref`, `githubLabel`, `isOwner`, optional `extraLinks` of type `qq` or `email`). For a new role, add the translation in both `zh.ts` and `en.ts`.

### 15.3 Adding a Homepage Section

1. Create `src/components/home/sections/XxxSection.vue`; put shared copy and assets in `src/config/home-content.ts`
2. In `Home.vue` add a loader (`const loadXxx = () => import('@/components/home/sections/XxxSection.vue')`) and an `AsyncSection` with `:loader` and `:on-section-mounted="registerLateSection"`
3. Give the shell a class and a `--lazy-min-h` estimate in `Home.vue`'s style block, slightly below the final height; overestimating leaves a blank gap
4. Mark reveal targets with `data-reveal`; `useHomeReveal` registers them when the section mounts
5. Keep desktop and mobile styles in the shared home CSS files

### 15.4 Legacy Layout Chain

`LayoutCSections.vue` and everything it imports (`FeaturesSection`, `ServersSection`, `TeamArtistic`, `TeamCinema`, `TeamBento`, `src/config/home-layout.ts`) are no longer rendered. `CURRENT_TEAM_STYLE` has no effect. `CtaSection`, `RulesTocSection` and `ConnectFlowSection` are unreferenced too. Either delete the chain or re-wire `Home.vue` to it before changing anything inside.

### 15.5 Adding i18n Keys

1. Add the Chinese text to `src/i18n/locales/zh.ts`
2. Add the English text to `src/i18n/locales/en.ts`
3. Use it through `t('module.key')` in components
4. `SimpleRules.vue` imports the locale objects directly; rules content must be updated in both files
5. The locale trees have 23 top-level modules (see [§7.3.2](#732-language-file-structure)); a new top-level module must be added to both files

### 15.6 GSAP Tuning Points

Adjustable values are marked with `微调点：` comments; see [§7.2.5](#725-tuning-point-comments). Search for `微调点：` to find them all.

### 15.7 Dependency Updates

```bash
pnpm outdated      # list outdated dependencies
pnpm update        # update within the ranges (watch for breaking changes)
pnpm update vue    # update a single package
```

- **GSAP**: check the [GSAP changelog](https://gsap.com/docs/v3/AllPlugins/) for breaking changes, then confirm plugin registration and the `matchMedia` API; run `pnpm type-check` and `pnpm build`
- **unified / remark / rehype**: upgrade as a set and re-verify the sanitize schema afterwards; new default tags may be dropped or newly allowed
- **pnpm**: the workspace file carries `patchedDependencies` and `allowBuilds`; keep the local version aligned with `PNPM_VERSION` in `netlify.toml`

### 15.8 Lenis Configuration

The Lenis configuration is in `src/bootstrap.ts`:

| Parameter         | Current | Effect of increasing                          |
| ----------------- | ------- | ---------------------------------------------- |
| `duration`        | `1.2`   | Slower and smoother; decrease for more direct  |
| `wheelMultiplier` | `1.2`   | Faster wheel scrolling                         |
| `touchMultiplier` | `1.5`   | Faster touch scrolling                         |

### 15.9 Adding a Route

A new route must first be classified as public or authenticated. Public routes that need sitemap/meta entries must be registered in three places:

1. `src/router/index.ts` — the route and its `meta.og`
2. `src/utils/generate-sitemap.ts` — the static route list
3. `src/utils/generate-meta-pages.ts` — `PAGE_META`, if the route needs its own share preview

Authenticated report routes are excluded from the public sitemap. `/community/reports` uses `requiresRoles` and stays outside the `/admin` parent so staff access cannot broaden the entire admin console.

### 15.10 Storage Keys

When a new `localStorage`, `sessionStorage` or cookie key is introduced, add it to [§9](#9-local-storage-and-cookies).

---

## 16. Contributing

### 16.1 Workflow

1. **Fork** the repository to your GitHub account
2. **Clone** the fork and `cd craft.luminolsuki.moe`
3. **Install dependencies**: `pnpm install`
4. **Create a branch**: `git checkout -b feat/your-feature`
5. **Develop**: `pnpm dev`
6. **Verify**: `pnpm type-check && pnpm test:unit -- --run && pnpm build`
7. **Commit** with Conventional Commits: `git commit -m "feat(home): describe the change"`
8. **Push** and open a **Pull Request**

### 16.2 Pull Request Guidelines

- The title follows Conventional Commits
- Describe what changed and why
- Make sure `pnpm type-check`, `pnpm test:unit -- --run` and `pnpm build` pass
- Attach screenshots for UI changes
- Follow the public repository rules in [§11.7](#117-public-repository-rules)

### 16.3 Code Review Standards

- Complete TypeScript types; ESLint and Prettier clean
- Animations include `matchMedia` degradation for touch devices and reduced motion
- Configuration in `src/config/`, reusable logic in `src/composables/`
- Auth and session state only through the stores; no tokens in `localStorage` or `sessionStorage`
- Frontend permission checks never replace backend enforcement

---

## 17. License

The project is released under the [GNU Affero General Public License v3.0](https://www.gnu.org/licenses/agpl-3.0.html). The full license text is in [`LICENSE`](../LICENSE) at the repository root.

---

## 18. Acknowledgments

- [Vue.js](https://vuejs.org/) · [Vite](https://vite.dev/) · [TypeScript](https://www.typescriptlang.org/) · [Vue Router](https://router.vuejs.org/) · [Pinia](https://pinia.vuejs.org/) · [vue-i18n](https://vue-i18n.intlify.dev/)
- [GSAP](https://gsap.com/) — web animation platform
- [Lenis](https://lenis.darkroom.engineering/) — smooth scrolling
- [Three.js](https://threejs.org/) · [OGL](https://github.com/oframe/ogl) — WebGL rendering
- [Better Auth](https://www.better-auth.com/) — authentication framework
- [unified / remark / rehype](https://unifiedjs.com/) — Markdown rendering pipeline
- [KaTeX](https://katex.org/) · [highlight.js](https://highlightjs.org/) · [Umami](https://umami.is/) · [mc-heads.net](https://mc-heads.net/)
- [LuminolMC](https://github.com/LuminolMC) — the affiliated Minecraft server

---

## 19. Contact

- **Repository**: [craft.luminolsuki.moe](https://github.com/LuminolCraft/craft.luminolsuki.moe)
- **Team**: [LuminolCraft on GitHub](https://github.com/LuminolCraft)
- **Website**: [luminolcraft.com](https://luminolcraft.com)
- **QQ group**: `993953379` — join through the [Support page](https://luminolcraft.com/Support)
- **Owner**: MrHua269 — [GitHub](https://github.com/MrHua269)

---

<div align="center">

**LuminolCraft** · Built with Vue 3 + GSAP · AGPL-3.0

</div>
