import test from 'node:test'
import assert from 'node:assert/strict'
import { metadata, uploadedLogo } from '../operations/server/metadata.mjs'

test('metadata prefers site name and high-resolution public icons, caches a thumbnail', async () => {
  const calls = []
  const result = await metadata('example.com', async url => {
    calls.push(url)
    if (calls.length === 1) return {
      url: 'https://example.com/start/', type: 'text/html',
      body: Buffer.from(`<title>首页</title><meta content="A &amp; B" property="og:site_name">
        <meta name="description" content="  欢迎   使用  ">
        <link rel="icon" href="http://127.0.0.1/icon.svg">
        <link rel="icon" href="/small.png" sizes="16x16">
        <link rel="apple-touch-icon" href="logo.png" sizes="180x180">`),
    }
    return { body: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><circle r="20"/></svg>') }
  })
  assert.equal(result.name, 'A & B')
  assert.equal(result.description, '欢迎 使用')
  assert.match(result.icon, /^data:image\/webp;base64,/)
  assert.deepEqual(calls, ['https://example.com/', 'https://example.com/start/logo.png'])
})

test('missing favicon preserves text, invalid uploads and private URLs are rejected', async () => {
  const result = await metadata('example.com', async url => {
    if (url.endsWith('favicon.ico')) throw new Error()
    return { url, body: Buffer.from('<title>测试</title>') }
  })
  assert.deepEqual(result, { name: '测试', description: '', icon: '' })
  await assert.rejects(metadata('http://127.0.0.1'), /公网/)
  await assert.rejects(uploadedLogo('data:image/png;base64,YWJj'), /有效/)
})
