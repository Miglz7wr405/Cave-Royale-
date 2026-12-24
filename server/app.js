import express from 'express'
import compression from 'compression'
import crypto from 'node:crypto'
import { STATUSES, SECTIONS, ORDER_STATUSES, DEFAULT_SETTINGS, getSettings, uniqueSlug } from './db.js'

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

export function createApp({ db, adminPassword, secret, secure = false }) {
  const app = express()
  app.disable('x-powered-by')
  if (secure) app.set('trust proxy', 1)
  app.use(compression())
  // Os ficheiros enviados vivem na base de dados, porque o alojamento pode não ter disco permanente.
  app.get('/uploads/:name', async (req, res, next) => {
    const [f] = await db.q('SELECT type, data FROM files WHERE name = $1', [req.params.name])
    if (!f) return next(bad('Não encontrado.', 404))
    const data = Buffer.from(f.data)
    res.set({ 'content-type': f.type, 'cache-control': 'public, max-age=2592000, immutable', 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes' })
    // O Safari só reproduz vídeo se o servidor responder a pedidos parciais.
    const range = req.range(data.length)
    if (range === -1) return res.status(416).set('content-range', `bytes */${data.length}`).end()
    if (Array.isArray(range) && range.type === 'bytes' && range.length === 1) {
      const { start, end } = range[0]
      return res.status(206).set('content-range', `bytes ${start}-${end}/${data.length}`).end(data.subarray(start, end + 1))
    }
    res.end(data)
  })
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

  api.get('/store', async (_req, res) => {
    const [products, categories, settings] = await Promise.all([
      db.q(`${SELECT} WHERE p.active = 1 ORDER BY p.sort, p.id`),
      db.q('SELECT * FROM categories ORDER BY sort, id'),
      getSettings(db),
    ])
    res.json({ products: products.map(({ description, ...p }) => pub(p)), categories, settings })
  })

  // As descrições vão à parte para a lista da loja continuar leve.
  api.get('/products/:slug', async (req, res) => {
    const [p] = await db.q(`${SELECT} WHERE p.active = 1 AND p.slug = $1`, [req.params.slug])
    if (!p) throw bad('Vinho não encontrado.', 404)
    res.json(pub(p))
  })

  api.get('/posts', async (_req, res) => res.json(await db.q('SELECT id, slug, title, image, body, created_at FROM posts WHERE active = 1 ORDER BY id DESC')))

  api.post('/orders', limiter(20, 10 * 60_000), async (req, res) => {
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
      if (!Number.isInteger(id) || Math.abs(id) >= 2 ** 31 || !Number.isInteger(qty) || qty < 1 || qty > 999) throw bad('Quantidade inválida.')
      wanted.set(id, (wanted.get(id) || 0) + qty)
    }
    const order = await db.tx(async (d) => {
      const lines = []
      // Sempre pela mesma ordem, para duas encomendas simultâneas não ficarem à espera uma da outra.
      for (const [id, qty] of [...wanted].sort((x, y) => x[0] - y[0])) {
        const [p] = await d.q('SELECT * FROM products WHERE id = $1 AND active = 1 FOR UPDATE', [id])
        if (!p) throw bad('Um dos vinhos do carrinho já não está disponível.', 409)
        if (p.status === 'sold_out') throw bad(`"${p.name}" está esgotado.`, 409)
        if (!p.price_cents) throw bad(`O preço de "${p.name}" é sob consulta. Fale connosco.`, 409)
        const tracked = p.status === 'in_stock' && p.stock_qty !== null
        if (tracked && p.stock_qty < qty) throw bad(`Só temos ${p.stock_qty} unidade(s) de "${p.name}".`, 409)
        if (tracked) await d.q(`UPDATE products SET stock_qty = stock_qty - $1::int,
          status = CASE WHEN stock_qty - $1::int <= 0 THEN 'sold_out' ELSE status END WHERE id = $2`, [qty, id])
        lines.push({ p, qty, tracked })
      }
      const s = await getSettings(d)
      const subtotal = lines.reduce((t, l) => t + l.p.price_cents * l.qty, 0)
      const shipping = subtotal >= s.free_shipping_from_cents ? 0 : s.shipping_cents
      const code = 'CR-' + crypto.randomBytes(4).toString('hex').toUpperCase()
      const [{ id: orderId }] = await d.q(`INSERT INTO orders
        (code,name,email,phone,address,postal,city,nif,notes,payment,subtotal_cents,shipping_cents,total_cents)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`, [code, c.name, c.email, c.phone, c.address, c.postal, c.city, c.nif,
        str(b.notes, 1000), b.payment, subtotal, shipping, subtotal + shipping])
      for (const l of lines) await d.q(`INSERT INTO order_items (order_id,product_id,name,price_cents,qty,on_order,tracked)
        VALUES ($1,$2,$3,$4,$5,$6,$7)`, [orderId, l.p.id, l.p.name, l.p.price_cents, l.qty, l.p.status === 'on_order' ? 1 : 0, l.tracked ? 1 : 0])
      return { code, subtotal_cents: subtotal, shipping_cents: shipping, total_cents: subtotal + shipping, payment: b.payment,
        items: lines.map((l) => ({ name: l.p.name, qty: l.qty, price_cents: l.p.price_cents, on_order: l.p.status === 'on_order' })) }
    })
    res.status(201).json(order)
  })

  api.post('/messages', limiter(10, 10 * 60_000), async (req, res) => {
    const name = str(req.body?.name), email = str(req.body?.email), body = str(req.body?.body, 3000)
    if (!name || !body) throw bad('Preencha o nome e a mensagem.')
    if (!EMAIL.test(email)) throw bad('Indique um email válido.')
    await db.q('INSERT INTO messages (name,email,body) VALUES ($1,$2,$3)', [name, email, body])
    res.status(201).json({ ok: true })
  })
  api.post('/subscribe', limiter(10, 10 * 60_000), async (req, res) => {
    const email = str(req.body?.email).toLowerCase()
    if (!EMAIL.test(email)) throw bad('Indique um email válido.')
    await db.q('INSERT INTO subscribers (email) VALUES ($1) ON CONFLICT DO NOTHING', [email])
    res.status(201).json({ ok: true })
  })

  // ---------- administração ----------
  const one = async (id, d = db, lock = '') => {
    const n = Number(id)
    const [p] = Number.isInteger(n) && n > 0 && n < 2 ** 31 ? await d.q(`${SELECT} WHERE p.id = $1 ${lock}`, [n]) : []
    if (!p) throw bad('Vinho não encontrado.', 404)
    return p
  }
  const picture = (v) => {
    const u = str(v, 500)
    if (u && !/^(https:\/\/|\/(?!\/))/.test(u)) throw bad('Endereço de imagem inválido.')
    return u
  }
  // Só valida e devolve os campos enviados, para servir a criação e as alterações rápidas.
  async function clean(b) {
    const o = {}
    if ('name' in b && !(o.name = str(b.name))) throw bad('Indique o nome do vinho.')
    for (const k of ['producer', 'region', 'year', 'volume', 'grapes', 'alcohol']) if (k in b) o[k] = str(b[k])
    if ('description' in b) o.description = str(b.description, 5000)
    if ('image' in b) o.image = picture(b.image)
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
      if (o.category_id !== null && !(Number.isInteger(o.category_id) && Math.abs(o.category_id) < 2 ** 31 && (await db.q('SELECT 1 FROM categories WHERE id = $1', [o.category_id])).length)) throw bad('Categoria inválida.')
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

  admin.get('/products', async (_req, res) => res.json(await db.q(`${SELECT} ORDER BY p.sort, p.id`)))
  admin.post('/products', async (req, res) => {
    const o = reconcile(await clean({ name: '', price_cents: undefined, ...req.body }))
    o.slug = await uniqueSlug(db, o.name)
    o.sort = (await db.q('SELECT COALESCE(MAX(sort),0)+1 AS n FROM products'))[0].n
    const k = Object.keys(o)
    const [{ id }] = await db.q(`INSERT INTO products (${k}) VALUES (${k.map((_, i) => `$${i + 1}`)}) RETURNING id`, Object.values(o))
    res.status(201).json(await one(id))
  })
  admin.patch('/products/:id', async (req, res) => {
    const patch = await clean(req.body ?? {})
    res.json(await db.tx(async (d) => {
      const cur = await one(req.params.id, d, 'FOR UPDATE OF p'), o = reconcile(patch, cur), k = Object.keys(o)
      if (k.length) await d.q(`UPDATE products SET ${k.map((x, i) => `${x}=$${i + 1}`)} WHERE id=$${k.length + 1}`, [...Object.values(o), cur.id])
      return one(cur.id, d)
    }))
  })
  admin.delete('/products/:id', async (req, res) => {
    await db.q('DELETE FROM products WHERE id=$1', [(await one(req.params.id)).id])
    res.json({ ok: true })
  })

  const cleanPost = (b) => {
    const o = {}
    if ('title' in b && !(o.title = str(b.title))) throw bad('Indique o título do artigo.')
    if ('body' in b) o.body = str(b.body, 50_000)
    if ('image' in b) o.image = picture(b.image)
    if ('active' in b) o.active = b.active ? 1 : 0
    return o
  }
  const post = async (id) => {
    const n = Number(id), [p] = Number.isInteger(n) && n > 0 && n < 2 ** 31 ? await db.q('SELECT * FROM posts WHERE id = $1', [n]) : []
    if (!p) throw bad('Artigo não encontrado.', 404)
    return p
  }
  admin.get('/posts', async (_req, res) => res.json(await db.q('SELECT * FROM posts ORDER BY id DESC')))
  admin.post('/posts', async (req, res) => {
    const o = cleanPost({ title: '', ...req.body })
    o.slug = await uniqueSlug(db, o.title, 'posts')
    const k = Object.keys(o)
    res.status(201).json((await db.q(`INSERT INTO posts (${k}) VALUES (${k.map((_, i) => `$${i + 1}`)}) RETURNING *`, Object.values(o)))[0])
  })
  // O endereço do artigo não muda com o título, para não partir ligações já partilhadas.
  admin.patch('/posts/:id', async (req, res) => {
    const { id } = await post(req.params.id), o = cleanPost(req.body ?? {}), k = Object.keys(o)
    if (k.length) await db.q(`UPDATE posts SET ${k.map((x, i) => `${x}=$${i + 1}`)} WHERE id=$${k.length + 1}`, [...Object.values(o), id])
    res.json(await post(id))
  })
  admin.delete('/posts/:id', async (req, res) => {
    await db.q('DELETE FROM posts WHERE id=$1', [(await post(req.params.id)).id])
    res.json({ ok: true })
  })

  admin.get('/orders', async (_req, res) => {
    const [orders, all] = await Promise.all([db.q('SELECT * FROM orders ORDER BY id DESC'), db.q('SELECT * FROM order_items ORDER BY id')])
    const items = Object.groupBy(all, (i) => i.order_id)
    res.json(orders.map((o) => ({ ...o, items: items[o.id] || [] })))
  })
  admin.patch('/orders/:id', async (req, res) => {
    const status = req.body?.status, id = Number(req.params.id)
    if (!ORDER_STATUSES.includes(status)) throw bad('Estado inválido.')
    await db.tx(async (d) => {
      const [o] = Number.isInteger(id) && id < 2 ** 31 ? await d.q('SELECT * FROM orders WHERE id=$1 FOR UPDATE', [id]) : []
      if (!o) throw bad('Encomenda não encontrada.', 404)
      if (o.status === 'cancelada' && status !== 'cancelada') throw bad('Uma encomenda cancelada não pode ser reaberta.', 409)
      if (status === 'cancelada' && o.status !== 'cancelada')
        for (const i of await d.q('SELECT * FROM order_items WHERE order_id=$1 AND tracked=1 ORDER BY product_id', [o.id]))
          await d.q(`UPDATE products SET status = CASE WHEN status='sold_out' AND stock_qty=0 THEN 'in_stock' ELSE status END,
            stock_qty = stock_qty + $1::int WHERE id=$2 AND stock_qty IS NOT NULL`, [i.qty, i.product_id])
      await d.q('UPDATE orders SET status=$1 WHERE id=$2', [status, o.id])
    })
    res.json({ ok: true })
  })

  admin.get('/messages', async (_req, res) => res.json({
    messages: await db.q('SELECT * FROM messages ORDER BY id DESC'),
    subscribers: await db.q('SELECT * FROM subscribers ORDER BY created_at DESC'),
  }))
  admin.put('/settings', async (req, res) => {
    const next = {}
    for (const [k, def] of Object.entries(DEFAULT_SETTINGS)) if (k in (req.body ?? {}))
      next[k] = typeof def === 'number' ? cents(req.body[k], 'Valor') : str(req.body[k], 500)
    for (const [k, v] of Object.entries(next))
      await db.q('INSERT INTO settings VALUES ($1,$2) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [k, JSON.stringify(v)])
    res.json(await getSettings(db))
  })
  admin.post('/upload', express.raw({ type: () => true, limit: '4mb' }), async (req, res) => {
    const kind = Buffer.isBuffer(req.body) && sniff(req.body)
    if (!kind) throw bad('Formato não suportado. Use JPG, PNG, WebP, MP4 ou WebM.')
    const name = `${crypto.randomBytes(12).toString('hex')}.${kind[1]}`
    await db.q('INSERT INTO files VALUES ($1,$2,$3)', [name, `${kind[0]}/${kind[1] === 'jpg' ? 'jpeg' : kind[1]}`, req.body])
    res.status(201).json({ url: `/uploads/${name}`, kind: kind[0] })
  })

  api.use((_req, _res, next) => next(bad('Não encontrado.', 404)))
  app.use((err, _req, res, next) => {
    if (res.headersSent) return next(err)
    const status = err.status || 500
    if (status >= 500) console.error(err)
    const msg = err.type === 'entity.too.large' ? 'Ficheiro demasiado grande: o máximo são 4 MB.' : status >= 500 ? 'Erro interno. Tente novamente.' : err.message
    res.status(status).json({ error: msg })
  })
  return app
}
