import test from 'node:test'
import assert from 'node:assert/strict'
import { liveAds } from '../server/data.mjs'

test('home rotates five current campaigns while detail lists all', () => {
  const ad = (n, placement = 'home') => ({
    id: placement + n, placement, updated: n, image: 'image' + n,
    enabled: true, start: 0, end: Date.now() + 60000,
  })
  const ads = [
    ...Array.from({ length: 6 }, (_, i) => ad(i)),
    { ...ad(6), enabled: false }, { ...ad(7), end: 1 },
    { ...ad(8), start: Date.now() + 30000 },
    ad(1, 'detail'), ad(2, 'detail'),
  ]
  assert.deepEqual(liveAds(ads).map(a => a.id), [
    'home5', 'home4', 'home3', 'home2', 'home1', 'detail2', 'detail1',
  ])
  ads[5].enabled = false
  assert.equal(liveAds(ads)[4].id, 'home0')
})
