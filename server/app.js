import express from 'express'
import compression from 'compression'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { STATUSES, SECTIONS, ORDER_STATUSES, DEFAULT_SETTINGS, getSettings, uniqueSlug, tx } from './db.js'

const PAYMENTS = ['mbway', 'transferencia', 'entrega']
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const bad = (msg, status = 400) => Object.assign(new Error(msg), { status })
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max)
const cents = (v, label) => {
  const n = Number(v)
  if (!Number.isInteger(n) || n < 0 || n > 100_000_000) throw bad(`${label} inválido.`)
  return n
}

function limiter(max, ms) {
  const hits = new Map()
  return (req, res, next) => {
    const now = Date.now()
    if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k)
    let h = hits.get(req.ip)
    if (!h || h.until < now) hits.set(req.ip, (h = { n: 0, until: now + ms }))
    if (++h.n > max) return res.status(429).json({ error: 'Demasiadas tentativas. Tente novamente daqui a pouco.' })
    next()
  }
}

// Tipos aceites nos envios, reconhecidos pelo conteúdo do ficheiro e não pelo nome.
function sniff(b) {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return ['image', 'jpg']
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ['image', 'png']
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return ['image', 'webp']
  if (b.toString('latin1', 4, 8) === 'ftyp') return ['video', 'mp4']
  if (b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return ['video', 'webm']
  return null
}

export function createApp({ db, dataDir, adminPassword, secret, secure = false }) {
  const app = express()
  app.disable('x-powered-by')
  if (secure) app.set('trust proxy', 1)
  app.use(compression())
  const uploads = path.join(dataDir, 'uploads')
  fs.mkdirSync(uploads, { recursive: true })
  app.use('/uploads', express.static(uploads, { maxAge: '30d', immutable: true }))
  const api = express.Router()
  app.use('/api', api)
  api.use(express.json({ limit: '200kb' }))

  // ---------- sessão ----------
  const sign = (s) => crypto.createHmac('sha256', secret).update(s).digest('base64url')
  const same = (a, b) => {
    const h = (x) => crypto.createHash('sha256').update(String(x)).digest()
    return crypto.timingSafeEqual(h(a), h(b))
  }
  const isAdmin = (req) => {
    const m = /(?:^|;\s*)cr_admin=([^;]+)/.exec(req.headers.cookie || '')
    if (!m) return false
    const [exp, mac] = m[1].split('.')
    return !!mac && same(mac, sign(exp)) && Number(exp) > Date.now()
  }
  const cookie = { httpOnly: true, sameSite: 'strict', secure, path: '/' }
  api.post('/admin/login', limiter(10, 10 * 60_000), (req, res) => {
    if (!same(req.body?.password ?? '', adminPassword)) throw bad('Palavra-passe incorreta.', 401)
    const ms = 12 * 3600_000, exp = String(Date.now() + ms)
    res.cookie('cr_admin', `${exp}.${sign(exp)}`, { ...cookie, maxAge: ms }).json({ ok: true })
  })
  api.post('/admin/logout', (_req, res) => res.clearCookie('cr_admin', cookie).json({ ok: true }))
  api.get('/admin/me', (req, res) => res.json({ admin: isAdmin(req) }))
  const admin = express.Router()
  api.use('/admin', (req, _res, next) => (isAdmin(req) ? next() : next(bad('Sessão expirada. Entre novamente.', 401))), admin)

  // ---------- loja ----------
  const SELECT = `SELECT p.*, c.name AS category, c.slug AS category_slug
    FROM products p LEFT JOIN categories c ON c.id = p.category_id`
  // A quantidade exata em armazém é informação interna.
  const pub = ({ stock_qty, active, created_at, ...p }) => ({ ...p, max_qty: p.status === 'in_stock' ? stock_qty : null })

  api.get('/store', (_req, res) => {
    const products = db.prepare(`${SELECT} WHERE p.active = 1 ORDER BY p.sort, p.id`).all().map(({ description, ...p }) => pub(p))
    const categories = db.prepare('SELECT * FROM categories ORDER BY sort, id').all()
    res.json({ products, categories, settings: getSettings(db) })
  })

  // As descrições vão à parte para a lista da loja continuar leve.
  api.get('/products/:slug', (req, res) => {
    const p = db.prepare(`${SELECT} WHERE p.active = 1 AND p.slug = ?`).get(req.params.slug)
    if (!p) throw bad('Vinho não encontrado.', 404)
    res.json(pub(p))
  })

  api.post('/orders', limiter(20, 10 * 60_000), (req, res) => {
    const b = req.body ?? {}
    const c = {}
    for (const [k, label] of [['name', 'o nome'], ['phone', 'o telefone'], ['address', 'a morada'], ['city', 'a localidade']])
      if (!(c[k] = str(b[k]))) throw bad(`Indique ${label}.`)
    c.email = str(b.email)
    if (!EMAIL.test(c.email)) throw bad('Indique um email válido.')
    c.postal = str(b.postal, 20)
    if (!/^\d{4}-\d{3}$/.test(c.postal)) throw bad('Indique o código postal no formato 0000-000.')
    c.nif = str(b.nif, 9)
    if (c.nif && !/^\d{9}$/.test(c.nif)) throw bad('O NIF deve ter 9 dígitos.')
    if (!PAYMENTS.includes(b.payment)) throw bad('Escolha um método de pagamento.')
    if (b.adult !== true) throw bad('A venda de álcool é proibida a menores de 18 anos.')
    if (!Array.isArray(b.items) || !b.items.length || b.items.length > 100) throw bad('O carrinho está vazio.')
    const wanted = new Map()
    for (const it of b.items) {
      const qty = Number(it?.qty), id = Number(it?.id)
      if (!Number.isInteger(id) || !Number.isInteger(qty) || qty < 1 || qty > 999) throw bad('Quantidade inválida.')
      wanted.set(id, (wanted.get(id) || 0) + qty)
    }
    const order = tx(db, () => {
      const lines = []
      for (const [id, qty] of wanted) {
        const p = db.prepare('SELECT * FROM products WHERE id = ? AND active = 1').get(id)
        if (!p) throw bad('Um dos vinhos do carrinho já não está disponível.', 409)
        if (p.status === 'sold_out') throw bad(`"${p.name}" está esgotado.`, 409)
        const tracked = p.status === 'in_stock' && p.stock_qty !== null
        if (tracked && p.stock_qty < qty) throw bad(`Só temos ${p.stock_qty} unidade(s) de "${p.name}".`, 409)
        if (tracked) db.prepare(`UPDATE products SET stock_qty = stock_qty - ?1,
          status = CASE WHEN stock_qty - ?1 <= 0 THEN 'sold_out' ELSE status END WHERE id = ?2`).run(qty, id)
        lines.push({ p, qty, tracked })
      }
      const s = getSettings(db)
      const subtotal = lines.reduce((t, l) => t + l.p.price_cents * l.qty, 0)
      const shipping = subtotal >= s.free_shipping_from_cents ? 0 : s.shipping_cents
      const code = 'CR-' + crypto.randomBytes(4).toString('hex').toUpperCase()
      const { lastInsertRowid } = db.prepare(`INSERT INTO orders
        (code,name,email,phone,address,postal,city,nif,notes,payment,subtotal_cents,shipping_cents,total_cents)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(code, c.name, c.email, c.phone, c.address, c.postal, c.city, c.nif,
        str(b.notes, 1000), b.payment, subtotal, shipping, subtotal + shipping)
      for (const l of lines) db.prepare(`INSERT INTO order_items (order_id,product_id,name,price_cents,qty,on_order,tracked)
        VALUES (?,?,?,?,?,?,?)`).run(lastInsertRowid, l.p.id, l.p.name, l.p.price_cents, l.qty, l.p.status === 'on_order' ? 1 : 0, l.tracked ? 1 : 0)
      return { code, subtotal_cents: subtotal, shipping_cents: shipping, total_cents: subtotal + shipping, payment: b.payment,
        items: lines.map((l) => ({ name: l.p.name, qty: l.qty, price_cents: l.p.price_cents, on_order: l.p.status === 'on_order' })) }
    })
    res.status(201).json(order)
  })

  api.post('/messages', limiter(10, 10 * 60_000), (req, res) => {
    const name = str(req.body?.name), email = str(req.body?.email), body = str(req.body?.body, 3000)
    if (!name || !body) throw bad('Preencha o nome e a mensagem.')
    if (!EMAIL.test(email)) throw bad('Indique um email válido.')
    db.prepare('INSERT INTO messages (name,email,body) VALUES (?,?,?)').run(name, email, body)
    res.status(201).json({ ok: true })
  })
  api.post('/subscribe', limiter(10, 10 * 60_000), (req, res) => {
    const email = str(req.body?.email).toLowerCase()
    if (!EMAIL.test(email)) throw bad('Indique um email válido.')
    db.prepare('INSERT OR IGNORE INTO subscribers (email) VALUES (?)').run(email)
    res.status(201).json({ ok: true })
  })

  // ---------- administração ----------
  const one = (id) => {
    const p = db.prepare(`${SELECT} WHERE p.id = ?`).get(Number(id))
    if (!p) throw bad('Vinho não encontrado.', 404)
    return p
  }
  // Só valida e devolve os campos enviados, para servir a criação e as alterações rápidas.
  function clean(b) {
    const o = {}
    if ('name' in b && !(o.name = str(b.name))) throw bad('Indique o nome do vinho.')
    for (const k of ['producer', 'region', 'year', 'volume', 'grapes', 'alcohol']) if (k in b) o[k] = str(b[k])
    if ('description' in b) o.description = str(b.description, 5000)
    if ('image' in b) {
      o.image = str(b.image, 500)
      if (o.image && !/^(https:\/\/|\/(?!\/))/.test(o.image)) throw bad('Endereço de imagem inválido.')
    }
    if ('price_cents' in b) o.price_cents = cents(b.price_cents, 'Preço')
    if ('old_price_cents' in b) o.old_price_cents = b.old_price_cents == null ? null : cents(b.old_price_cents, 'Preço anterior')
    if ('stock_qty' in b) o.stock_qty = b.stock_qty == null ? null : cents(b.stock_qty, 'Quantidade')
    if ('rating' in b) {
      o.rating = b.rating == null ? null : Number(b.rating)
      if (o.rating !== null && !(o.rating >= 0 && o.rating <= 5)) throw bad('A avaliação vai de 0 a 5.')
    }
    if ('status' in b) { if (!STATUSES.includes(b.status)) throw bad('Estado inválido.'); o.status = b.status }
    if ('category_id' in b) {
      o.category_id = b.category_id == null ? null : Number(b.category_id)
      if (o.category_id !== null && !db.prepare('SELECT 1 FROM categories WHERE id=?').get(o.category_id)) throw bad('Categoria inválida.')
    }
    for (const k of ['active', ...SECTIONS]) if (k in b) o[k] = b[k] ? 1 : 0
    return o
  }
  // Quantidade e estado andam sempre a par: 0 unidades não pode aparecer "em stock".
  function reconcile(o, cur = {}) {
    const status = o.status ?? cur.status ?? 'in_stock'
    const qty = 'stock_qty' in o ? o.stock_qty : cur.stock_qty ?? null
    if (status === 'in_stock' && qty === 0) {
      if (o.status === 'in_stock' && !o.stock_qty && cur.status !== 'in_stock' && !('stock_qty' in o)) o.stock_qty = null
      else o.status = 'sold_out'
    } else if (cur.status === 'sold_out' && !('status' in o) && qty > 0) o.status = 'in_stock'
    return o
  }

  admin.get('/products', (_req, res) => res.json(db.prepare(`${SELECT} ORDER BY p.sort, p.id`).all()))
  admin.post('/products', (req, res) => {
    const o = reconcile(clean({ name: '', price_cents: undefined, ...req.body }))
    o.slug = uniqueSlug(db, o.name)
    o.sort = db.prepare('SELECT COALESCE(MAX(sort),0)+1 AS n FROM products').get().n
    const k = Object.keys(o)
    const r = db.prepare(`INSERT INTO products (${k}) VALUES (${k.map(() => '?')})`).run(...k.map((x) => o[x]))
    res.status(201).json(one(r.lastInsertRowid))
  })
  admin.patch('/products/:id', (req, res) => {
    const cur = one(req.params.id), o = reconcile(clean(req.body ?? {}), cur)
    const k = Object.keys(o)
    if (k.length) db.prepare(`UPDATE products SET ${k.map((x) => `${x}=?`)} WHERE id=?`).run(...k.map((x) => o[x]), cur.id)
    res.json(one(cur.id))
  })
  admin.delete('/products/:id', (req, res) => {
    db.prepare('DELETE FROM products WHERE id=?').run(one(req.params.id).id)
    res.json({ ok: true })
  })

  admin.get('/orders', (_req, res) => {
    const items = Object.groupBy(db.prepare('SELECT * FROM order_items ORDER BY id').all(), (i) => i.order_id)
    res.json(db.prepare('SELECT * FROM orders ORDER BY id DESC').all().map((o) => ({ ...o, items: items[o.id] || [] })))
  })
  admin.patch('/orders/:id', (req, res) => {
    const status = req.body?.status
    if (!ORDER_STATUSES.includes(status)) throw bad('Estado inválido.')
    tx(db, () => {
      const o = db.prepare('SELECT * FROM orders WHERE id=?').get(Number(req.params.id))
      if (!o) throw bad('Encomenda não encontrada.', 404)
      if (o.status === 'cancelada' && status !== 'cancelada') throw bad('Uma encomenda cancelada não pode ser reaberta.', 409)
      if (status === 'cancelada' && o.status !== 'cancelada')
        for (const i of db.prepare('SELECT * FROM order_items WHERE order_id=? AND tracked=1').all(o.id))
          db.prepare(`UPDATE products SET status = CASE WHEN status='sold_out' AND stock_qty=0 THEN 'in_stock' ELSE status END,
            stock_qty = stock_qty + ? WHERE id=? AND stock_qty IS NOT NULL`).run(i.qty, i.product_id)
      db.prepare('UPDATE orders SET status=? WHERE id=?').run(status, o.id)
    })
    res.json({ ok: true })
  })

  admin.get('/messages', (_req, res) => res.json({
    messages: db.prepare('SELECT * FROM messages ORDER BY id DESC').all(),
    subscribers: db.prepare('SELECT * FROM subscribers ORDER BY created_at DESC').all(),
  }))
  admin.put('/settings', (req, res) => {
    const put = db.prepare('INSERT INTO settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
    const next = {}
    for (const [k, def] of Object.entries(DEFAULT_SETTINGS)) if (k in (req.body ?? {}))
      next[k] = typeof def === 'number' ? cents(req.body[k], 'Valor') : str(req.body[k], 500)
    for (const [k, v] of Object.entries(next)) put.run(k, JSON.stringify(v))
    res.json(getSettings(db))
  })
  admin.post('/upload', express.raw({ type: () => true, limit: '80mb' }), (req, res) => {
    const kind = Buffer.isBuffer(req.body) && sniff(req.body)
    if (!kind) throw bad('Formato não suportado. Use JPG, PNG, WebP, MP4 ou WebM.')
    if (kind[0] === 'image' && req.body.length > 8e6) throw bad('A imagem não pode passar dos 8 MB.')
    const name = `${crypto.randomBytes(12).toString('hex')}.${kind[1]}`
    fs.writeFileSync(path.join(uploads, name), req.body)
    res.status(201).json({ url: `/uploads/${name}`, kind: kind[0] })
  })

  api.use((_req, _res, next) => next(bad('Não encontrado.', 404)))
  app.use((err, _req, res, next) => {
    if (res.headersSent) return next(err)
    const status = err.status || 500
    if (status >= 500) console.error(err)
    const msg = err.type === 'entity.too.large' ? 'Ficheiro demasiado grande.' : status >= 500 ? 'Erro interno. Tente novamente.' : err.message
    res.status(status).json({ error: msg })
  })
  return app
}
