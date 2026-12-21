// Ponto de entrada na Vercel: a CDN serve o site (dist) e esta função responde a /api e /uploads.
import fs from 'node:fs'
import path from 'node:path'
import { openPostgres, prepare, sessionKey } from '../server/db.js'
import { createApp } from '../server/app.js'

let ready
async function start() {
  const { DATABASE_URL, ADMIN_PASSWORD } = process.env
  if (!DATABASE_URL || !ADMIN_PASSWORD) throw new Error('Defina DATABASE_URL e ADMIN_PASSWORD nas variáveis do projeto.')
  const db = await openPostgres(DATABASE_URL)
  await prepare(db, () => JSON.parse(fs.readFileSync(path.join(process.cwd(), 'server/catalog.json'), 'utf8')))
  return createApp({ db, adminPassword: ADMIN_PASSWORD, secret: await sessionKey(db), secure: true })
}

export default async function handler(req, res) {
  try {
    ready ??= start()
    const app = await ready
    app(req, res)
  } catch (e) {
    ready = undefined // tenta de novo no pedido seguinte
    console.error(e)
    res.writeHead(503, { 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ error: 'O site está a arrancar. Tente novamente dentro de momentos.' }))
  }
}
