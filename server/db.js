import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'

export const STATUSES = ['in_stock', 'sold_out', 'on_order']
export const SECTIONS = ['featured', 'trending', 'staff', 'gift', 'top']
export const ORDER_STATUSES = ['nova', 'confirmada', 'enviada', 'entregue', 'cancelada']

export const DEFAULT_SETTINGS = {
  announcement: 'Seleção da casa: *vinhos exclusivos* — Edições limitadas.',
  phone: '(000) 000 000 000',
  email: 'geral@caveroyal.pt',
  address: 'Morada da loja, 0000-000 Portugal',
  shipping_cents: 500,
  free_shipping_from_cents: 5000,
  intro_enabled: 1,
  intro_video: '/media/intro.mp4',
}

export const slugify = (s) =>
  String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'produto'

export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      image TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      producer TEXT NOT NULL DEFAULT '', region TEXT NOT NULL DEFAULT '',
      year TEXT NOT NULL DEFAULT '', volume TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '', image TEXT NOT NULL DEFAULT '',
      price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
      old_price_cents INTEGER,
      grapes TEXT NOT NULL DEFAULT '', alcohol TEXT NOT NULL DEFAULT '',
      rating REAL,
      status TEXT NOT NULL DEFAULT 'in_stock' CHECK (status IN ('in_stock','sold_out','on_order')),
      stock_qty INTEGER,
      active INTEGER NOT NULL DEFAULT 1,
      featured INTEGER NOT NULL DEFAULT 0, trending INTEGER NOT NULL DEFAULT 0,
      staff INTEGER NOT NULL DEFAULT 0, gift INTEGER NOT NULL DEFAULT 0, top INTEGER NOT NULL DEFAULT 0,
      sort INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL,
      address TEXT NOT NULL, postal TEXT NOT NULL, city TEXT NOT NULL,
      nif TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', payment TEXT NOT NULL,
      subtotal_cents INTEGER NOT NULL, shipping_cents INTEGER NOT NULL, total_cents INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'nova', created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER, name TEXT NOT NULL, price_cents INTEGER NOT NULL, qty INTEGER NOT NULL,
      on_order INTEGER NOT NULL DEFAULT 0, tracked INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS subscribers (
      email TEXT PRIMARY KEY, created_at TEXT NOT NULL DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `)
  return db
}

export function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE')
  try { const r = fn(); db.exec('COMMIT'); return r } catch (e) { db.exec('ROLLBACK'); throw e }
}

export function getSettings(db) {
  const out = { ...DEFAULT_SETTINGS }
  for (const r of db.prepare('SELECT key, value FROM settings').all()) if (r.key in out) out[r.key] = JSON.parse(r.value)
  return out
}

export function uniqueSlug(db, name, ignoreId = 0) {
  const base = slugify(name)
  for (let i = 1; ; i++) {
    const s = i === 1 ? base : `${base}-${i}`
    if (!db.prepare('SELECT 1 FROM products WHERE slug = ? AND id <> ?').get(s, ignoreId)) return s
  }
}

/** Carrega um catálogo {categories, products}. Com replace, substitui os produtos existentes. */
export function loadCatalog(db, catalog, { replace = false } = {}) {
  return tx(db, () => {
    if (replace) { db.exec('DELETE FROM products'); db.exec('DELETE FROM categories') }
    const ids = {}
    catalog.categories.forEach((c, i) => {
      db.prepare(`INSERT INTO categories (slug, name, image, sort) VALUES (?,?,?,?)
        ON CONFLICT(slug) DO UPDATE SET name=excluded.name, image=excluded.image, sort=excluded.sort`).run(c.slug, c.name, c.image || '', i)
      ids[c.slug] = db.prepare('SELECT id FROM categories WHERE slug=?').get(c.slug).id
    })
    const cols = ['slug', 'name', 'category_id', 'producer', 'region', 'year', 'volume', 'grapes', 'alcohol', 'description', 'image',
      'price_cents', 'old_price_cents', 'rating', 'status', 'stock_qty', 'active', ...SECTIONS, 'sort']
    const ins = db.prepare(`INSERT INTO products (${cols}) VALUES (${cols.map(() => '?')})`)
    catalog.products.forEach((p, i) => {
      const row = { producer: '', region: '', year: '', volume: '', grapes: '', alcohol: '', description: '', image: '', old_price_cents: null,
        rating: null, status: 'in_stock', stock_qty: null, active: 1, ...p, sort: i,
        slug: uniqueSlug(db, p.name), category_id: ids[p.category] ?? null }
      for (const s of SECTIONS) row[s] = p.sections?.includes(s) ? 1 : 0
      ins.run(...cols.map((c) => row[c]))
    })
    return catalog.products.length
  })
}
