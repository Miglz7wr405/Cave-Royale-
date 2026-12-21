export async function api(method, url, body) {
  if (import.meta.env.MODE === 'preview') return (await import('./demo.js')).demo(method, url, body)
  const raw = body instanceof Blob
  const res = await fetch('/api' + url, {
    method,
    headers: body && !raw ? { 'content-type': 'application/json' } : undefined,
    body: raw ? body : body && JSON.stringify(body),
  }).catch(() => { throw new Error('Sem ligação ao servidor.') })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || 'Ocorreu um erro.'), { status: res.status })
  return data
}
const fmt = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' })
export const eur = (c) => fmt.format(c / 100)
export const SECTIONS = { featured: 'Vinhos em destaque', trending: 'Mais procurados', staff: 'Escolhas da casa', gift: 'Ideias para oferecer', top: 'Os mais apreciados' }
export const STATUS = { in_stock: 'Em stock', sold_out: 'Esgotado', on_order: 'Por encomenda' }
export const DEFAULT_INTRO = '/media/intro.mp4'
