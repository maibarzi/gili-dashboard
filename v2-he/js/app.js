import { api } from './api/index.js';
import { can, ROLE_LABELS } from './auth.js';
import { esc, icon, renderIcons, toast, DAYS, MONTHS, upgradeModalHtml } from './ui.js';
import { getPlan, setPlan, isStarter } from './plan.js';
import * as login from './views/login.js';
import * as termine from './views/termine.js';
import * as kundinnen from './views/kundinnen.js';
import * as kundin from './views/kundin.js';
import * as nachrichten from './views/nachrichten.js';
import * as chat from './views/chat.js';
import * as einnahmen from './views/einnahmen.js';
import * as einstellungen from './views/einstellungen.js';

const TABS = [
  { id: 'termine', label: 'תורים', icon: 'calendar', href: '#/termine' },
  { id: 'kundinnen', label: 'לקוחות', icon: 'users', href: '#/kundinnen' },
  { id: 'nachrichten', label: 'הודעות', icon: 'message-circle', href: '#/nachrichten' },
  { id: 'einnahmen', label: 'הכנסות', icon: 'trending-up', href: '#/einnahmen', perm: 'view_income' },
];

const ROUTES = [
  { re: /^\/termine$/, view: termine, tab: 'termine' },
  { re: /^\/kundinnen$/, view: kundinnen, tab: 'kundinnen' },
  { re: /^\/nachrichten(?:\/(chats|geplant|gesendet))?$/, view: nachrichten, tab: 'nachrichten' },
  { re: /^\/einnahmen$/, view: einnahmen, tab: 'einnahmen', perm: 'view_income' },
  { re: /^\/kundin\/([\w:-]+)$/, view: kundin, overlay: true },
  { re: /^\/chat\/([\w:-]+)$/, view: chat, overlay: true },
  { re: /^\/einstellungen$/, view: einstellungen, overlay: true, perm: 'edit_settings' },
];

const $ = sel => document.querySelector(sel);
let session = null;
let lastTabHash = '#/termine';
const history = [];
const cache = {};

function match(hash) {
  const path = hash.replace(/^#/, '') || '/termine';
  for (const r of ROUTES) {
    const m = path.match(r.re);
    if (m) return { ...r, params: m.slice(1).filter(Boolean) };
  }
  return null;
}

function ctxFor(route, target) {
  return {
    api, cache, session,
    salonId: session.salonId,
    role: session.role,
    params: route.params,
    can: p => can(session.role, p),
    pendingCount: cache.pendingCount || 0,
    plan: getPlan(),
    starter: isStarter(),
    refresh: () => draw(route, target),
  };
}

async function draw(route, target) {
  if (!route.overlay) await updatePendingCount();
  const ctx = ctxFor(route, target);
  try {
    const html = await route.view.render(ctx);
    const el = document.createElement('div');
    el.className = 'view';
    el.innerHTML = html;
    target.replaceChildren(el);
    route.view.mount?.(el, ctx);
    renderIcons();
  } catch (err) {
    console.error(err);
    target.innerHTML = `<div class="empty">לא הצלחנו לטעון.<br><small>${esc(err.message)}</small></div>`;
  }
}

async function updatePendingCount() {
  if (!can(session.role, 'manage_queue')) return;
  const items = await api.listQueue(session.salonId, { days: 7 });
  cache.pendingCount = items.filter(i => i.status === 'pending').length;
  const dot = document.querySelector('[data-tab="nachrichten"] .nav-count');
  if (dot) { dot.textContent = cache.pendingCount; dot.hidden = !cache.pendingCount; }
}

async function route() {
  if (!session || /access_token=|error_description=/.test(location.hash)) return;
  const hash = location.hash || '#/termine';
  if (history.at(-2) === hash) history.pop(); else history.push(hash);

  const r = match(hash);
  if (!r || (r.perm && !can(session.role, r.perm))) { location.replace('#/termine'); return; }

  const overlay = $('#overlay');
  if (r.overlay) {
    overlay.classList.add('open');
    document.body.classList.add('no-scroll');
    if (!$('#main').firstChild) await draw(match(lastTabHash), $('#main'));
    await draw(r, overlay);
    overlay.scrollTop = 0;
  } else {
    overlay.classList.remove('open');
    overlay.replaceChildren();
    document.body.classList.remove('no-scroll');
    const tabChanged = !lastTabHash.startsWith(`#/${r.tab}`);
    lastTabHash = hash;
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === r.tab));
    await draw(r, $('#main'));
    if (tabChanged) window.scrollTo(0, 0);
  }
}

function back() {
  if (history.length > 1) window.history.back();
  else location.hash = lastTabHash;
}

function renderShell() {
  const now = new Date();
  const salon = session.memberships.find(m => m.salon_id === session.salonId).salon;
  const multi = session.memberships.length > 1;
  $('#app').innerHTML = `
    ${api.isDemo ? `<div class="demo-banner">
      <span>דמו עם נתונים בדויים</span>
      <div class="plan-toggle" role="group" aria-label="מסלול">
        <button type="button" class="plan-opt ${getPlan() === 'starter' ? 'active' : ''}" data-plan="starter">Starter · ₪120</button>
        <button type="button" class="plan-opt ${getPlan() === 'pro' ? 'active' : ''}" data-plan="pro">Pro · ₪250</button>
      </div>
    </div>` : api.label ? `<div class="demo-banner">${esc(api.label)}</div>` : ''}
    <header class="header">
      <div class="header-logo" dir="ltr">Gili<span>.</span></div>
      <div class="header-right">
        <button class="header-salon ${multi ? 'switch' : ''}" data-action="switch-salon">
          ${esc(salon.name)}${multi ? icon('chevrons-up-down', 12) : ''}
        </button>
        <div class="header-date">${DAYS[now.getDay()]}, ${now.getDate()} ב${MONTHS[now.getMonth()]}</div>
      </div>
      ${can(session.role, 'edit_settings') ? `<a class="header-btn" href="#/einstellungen" aria-label="הגדרות">${icon('settings', 17)}</a>` : ''}
      <button class="header-btn" data-action="account" aria-label="חשבון">${icon('user', 17)}</button>
    </header>
    <nav class="nav">
      ${TABS.filter(t => !t.perm || can(session.role, t.perm)).map(t => `
        <a class="nav-btn" data-tab="${t.id}" href="${t.href}">
          <span class="nav-icon">${icon(t.icon, 18)}<span class="nav-count" hidden></span></span>${t.label}
        </a>`).join('')}
    </nav>
    <main id="main" class="content"></main>`;
  renderIcons();
}

function openUpgradeModal() {
  document.querySelector('.upgrade-backdrop')?.remove();
  const wrap = document.createElement('div');
  wrap.innerHTML = upgradeModalHtml();
  const el = wrap.firstElementChild;
  document.body.appendChild(el);
  renderIcons();
}

function applyPlan(plan) {
  setPlan(plan);
  document.querySelector('.upgrade-backdrop')?.remove();
  if (!session) return;
  renderShell();
  route();
}

function sheet(html) {
  const el = document.createElement('div');
  el.className = 'sheet-backdrop';
  el.innerHTML = `<div class="sheet">${html}</div>`;
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-close]')) el.remove(); });
  document.body.appendChild(el);
  renderIcons();
  return el;
}

async function start() {
  let error = '';
  try { session = await api.auth.getSession(); } catch (err) { session = null; error = err.message; }
  if (!session) {
    $('#app').innerHTML = await login.render(api, error);
    renderIcons();
    return;
  }
  // Coming back from a sign-in link: Supabase has read the tokens, clear them from the URL.
  if (/access_token=|error_description=/.test(location.hash)) window.history.replaceState(null, '', location.pathname + location.search + '#/termine');
  renderShell();
  await route();
}

document.addEventListener('click', e => {
  const planBtn = e.target.closest('[data-plan]');
  if (planBtn) { e.preventDefault(); return applyPlan(planBtn.dataset.plan); }
  if (e.target.closest('[data-upgrade-confirm]')) { e.preventDefault(); return applyPlan('pro'); }
  if (e.target.classList?.contains('upgrade-backdrop') || e.target.closest('button[data-upgrade-close]')) {
    document.querySelector('.upgrade-backdrop')?.remove();
    return;
  }
  if (e.target.closest('[data-upgrade-pro]')) { e.preventDefault(); e.stopPropagation(); return openUpgradeModal(); }
  if (!isStarter()) return;
  const locked = e.target.closest('[data-pro-lock]');
  if (!locked) return;
  if (e.target.closest('button, input, select, textarea, label, .switch, .day-pick, .radio')) {
    e.preventDefault();
    e.stopPropagation();
    openUpgradeModal();
  }
}, true);

document.addEventListener('change', e => {
  if (!isStarter()) return;
  if (e.target.closest('[data-pro-lock]')) {
    e.preventDefault();
    e.stopPropagation();
    openUpgradeModal();
  }
}, true);

document.addEventListener('click', async e => {
  const user = e.target.closest('[data-user]');
  if (user) { await api.auth.signIn(user.dataset.user); history.length = 0; return start(); }

  const action = e.target.closest('[data-action]')?.dataset.action;
  if (action === 'back') return back();
  if (action === 'demo-contact') { e.stopPropagation(); return toast('בדמו זה כבוי'); }
  if (action === 'switch-salon' && session.memberships.length > 1) {
    const s = sheet(`<div class="sheet-title">בחרי סטודיו</div>${session.memberships.map(m => `
      <button class="sheet-item ${m.salon_id === session.salonId ? 'active' : ''}" data-salon-id="${m.salon_id}">
        <b>${esc(m.salon.name)}</b><span>${ROLE_LABELS[m.role]}</span></button>`).join('')}`);
    s.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-salon-id]');
      if (!b) return;
      await api.auth.switchSalon(b.dataset.salonId);
      s.remove();
      session = await api.auth.getSession();
      Object.keys(cache).forEach(k => delete cache[k]);
      renderShell();
      if (location.hash === '#/termine') route(); else location.hash = '#/termine';
    });
    return;
  }
  if (action === 'account') {
    const s = sheet(`<div class="sheet-title">${esc(session.user.name)}</div>
      <div class="sheet-sub">${esc(session.user.email)} · ${ROLE_LABELS[session.role]}</div>
      <button class="sheet-item" data-signout>${icon('log-out', 16)} <b>התנתקי</b></button>`);
    s.addEventListener('click', async ev => {
      if (!ev.target.closest('[data-signout]')) return;
      await api.auth.signOut();
      s.remove();
      session = null;
      location.hash = '';
      start();
    });
    return;
  }

  // Cards link via data-href so they can contain buttons; buttons and links inside win.
  const link = e.target.closest('[data-href]');
  if (link && !e.target.closest('button, a, input, select, textarea, label')) location.hash = link.dataset.href;
});

// Sign-in: first the e-mail (a code is sent), then the code.
let loginEmail = '';
document.addEventListener('submit', async e => {
  const form = e.target.closest('[data-login-email], [data-login-code]');
  if (!form) return;
  e.preventDefault();
  const button = form.querySelector('button[type=submit]');
  const error = form.querySelector('[data-error]');
  button.disabled = true;
  error.textContent = '';
  try {
    if (form.matches('[data-login-email]')) {
      loginEmail = form.email.value.trim();
      await api.auth.sendLoginCode(loginEmail);
      $('#app').innerHTML = login.renderCode(api, loginEmail);
      $('#code').focus();
    } else {
      await api.auth.verifyLoginCode(loginEmail, form.code.value.replace(/\D/g, ''));
      history.length = 0;
      await start();
    }
  } catch (err) {
    error.textContent = err.message;
    button.disabled = false;
  }
});

document.addEventListener('click', async e => {
  const a = e.target.closest('[data-login-action]')?.dataset.loginAction;
  if (a === 'other-email') { $('#app').innerHTML = await login.render(api); return; }
  if (a === 'resend') {
    try { await api.auth.sendLoginCode(loginEmail); toast('נשלח קוד חדש'); }
    catch (err) { toast(err.message); }
  }
});

// A failed save should never pass silently.
window.addEventListener('unhandledrejection', e => toast(`שגיאה: ${e.reason?.message || e.reason}`));

window.addEventListener('hashchange', route);
start();
