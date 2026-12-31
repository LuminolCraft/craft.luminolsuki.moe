import { afterEach, describe, expect, it } from 'vitest'
import { createHead } from '@unhead/vue/client'

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 10))

describe('Unhead client', () => {
  let head: ReturnType<typeof createHead> | null = null

  afterEach(async () => {
    head = null
    await flush()
    document.head.innerHTML = ''
    document.title = ''
  })

  it('writes, patches and removes title and meta entries', async () => {
    head = createHead()
    const entry = head.push({
      title: '依赖升级回归',
      meta: [{ name: 'description', content: 'Unhead 2 客户端写入' }],
    })
    await flush()

    expect(document.title).toBe('依赖升级回归')
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      'Unhead 2 客户端写入',
    )

    entry.patch({
      title: '更新后的标题',
      meta: [{ name: 'description', content: '更新后的内容' }],
    })
    await flush()

    expect(document.title).toBe('更新后的标题')
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1)
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      '更新后的内容',
    )

    entry.dispose()
    await flush()
    expect(document.title).toBe('')
    expect(document.head.querySelector('meta[name="description"]')).toBeNull()
  })
})
