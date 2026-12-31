import { describe, expect, it } from 'vitest'
import { renderMarkdown } from './renderer'

function fragment(html: string): HTMLElement {
  const root = document.createElement('div')
  root.innerHTML = html
  return root
}

describe('unified Markdown renderer', () => {
  it('renders inline and block KaTeX through the sanitizer', async () => {
    const inline = fragment((await renderMarkdown('质能方程 $E=mc^2$ 结束')).html)
    const inlineKatex = inline.querySelector('.katex')
    expect(inlineKatex).not.toBeNull()
    expect(inlineKatex?.querySelector('annotation')?.getAttribute('encoding')).toBe('application/x-tex')
    expect(inlineKatex?.querySelector('annotation')?.textContent).toBe('E=mc^2')
    expect(inline.textContent).toContain('结束')

    const block = fragment((await renderMarkdown('$$\n\\int_0^1 x^2 dx = \\frac{1}{3}\n$$')).html)
    expect(block.querySelector('.katex-display .katex')).not.toBeNull()
    expect(block.querySelector('annotation')?.textContent).toContain('\\int_0^1')
  })

  it('degrades an invalid formula without throwing', async () => {
    const root = fragment((await renderMarkdown('坏公式 $\\frac{1}{$ 结束')).html)
    const error = root.querySelector('.katex-error')
    expect(error).not.toBeNull()
    expect(error?.textContent).toBe('\\frac{1}{')
    expect(root.textContent).toContain('坏公式')
    expect(root.textContent).toContain('结束')
  })

  it('removes dangerous HTML and URLs without dropping safe content', async () => {
    const markdown =
      '<script>window.__xss = 1</script>\n\n<img src=x onerror="alert(1)">\n\n[click](javascript:alert(1))\n\n**safe**'
    const root = fragment((await renderMarkdown(markdown)).html)
    expect(root.querySelector('script')).toBeNull()
    expect(root.querySelector('img')).toBeNull()
    expect(root.querySelector('[onerror]')).toBeNull()
    expect(root.querySelector('a')?.hasAttribute('href')).toBe(false)
    expect(root.querySelector('strong')?.textContent).toBe('safe')
  })
})
