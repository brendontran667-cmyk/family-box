import { useEffect, useLayoutEffect, useReducer, useRef } from 'react'
import { api } from './api'
import { catalog, type Catalog } from './booking'
import { imageUrl } from './Media'
import { customLogo, defaultTheme, themeVars } from './theme'

// Never advance the checkout version past a price, schedule or policy change.
function business({ theme, brand, version, ...rest }: Catalog) {
  return JSON.stringify(rest)
}
export function useAppearance(inDialog: boolean) {
  const [, render] = useReducer((n) => n + 1, 0)
  const { theme } = catalog
  const dialog = useRef(inDialog)
  const pending = useRef(false)
  useLayoutEffect(() => {
    const root = document.documentElement
    for (const [key, value] of Object.entries(themeVars(theme))) root.style.setProperty(key, value)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.primary)
    document
      .querySelector('link[rel="icon"]')
      ?.setAttribute(
        'href',
        imageUrl(customLogo(theme.logo)) || import.meta.env.BASE_URL + 'tn-logo.png',
      )
    const src = imageUrl(theme.hero)
    root.classList.remove('custom-cover')
    root.style.removeProperty('--hero-image')
    if (!src) return
    const image = new Image()
    image.onload = () => {
      root.style.setProperty('--hero-image', 'url("' + src + '")')
      root.classList.add('custom-cover')
    }
    image.src = src
    return () => {
      image.onload = null
    }
  }, [theme])
  useLayoutEffect(() => {
    dialog.current = inDialog
    if (!inDialog && pending.current) window.location.reload()
  }, [inDialog])
  useEffect(() => {
    if (window.parent !== window && location.search === '?tnPreview=1') {
      const preview = (event: MessageEvent) => {
        if (
          event.origin !== location.origin ||
          event.source !== window.parent ||
          event.data?.type !== 'tn:preview'
        )
          return
        catalog.theme = { ...defaultTheme, ...event.data.theme }
        catalog.brand = event.data.brand
        render()
      }
      document.getElementById('root')!.inert = true
      window.addEventListener('message', preview)
      window.parent.postMessage('tn:ready', location.origin)
      return () => window.removeEventListener('message', preview)
    }
    let active = true,
      request = 0
    async function update() {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return
      const id = ++request
      try {
        const next = await api<Catalog>('/catalog', null)
        if (
          !active ||
          request !== id ||
          (next.version === catalog.version && !!next.firebase === !!catalog.firebase)
        )
          return
        if (business(next) !== business(catalog)) {
          if (dialog.current) pending.current = true
          else window.location.reload()
          return
        }
        catalog.theme = { ...defaultTheme, ...next.theme }
        catalog.brand = next.brand
        catalog.version = next.version
        render()
      } catch {
        /* Keep the previous settings until back online. */
      }
    }
    const saved = (event: StorageEvent) => {
      if (event.key === 'tn:appearance') void update()
    }
    const timer = setInterval(() => {
      if (!dialog.current) void update()
    }, 30000)
    window.addEventListener('storage', saved)
    window.addEventListener('focus', update)
    window.addEventListener('online', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      active = false
      clearInterval(timer)
      window.removeEventListener('storage', saved)
      window.removeEventListener('focus', update)
      window.removeEventListener('online', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
}
