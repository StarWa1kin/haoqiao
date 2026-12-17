import { fileURLToPath } from 'node:url'
import { serveWeb } from '../../server/web.mjs'
import { handler } from './api.mjs'

await serveWeb({
  dir: fileURLToPath(new URL('..', import.meta.url)),
  defaultPort: 3001,
  handler,
  name: '站序运营后台',
})
