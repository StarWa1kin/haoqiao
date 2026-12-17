import { spawn } from 'node:child_process'
import { serveWeb } from './web.mjs'
import { handler } from './api.mjs'

let worker
const stopWorker = () => worker?.kill()
await serveWeb({ defaultPort: 3000, handler, name: '站序', onStop: stopWorker })
if (process.env.EXTERNAL_WORKER !== '1') {
  worker = spawn(process.execPath, ['server/worker.mjs'], {
    stdio: 'inherit',
    windowsHide: true,
  })
  process.on('exit', stopWorker)
}
