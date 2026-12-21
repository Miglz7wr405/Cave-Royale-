import express from 'express'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { openPostgres, openLocal, prepare, sessionKey } from './db.js'
import { createApp } from './app.js'

const root = path.resolve(import.meta.dirname, '..')
if (fs.existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'))
const dev = process.argv.includes('--dev')
const dataDir = path.resolve(root, process.env.DATA_DIR || 'data')
const port = Number(process.env.PORT) || 3000

const db = process.env.DATABASE_URL ? await openPostgres(process.env.DATABASE_URL) : await openLocal(path.join(dataDir, 'pg'))
const loaded = await prepare(db, () => JSON.parse(fs.readFileSync(path.join(root, 'server/catalog.json'), 'utf8')))
if (loaded) console.log('Catálogo inicial carregado:', loaded, 'vinhos')

let adminPassword = process.env.ADMIN_PASSWORD
if (!adminPassword) {
  adminPassword = crypto.randomBytes(6).toString('hex')
  console.log(`ADMIN_PASSWORD não definida. Palavra-passe temporária desta sessão: ${adminPassword}`)
}

const app = createApp({ db, adminPassword, secret: await sessionKey(db), secure: process.env.NODE_ENV === 'production' })

if (dev) {
  const { createServer } = await import('vite')
  const vite = await createServer({ root, server: { middlewareMode: true } })
  app.use(vite.middlewares)
} else {
  const dist = path.join(root, 'dist')
  app.use('/assets', express.static(path.join(dist, 'assets'), { maxAge: '1y', immutable: true }))
  app.use(express.static(dist))
  app.use((_req, res) => res.sendFile(path.join(dist, 'index.html')))
}
const server = app.listen(port, () => console.log(`Cave Royal em http://localhost:${port}  ·  administração em /admin`))
for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { server.close(); server.closeAllConnections(); db.close().finally(() => process.exit(0)) })
