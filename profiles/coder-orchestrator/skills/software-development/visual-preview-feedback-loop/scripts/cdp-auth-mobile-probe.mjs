#!/usr/bin/env node
// Authenticated mobile viewport screenshot + measurements, dependency-free (CDP).
//
// The bundled cdp-dom-probe.mjs covers anonymous pages: no cookies, no screenshot.
// Almost every real web app gates its interesting route behind a session, so this is
// the companion for "verify the exact mobile screen after login".
//
//   node cdp-auth-mobile-probe.mjs <url> <width> <height> <out.png> [cookieName=value] [selectors...]
//
// Get the cookie without a browser: register/login over plain HTTP, read the jar.
//   curl -c jar -H 'Content-Type: application/json' -d '{"email":...,"password":...}' $BASE/api/auth/register
//   COOKIE=$(awk '$6=="sid"{print $6"="$7}' jar | tail -1)
//
// Requires Chromium + Node >= 22 (global WebSocket/fetch). Set CHROME_BIN to override.
// Prints JSON: viewport vs scrollWidth, per-element bleed, undersized tap targets, selector boxes.

import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const CHROME = process.env.CHROME_BIN || '/home/ubuntu/.cache/ms-playwright/chromium-1234/chrome-linux/chrome'
const [url, w = '390', h = '844', out = '/tmp/mobile.png', cookieArg = '', ...selectors] = process.argv.slice(2)
if (!url) {
  console.error('usage: node cdp-auth-mobile-probe.mjs <url> <width> <height> <out.png> [name=value] [selector...]')
  process.exit(2)
}
const PORT = 9400 + Math.floor(Math.random() * 400)
const sleep = ms => new Promise(r => setTimeout(r, ms))

const host = new URL(url).hostname
const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, `--window-size=${w},${h}`, 'about:blank'], { stdio: 'ignore' })
let target
for (let i = 0; i < 80; i++) {
  try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); target = list.find(t => t.type === 'page'); if (target) break } catch {}
  await sleep(250)
}
if (!target) { console.error('chromium exposed no debugging target'); proc.kill(); process.exit(2) }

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
const send = (method, params = {}) => new Promise(res => { const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params })) })
const evaluate = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.result?.value

await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable'); await send('Network.enable')
// Real device metrics, not a CSS-narrowed iframe: mobile:true drives the app's own breakpoints,
// viewport units and touch media queries. An iframe pinned to 375px reports innerWidth 375 but the
// outer page is still desktop, and a screenshot of it shows the desktop layout and chrome.
await send('Emulation.setDeviceMetricsOverride', { width: Number(w), height: Number(h), deviceScaleFactor: 2, mobile: Number(w) < 600 })

if (cookieArg.includes('=')) {
  const [name, ...rest] = cookieArg.split('=')
  await send('Network.setCookie', { name, value: rest.join('='), domain: host, path: '/', httpOnly: true, secure: url.startsWith('https'), sameSite: 'Lax' })
}

await send('Page.navigate', { url })
await sleep(4000) // SPA session check + data fetch; raise for slow APIs

const data = await evaluate(`(() => {
  const de = document.documentElement
  const box = el => { const r = el.getBoundingClientRect(); return { t: (el.textContent || '').trim().slice(0, 40), l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) } }
  const seen = new Set()
  const bleed = [...document.querySelectorAll('body *')]
    .filter(el => { const r = el.getBoundingClientRect(); return r.width && r.height && (r.right > de.clientWidth + 1 || r.left < -1) })
    .slice(0, 15).map(box)
  const targets = [...document.querySelectorAll('button, a[href], [role=button]')]
    .filter(el => { const r = el.getBoundingClientRect(); return r.width && r.height })
    .map(el => ({ ...box(el), label: el.getAttribute('aria-label') }))
    .filter(x => { const k = x.t + x.l; if (seen.has(k)) return false; seen.add(k); return true })
  return {
    finalUrl: location.href,
    heading: document.querySelector('h1')?.textContent?.trim(),
    viewportW: window.innerWidth,
    clientW: de.clientWidth,
    scrollW: de.scrollWidth,
    horizontalOverflow: de.scrollWidth > de.clientWidth,
    bleed,
    undersizedTargets: targets.filter(x => x.h < 44).slice(0, 15),
  }
})()`)

const probes = []
for (const sel of selectors) {
  probes.push(await evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(sel)})
    if (!el) return { selector: ${JSON.stringify(sel)}, found: false }
    const b = el.getBoundingClientRect(), cs = getComputedStyle(el)
    return { selector: ${JSON.stringify(sel)}, found: true, text: (el.textContent || '').trim().slice(0, 60),
      box: { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) },
      disabled: 'disabled' in el ? el.disabled : undefined, display: cs.display, visibility: cs.visibility }
  })()`))
}

const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
if (shot.result?.data) writeFileSync(out, Buffer.from(shot.result.data, 'base64'))
else errors.push('screenshot failed')

console.log(JSON.stringify({ ...data, probes, errors, screenshot: out }, null, 1))
ws.close(); proc.kill()
// Non-zero on structural failure so callers can chain `&&` into a vision check.
process.exit(data?.horizontalOverflow || !shot.result?.data ? 1 : 0)
