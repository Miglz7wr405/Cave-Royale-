import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { openLocal, prepare, sessionKey, FIRST_POSTS } from './db.js'
import { createApp } from './app.js'

let srv, db, base, cookie
const call = async (method, url, body, auth = true) => {
  const r = await fetch(base + url, { method, headers: { 'content-type': 'application/json', ...(auth && cookie ? { cookie } : {}) }, body: body && JSON.stringify(body) })
  return { status: r.status, body: await r.json(), headers: r.headers }
}
const buyer = { name: 'Ana', email: 'ana@exemplo.pt', phone: '910000000', address: 'Rua A', postal: '1000-001', city: 'Lisboa', payment: 'mbway', adult: true }
const store = async () => (await call('GET', '/store', undefined, false)).body
const order = (items, extra) => call('POST', '/orders', { ...buyer, items, ...extra }, false)

before(async () => {
  db = await openLocal()
  await prepare(db, () => ({ categories: [{ slug: 'tinto', name: 'Tinto' }], products: ['A', 'B', 'C', 'D'].map((name) => ({ name, category: 'tinto', price_cents: 1000 })) }))
  assert.equal(await sessionKey(db), await sessionKey(db))
  srv = createApp({ db, adminPassword: 'segredo', secret: 'x' }).listen(0)
  await new Promise((r) => srv.once('listening', r))
  base = `http://127.0.0.1:${srv.address().port}/api`
})
after(async () => { srv.close(); await db.close() })

test('administração exige sessão', async () => {
  assert.equal((await call('GET', '/admin/products')).status, 401)
  assert.equal((await call('POST', '/admin/login', { password: 'errada' })).status, 401)
  const r = await call('POST', '/admin/login', { password: 'segredo' })
  cookie = r.headers.get('set-cookie').split(';')[0]
  assert.equal((await call('GET', '/admin/products')).body.length, 4)
  const forged = await fetch(base + '/admin/products', { headers: { cookie: `cr_admin=${Date.now() + 1e9}.abc` } })
  assert.equal(forged.status, 401)
})

test('desativar esconde o vinho e impede a compra', async () => {
  await call('PATCH', '/admin/products/1', { active: 0 })
  assert.ok(!(await store()).products.some((p) => p.id === 1))
  assert.equal((await order([{ id: 1, qty: 1 }])).status, 409)
  await call('PATCH', '/admin/products/1', { active: 1 })
  assert.ok((await store()).products.some((p) => p.id === 1))
})

test('blog: criar, esconder, editar e apagar artigos', async () => {
  const list = async () => (await call('GET', '/posts', undefined, false)).body
  assert.deepEqual((await list()).map((p) => p.slug), FIRST_POSTS.map((p) => p.slug))
  assert.equal((await call('POST', '/admin/posts', { title: 'X' }, false)).status, 401)
  assert.equal((await call('POST', '/admin/posts', { title: ' ' })).status, 400)
  assert.equal((await call('POST', '/admin/posts', { title: 'X', image: 'javascript:1' })).status, 400)
  const { body: p } = await call('POST', '/admin/posts', { title: 'Colheita 2026', body: 'Um\n\nDois' })
  assert.equal((await call('POST', '/admin/posts', { title: 'Colheita 2026' })).body.slug, 'colheita-2026-2')
  assert.equal((await list())[1].slug, 'colheita-2026')
  await call('PATCH', `/admin/posts/${p.id}`, { active: false })
  assert.ok(!(await list()).some((x) => x.id === p.id))
  assert.equal((await call('PATCH', `/admin/posts/${p.id}`, { title: 'Outro' })).body.slug, 'colheita-2026')
  assert.equal((await call('DELETE', `/admin/posts/${p.id}`)).status, 200)
  assert.equal((await call('DELETE', `/admin/posts/${p.id}`)).status, 404)
})

test('uma base de dados anterior ganha o blog sem perder nem repetir vinhos', async () => {
  const old = await openLocal()
  const cat = () => ({ categories: [{ slug: 'tinto', name: 'Tinto' }], products: [{ name: 'A', category: 'tinto', price_cents: 1000 }] })
  await prepare(old, cat)
  await old.exec('DROP TABLE posts; UPDATE products SET price_cents = 5')
  assert.equal(await prepare(old, cat), 0)
  assert.deepEqual((await old.q('SELECT price_cents FROM products')), [{ price_cents: 5 }])
  assert.equal((await old.q('SELECT 1 FROM posts')).length, 3)
  await old.close()
})

test('preço a zero é sob consulta: aparece na loja mas não se compra', async () => {
  await call('PATCH', '/admin/products/4', { price_cents: 0 })
  assert.ok((await store()).products.some((p) => p.id === 4))
  assert.equal((await order([{ id: 4, qty: 1 }])).status, 409)
  await call('PATCH', '/admin/products/4', { price_cents: 1000 })
})

test('esgotado não vende; por encomenda vende e fica assinalado', async () => {
  await call('PATCH', '/admin/products/2', { status: 'sold_out' })
  assert.equal((await order([{ id: 2, qty: 1 }])).status, 409)
  await call('PATCH', '/admin/products/2', { status: 'on_order' })
  const r = await order([{ id: 2, qty: 1 }])
  assert.equal(r.status, 201)
  assert.equal(r.body.items[0].on_order, true)
  assert.equal((await call('PATCH', '/admin/products/2', { status: 'xpto' })).status, 400)
})

test('a quantidade desce, esgota e volta ao cancelar', async () => {
  const get = async () => (await call('GET', '/admin/products')).body.find((p) => p.id === 3)
  await call('PATCH', '/admin/products/3', { stock_qty: 2 })
  assert.equal((await order([{ id: 3, qty: 1 }, { id: 3, qty: 2 }])).status, 409)
  assert.equal((await get()).stock_qty, 2)
  assert.equal((await order([{ id: 3, qty: 2 }])).status, 201)
  assert.deepEqual([(await get()).stock_qty, (await get()).status], [0, 'sold_out'])
  const o = (await call('GET', '/admin/orders')).body[0]
  await call('PATCH', `/admin/orders/${o.id}`, { status: 'cancelada' })
  assert.deepEqual([(await get()).stock_qty, (await get()).status], [2, 'in_stock'])
  await call('PATCH', '/admin/products/3', { stock_qty: 0 })
  assert.equal((await get()).status, 'sold_out')
  await call('PATCH', '/admin/products/3', { status: 'in_stock' })
  assert.deepEqual([(await get()).stock_qty, (await get()).status], [null, 'in_stock'])
})

test('o servidor calcula preços e portes e valida os dados', async () => {
  const a = await order([{ id: 4, qty: 1, price_cents: 1 }])
  assert.deepEqual([a.body.subtotal_cents, a.body.shipping_cents], [1000, 500])
  assert.equal((await order([{ id: 4, qty: 5 }])).body.shipping_cents, 0)
  for (const x of [{ adult: false }, { postal: '123' }, { email: 'x' }, { nif: '12' }, { payment: 'x' }]) assert.equal((await order([{ id: 4, qty: 1 }], x)).status, 400)
  assert.equal((await order([{ id: 9999999999, qty: 1 }])).status, 400)
  for (const qty of [0, -1, 1.5, 'a']) assert.equal((await order([{ id: 4, qty }])).status, 400)
})

test('criar, enviar ficheiros e definições', async () => {
  assert.equal((await call('POST', '/admin/products', { name: 'Sem preço' })).status, 400)
  const p = await call('POST', '/admin/products', { name: 'A', price_cents: 1250 })
  assert.deepEqual([p.status, p.body.slug], [201, 'a-2'])
  const up = (b) => fetch(base + '/admin/upload', { method: 'POST', headers: { cookie, 'content-type': 'image/png' }, body: b })
  assert.equal((await up('<script>')).status, 400)
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]), sent = await up(png)
  assert.equal(sent.status, 201)
  const url = new URL((await sent.json()).url, base), got = await fetch(url)
  assert.equal(got.headers.get('content-type'), 'image/png')
  assert.deepEqual(Buffer.from(await got.arrayBuffer()), png)
  const part = await fetch(url, { headers: { range: 'bytes=0-1' } })
  assert.deepEqual([part.status, part.headers.get('content-range')], [206, 'bytes 0-1/9'])
  assert.equal((await up(Buffer.concat([png, Buffer.alloc(5e6)]))).status, 413)
  assert.equal((await call('PUT', '/admin/settings', { phone: '210' })).body.phone, '210')
})
