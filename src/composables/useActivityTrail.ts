import { ref } from 'vue'

/**
 * 本地「最近动作」记录：只写 localStorage，不上报服务端。
 *
 * 用途是回站时的「继续上次」——用户自己做过的事（读了哪篇公告、发布了什么、
 * 封了谁）比「上次看了哪条新闻」更值得被接着做。数据只存在本机，换设备就没了，
 * 也不涉及任何账号隐私。
 *
 * 同一目标只保留最新一条：同一篇新闻反复读、同一个公告反复编辑，不该把列表刷满。
 */
export type ActivityKind = 'news' | 'announce' | 'ban' | 'account' | 'admin'

export interface ActivityEntry {
  id: string
  kind: ActivityKind
  /** 已经本地化好的短句，例如「发布了公告《维护通知》」 */
  title: string
  /** 次要信息：数量、对象、时间之类 */
  meta?: string
  /** 站内路径，点击后可回到该处 */
  to?: string
  at: number
}

const STORAGE_KEY = 'luminol.activity.v1'
const MAX_ENTRIES = 12

const activities = ref<ActivityEntry[]>([])
let loaded = false

function readStored(): ActivityEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is ActivityEntry => {
      if (!item || typeof item !== 'object') return false
      const e = item as Partial<ActivityEntry>
      return typeof e.id === 'string' && typeof e.title === 'string' && typeof e.at === 'number'
    })
  } catch {
    return []
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(activities.value))
  } catch {
    /* 隐私模式 / 配额满：放弃记录，不影响页面 */
  }
}

function ensureLoaded() {
  if (loaded) return
  loaded = true
  activities.value = readStored()
}

export function useActivityTrail() {
  ensureLoaded()

  /** 记一条动作；同 to 的旧记录会被顶掉 */
  function record(entry: Omit<ActivityEntry, 'id' | 'at'> & { at?: number }) {
    const item: ActivityEntry = {
      ...entry,
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      at: entry.at ?? Date.now(),
    }
    const rest = entry.to ? activities.value.filter((a) => a.to !== entry.to) : activities.value
    activities.value = [item, ...rest].slice(0, MAX_ENTRIES)
    persist()
  }

  function remove(id: string) {
    activities.value = activities.value.filter((a) => a.id !== id)
    persist()
  }

  function clear() {
    activities.value = []
    persist()
  }

  return { activities, record, remove, clear }
}

/* ---------- 上次到访时间：用来判断「离开多久算回来」 ---------- */

const VISIT_KEY = 'luminol.lastVisit.v1'

export function readLastVisit(): number | null {
  try {
    const raw = localStorage.getItem(VISIT_KEY)
    const ts = raw ? Number(raw) : NaN
    return Number.isFinite(ts) && ts > 0 ? ts : null
  } catch {
    return null
  }
}

export function markVisit(ts = Date.now()) {
  try {
    localStorage.setItem(VISIT_KEY, String(ts))
  } catch {
    /* 忽略 */
  }
}
