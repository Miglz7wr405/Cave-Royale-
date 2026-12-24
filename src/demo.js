// Pré-visualização sem servidor (vite build --mode preview): os dados vivem só na memória da página.
let ready, db
const files = async () => {
  const s = await (await fetch('./store.json')).json()
  const packs = await Promise.all(Array.from({ length: s.packs }, (_, i) => fetch(`./fotos-${i}.json`).then((r) => r.json())))
  const img = new Map(packs.flat().map(({ f, d }) => [f, URL.createObjectURL(new Blob([Uint8Array.from(atob(d), (c) => c.charCodeAt(0))], { type: 'image/webp' }))]))
  s.products.forEach((p) => { p.image = img.get(p.image) || p.image })
  s.posts.forEach((p, i) => Object.assign(p, { id: 3 - i, active: 1, created_at: '2026-12-21 10:00:00' }))
  db = { ...s, orders: [], messages: [], subscribers: [] }
}
const fail = (m, status = 400) => { throw Object.assign(new Error(m), { status }) }

export async function demo(method, url, b = {}) {
  await (ready ||= files())
  const [, area, sub, id] = url.split('/')
  const cat = (p) => ({ ...p, category: db.categories.find((c) => c.id === p.category_id)?.name })
  const key = `${method} ${area}${area === 'admin' ? `/${sub}` : ''}`
  const find = (l) => l.find((x) => x.id === Number(id)) || fail('Não encontrado.', 404)
  switch (key) {
    case 'GET store': return { ...db, products: db.products.filter((p) => p.active).map((p) => ({ ...cat(p), max_qty: p.status === 'in_stock' ? p.stock_qty : null })) }
    case 'GET products': return cat(db.products.find((p) => p.slug === sub) || fail('Vinho não encontrado.', 404))
    case 'POST orders': {
      const items = b.items.map(({ id: i, qty }) => { const p = db.products.find((x) => x.id === i); return { id: i, name: p.name, price_cents: p.price_cents, qty, on_order: p.status === 'on_order' } })
      const subtotal_cents = items.reduce((t, i) => t + i.price_cents * i.qty, 0)
      const shipping_cents = subtotal_cents >= db.settings.free_shipping_from_cents ? 0 : db.settings.shipping_cents
      const o = { ...b, id: db.orders.length + 1, code: `DEMO-${db.orders.length + 1}`, items, subtotal_cents, shipping_cents, total_cents: subtotal_cents + shipping_cents, status: 'nova', created_at: new Date().toISOString().slice(0, 19).replace('T', ' ') }
      db.orders.unshift(o)
      return o
    }
    case 'GET posts': return db.posts.filter((p) => p.active)
    case 'GET admin/posts': return [...db.posts]
    case 'POST admin/posts': { const p = { active: 1, ...b, id: Date.now(), slug: `artigo-${Date.now()}`, created_at: new Date().toISOString().slice(0, 19).replace('T', ' ') }; db.posts.unshift(p); return p }
    case 'PATCH admin/posts': return { ...Object.assign(find(db.posts), b) }
    case 'DELETE admin/posts': db.posts = db.posts.filter((p) => p.id !== Number(id)); return {}
    case 'POST messages': db.messages.unshift({ ...b, id: Date.now(), created_at: new Date().toISOString().slice(0, 19) }); return {}
    case 'POST subscribe': db.subscribers.push(b); return {}
    case 'GET admin/me': return { admin: true }
    case 'GET admin/products': return db.products.map(cat)
    case 'POST admin/products': { const p = { status: 'in_stock', active: 1, ...b, id: Date.now(), slug: `novo-${Date.now()}` }; db.products.push(p); return cat(p) }
    case 'PATCH admin/products': return cat(Object.assign(find(db.products), b))
    case 'DELETE admin/products': db.products = db.products.filter((p) => p.id !== Number(id)); return {}
    case 'GET admin/orders': return [...db.orders]
    case 'PATCH admin/orders': Object.assign(find(db.orders), b); return {}
    case 'GET admin/messages': return { messages: db.messages, subscribers: db.subscribers }
    case 'PUT admin/settings': return Object.assign(db.settings, b)
    case 'POST admin/upload': return { url: URL.createObjectURL(b), kind: b.type.split('/')[0] }
    default: return {}
  }
}
