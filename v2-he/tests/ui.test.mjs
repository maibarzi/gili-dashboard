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
  check((await p.textContent('.demo-banner')).includes('Starter'), 'demo defaults to Starter');
  check(await p.$('.plan-opt.active[data-plan="starter"]') !== null, 'Starter toggle is active by default');
  await visit(p, '#/kundinnen');
  await p.waitForSelector('.card');
  check((await p.textContent('#main')).includes('לקוחות'), 'clients list heading');
  check(await p.$('.card-tag.locked-pro') !== null, 'Starter client rows mute locked Pro message lines');
  check((await p.$$eval('.card-tag.locked-pro', els => els.map(e => e.textContent).join(' '))).includes('בקשת ביקורת בגוגל')
    || (await p.textContent('#main')).includes('הזמנה לחזור'), 'locked Pro lines use the Google review label or return invite');
  check((await p.textContent('.chips')).includes('Pro'), 'due filter shows Pro badge in Starter');
  await p.click('[data-filter="due"]');
  await p.waitForTimeout(300);
  check((await p.textContent('#main')).includes('זמין במסלול Pro'), 'due filter shows Pro upgrade banner');
  await shot('clients-desktop');
  for (const h of ['#/nachrichten/chats', '#/nachrichten/geplant', '#/nachrichten/gesendet', '#/einnahmen', '#/einstellungen']) await visit(p, h);
  await visit(p, '#/nachrichten/geplant');
  check((await p.textContent('#main')).includes('זמין במסלול Pro'), 'planned queue is locked in Starter');
  await p.click('#main [data-queue], #main [data-approve-all], #main [data-upgrade-pro]');
  await p.waitForSelector('.upgrade-modal');
  check((await p.textContent('.upgrade-modal')).includes('₪250/חודש'), 'upgrade modal opens from locked queue');
  await p.click('button[data-upgrade-close]');
  await visit(p, '#/einstellungen');
  await p.waitForSelector('.overlay.open');
  check((await p.textContent('.overlay')).includes('הגדרות'), 'settings overlay in Hebrew');
  check((await p.textContent('.overlay')).includes('הזמנות לחזור'), 'return-invite settings use natural Hebrew');
  check((await p.textContent('.overlay')).includes('שדרגי ל-Pro'), 'settings automation is locked in Starter');
  await shot('settings-desktop');
  await visit(p, '#/kundinnen');
  await p.click('[data-filter="all"]');
  await p.waitForTimeout(200);
  await p.click('.card[data-href^="#/kundin/"]');
  await p.waitForSelector('.overlay.open .stat-grid');
  check((await p.textContent('.overlay')).includes('Pro · ₪250/חודש'), 'client card locks Pro messaging');
  await shot('client-desktop');
  await p.click('[data-action="back"]');
  await p.waitForTimeout(300);
  await p.click('.plan-opt[data-plan="pro"]');
  await p.waitForSelector('.nav');
  check(await p.$('.plan-opt.active[data-plan="pro"]') !== null, 'Pro toggle switches plan');
  await visit(p, '#/kundinnen');
  check(await p.$('.card-tag.locked-pro') === null, 'Pro client rows keep active scheduled message lines');
  await visit(p, '#/nachrichten/geplant');
  check(!(await p.textContent('#main')).includes('זמין במסלול Pro · ₪250/חודש') || await p.$('#main [data-queue]') !== null, 'Pro unlocks planned queue actions');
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
  await p.click('.plan-opt[data-plan="pro"]');
  await p.waitForSelector('.nav');
  for (const h of ['#/kundinnen', '#/nachrichten/geplant', '#/einnahmen', '#/einstellungen']) await visit(p, h);
  await visit(p, '#/kundinnen');
  await p.evaluate(() => { location.hash = '#/kundinnen'; });
  await p.waitForTimeout(200);
  await p.click('.card[data-href^="#/kundin/"]');
  await p.waitForSelector('.overlay.open .stat-grid');
  check(errors.length === 0, `demo mobile: no console errors ${errors.join(' | ')}`);
}

await browser.close();
server.close();
console.log(failures ? `\n${failures} FAILED` : '\nALL CHECKS PASSED');
process.exit(failures ? 1 : 0);
