import { esc, badge, nis, icon, relative, formatDate, formatWhen, formatTime, overlayHeader, contactButtons,
  stateBadge, toggle, toast, messagePreview, KIND_LABELS, RESULT_META, QUEUE_META, CONV_META, dayKey, phoneLtr, proLock } from '../ui.js';

export async function render(ctx) {
  const { client, summary: s, pending, timeline, conversation, others = [] } = await ctx.api.getClient(ctx.salonId, ctx.params[0]);
  const canEdit = ctx.can('edit_client');
  // Someone who only chatted has no person record yet: only the number can be blocked.
  const canEditPerson = canEdit && !client.virtual;
  const canQueue = ctx.can('manage_queue');
  ctx.cache.client = client;

  const stats = `<div class="stat-grid">
      <div class="stat"><div class="stat-label">ביקור אחרון</div><div class="stat-value">${s.last_visit_at ? relative(s.last_visit_at) : '—'}</div></div>
      <div class="stat"><div class="stat-label">התור הבא</div><div class="stat-value">${s.next_appointment_at ? formatDate(s.next_appointment_at) : '—'}</div></div>
      <div class="stat"><div class="stat-label">ביקורים</div><div class="stat-value">${s.visits}</div></div>
      <div class="stat"><div class="stat-label">הכנסות</div><div class="stat-value">${nis(s.revenue)}</div></div>
    </div>`;

  const status = `<div class="panel">
      <div class="panel-row"><div><div class="panel-title">סטטוס</div><div class="panel-sub">${esc(s.state_reason)}</div></div>${stateBadge(s.state)}</div>
      ${others.length ? `<div class="panel-row stack"><div class="panel-sub">אותו מספר וואטסאפ: ${others.map(o =>
        `<a class="link inline" href="#/kundin/${o.id}">${esc(o.name)}</a>`).join(', ')}</div></div>` : ''}
    </div>`;

  const next = pending.length ? `<div class="section-label">הודעות מתוכננות</div>` + pending.map(p => `
      <div class="panel ${p.status === 'skipped' ? 'faded' : ''}">
        <div class="panel-row">
          <div><div class="panel-title">${KIND_LABELS[p.kind]} · ${formatWhen(p.at)}</div><div class="panel-sub">${esc(p.reason)}</div></div>
          ${badge(...QUEUE_META[p.status])}
        </div>
        ${messagePreview(p.preview)}
        ${canQueue ? `<div class="panel-actions">
          ${p.status === 'skipped'
            ? `<button class="btn-ghost" data-queue="reset" data-key="${p.key}">בטלי דילוג</button>`
            : `<button class="btn-ghost" data-queue="skip" data-key="${p.key}">דלגי</button>
               ${p.status === 'pending' ? `<button class="btn" data-queue="approve" data-key="${p.key}">אשרי</button>` : ''}`}
        </div>` : ''}
      </div>`).join('') : '';

  const pausedValue = client.paused_until ? dayKey(client.paused_until) : '';
  const prefs = `<div class="section-label">הודעות ללקוחה הזו</div>
    <div class="panel">
      <div class="panel-row"><div><div class="panel-title">הסכמה להזמנות</div>
        <div class="panel-sub">${client.marketing_consent ? esc(client.consent_source || 'יש הסכמה') : 'בלי הסכמה לא נשלחות הזמנות'}</div></div>
        ${toggle('marketing_consent', client.marketing_consent, ctx.starter || !canEdit || !client.contact_id || client.do_not_contact)}</div>
      <div class="panel-row"><div><div class="panel-title">הזמנות לחזור</div>
        <div class="panel-sub">עבור הלקוחה הזו</div></div>
        ${toggle('invites_enabled', client.invites_enabled, ctx.starter || !canEditPerson || client.do_not_contact)}</div>
      <div class="panel-row"><div><div class="panel-title">בקשות לביקורת</div><div class="panel-sub">ביום שאחרי התור</div></div>
        ${toggle('reviews_enabled', client.reviews_enabled, ctx.starter || !canEditPerson || client.do_not_contact)}</div>
      <div class="panel-row"><div><div class="panel-title">השהיה עד</div><div class="panel-sub">למשל בחופשה או בהריון</div></div>
        <div class="inline-field"><input type="date" data-pause value="${pausedValue}" ${ctx.starter || !canEditPerson ? 'disabled' : ''}>
        ${pausedValue && canEditPerson && !ctx.starter ? `<button class="icon-btn" data-unpause aria-label="בטלי השהיה">${icon('x', 14)}</button>` : ''}</div></div>
      <div class="panel-row"><div><div class="panel-title">לא ליצור קשר</div>
        <div class="panel-sub">${client.do_not_contact ? esc(client.dnc_reason || 'אין הודעות אוטומטיות') : 'חוסם את כל ההודעות האוטומטיות'}</div></div>
        ${toggle('do_not_contact', client.do_not_contact, ctx.starter || !canEdit)}</div>
    </div>`;
  const notes = `<div class="section-label">הערה</div>
    <div class="panel"><textarea class="note" data-note rows="2" placeholder="גלוי רק לצוות שלך" ${!canEditPerson ? 'disabled' : ''}>${esc(client.note)}</textarea></div>`;

  const items = timeline.map(t => {
    if (t.type === 'appointment') {
      const a = t.appointment;
      const label = a.status === 'cancelled' ? 'בוטל' : a.status === 'no_show' ? 'לא הגיעה' : a.done ? 'ביקור' : 'תור מתוכנן';
      return tl('calendar', `${label} · ${esc(a.service_name)}`, `${formatDate(a.starts_at)}, ${formatTime(a.starts_at)} · ${esc(a.staff_name)}${a.status === 'booked' ? ' · ' + nis(a.price) : ''}`,
        a.status === 'booked' ? (a.done ? '' : 'future') : 'muted');
    }
    if (t.type === 'chat') {
      return `<div class="tl-item" data-href="#/chat/${client.id}">${tlInner('message-circle', `צ׳אט · ${t.count} הודעות`, `${formatDate(t.at)} · ״${esc(t.first.slice(0, 60))}${t.first.length > 60 ? '…' : ''}״`)}</div>`;
    }
    const m = t.message;
    const res = m.result ? ` · ${RESULT_META[m.result][0]}` : '';
    return tl('send', `${KIND_LABELS[m.kind]} נשלחה${res}`, `${formatDate(m.at)}, ${formatTime(m.at)} · אוטומטי`);
  }).join('');

  const convBadge = conversation ? badge(...CONV_META[conversation.status]) : '';
  return overlayHeader(client.name, phoneLtr(client.phone), contactButtons(client.phone, { demo: ctx.api.isDemo, size: 16, cls: 'header-btn' })) + `
    <div class="overlay-body">
      ${stats}
      ${status}
      ${ctx.starter ? proLock(`${next}${prefs}`) : `${next}${prefs}`}
      ${notes}
      <div class="section-label section-row">היסטוריה ${conversation ? `<a class="link" href="#/chat/${client.id}">פתחי צ׳אט ${convBadge}</a>` : ''}</div>
      <div class="timeline">${items || '<div class="empty">עדיין אין רשומות</div>'}</div>
    </div>`;
}

const tlInner = (ic, title, sub) => `<div class="tl-dot">${icon(ic, 13)}</div><div><div class="tl-title">${title}</div><div class="tl-sub">${sub}</div></div>`;
const tl = (ic, title, sub, cls = '') => `<div class="tl-item ${cls}">${tlInner(ic, title, sub)}</div>`;

export function mount(el, ctx) {
  const id = ctx.params[0];
  const save = async (patch, msg = 'נשמר') => {
    await ctx.api.updateClient(ctx.salonId, id, patch);
    toast(msg);
    ctx.refresh();
  };

  el.addEventListener('change', e => {
    if (ctx.starter && e.target.closest('[data-pro-lock]')) return;
    const f = e.target.dataset.field;
    if (f === 'do_not_contact' && e.target.checked) {
      if (!confirm('הלקוחה הזו לא תקבל יותר הודעות אוטומטיות. להמשיך?')) { e.target.checked = false; return; }
      return save({ do_not_contact: true, dnc_reason: 'נחסמה על ידך' });
    }
    if (f === 'do_not_contact') return save({ do_not_contact: false, dnc_reason: '' });
    if (f === 'marketing_consent') {
      if (e.target.checked && !confirm('הלקוחה הסכימה לקבל הזמנות בוואטסאפ?')) { e.target.checked = false; return; }
      return save({ marketing_consent: e.target.checked, consent_source: e.target.checked ? 'אושר על ידי בעלת העסק' : '' });
    }
    if (f) return save({ [f]: e.target.checked });
    if (e.target.matches('[data-pause]')) {
      const v = e.target.value;
      return save({ paused_until: v ? new Date(v + 'T23:59:00').toISOString() : null });
    }
    if (e.target.matches('[data-note]')) return save({ note: e.target.value }, 'ההערה נשמרה');
  });

  el.addEventListener('click', async e => {
    if (ctx.starter && e.target.closest('[data-pro-lock]')) return;
    if (e.target.closest('[data-unpause]')) return save({ paused_until: null }, 'ההשהיה בוטלה');
    const q = e.target.closest('[data-queue]');
    if (q) {
      await ctx.api.setQueueStatus(ctx.salonId, [q.dataset.key], q.dataset.queue);
      toast({ approve: 'אושר', skip: 'דולגה', reset: 'שוחזר' }[q.dataset.queue]);
      ctx.refresh();
    }
  });
}
