import { createServer } from 'node:http'
import next from 'next'
import { init } from './db.mjs'

export async function serveWeb({ dir, defaultPort, handler, name, onStop }) {
  const dev = process.argv.includes('--dev')
  const host = process.env.HOST || '127.0.0.1'
  const port = Number(process.env.PORT || defaultPort)
  await init()
  const app = next({ dev, dir, hostname: host, port, webpack: true })
  const handle = app.getRequestHandler()
  await app.prepare()

  const server = createServer((req, res) => {
    let url
    try {
      url = new URL(req.url || '/', 'http://localhost')
    } catch {
      res.writeHead(400).end()
      return
    }
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')
    if (url.pathname.startsWith('/api/')) return void handler(req, res, url)
    handle(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(500)
      res.end()
    })
  })
  server.listen(port, host, () =>
    console.log(`${name}运行于 http://${host}:${server.address().port}`),
  )
  function stop() {
    onStop?.()
    server.close(() => process.exit(0))
    setTimeout(() => process.exit(0), 3000).unref()
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}
