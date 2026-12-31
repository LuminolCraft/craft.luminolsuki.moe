<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/images/9ae17d2b-8fb3-4f05-8a75-48c40de55bd0.webp">
  <source media="(prefers-color-scheme: light)" srcset="public/images/3cda066bccaefea3eb268d4ca10f018a.webp">
  <img src="public/images/3cda066bccaefea3eb268d4ca10f018a.webp" alt="阴云之下的双子网格塔与红色穹顶">
</picture>

# LuminolCraft

**LuminolCraft Minecraft 服务器官方网站**

[官网](https://luminolcraft.com) · [新闻](https://luminolcraft.com/news) · [支持](https://luminolcraft.com/Support) · [开发手册](docs/DEVELOPMENT.zh-CN.md) · [Issues](https://github.com/LuminolCraft/craft.luminolsuki.moe/issues)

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

LuminolCraft 是 LuminolMC 附属 Minecraft 服务器的玩家站点：展示服务器实时状态、发布新闻，并承载完整的账号体系——登录、Minecraft 绑定、用户中心、通知、社区助手与管理后台。前端是 Vue 3 单页应用，带 GSAP 动效，支持中英双语与亮暗双主题。

## 功能

<table>
  <tr>
    <td width="33%">
      <strong>服务器实时状态</strong><br>
      Hero 下方的在线人数与在线/离线状态，每 30 秒向 mcstatus.io 轮询一次。
    </td>
    <td width="33%">
      <strong>新闻</strong><br>
      列表、文章、归档三页，服务端分页，支持分类、标签与搜索筛选，KaTeX 公式与代码高亮。
    </td>
    <td width="33%">
      <strong>账号</strong><br>
      邮箱、GitHub 与 QQ 登录，双令牌静默续期、邮箱验证、密码重置、会话与设备管理、玩家登录密码重置、登录方式关联与账号注销。
    </td>
  </tr>
  <tr>
    <td width="33%">
      <strong>社区举报</strong><br>
      玩家提交举报与证据，staff 查看队列并投票，admin/owner 处置；实时队列与详情 SSE，无需手动刷新。
    </td>
    <td width="33%">
      <strong>工单中心</strong><br>
      四类服务组队列与认领、管理员指派与统计、公开回复/内部备注、状态流转、14 天确认与重开、静态图片附件、SSE 实时同步与小铃铛提醒。
    </td>
    <td width="33%">
      <strong>实时通知</strong><br>
      站内通知、新闻公告与工单提醒统一在铃铛与通知中心呈现，SSE 推送信号后按 REST 对账，跨标签页同步。
    </td>
  </tr>
  <tr>
    <td width="33%">
      <strong>Minecraft 绑定</strong><br>
      在服务器大厅输入 <code>/v &lt;票据&gt;</code> 绑定 Java 版账号；最早绑定的账号就是主号。
    </td>
    <td width="33%">
      <strong>通知</strong><br>
      导航栏铃铛与通知中心，SSE 实时推送，跨标签页同步。
    </td>
    <td width="33%">
      <strong>Luminol 助手</strong><br>
      回答服务器问题的社区助手，整页对话与全站悬浮弹窗两种形态。
    </td>
  </tr>
  <tr>
    <td width="33%">
      <strong>管理后台</strong><br>
      用户与角色、带证据的封禁（证据在浏览器内压缩）、公告发布、可筛选的审计日志。
    </td>
    <td width="33%">
      <strong>动效</strong><br>
      GSAP 滚动揭示、文本拆分、Flip 灯箱与 Lenis 惯性滚动；触屏设备与「减少动态效果」有降级。
    </td>
    <td width="33%">
      <strong>双语双主题</strong><br>
      中英双语，亮暗主题带像素化切换动画，按路由的 Open Graph 标签与自动生成的 sitemap。
    </td>
  </tr>
</table>

## 截图

<table>
  <tr>
    <td><a href="public/images/Image_669226165759604.webp"><img src="public/images/Image_669226165759604.webp" alt="日落时分灯火通明的服务器城镇俯瞰"></a></td>
    <td><a href="public/images/Image_669027140045097.webp"><img src="public/images/Image_669027140045097.webp" alt="樱花林间的小木屋，日落时分"></a></td>
  </tr>
  <tr>
    <td><a href="public/images/Image_669192564244096.webp"><img src="public/images/Image_669192564244096.webp" alt="白色大厅内部：玻璃幕墙、海晶灯与暗水面上的小船"></a></td>
    <td><a href="public/images/Image_669203224465863.webp"><img src="public/images/Image_669203224465863.webp" alt="雨后的木屋与灯笼"></a></td>
  </tr>
  <tr>
    <td><a href="public/images/Image_669214276923463.webp"><img src="public/images/Image_669214276923463.webp" alt="竹林掩映下的石桥"></a></td>
    <td><a href="public/images/Image_669276986426772.webp"><img src="public/images/Image_669276986426772.webp" alt="晨雾中的丛林树冠与神殿遗迹"></a></td>
  </tr>
</table>

<details>
<summary>更多截图</summary>

<table>
  <tr>
    <td><a href="public/images/Image_669218057352159.webp"><img src="public/images/Image_669218057352159.webp" alt="晨雾中的城镇俯瞰"></a></td>
    <td><a href="public/images/Image_669202127295447.webp"><img src="public/images/Image_669202127295447.webp" alt="橙色木门的石砌大厅与庭院餐桌"></a></td>
  </tr>
  <tr>
    <td><a href="public/images/Image_669234245588716.webp"><img src="public/images/Image_669234245588716.webp" alt="玩家远眺花田与青山"></a></td>
    <td><a href="public/images/9ae17d2b-8fb3-4f05-8a75-48c40de55bd0.webp"><img src="public/images/9ae17d2b-8fb3-4f05-8a75-48c40de55bd0.webp" alt="夜色中雪岛上方的 Luminol 发光字牌"></a></td>
  </tr>
</table>

</details>

## 技术栈

| 层面       | 选型                                                                |
| ---------- | ------------------------------------------------------------------- |
| 框架       | Vue 3.5 · Vue Router 4 · Pinia 3 · vue-i18n 11                      |
| 动效与图形 | GSAP 3.15 · Lenis · Three.js · OGL · motion-v                       |
| 内容       | unified · remark · rehype · KaTeX · highlight.js                   |
| 认证与 API | Better Auth（HttpOnly cookie 会话）· 双令牌静默续期 · axios        |
| UI         | reka-ui · v-calendar · Hugeicons · 源自 Vue Bits 的组件             |
| 工具链     | Vite 7.3 · TypeScript 5.9 · Vitest 4 · ESLint 9 · Prettier 3 · pnpm 12.31.0 |
| 托管       | Netlify：静态构建，同源 `/api/*` 反代                               |

## 快速开始

需要 Node.js `^22.22.2 || ^24.15.0 || >=26.0.0` 与 pnpm 12.31.0 及以上。

```bash
git clone https://github.com/LuminolCraft/craft.luminolsuki.moe.git
cd craft.luminolsuki.moe
pnpm install
pnpm dev        # http://127.0.0.1:51640
```

| 命令                      | 作用                                                        |
| ------------------------- | ----------------------------------------------------------- |
| `pnpm dev`                | 启动开发服务器，`127.0.0.1:51640`                           |
| `pnpm build`              | 类型检查、构建应用与首屏壳、生成 sitemap 与 meta 页         |
| `pnpm test:unit -- --run` | 单次运行全部 Vitest 测试（测试清单见开发手册） |
| `pnpm lint`               | ESLint 检查并自动修复                                       |
| `pnpm type-check`         | `vue-tsc`                                                   |

## 目录

```text
src/
├── components/    UI：首页区块、新闻、管理端、用户中心、通用组件
├── views/         页面：首页、新闻、settings/*、admin/*
├── stores/        Pinia store：auth、authorization、nexus、notifications、toast
├── composables/   共享逻辑：动效、服务器状态、新闻、UI 微交互
├── config/        首页内容、团队数据、UI 微交互、上传设置
├── gsap/          GSAP 插件注册、默认值、缓动
├── i18n/          zh / en 语言包
├── styles/        桌面与移动端 CSS
├── router/        路由与守卫
├── shell/         构建期首屏静态壳
└── lib/ utils/ types/
docs/              开发手册（简体中文、English）
```

## 文档

开发手册覆盖架构、每个核心模块、API 约定、配置、测试与部署。

- [开发手册（简体中文）](docs/DEVELOPMENT.zh-CN.md)
- [Development manual (English)](docs/DEVELOPMENT.md)

## 贡献

欢迎提 Issue 与 PR。开发工作流、PR 指南与代码审查标准见手册：[贡献指南](docs/DEVELOPMENT.zh-CN.md#16-贡献指南)。

## 许可证与联系方式

基于 [AGPL-3.0 许可证](LICENSE) 发布。问题、缺陷报告与想法欢迎提 [Issues](https://github.com/LuminolCraft/craft.luminolsuki.moe/issues)，或加 QQ 群 `993953379`。

<div align="center">
<sub>为 LuminolCraft 社区而建。</sub>
</div>
