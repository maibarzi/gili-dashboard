// Clicks through the Hebrew dashboard in demo mode.
// Usage: node v2-he/tests/ui.test.mjs [screenshot-dir]
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = await import('playwright').catch(() => import('/tmp/pw/node_modules/playwright/index.mjs'));

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = createServer((req, res) => {
  const path = join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!existsSync(path)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[extname(path)] || 'text/plain' });
  res.end(readFileSync(path));
}).listen(0);
const base = `http://localhost:${server.address().port}/v2-he/`;

let failures = 0;
const check = (cond, label) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${label}`); if (!cond) failures++; };
const browser = await chromium.launch();

async function open(viewport) {
  const p = await browser.newPage({ viewport });
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = async name => { if (shots) await p.screenshot({ path: join(shots, `${name}.png`), fullPage: true }); };
  return { p, errors, shot };
}
const visit = async (p, hash) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForTimeout(400); };

{
  const { p, errors, shot } = await open({ width: 1440, height: 900 });
  await p.goto(base + '?demo=1');
  await p.waitForSelector('[data-user="u_maya"]');
  check((await p.getAttribute('html', 'dir')) === 'rtl', 'html dir is rtl');
  check((await p.getAttribute('html', 'lang')) === 'he', 'html lang is he');
  check((await p.textContent('.pin-logo')).includes('Gili'), 'brand stays Gili.');
  await shot('login-desktop');
  await p.click('[data-user="u_maya"]');
  await p.waitForSelector('.nav');
  check((await p.textContent('.header-logo')).includes('Gili'), 'header brand Gili.');
  check((await p.textContent('.nav')).includes('לקוחות'), 'clients tab in Hebrew');
  await visit(p, '#/kundinnen');
  await p.waitForSelector('.card');
  check((await p.textContent('#main')).includes('לקוחות'), 'clients list heading');
  await shot('clients-desktop');
  for (const h of ['#/nachrichten/chats', '#/nachrichten/geplant', '#/nachrichten/gesendet', '#/einnahmen', '#/einstellungen']) await visit(p, h);
  await visit(p, '#/einstellungen');
  await p.waitForSelector('.overlay.open');
  check((await p.textContent('.overlay')).includes('הגדרות'), 'settings overlay in Hebrew');
  check((await p.textContent('.overlay')).includes('הזמנות לחזור'), 'return-invite settings use natural Hebrew');
  await shot('settings-desktop');
  await visit(p, '#/kundinnen');
  await p.click('.card[data-href^="#/kundin/"]');
  await p.waitForSelector('.overlay.open .stat-grid');
  await shot('client-desktop');
  check(errors.length === 0, `demo desktop: no console errors ${errors.join(' | ')}`);
}

{
  const { p, errors, shot } = await open({ width: 390, height: 844 });
  await p.goto(base + '?demo=1');
  await p.click('[data-user="u_maya"]');
  await p.waitForSelector('.nav');
  await visit(p, '#/kundinnen');
  await p.waitForSelector('.card');
  await shot('clients-mobile');
  await visit(p, '#/einstellungen');
  await p.waitForSelector('.overlay.open');
  await shot('settings-mobile');
  for (const h of ['#/nachrichten/chats', '#/nachrichten/geplant', '#/einnahmen', '#/termine']) await visit(p, h);
  check(errors.length === 0, `demo mobile: no console errors ${errors.join(' | ')}`);
}

await browser.close();
server.close();
console.log(failures ? `\n${failures} FAILED` : '\nALL CHECKS PASSED');
process.exit(failures ? 1 : 0);
