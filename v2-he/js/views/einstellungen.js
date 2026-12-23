import { esc, overlayHeader, toggle, toast, messagePreview, DAYS_SHORT, KIND_LABELS, proLock, proBanner } from '../ui.js';
import { ROLE_LABELS } from '../auth.js';

const DAY_ORDER = [0, 1, 2, 3, 4, 5, 6];
const HOURS = Array.from({ length: 15 }, (_, i) => i + 7);

export async function render(ctx) {
  const [salon, st, services, team, templates] = await Promise.all([
    ctx.api.getSalon(ctx.salonId), ctx.api.getSettings(ctx.salonId), ctx.api.listServices(ctx.salonId),
    ctx.api.listTeam(ctx.salonId), ctx.api.templates(ctx.salonId),
  ]);
  ctx.cache.settings = st;
  const locked = ctx.starter;
  const dis = locked ? 'disabled' : '';
  const hourSelect = (name, value) => `<select data-setting="${name}" ${dis}>${HOURS.map(h => `<option value="${h}" ${h === value ? 'selected' : ''}>${h}:00</option>`).join('')}</select>`;
  const tog = (field, checked) => toggle(field, checked, locked);

  const automation = `
      <div class="section-label">שליחה</div>
      <div class="panel">
        <div class="panel-row stack">
          <div><div class="panel-title">אישור</div><div class="panel-sub">מי מחליטה אם הודעה מתוכננת יוצאת</div></div>
          <div class="radio-group">
            <label class="radio ${st.approval_mode === 'manual' ? 'active' : ''}"><input type="radio" name="approval" value="manual" ${st.approval_mode === 'manual' ? 'checked' : ''} ${dis}>
              <div><b>עם אישור</b><span>שום דבר לא נשלח בלי האישור שלך</span></div></label>
            <label class="radio ${st.approval_mode === 'auto' ? 'active' : ''}"><input type="radio" name="approval" value="auto" ${st.approval_mode === 'auto' ? 'checked' : ''} ${dis}>
              <div><b>אוטומטי</b><span>גילי שולחת, ואפשר לדלג על הודעות בודדות</span></div></label>
          </div>
        </div>
        <div class="panel-row stack">
          <div><div class="panel-title">ימי שליחה</div></div>
          <div class="day-picks">${DAY_ORDER.map(d => `<button class="day-pick ${st.window.days.includes(d) ? 'active' : ''}" data-day="${d}" ${dis}>${DAYS_SHORT[d]}</button>`).join('')}</div>
        </div>
        <div class="panel-row"><div><div class="panel-title">שעות</div></div>
          <div class="inline-field">${hourSelect('window.from', st.window.from)} – ${hourSelect('window.to', st.window.to)}</div></div>
        <div class="panel-row"><div><div class="panel-title">מרווח מינימלי</div><div class="panel-sub">בין שתי הודעות אוטומטיות לאותה לקוחה</div></div>
          <div class="inline-field"><input type="number" min="1" max="120" data-setting="min_gap_days" value="${st.min_gap_days}" ${dis}> ימים</div></div>
      </div>

      <div class="section-label">הזמנות לחזור</div>
      <div class="panel">
        <div class="panel-row"><div><div class="panel-title">שליחת הזמנות</div><div class="panel-sub">רק ללקוחות עם הסכמה ובלי תור מתוכנן</div></div>
          ${tog('reinvite.enabled', st.reinvite.enabled)}</div>
        <div class="panel-row"><div><div class="panel-title">מרווח לפי שירות</div><div class="panel-sub">אחרת חל אותו מרווח על כולן</div></div>
          ${tog('reinvite.per_service', st.reinvite.per_service)}</div>
        ${st.reinvite.per_service ? services.map(s => `
          <div class="panel-row sub-row"><div class="panel-title light">${esc(s.name)}</div>
            <div class="inline-field"><input type="number" min="1" max="52" data-service="${s.id}" value="${s.reinvite_weeks}" ${dis}> שבועות</div></div>`).join('') : `
          <div class="panel-row"><div class="panel-title light">מרווח לכולן</div>
            <div class="inline-field"><input type="number" min="1" max="52" data-setting="reinvite.default_weeks" value="${st.reinvite.default_weeks}" ${dis}> שבועות</div></div>`}
        <div class="panel-row"><div><div class="panel-title">תזכורת אם אין תשובה</div><div class="panel-sub">פעם אחת, אם לא מגיעה תשובה</div></div>
          ${tog('reinvite.followup_enabled', st.reinvite.followup_enabled)}</div>
        ${st.reinvite.followup_enabled ? `<div class="panel-row sub-row"><div class="panel-title light">אחרי</div>
          <div class="inline-field"><input type="number" min="3" max="60" data-setting="reinvite.followup_days" value="${st.reinvite.followup_days}" ${dis}> ימים</div></div>` : ''}
      </div>

      <div class="section-label">בקשות לביקורת</div>
      <div class="panel">
        <div class="panel-row"><div><div class="panel-title">לבקש ביקורת אחרי התור</div></div>
          ${tog('review.enabled', st.review.enabled)}</div>
        <div class="panel-row"><div class="panel-title light">מתי</div>
          <select data-setting="review.delay_hours" ${dis}>${[[2, 'שעתיים אחרי'], [24, 'למחרת'], [48, 'אחרי יומיים']].map(([v, l]) =>
            `<option value="${v}" ${v === st.review.delay_hours ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="panel-row stack"><div class="panel-title light">קישור לביקורת בגוגל</div>
          <input class="text-input" type="url" data-salon="review_url" value="${esc(salon.review_url)}" dir="ltr" ${dis}></div>
      </div>

      <div class="section-label">תבניות הודעה</div>
      <div class="panel">
        ${Object.entries(templates).map(([k, t]) => `<div class="panel-row stack"><div class="panel-title">${KIND_LABELS[k]}</div>${messagePreview(t)}</div>`).join('')}
        <div class="panel-note">תבניות צריכות אישור של וואטסאפ. לשינויים, פני ישירות לגילי.</div>
      </div>`;

  return overlayHeader('הגדרות', salon.name) + `
    <div class="overlay-body">
      ${locked ? proBanner('הגדרות האוטומציה, תבניות ההודעה ובקשות הביקורת זמינות במסלול Pro.', 'שדרגי ל-Pro · ₪250/חודש') + proLock(automation) : automation}

      <div class="section-label">צוות</div>
      <div class="panel">
        ${team.map(u => `<div class="panel-row"><div><div class="panel-title">${esc(u.name)}</div><div class="panel-sub">${esc(u.email)}</div></div>
          <span class="badge b-muted">${ROLE_LABELS[u.role]}</span></div>`).join('')}
      </div>

      ${ctx.api.isDemo ? `<div class="section-label">דמו</div>
      <div class="panel"><div class="panel-row"><div><div class="panel-title">איפוס נתוני הדמו</div><div class="panel-sub">מבטל את כל השינויים בדמו הזה</div></div>
        <button class="btn-ghost" data-reset>אפסי</button></div></div>` : ''}
    </div>`;
}

function setPath(obj, path, value) {
  const keys = path.split('.');
  keys.slice(0, -1).reduce((o, k) => o[k], obj)[keys.at(-1)] = value;
}

export function mount(el, ctx) {
  const saveSettings = async mutate => {
    const st = structuredClone(ctx.cache.settings);
    mutate(st);
    if (st.window.from >= st.window.to) { toast('שעת הסיום צריכה להיות אחרי שעת ההתחלה'); return ctx.refresh(); }
    if (!st.window.days.length) { toast('צריך לפחות יום שליחה אחד'); return ctx.refresh(); }
    await ctx.api.updateSettings(ctx.salonId, st);
    toast('נשמר');
    ctx.refresh();
  };

  el.addEventListener('change', async e => {
    if (ctx.starter) return;
    const t = e.target;
    if (t.dataset.field) return saveSettings(st => setPath(st, t.dataset.field, t.checked));
    if (t.dataset.setting) return saveSettings(st => setPath(st, t.dataset.setting, Number(t.value)));
    if (t.name === 'approval') return saveSettings(st => { st.approval_mode = t.value; });
    if (t.dataset.service) {
      await ctx.api.updateService(ctx.salonId, t.dataset.service, { reinvite_weeks: t.value });
      toast('נשמר');
      return ctx.refresh();
    }
    if (t.dataset.salon) {
      await ctx.api.updateSalon(ctx.salonId, { [t.dataset.salon]: t.value.trim() });
      toast('נשמר');
    }
  });

  el.addEventListener('click', async e => {
    if (ctx.starter && e.target.closest('[data-pro-lock], [data-day]')) return;
    const day = e.target.closest('[data-day]');
    if (day) {
      const d = Number(day.dataset.day);
      return saveSettings(st => { st.window.days = st.window.days.includes(d) ? st.window.days.filter(x => x !== d) : [...st.window.days, d]; });
    }
    if (e.target.closest('[data-reset]') && confirm('לבטל את כל השינויים בדמו?')) {
      await ctx.api.resetDemo();
      toast('הדמו אופס');
      ctx.refresh();
    }
  });
}
