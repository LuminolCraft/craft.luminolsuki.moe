/**
 * 首屏静态壳的样式（关键 CSS，构建期注入 index.html 的 <style> 内）。
 *
 * 只保留布局 / 字号 / 间距 / 颜色 / 断点，不写 hover 细节；
 * 首选颜色与字形参数直接对齐 HeroDark / HeroLight / Navbar 的真实实现，
 * 保证"壳 → 应用接管"时视觉连续、无布局偏移。
 */
export const SHELL_CSS = `
#shell{position:absolute;top:0;left:0;right:0;z-index:0;font-family:'MiSans VF','MiSans',-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Hiragino Sans GB','Microsoft YaHei','Helvetica Neue',Helvetica,Arial,sans-serif;line-height:1.5;-webkit-font-smoothing:antialiased}
#shell .sh-nav{position:absolute;top:0;left:0;right:0;height:64px;padding:0 2rem;box-sizing:border-box;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:16px;background:rgba(0,0,0,.9);-webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5)}
html[data-theme='light'] #shell .sh-nav{background:rgba(0,0,0,.7)}
#shell .sh-brand{display:flex;align-items:center;gap:10px;white-space:nowrap;font-size:1.05rem;color:#fff;text-decoration:none}
#shell .sh-logo{width:36px;height:36px;border-radius:8px;background:linear-gradient(135deg,#818cf8 0%,#a78bfa 60%,#6d4fd0 100%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}
#shell .sh-brand b{font-weight:600;letter-spacing:.01em}
#shell .sh-brand b i{font-style:normal;color:#818cf8}
#shell .sh-links{display:flex;align-items:center;gap:28px;font-size:1.1em}
#shell .sh-links a,#shell .sh-login{color:#fff;text-decoration:none}
#shell .sh-login{justify-self:end;padding:8px 18px;border-radius:8px;background:#a78bfa;font-size:1rem;line-height:1}
#shell .sh-burger{display:none;width:22px}
#shell .sh-burger span{display:block;height:2px;margin:4px 0;border-radius:1px;background:#fff}
#shell .sh-hero{min-height:100vh;display:flex;flex-direction:column;background:#08070d;color:#f4f1ff;box-sizing:border-box;overflow:hidden}
@supports (min-height:100svh){#shell .sh-hero{min-height:100svh}}
#shell .sh-hero__inner{flex:1;width:min(1600px,100% - 96px);margin:0 auto;display:grid;grid-template-columns:minmax(0,512px) minmax(0,1fr);gap:clamp(56px,5vw,96px);align-items:center;padding-top:64px;box-sizing:border-box}
#shell .sh-copy--light{display:none}
html[data-theme='light'] #shell .sh-copy--dark{display:none}
html[data-theme='light'] #shell .sh-copy--light{display:block}
#shell .sh-kicker{display:inline-flex;align-items:center;gap:8px;margin:0 0 18px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#8f88ab}
#shell .sh-kicker i{width:6px;height:6px;border-radius:50%;background:#a78bfa;box-shadow:0 0 8px rgba(167,139,250,.8)}
#shell .sh-title{margin:0;font-size:clamp(2rem,4.3vw,4.1rem);font-weight:480;line-height:1.12;letter-spacing:-.035em;color:#f4f1ff}
#shell .sh-title span{display:block}
#shell .sh-lead{margin:24px 0 0;max-width:460px;font-size:14.5px;line-height:1.75;color:#8f88ab}
#shell .sh-acts{display:flex;flex-wrap:wrap;gap:12px;margin-top:32px}
#shell .sh-cta{display:inline-flex;align-items:center;height:44px;padding:0 20px;border-radius:8px;background:#6d4fd0;color:#f7f4ff;font-size:14px;text-decoration:none}
#shell .sh-cta--ghost{background:transparent;color:#cfc7ea;box-shadow:inset 0 0 0 1px rgba(207,199,234,.35)}
html[data-theme='light'] #shell .sh-hero{background:#f7f5fb;color:#191423}
html[data-theme='light'] #shell .sh-hero__inner{align-items:start;padding-top:118px}
html[data-theme='light'] #shell .sh-kicker{color:#6f6890}
html[data-theme='light'] #shell .sh-kicker i{background:#6d4fd0;box-shadow:0 0 8px rgba(109,79,208,.55)}
html[data-theme='light'] #shell .sh-title{font-size:clamp(2.3rem,5vw,5.2rem);font-weight:340;color:#191423}
html[data-theme='light'] #shell .sh-lead{margin-top:26px;max-width:420px;color:#5d5770}
html[data-theme='light'] #shell .sh-cta{background:#191423;color:#fafafa}
html[data-theme='light'] #shell .sh-cta--ghost{background:transparent;color:#191423;box-shadow:inset 0 0 0 1px rgba(25,20,35,.3)}
#shell .sh-status{padding:64px 0;background:#010102;border-top:1px solid rgba(255,255,255,.08);border-bottom:1px solid rgba(255,255,255,.08)}
html[data-theme='light'] #shell .sh-status{background:#fafafa;border-color:rgba(0,0,0,.08)}
#shell .sh-status__grid{width:min(1200px,100% - 64px);margin:0 auto;display:grid;grid-template-columns:repeat(4,1fr);gap:24px}
#shell .sh-cell{padding:8px 4px}
#shell .sh-num{display:flex;align-items:center;gap:10px;min-height:48px;font-size:40px;font-weight:600;line-height:1.1;letter-spacing:-1px;font-variant-numeric:tabular-nums;color:#ece9f8}
html[data-theme='light'] #shell .sh-num{color:#191423}
#shell .sh-dot{width:10px;height:10px;border-radius:50%;background:#38d6a8;box-shadow:0 0 0 4px rgba(56,214,168,.16)}
#shell .sh-label{font-size:13px;color:#8f88ab}
html[data-theme='light'] #shell .sh-label{color:#5d5770}
@media (max-width:896px){
#shell .sh-nav{grid-template-columns:auto auto 1fr;padding:0 1.25rem}
#shell .sh-links{display:none}
#shell .sh-burger{display:block}
#shell .sh-brand{font-size:.95rem}
#shell .sh-logo{width:32px;height:32px}
#shell .sh-hero__inner{width:calc(100% - 40px);grid-template-columns:1fr;padding-top:88px}
html[data-theme='light'] #shell .sh-hero__inner{padding-top:96px}
#shell .sh-status{padding:48px 0}
#shell .sh-status__grid{grid-template-columns:repeat(2,1fr);gap:32px;width:calc(100% - 40px)}
#shell .sh-num{font-size:32px}
}
@media (max-width:400px){
#shell .sh-login{padding:6px 12px;font-size:.9rem}
}
`
