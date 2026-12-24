/** Mở Chrome ẩn, cho nó dựng một đoạn trong synth.js rồi ghi ra WAV. node --experimental-websocket render.mjs <crowd|theme> <file> */
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [, , name, file] = process.argv, base = process.env.BASE || 'http://127.0.0.1:5173/';
const chrome = spawn(process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'tkd-audio-')), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
process.on('exit', () => chrome.kill());
const port = await new Promise((ok) => { let s = ''; chrome.stderr.on('data', (d) => { const m = /127\.0\.0\.1:(\d+)/.exec((s += d)); if (m) ok(m[1]); }); });
const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((p) => p.type === 'page'), ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const wait = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); wait.get(m.id)?.(m); });
const cdp = (method, params) => new Promise((ok) => { wait.set(++id, ok); ws.send(JSON.stringify({ id, method, params })); });
await cdp('Page.navigate', { url: base });
await new Promise((r) => setTimeout(r, 1500));
const r = await cdp('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `import('/scripts/audio/synth.js').then((m) => m.wav('${name}')).then((u) => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); })` });
if (!r.result?.result?.value) throw new Error(JSON.stringify(r).slice(0, 500));
writeFileSync(file, Buffer.from(r.result.result.value, 'base64'));
process.exit(0);
