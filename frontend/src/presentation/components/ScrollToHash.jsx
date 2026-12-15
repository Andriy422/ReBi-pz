import { useLayoutEffect } from 'react'
import { useLocation } from 'react-router-dom'

export default function ScrollToHash() {
  const { pathname, hash, key } = useLocation()
  const scrollKey = pathname === '/catalog' ? pathname : key

  useLayoutEffect(() => {
    const id = hash.slice(1)
    const home = document.getElementById('top')
    if (pathname === '/' && home && (id === 'map' || id === 'contacts')) {
      // Карта й список локацій завантажуються окремо та змінюють висоту сторінки.
      const align = () => {
        document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' })
      }
      align()
      const observer = new ResizeObserver(align)
      observer.observe(home)

      // Не повертати користувача до секції після ручного прокручування.
      const events = ['wheel', 'touchstart', 'pointerdown', 'keydown']
      const stop = () => {
        observer.disconnect()
        events.forEach((event) => window.removeEventListener(event, stop))
      }
      events.forEach((event) => window.addEventListener(event, stop, { passive: true }))
      return stop
    }

    const target = id && document.getElementById(id)
    if (target) target.scrollIntoView({ block: 'start', behavior: 'auto' })
    else window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, hash, scrollKey])

  return null
}
