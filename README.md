<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/images/9ae17d2b-8fb3-4f05-8a75-48c40de55bd0.webp">
  <source media="(prefers-color-scheme: light)" srcset="public/images/3cda066bccaefea3eb268d4ca10f018a.webp">
  <img src="public/images/3cda066bccaefea3eb268d4ca10f018a.webp" alt="Twin lattice towers and a red dome under a dramatic cloudy sky">
</picture>

# LuminolCraft

**The official website of the LuminolCraft Minecraft server**

[Website](https://luminolcraft.com) · [News](https://luminolcraft.com/news) · [Support](https://luminolcraft.com/Support) · [Documentation](docs/DEVELOPMENT.md) · [Issues](https://github.com/LuminolCraft/craft.luminolsuki.moe/issues)

![Vue](https://img.shields.io/badge/Vue-3.5-42b883?style=for-the-badge&logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7.2-646cff?style=for-the-badge&logo=vite&logoColor=white)
![GSAP](https://img.shields.io/badge/GSAP-3.15-0ae448?style=for-the-badge&logo=greensock&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522.22.2-5fa04e?style=for-the-badge&logo=nodedotjs&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-12.31.0-F69220?style=for-the-badge&logo=pnpm&logoColor=white)
![License](https://img.shields.io/badge/License-AGPL--3.0-a78bfa?style=for-the-badge)

[English](README.en.md) | [简体中文](README.zh-CN.md)

</div>

---

LuminolCraft is the player-facing site of a LuminolMC-affiliated Minecraft server. It shows live server status, publishes news, and runs a full account system: sign-in, Minecraft binding, a user center, notifications, a community assistant and an admin console. The frontend is a Vue 3 single-page app with GSAP motion, Chinese and English, and light and dark themes.

## What you get

<table>
  <tr>
    <td width="33%">
      <strong>Live server status</strong><br>
      Online players and online/offline state below the hero, polled every 30 seconds from mcstatus.io.
    </td>
    <td width="33%">
      <strong>News</strong><br>
      List, article and archive pages with server-side paging, category, tag and search filters, KaTeX math and syntax highlighting.
    </td>
    <td width="33%">
      <strong>Accounts</strong><br>
      Email, GitHub and QQ sign-in, silent dual-token renewal, email verification, password reset, session and device management, player login password reset, account linking and deletion.
    </td>
  </tr>
  <tr>
    <td width="33%">
      <strong>Community reports</strong><br>
      Players submit reports and evidence; staff review the queue and cast advisory votes; admins and owners resolve cases. Queue and detail views update over SSE without manual refresh.
    </td>
    <td width="33%">
      <strong>Support tickets</strong><br>
      Four service-group queues, claiming, admin assignment and statistics, public replies and internal notes, status flow, 14-day confirmation and reopen, static image attachments, SSE updates and bell notifications.
    </td>
    <td width="33%">
      <strong>Live notifications</strong><br>
      Site notices, news announcements and ticket updates share one bell and notification center; SSE signals trigger REST reconciliation and cross-tab sync.
    </td>
  </tr>
  <tr>
    <td width="33%">
      <strong>Minecraft binding</strong><br>
      Bind a Java Edition account by running <code>/v &lt;ticket&gt;</code> in the server lobby. The earliest bound account is the main one.
    </td>
    <td width="33%">
      <strong>Notifications</strong><br>
      A navbar bell and a notification center, pushed live over server-sent events and synced across tabs.
    </td>
    <td width="33%">
      <strong>Luminol assistant</strong><br>
      A community assistant for server questions, available as a full-page chat and as a popover on every page.
    </td>
  </tr>
  <tr>
    <td width="33%">
      <strong>Admin console</strong><br>
      Users and roles, bans with evidence that is compressed in the browser, announcements, and a filterable audit log.
    </td>
    <td width="33%">
      <strong>Motion</strong><br>
      GSAP scroll reveals, split text, a Flip lightbox and Lenis inertia scrolling. Touch devices and reduced-motion settings get plain fallbacks.
    </td>
    <td width="33%">
      <strong>Two languages, two themes</strong><br>
      Chinese and English, light and dark with a pixelated theme reveal, per-route Open Graph tags and a generated sitemap.
    </td>
  </tr>
</table>

## Screenshots

<table>
  <tr>
    <td><a href="public/images/Image_669226165759604.webp"><img src="public/images/Image_669226165759604.webp" alt="The server town lit by lanterns at sunset, seen from above"></a></td>
    <td><a href="public/images/Image_669027140045097.webp"><img src="public/images/Image_669027140045097.webp" alt="A wooden house among cherry trees at sunset"></a></td>
  </tr>
  <tr>
    <td><a href="public/images/Image_669192564244096.webp"><img src="public/images/Image_669192564244096.webp" alt="Inside the white hall: glass walls, sea lanterns and a boat on dark water"></a></td>
    <td><a href="public/images/Image_669203224465863.webp"><img src="public/images/Image_669203224465863.webp" alt="A wooden house with lanterns after the rain"></a></td>
  </tr>
  <tr>
    <td><a href="public/images/Image_669214276923463.webp"><img src="public/images/Image_669214276923463.webp" alt="A stone bridge over the river, framed by bamboo"></a></td>
    <td><a href="public/images/Image_669276986426772.webp"><img src="public/images/Image_669276986426772.webp" alt="Misty jungle canopy with temple ruins"></a></td>
  </tr>
</table>

<details>
<summary>More screenshots</summary>

<table>
  <tr>
    <td><a href="public/images/Image_669218057352159.webp"><img src="public/images/Image_669218057352159.webp" alt="Aerial view of the town in morning mist"></a></td>
    <td><a href="public/images/Image_669202127295447.webp"><img src="public/images/Image_669202127295447.webp" alt="A stone hall with orange doors and a courtyard table"></a></td>
  </tr>
  <tr>
    <td><a href="public/images/Image_669234245588716.webp"><img src="public/images/Image_669234245588716.webp" alt="A player looking out over a flower field and green hills"></a></td>
    <td><a href="public/images/9ae17d2b-8fb3-4f05-8a75-48c40de55bd0.webp"><img src="public/images/9ae17d2b-8fb3-4f05-8a75-48c40de55bd0.webp" alt="A glowing Luminol sign above a snow-covered island at night"></a></td>
  </tr>
</table>

</details>

## Tech stack

| Layer                  | Choices                                                                    |
| ---------------------- | -------------------------------------------------------------------------- |
| Framework              | Vue 3.5 · Vue Router 4 · Pinia 3 · vue-i18n 11                              |
| Motion and graphics    | GSAP 3.15 · Lenis · Three.js · OGL · motion-v                               |
| Content                | unified · remark · rehype · KaTeX · highlight.js                           |
| Auth and API           | Better Auth (HttpOnly cookie sessions) · silent dual-token renewal · axios |
| UI                     | reka-ui · v-calendar · Hugeicons · Vue Bits-derived components             |
| Tooling                | Vite 7.3 · TypeScript 5.9 · Vitest 4 · ESLint 9 · Prettier 3 · pnpm 12.31.0 |
| Hosting                | Netlify: static build, same-origin `/api/*` proxy                          |

## Quick start

Requires Node.js `^22.22.2 || ^24.15.0 || >=26.0.0` and pnpm 12.31.0 or newer.

```bash
git clone https://github.com/LuminolCraft/craft.luminolsuki.moe.git
cd craft.luminolsuki.moe
pnpm install
pnpm dev        # http://127.0.0.1:51640
```

| Command                   | What it does                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| `pnpm dev`                | Start the dev server on `127.0.0.1:51640`                                                       |
| `pnpm build`              | Type-check, build the app and the first-paint shell, generate the sitemap and the meta pages    |
| `pnpm test:unit -- --run` | Run all Vitest tests once (see the development manual for the current test list)                 |
| `pnpm lint`               | ESLint with auto-fix                                                                            |
| `pnpm type-check`         | `vue-tsc`                                                                                       |

## Layout

```text
src/
├── components/    UI: home sections, news, admin, settings, shared bits
├── views/         pages: home, news, settings/*, admin/*
├── stores/        Pinia stores: auth, authorization, nexus, notifications, toast
├── composables/   shared logic: motion, server status, news, UI effects
├── config/        homepage content, team data, UI effects, upload settings
├── gsap/          GSAP plugin setup, defaults, easings
├── i18n/          zh / en locales
├── styles/        desktop and mobile CSS
├── router/        routes and guards
├── shell/         build-time first-paint shell
└── lib/ utils/ types/
docs/              development manual (English, 简体中文)
```

## Documentation

The development manual covers the architecture, every core module, API conventions, configuration, testing and deployment.

- [Development manual (English)](docs/DEVELOPMENT.md)
- [开发手册（简体中文）](docs/DEVELOPMENT.zh-CN.md)

## Contributing

Issues and pull requests are welcome. The workflow, pull request guidelines and review standards are in the manual: [Contributing](docs/DEVELOPMENT.md#16-contributing).

## License and contact

Released under the [AGPL-3.0 License](LICENSE). Questions, bug reports and ideas are welcome in [Issues](https://github.com/LuminolCraft/craft.luminolsuki.moe/issues) or in the QQ group `993953379`.

<div align="center">
<sub>Built for the LuminolCraft community.</sub>
</div>
