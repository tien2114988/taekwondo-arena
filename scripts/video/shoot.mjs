/**
 * Quay phim demo. Cần `npm run dev` đang chạy, Chrome và ffmpeg.
 *   node --experimental-websocket scripts/video/shoot.mjs <file.mp4>              quay đủ
 *   node --experimental-websocket scripts/video/shoot.mjs <thư mục> --every 12 [--from 0 --to 600]   chỉ lấy khung xem thử
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [target, ...rest] = process.argv.slice(2), arg = (k, d) => { const i = rest.indexOf('--' + k); return i < 0 ? d : +rest[i + 1]; };
const every = arg('every', 0), from = arg('from', 0), here = import.meta.dirname, tmp = mkdtempSync(join(tmpdir(), 'tkd-film-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + join(tmp, 'profile'), '--window-size=1920,1080', '--force-device-scale-factor=1', '--hide-scrollbars', '--use-angle=metal', '--mute-audio', '--no-first-run', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const port = await new Promise((ok, no) => { let s = ''; chrome.stderr.on('data', (d) => { const m = /ws:\/\/127\.0\.0\.1:(\d+)/.exec((s += d)); if (m) ok(m[1]); }); chrome.on('exit', () => no(new Error('Chrome không mở được'))); });
try {
  const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((p) => p.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl), wait = new Map();
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0;
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data), w = wait.get(m.id); if (w) { wait.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result); } });
  const cdp = (method, params = {}) => new Promise((ok, no) => { wait.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params })); });
  const run = async (expression) => { const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: readFileSync(join(here, 'shim.js'), 'utf8') });
  await cdp('Page.navigate', { url: 'http://127.0.0.1:5173/scripts/video/stage.html' });
  await run('new Promise((ok) => { const i = setInterval(() => { if (window.frames[0]?.__game && window.frames[1]?.__game) { clearInterval(i); ok(); } }, 100); })');
  await run(`frames[0].eval("import('/scripts/video/film.js')").then((m) => { window.film = m; })`);
  await run(`frames[1].eval("import('/scripts/video/film.js')").then(() => 1)`);
  const { TOTAL, shots } = await run('film.info()'), to = Math.min(TOTAL, arg('to', TOTAL));
  console.log(TOTAL, 'khung', (TOTAL / 60).toFixed(1) + 's', JSON.stringify(shots));
  const snap = async () => Buffer.from((await cdp('Page.captureScreenshot', { format: 'jpeg', quality: every ? 80 : 97 })).data, 'base64');
  if (every) {
    mkdirSync(target, { recursive: true });
    if (from) await run(`film.frames(${from}, false)`);
    for (let n = from; n < to;) { n = await run(`film.frames(${n === from ? 1 : every})`); writeFileSync(join(target, String(n - 1).padStart(5, '0') + '.jpg'), await snap()); if (n >= TOTAL) break; }
    if (to === TOTAL) writeFileSync(join(target, 'a.wav'), Buffer.from(await run('film.audio()'), 'base64'));
    writeFileSync(join(target, 'log.json'), JSON.stringify((await run('film.info()')).log));
  } else {
    const video = join(tmp, 'v.mp4'), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-maxrate', '10M', '-bufsize', '20M', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', video], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((ok, no) => ff.on('exit', (c) => (c ? no(new Error('ffmpeg ' + c)) : ok()))), t0 = Date.now();
    for (let n = 0; n < TOTAL;) { n = await run('film.frames(1)'); if (!ff.stdin.write(await snap())) await new Promise((r) => ff.stdin.once('drain', r)); if (n % 300 === 0) console.log(n, ((Date.now() - t0) / n).toFixed(0) + ' ms/khung'); }
    ff.stdin.end();
    await done;
    const wav = join(tmp, 'a.wav');
    writeFileSync(wav, Buffer.from(await run('film.audio()'), 'base64'));
    await new Promise((ok, no) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-i', wav, '-c:v', 'copy', '-af', 'volume=2.5dB,alimiter=limit=0.72:level=false', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', target], { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error('ffmpeg ' + c)) : ok())));
    console.log('xong', target);
  }
  ws.close();
} finally { chrome.kill(); await new Promise((r) => setTimeout(r, 500)); rmSync(tmp, { recursive: true, force: true }); }
process.exit(0);
