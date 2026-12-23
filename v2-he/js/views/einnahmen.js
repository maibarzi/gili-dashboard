import { esc, nis, badge, formatDate, formatTime, MONTHS, empty, proPill } from '../ui.js';

export async function render(ctx) {
  const now = new Date();
  const s = await ctx.api.getStats(ctx.salonId, { year: now.getFullYear(), month: now.getMonth() });
  const r = s.revenue, e = s.effect;
  const max = Math.max(...s.weeks.map(w => w.revenue), 1);

  return `
    <div class="income-summary">
      <div class="income-month">${MONTHS[now.getMonth()]} ${now.getFullYear()}</div>
      <div class="income-total">${Math.round(r.total).toLocaleString('he-IL')}<span> ₪</span></div>
      <div class="income-grid">
        <div class="income-stat"><div class="income-stat-label">בוצע</div><div class="income-stat-value green">${nis(r.done)}</div></div>
        <div class="income-stat"><div class="income-stat-label">צפוי</div><div class="income-stat-value amber">${nis(r.expected)}</div></div>
        <div class="income-stat"><div class="income-stat-label">תורים</div><div class="income-stat-value">${r.count}</div></div>
      </div>
    </div>

    <div class="section-label">מה גילי עשתה ב־30 הימים האחרונים</div>
    <div class="effect-grid">
      ${proEffect(ctx.starter, e.rebooked, 'לקוחות שחזרו אחרי הזמנה', `${nis(e.rebookedRevenue)} הכנסות`)}
      <div class="effect"><div class="effect-value">${e.botBookings}</div><div class="effect-label">תורים שנקבעו דרך הצ׳אט</div></div>
      ${proEffect(ctx.starter, e.invitesSent, 'הזמנות לחזור שנשלחו')}
      ${proEffect(ctx.starter, e.reviewsRequested, 'בקשות לביקורת שנשלחו')}
    </div>

    <div class="chart-wrap">
      <div class="chart-title">הכנסות לפי שבוע</div>
      <div class="chart-bars">${s.weeks.map(w => `
        <div class="bar-col" title="${nis(w.revenue)}">
          <div class="bar ${w.current ? 'active' : w.future ? 'future' : ''}" style="height:${Math.max(Math.round(w.revenue / max * 52), 3)}px"></div>
          <div class="bar-label">מ־${w.label}</div>
        </div>`).join('')}
      </div>
    </div>

    <div class="section-label">כל התורים החודש</div>
    ${s.appointments.length ? s.appointments.map(a => `
      <div class="card compact" data-href="#/kundin/${a.client.id}">
        <div class="card-info">
          <div class="card-name">${esc(a.client.name)}</div>
          <div class="card-sub">${esc(a.service_name)} · ${formatDate(a.starts_at)}, ${formatTime(a.starts_at)}</div>
        </div>
        <div class="price">${nis(a.price)}</div>
        ${a.done ? badge('בוצע', 'green') : badge('ממתין', 'amber')}
      </div>`).join('') : empty('אין תורים החודש')}`;
}

function proEffect(starter, value, label, sub = '') {
  const inner = `<div class="effect-value">${value}</div><div class="effect-label">${label}</div>${sub ? `<div class="effect-sub">${sub}</div>` : ''}`;
  if (!starter) return `<div class="effect">${inner}</div>`;
  return `<div class="effect pro-effect" data-pro-lock data-upgrade-pro>
    ${proPill()}
    <div class="pro-effect-body">${inner}</div>
    <div class="pro-effect-mask">זמין במסלול Pro</div>
  </div>`;
}
