import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useStore } from '../store.jsx'
import { SECTIONS, STATUS } from '../api.js'
import { Card, Title } from '../ui.jsx'

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
// Os preços sob consulta (0) ficam sempre no fim.
const ask = (a, b) => !a.price_cents - !b.price_cents
const SORT = {
  '': ['Relevância', null],
  'preco-asc': ['Preço: do mais baixo', (a, b) => ask(a, b) || a.price_cents - b.price_cents],
  'preco-desc': ['Preço: do mais alto', (a, b) => ask(a, b) || b.price_cents - a.price_cents],
  nome: ['Nome (A–Z)', (a, b) => a.name.localeCompare(b.name, 'pt')],
}
export default function Shop() {
  const { products, categories } = useStore()
  const [sp, set] = useSearchParams()
  const [n, setN] = useState(40)
  useEffect(() => setN(40), [sp])
  const get = (k) => sp.get(k) || ''
  const put = (k, v) => { const x = new URLSearchParams(sp); if (v) x.set(k, v); else x.delete(k); set(x, { replace: true }) }
  const cat = categories.find((c) => c.slug === get('categoria')), words = norm(get('q')).split(/\s+/).filter(Boolean)
  const sec = SECTIONS[get('seccao')] && get('seccao')
  let list = products.filter((p) => (!sec || p[sec]) && (!cat || p.category_id === cat.id) && (!get('estado') || p.status === get('estado'))
    && words.every((w) => norm(`${p.name} ${p.producer} ${p.region} ${p.year} ${p.category}`).includes(w)))
  const sort = SORT[get('ordem')]?.[1]
  if (sort) list = [...list].sort(sort)
  return (
    <div className="wrap page shop">
      <Title as="h1" a={get('q') ? 'Resultados para' : ''} b={get('q') ? `“${get('q')}”` : sec ? SECTIONS[sec] : cat ? cat.name : 'Todas as garrafas'} />
      <div className="filters">
        <div className="chips"><button aria-pressed={!cat && !sec} onClick={() => set({})}>Todos</button>{categories.map((c) => <button key={c.id} aria-pressed={cat?.id === c.id} onClick={() => put('categoria', c.slug)}>{c.name}</button>)}</div>
        <label>Disponibilidade<select value={get('estado')} onChange={(e) => put('estado', e.target.value)}><option value="">Todas</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>Ordenar<select value={get('ordem')} onChange={(e) => put('ordem', e.target.value)}>{Object.entries(SORT).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></label>
      </div>
      <p className="muted" role="status">{list.length} {list.length === 1 ? 'garrafa' : 'garrafas'}</p>
      {list.length > 0 ? <div className="cards" key={sp.toString()}>{list.slice(0, n).map((p) => <Card key={p.id} p={p} />)}</div>
        : <p className="empty">Nenhum vinho corresponde à pesquisa. <button className="link" onClick={() => set({})}>Limpar filtros</button></p>}
      {list.length > n && <p className="center"><button className="btn line" onClick={() => setN(n + 40)}>Mostrar mais garrafas</button></p>}
    </div>
  )
}
