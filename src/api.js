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
export const price = (p) => (p.price_cents ? eur(p.price_cents) : 'Preço sob consulta')
export const SECTIONS = { featured: 'A coleção', staff: 'Escolhas da casa', gift: 'Para oferecer' }
export const STATUS = { in_stock: 'Em stock', sold_out: 'Esgotado', on_order: 'Por encomenda' }
// Na pré-visualização o site não está na raiz do domínio, e um url() relativo dentro de uma variável CSS conta a partir da folha de estilos.
export const asset = (p) => (import.meta.env.MODE === 'preview' ? new URL(p.replace(/^\//, ''), document.baseURI).href : p)
export const DEFAULT_INTRO = '/media/entrada.mp4'
