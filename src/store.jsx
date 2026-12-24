import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from './api.js'
import { Logo } from './ui.jsx'

const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

function usePersisted(key, initial) {
  const [v, set] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) ?? initial } catch { return initial }
  })
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)) } catch { /* armazenamento indisponível */ } }, [key, v])
  return [v, set]
}

export function StoreProvider({ children }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [cart, setCart] = usePersisted('cr_cart', {})
  const [wish, setWish] = usePersisted('cr_wish', [])
  const [drawer, setDrawer] = useState(false)

  const reload = useCallback(() => api('GET', '/store').then((d) => { setData(d); setError('') }).catch((e) => setError(e.message)), [])
  useEffect(() => { reload() }, [reload])

  const value = useMemo(() => {
    if (!data) return null
    const byId = new Map(data.products.map((p) => [p.id, p]))
    // Um vinho que foi desativado ou esgotou entretanto sai do carrinho.
    const lines = Object.entries(cart).flatMap(([id, qty]) => {
      const p = byId.get(Number(id))
      return p && p.status !== 'sold_out' && p.price_cents ? [{ p, qty: Math.min(qty, p.max_qty ?? 999) }] : []
    })
    const subtotal = lines.reduce((t, l) => t + l.p.price_cents * l.qty, 0)
    const { shipping_cents, free_shipping_from_cents } = data.settings
    const shipping = !lines.length || subtotal >= free_shipping_from_cents ? 0 : shipping_cents
    return {
      ...data, categories: data.categories.filter((c) => data.products.some((p) => p.category_id === c.id)), lines, subtotal, shipping, total: subtotal + shipping,
      count: lines.reduce((t, l) => t + l.qty, 0),
      wish: wish.filter((id) => byId.has(id)),
      drawer, setDrawer, reload,
      add: (p, qty = 1) => { setCart((c) => ({ ...c, [p.id]: Math.min((c[p.id] || 0) + qty, p.max_qty ?? 999) })) },
      setQty: (id, qty) => setCart((c) => { const n = { ...c }; if (qty > 0) n[id] = qty; else delete n[id]; return n }),
      clear: () => setCart({}),
      toggleWish: (id) => setWish((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id])),
    }
  }, [data, cart, wish, drawer, reload, setCart, setWish])

  if (error && !data) return <div className="center-msg"><p>{error}</p><button className="btn" onClick={reload}>Tentar novamente</button></div>
  if (!value) return <div className="load" aria-busy="true"><Logo /></div>
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
