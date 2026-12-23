import { esc, relative, formatWhen, stateBadge, KIND_LABELS, empty, proPill, proBanner, proLock, icon, renderIcons } from '../ui.js';

const FILTERS = [
  ['all', 'הכל', () => true],
  ['due', 'להזמין', c => c.state === 'due'],
  ['upcoming', 'תור מתוכנן', c => c.state === 'upcoming'],
  ['invited', 'הוזמנו', c => c.state === 'invited'],
  ['quiet', 'בלי הודעות', c => ['blocked', 'paused', 'excluded', 'no_consent', 'handoff', 'off'].includes(c.state)],
];
const view = { filter: 'all', q: '' };

export async function render(ctx) {
  const clients = await ctx.api.listClients(ctx.salonId);
  ctx.cache.clients = clients;
  ctx.cache.starter = ctx.starter;
  return `
    <div class="search-wrap">
      <input class="search" type="search" placeholder="שם או מספר טלפון" value="${esc(view.q)}" data-search>
    </div>
    <div class="chips">
      ${FILTERS.map(([id, label, fn]) =>
        `<button class="chip ${view.filter === id ? 'active' : ''}" data-filter="${id}">${label}${ctx.starter && id === 'due' ? ` ${proPill()}` : ''} <span class="chip-count">${clients.filter(fn).length}</span></button>`).join('')}
    </div>
    <div data-list>${list(clients, ctx.starter)}</div>`;
}

function list(clients, starter = false) {
  const fn = FILTERS.find(f => f[0] === view.filter)[2];
  const q = view.q.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, '');
  const shown = clients
    .filter(fn)
    .filter(c => !q || c.name.toLowerCase().includes(q) || (qDigits && c.phone.replace(/\D/g, '').includes(qDigits)))
    .sort((a, b) => view.filter === 'due'
      ? (a.next_item?.at || '').localeCompare(b.next_item?.at || '')
      : (b.last_visit_at || '').localeCompare(a.last_visit_at || ''));
  if (!shown.length) return empty('לא נמצאו לקוחות');
  const cards = `<div class="section-label">${shown.length} לקוחות</div>` + shown.map(c => `
    <div class="card" data-href="#/kundin/${c.id}">
      <div class="avatar">${esc(initials(c.name))}</div>
      <div class="card-info">
        <div class="card-name">${esc(c.name)}</div>
        <div class="card-sub">${c.last_visit_at ? `ביקור אחרון ${relative(c.last_visit_at)} · ${esc(c.last_service)}` : 'עדיין לא ביקרה'}</div>
        ${c.next_item && c.next_item.status !== 'skipped'
          ? starter
            ? `<div class="card-tag locked-pro">${icon('lock', 11)} ${KIND_LABELS[c.next_item.kind]} ${formatWhen(c.next_item.at)} ${proPill()}</div>`
            : `<div class="card-tag">${KIND_LABELS[c.next_item.kind]} ${formatWhen(c.next_item.at)}</div>`
          : c.next_appointment_at ? `<div class="card-tag green">תור ${formatWhen(c.next_appointment_at)}</div>` : ''}
      </div>
      <div class="card-right">${stateBadge(c.state)}</div>
    </div>`).join('');
  if (starter && view.filter === 'due') {
    return proBanner('הזמנות אוטומטיות לחזור הן חלק ממסלול Pro. כאן רואים למי הגיע הזמן לחזור.') + proLock(cards);
  }
  return cards;
}

export const initials = name => name.split(' ').map(p => p[0]).slice(0, 2).join('');

export function mount(el, ctx) {
  el.addEventListener('click', e => {
    const chip = e.target.closest('[data-filter]');
    if (chip) { view.filter = chip.dataset.filter; ctx.refresh(); }
  });
  el.querySelector('[data-search]').addEventListener('input', e => {
    view.q = e.target.value;
    el.querySelector('[data-list]').innerHTML = list(ctx.cache.clients, ctx.cache.starter);
    renderIcons();
  });
}
