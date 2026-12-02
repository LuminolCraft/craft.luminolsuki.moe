/**
 * 公告编辑器的本地草稿。
 *
 * 公告正文经常要写很久，写完切走（或误关标签页）就全丢了。这里在输入停顿时把
 * 标题 / 正文 / 跳转链接存到 localStorage，回站时由 ResumeCard 提示「继续编辑」，
 * 带着 `?draft=1` 回到编辑器即可恢复。发布成功后清掉。
 */
export interface ComposeDraft {
  title: string
  body: string
  link: string
  at: number
}

const DRAFT_KEY = 'luminol.composeDraft.v1'
/** 超过 7 天的草稿不再提示：内容大概率已经过期，留着反而误导 */
const MAX_AGE_MS = 7 * 24 * 3_600_000

export function readComposeDraft(): ComposeDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<ComposeDraft>
    if (typeof parsed.title !== 'string' || typeof parsed.body !== 'string') return null
    if (typeof parsed.at !== 'number' || Date.now() - parsed.at > MAX_AGE_MS) return null
    if (!parsed.title.trim() && !parsed.body.trim()) return null
    return { title: parsed.title, body: parsed.body, link: parsed.link ?? '', at: parsed.at }
  } catch {
    return null
  }
}

/** 写草稿；标题与正文都空时等同于清除 */
export function saveComposeDraft(draft: Omit<ComposeDraft, 'at'>) {
  try {
    if (!draft.title.trim() && !draft.body.trim()) {
      localStorage.removeItem(DRAFT_KEY)
      return
    }
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, at: Date.now() }))
  } catch {
    /* 隐私模式 / 配额满：放弃草稿，不阻塞编辑 */
  }
}

export function clearComposeDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* 忽略 */
  }
}
