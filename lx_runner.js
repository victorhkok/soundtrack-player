'use strict'
/* LX 落雪音源运行器：Node vm 沙箱执行音源脚本，stdin/stdout JSON 通信
   输入: {"script":"lx_sources/lx.js","action":"musicUrl","source":"wy","quality":"320k","musicInfo":{...}}
   输出: {"ok":true,"url":"..."} 或 {"ok":false,"error":"..."} */
const fs = require('fs')
const vm = require('vm')
const crypto = require('crypto')
const zlib = require('zlib')

let input = ''
process.stdin.on('data', d => input += d)
process.stdin.on('end', async () => {
  try {
    const req = JSON.parse(input)
    const code = fs.readFileSync(req.script, 'utf8')
    let handler = null
    const lx = {
      version: '2.0.0', env: 'desktop',
      EVENT_NAMES: { request: 'request', inited: 'inited', updateAlert: 'updateAlert' },
      on: (name, fn) => { if (name === 'request') handler = fn },
      send: () => {},
      request: (url, opts, cb) => {
        fetch(url, { method: (opts && opts.method) || 'GET', headers: (opts && opts.headers) || {}, body: opts && opts.body })
          .then(async r => cb(null, { statusCode: r.status, headers: {}, body: await r.text() }, await r.clone().text().catch(() => '')))
          .catch(e => cb(e))
      },
      utils: {
        crypto: {
          md5: s => crypto.createHash('md5').update(s).digest('hex'),
          aesEncrypt: (buf, mode, key, iv) => {
            const c = crypto.createCipheriv(mode, key, iv || null)
            return Buffer.concat([c.update(buf), c.final()])
          },
          rsaEncrypt: (buf, key) => crypto.publicEncrypt({ key, padding: crypto.constants.RSA_PKCS1_PADDING }, buf),
          randomBytes: n => crypto.randomBytes(n),
        },
        buffer: { from: (...a) => Buffer.from(...a), bufToString: (b, enc) => Buffer.from(b).toString(enc || 'utf8') },
        zlib: { inflate: (b, cb) => zlib.inflate(b, cb), deflate: (b, cb) => zlib.deflate(b, cb) },
      },
      currentScriptInfo: { name: req.script, version: '', description: '', author: '', homepage: '', rawScript: code },
    }
    const sandbox = { console, setTimeout, clearTimeout, setInterval, clearInterval, Buffer, URL, fetch, globalThis: null }
    sandbox.globalThis = sandbox
    sandbox.lx = lx
    vm.createContext(sandbox)
    vm.runInContext(code, sandbox, { timeout: 10000 })
    await new Promise(r => setTimeout(r, 3000))
    if (!handler) throw new Error('音源未注册 request 处理器')
    const url = await handler({ action: req.action || 'musicUrl', source: req.source, info: { type: req.quality || '320k', musicInfo: req.musicInfo } })
    console.log(JSON.stringify({ ok: true, url: typeof url === 'string' ? url : (url && url.url) || '' }))
  } catch (e) {
    console.log(JSON.stringify({ ok: false, error: String(e && e.message || e) }))
  }
})
