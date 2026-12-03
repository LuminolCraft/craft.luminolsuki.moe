import { isLegacyHost, mountLegacyNotice } from './legacy-notice'

/**
 * 应用入口。
 *
 * 旧域名（craft.luminolsuki.moe）已停用：与 luminolcraft.com 共用同一份
 * Netlify 构建产物，托管层无法按域名分流，故在此判断 hostname——旧域只渲染
 * 换站通知页，**不加载业务代码**（bootstrap 走动态 import，旧域连 SPA 的
 * 1.2 MB chunk 都不会下载）。详见 legacy-notice.ts。
 */
if (isLegacyHost()) {
  mountLegacyNotice()
} else {
  // bootstrap 现在是 async（英文语言包按需加载），失败不能变成未捕获的 rejection
  void import('./bootstrap')
    .then((m) => m.bootstrap())
    .catch((err) => console.error('[bootstrap] 启动失败', err))
}
