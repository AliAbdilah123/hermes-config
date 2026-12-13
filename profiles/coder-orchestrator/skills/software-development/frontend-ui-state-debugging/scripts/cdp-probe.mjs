// Dependency-free CDP probe: computed style, geometry, console errors.
// Runs from /tmp with no node_modules — Node >= 22 has a global WebSocket.
//   node cdp-probe.mjs <url> [width] [height]
// Prints JSON: { horizontalOverflow, docScrollW, errors, probes: {...} }
// Edit the `probes` expression for the specific assertions you need.
import { spawn } from 'node:child_process'

const CHROME = process.env.CHROME_PATH ||
  '/home/ubuntu/.cache/ms-playwright/chromium-1234/chrome-linux/chrome'
const PORT = 9333 + Math.floor(Math.random() * 200)
const [url, W = '375', H = '812'] = process.argv.slice(2)

const proc = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, `--window-size=${W},${H}`, 'about:blank',
], { stdio: 'ignore' })

const sleep = ms => new Promise(r => setTimeout(r, ms))

let target
for (let i = 0; i < 80; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
    target = list.find(t => t.type === 'page')
    if (target) break
  } catch {}
  await sleep(250)
}
if (!target) { proc.kill(); throw new Error('no CDP target') }

const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise(r => ws.addEventListener('open', r, { once: true }))

let id = 0
const pending = new Map()
const errors = []
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data)
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
  if (m.method === 'Runtime.exceptionThrown') errors.push('EXC ' + m.params.exceptionDetails.text)
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push('LOG ' + m.params.entry.text)
})
const send = (method, params = {}) =>
  new Promise(res => { const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })) })
const evalJS = async expression => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (r.result?.exceptionDetails) return { error: r.result.exceptionDetails.text }
  return r.result?.result?.value
}

await send('Page.enable')
await send('Runtime.enable')
await send('Log.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: Number(W), height: Number(H), deviceScaleFactor: 1, mobile: Number(W) < 600,
})
await send('Page.navigate', { url })
await sleep(2500)

// --- assertions: extend this expression per task -------------------------
const probes = await evalJS(`(() => {
  const box = sel => { const el = document.querySelector(sel); if (!el) return null
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el)
    return { w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right),
             display: cs.display, disabled: el.disabled === true, text: (el.textContent || '').trim().slice(0, 40) } }
  return { nav: box('header nav'), primary: box('.primary'), footerDisabled: box('#dispatch-item') }
})()`)
// ------------------------------------------------------------------------

const layout = await evalJS(`({ docScrollW: document.documentElement.scrollWidth,
  horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth })`)

console.log(JSON.stringify({ ...layout, errors, probes }, null, 2))
ws.close(); proc.kill()
