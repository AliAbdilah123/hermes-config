#!/usr/bin/env node
// Dependency-free DOM probe over the Chrome DevTools Protocol.
//
// Screenshot review is advisory: a vision model will report elements that do not
// exist and miss clipping that does. This returns measured truth — bounding
// boxes, computed styles, horizontal overflow, console errors — so a visual
// finding can be confirmed or dismissed before you edit CSS.
//
//   node cdp-dom-probe.mjs <url> <width> <height> [selector...]
//
// Requires only a Chromium binary and Node >= 22 (global WebSocket + fetch).
// No playwright/puppeteer install.
//
// Exits 1 if the page has horizontal overflow or any console error.

import { spawn } from 'node:child_process'

const CHROME =
  process.env.CHROME_BIN ||
  '/home/ubuntu/.cache/ms-playwright/chromium-1234/chrome-linux/chrome'
const [url, w = '375', h = '812', ...selectors] = process.argv.slice(2)
if (!url) {
  console.error('usage: node cdp-dom-probe.mjs <url> <width> <height> [selector...]')
  process.exit(2)
}
const PORT = 9400 + Math.floor(Math.random() * 400)
const sleep = ms => new Promise(r => setTimeout(r, ms))

const proc = spawn(
  CHROME,
  [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    '--hide-scrollbars',
    `--remote-debugging-port=${PORT}`,
    `--window-size=${w},${h}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
)

let target
for (let i = 0; i < 80; i++) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
    target = list.find(t => t.type === 'page')
    if (target) break
  } catch {}
  await sleep(250)
}
if (!target) {
  console.error('chromium did not expose a debugging target')
  proc.kill()
  process.exit(2)
}

const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise(r => ws.addEventListener('open', r, { once: true }))

let id = 0
const pending = new Map()
const errors = []
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data)
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m)
    pending.delete(m.id)
  }
  if (m.method === 'Runtime.exceptionThrown')
    errors.push('EXC ' + m.params.exceptionDetails.text)
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error')
    errors.push('LOG ' + m.params.entry.text)
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    errors.push('CONSOLE ' + JSON.stringify(m.params.args))
})

const send = (method, params = {}) =>
  new Promise(res => {
    const n = ++id
    pending.set(n, res)
    ws.send(JSON.stringify({ id: n, method, params }))
  })

const evaluate = async expression => {
  const r = await send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  })
  if (r.result?.exceptionDetails)
    return { __error: r.result.exceptionDetails.text }
  return r.result?.result?.value
}

await send('Page.enable')
await send('Runtime.enable')
await send('Log.enable')
await send('Emulation.setDeviceMetricsOverride', {
  width: Number(w),
  height: Number(h),
  deviceScaleFactor: 1,
  mobile: Number(w) < 600,
})
await send('Page.navigate', { url })
await sleep(2500)

const base = await evaluate(`(() => {
  const de = document.documentElement
  return {
    title: document.title,
    finalUrl: location.href,
    clientW: de.clientWidth,
    scrollW: de.scrollWidth,
    horizontalOverflow: de.scrollWidth > de.clientWidth,
    bodyOverflowX: getComputedStyle(document.body).overflowX,
  }
})()`)

// Elements whose right edge extends past the viewport — the usual cause of a
// mobile horizontal scrollbar, and invisible in a scaled-down screenshot.
const bleed = await evaluate(`(() => {
  const vw = document.documentElement.clientWidth, out = []
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect()
    if (!r.width || !r.height) continue
    if (r.right > vw + 1 || r.left < -1) {
      out.push({
        tag: el.tagName.toLowerCase(),
        id: el.id || undefined,
        cls: el.className && String(el.className).slice(0, 60),
        left: Math.round(r.left),
        right: Math.round(r.right),
        text: (el.textContent || '').trim().slice(0, 40),
      })
    }
  }
  return out.slice(0, 25)
})()`)

const probes = []
for (const sel of selectors) {
  const r = await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(sel)})
    if (!el) return { selector: ${JSON.stringify(sel)}, found: false }
    const b = el.getBoundingClientRect(), cs = getComputedStyle(el)
    return {
      selector: ${JSON.stringify(sel)},
      found: true,
      text: (el.textContent || '').trim().slice(0, 60),
      box: { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) },
      disabled: 'disabled' in el ? el.disabled : undefined,
      ariaDisabled: el.getAttribute('aria-disabled'),
      opacity: cs.opacity,
      display: cs.display,
      visibility: cs.visibility,
      color: cs.color,
      background: cs.backgroundColor,
      backgroundImage: cs.backgroundImage.slice(0, 60),
      inViewport: b.left >= -1 && b.right <= document.documentElement.clientWidth + 1,
    }
  })()`)
  probes.push(r)
}

console.log(JSON.stringify({ ...base, bleed, probes, errors }, null, 2))
ws.close()
proc.kill()
process.exit(base.horizontalOverflow || errors.length ? 1 : 0)
