import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { catalogPage, headTags, pageInfo } from '../../domain/seo'

const origin = document.querySelector('meta[name="site-origin"]')?.content || window.location.origin
const managed =
  'title, link[rel="canonical"], meta[name="description"], meta[name="robots"], meta[property^="og:"], meta[name^="twitter:"], script[type="application/ld+json"]'

export function useSeo(item, loading) {
  const { pathname, search } = useLocation()
  useEffect(() => {
    const path = pathname.replace(/\/+$/, '') || '/'
    const dynamic = /^\/(catalog|blog)\/[^/]+$/.test(path)
    if ((dynamic || path === '/catalog') && item === undefined) return
    const page = path === '/catalog' ? catalogPage(new URLSearchParams(search)) : 1
    const info = item === false ? null : pageInfo(path, page, item)
    // Preserve valid server tags during a fetch or a temporary API failure.
    if (loading && document.querySelector('link[rel="canonical"]')?.href === origin + (info?.path ?? path)) return
    document.head.querySelectorAll(managed).forEach((node) => node.remove())
    if (!info) document.title = 'ReBi'
    if (loading) return
    for (const [name, attrs, text] of headTags(origin, info)) {
      const tag = document.createElement(name)
      for (const [key, value] of Object.entries(attrs)) tag.setAttribute(key, value)
      if (text !== undefined) tag.textContent = text
      document.head.append(tag)
    }
  }, [pathname, search, item, loading])
}

export function RouteSeo() {
  useSeo()
  return null
}
