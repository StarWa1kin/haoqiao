import { init } from './db.mjs'
import { workOne, clean } from './monitor.mjs'
await init()
let lastClean = 0
while (true) {
  try {
    if (Date.now() - lastClean > 3600000) {
      await clean()
      lastClean = Date.now()
    }
    if (await workOne()) continue
  } catch (e) {
    console.error('巡检任务出错', e.message)
  }
  await new Promise((r) => setTimeout(r, 1000))
}
