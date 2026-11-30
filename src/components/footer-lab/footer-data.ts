/**
 * 页脚示例共用数据（实验室临时文件，选定版式后并进 Footer.vue）。
 * 链接与文案都来自现有页脚，不新增杜撰内容。
 */

export interface FootLink {
  label: string
  href: string
  /** 外链：新窗口打开并补箭头 */
  out?: boolean
}

export const COL_LINKS: FootLink[] = [
  { label: '首页', href: '/' },
  { label: '服务器规则', href: '/SimpleRules' },
  { label: '支持我们', href: '/Support' },
  { label: '新闻', href: '/news' },
  { label: '社区助手', href: '/Luminol' },
]

export const COL_RELATED: FootLink[] = [
  { label: 'QQ 群', href: 'https://qm.qq.com/q/39rZKHurJe' },
  { label: 'Minecraft 服务器列表', href: 'https://www.mczfw.cn/' },
  { label: '爱发电', href: 'https://afdian.com/a/Luminol' },
  { label: 'GitHub', href: 'https://github.com/LuminolCraft/' },
].map((l) => ({ ...l, out: true }))

export const COL_PROMO: FootLink[] = [
  { label: 'MineBBS', href: 'https://www.minebbs.com/threads/luminolcraft.35730/' },
  { label: 'mcmod 找服玩', href: 'https://play.mcmod.cn/sv20188263.html' },
  { label: 'McFun', href: 'https://www.mcshuo.com/thread-3298-1-1.html' },
  { label: 'Klpbbs', href: 'https://klpbbs.com/thread-162318-1-1.html' },
].map((l) => ({ ...l, out: true }))

export const CREDITS: FootLink[] = [
  { label: 'MiSans', href: 'https://hyperos.mi.com/font/' },
  { label: 'Netlify', href: 'https://www.netlify.com/' },
  { label: 'MCHeads', href: 'https://mc-heads.net' },
].map((l) => ({ ...l, out: true }))

export const QQ_GROUP = 'https://qm.qq.com/q/39rZKHurJe'
export const SERVER_COMMITS = 'https://github.com/LuminolCraft/craft.luminolsuki.moe/commits/main'

/** 开服日 → 今天的天数，和现有页脚同一算法 */
export const UPTIME_DAYS = Math.floor(
  (Date.now() - new Date('2025-07-23T11:57:00+08:00').getTime()) / 86400000,
)

/** 版本号占位：真实页脚是构建期注入 + /.netlify/functions/version */
export const VERSION = 'a91f3c7'
