// Fictional demo data for two Israeli salons/clinics. Shaped like the planned
// Postgres tables so the views don't change when the real backend replaces the mock.
//
// The data is regenerated relative to "now" on every load (same random seed,
// so ids stay stable). Edits made in the demo are stored separately and
// re-applied on top, see store.js.

import { nextSlot } from './rules.js';
import { TEMPLATES, fill } from './templates.js';

const DAY = 86400000;

export const DEFAULT_SETTINGS = {
  approval_mode: 'manual',            // 'manual' = nothing is sent without approval, 'auto'
  window: { days: [0, 1, 2, 3, 4], from: 9, to: 19 },  // 0 = Sunday; Israeli work week
  min_gap_days: 30,                   // minimum days between two automated messages
  reinvite: { enabled: true, per_service: true, default_weeks: 6, followup_enabled: true, followup_days: 14 },
  review: { enabled: true, delay_hours: 24 },
};

const SALONS = [
  {
    id: 's_maya', name: 'סטודיו מיה', address: 'דיזנגוף 120, תל אביב',
    review_url: 'https://example.com/review/studio-maya',
    staff: ['מיה', 'שירה'], clientCount: 30,
    services: [
      ['תספורת ועיצוב', 220, 45, 6],
      ['פן ועיצוב', 140, 40, 4],
      ['צבע שורש', 280, 90, 5],
      ['גוונים', 550, 150, 10],
      ['החלקה', 780, 180, 12],
      ['עיצוב גבות', 80, 20, 4],
    ],
  },
  {
    id: 's_noa', name: 'קליניקת נועה', address: 'אבן גבירול 45, תל אביב',
    review_url: 'https://example.com/review/clinic-noa',
    staff: ['נועה'], clientCount: 14,
    services: [
      ['מניקור ג׳ל', 150, 60, 3],
      ['בניית ציפורניים', 220, 90, 3],
      ['פדיקור', 180, 60, 4],
      ['טיפול פנים', 320, 60, 4],
      ['הרמת ריסים', 250, 60, 6],
    ],
  },
];

const FIRST = ['יעל', 'נועה', 'שירה', 'מאיה', 'תמר', 'רוני', 'ליאור', 'הילה', 'דנה', 'מיכל',
  'עדי', 'שני', 'קרן', 'אורית', 'גלית', 'הדר', 'סתיו', 'ליהי', 'אביגיל', 'רותם',
  'נועה', 'טל', 'מור', 'יובל', 'שקד', 'אלה', 'אגם', 'הילה', 'לירון', 'ענבל', 'נטע', 'רות'];
const LAST = ['כהן', 'לוי', 'מזרחי', 'פרץ', 'ביטון', 'דהן', 'אברהם', 'פרידמן', 'אזולאי', 'חדד',
  'אוחיון', 'גבאי', 'מלכה', 'שמש', 'יוסף', 'דוד', 'חיים', 'עמר', 'בן דוד', 'שלום',
  'אלון', 'ברק', 'שפירא', 'גולן', 'רוזן', 'נחום', 'סבן', 'אוחנה'];
const WEEKDAYS = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'];
const MOBILE = ['050', '052', '053', '054', '055', '058'];

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seed(now = new Date()) {
  const rnd = mulberry32(20261017);
  const pick = arr => arr[Math.floor(rnd() * arr.length)];
  let seq = 0;
  const id = prefix => `${prefix}_${++seq}`;

  const db = {
    salons: [], staff: [], services: [], clients: [], appointments: [],
    conversations: [], messages: [], settings: {}, users: [], memberships: [],
    queue: { skipped: {}, approved: {} },
  };

  // A date `offset` days from today at hh:mm, moved off Saturday (closed).
  const dayAt = (offset, hh, mm = 0) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    d.setHours(hh, mm, 0, 0);
    if (d.getDay() === 6) d.setDate(d.getDate() + (offset < 0 ? -1 : 1));
    return d;
  };
  const randomHour = () => [9, 10, 11, 12, 13, 14, 15, 16, 17, 18][Math.floor(rnd() * 10)];

  const addMsg = (salon, client, direction, kind, body, at, extra = {}) => {
    db.messages.push({ id: id('m'), salon_id: salon.id, client_id: client.id, direction, kind, body,
      at: new Date(at).toISOString(), status: 'delivered', ...extra });
  };
  const setConv = (salon, client, status, at) => {
    let conv = db.conversations.find(c => c.client_id === client.id);
    if (!conv) { conv = { id: id('cv'), salon_id: salon.id, client_id: client.id }; db.conversations.push(conv); }
    conv.status = status;
    conv.updated_at = new Date(at).toISOString();
  };
  const confirmation = (salon, client, svc, start) => {
    const d = new Date(start);
    const time = d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false });
    return `מעולה, ${client.name.split(' ')[0]}! ✨ ${time} מתאים, רשמתי לך את התור. 🧡\n` +
      `📅 ${WEEKDAYS[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}\n⏰ ${time}\n✂️ ${svc.name}\n` +
      `📍 ${salon.name}, ${salon.address}\nמחכות לך! 🌸`;
  };
  const phone = () => {
    const p = pick(MOBILE);
    const a = String(Math.floor(rnd() * 900) + 100);
    const b = String(Math.floor(rnd() * 9000) + 1000);
    return `${p}-${a}-${b}`;
  };

  SALONS.forEach((def, salonIndex) => {
    const salon = { id: def.id, name: def.name, address: def.address, timezone: 'Asia/Jerusalem', review_url: def.review_url };
    db.salons.push(salon);
    db.settings[salon.id] = structuredClone(DEFAULT_SETTINGS);

    const staff = def.staff.map(name => ({ id: id('st'), salon_id: salon.id, name }));
    db.staff.push(...staff);
    const services = def.services.map(([name, price, duration_min, reinvite_weeks]) =>
      ({ id: id('sv'), salon_id: salon.id, name, price, duration_min, reinvite_weeks }));
    db.services.push(...services);

    const usedNames = new Set();
    const clientInfo = [];

    for (let i = 0; i < def.clientCount; i++) {
      let name;
      do { name = `${pick(FIRST)} ${pick(LAST)}`; } while (usedNames.has(name));
      usedNames.add(name);

      const client = {
        id: id('c'), salon_id: salon.id, name,
        phone: phone(),
        source: 'import', marketing_consent: true, consent_source: 'הסכימה בעת קביעת התור',
        invites_enabled: true, reviews_enabled: true, do_not_contact: false, dnc_reason: '',
        paused_until: null, note: '', created_at: null,
      };

      const special = salonIndex === 0 ? i : -1;
      const fav = pick(services);
      const visits = special === 2 ? 4 : 1 + Math.floor(rnd() * 7);
      let lastDaysAgo = Math.floor(3 + rnd() * 120);
      if (special === 2) lastDaysAgo = 70;

      let off = lastDaysAgo;
      let oldest = null;
      for (let v = 0; v < visits; v++) {
        const svc = rnd() < 0.75 ? fav : pick(services);
        const start = dayAt(-off, randomHour(), rnd() < 0.5 ? 0 : 30);
        const r = rnd();
        db.appointments.push({
          id: id('a'), salon_id: salon.id, client_id: client.id, service_id: svc.id, staff_id: pick(staff).id,
          starts_at: start.toISOString(), duration_min: svc.duration_min, price: svc.price,
          status: v > 0 && r < 0.05 ? 'cancelled' : v > 0 && r < 0.08 ? 'no_show' : 'booked',
          source: rnd() < 0.55 ? 'bot' : 'manual',
          booked_at: new Date(+start - (1 + Math.floor(rnd() * 6)) * DAY).toISOString(),
        });
        oldest = start;
        off += fav.reinvite_weeks * 7 + Math.round((rnd() - 0.5) * 14);
      }
      client.created_at = new Date(+oldest - DAY).toISOString();

      const forbidFuture = [2, 4, 6].includes(special);
      if (!forbidFuture && rnd() < 0.3) {
        const svc = rnd() < 0.8 ? fav : pick(services);
        const start = dayAt(1 + Math.floor(rnd() * 20), randomHour(), rnd() < 0.5 ? 0 : 30);
        db.appointments.push({
          id: id('a'), salon_id: salon.id, client_id: client.id, service_id: svc.id, staff_id: pick(staff).id,
          starts_at: start.toISOString(), duration_min: svc.duration_min, price: svc.price, status: 'booked',
          source: rnd() < 0.6 ? 'bot' : 'manual',
          booked_at: new Date(Math.min(+now - DAY, +start - 3 * DAY)).toISOString(),
        });
      }

      if (special === 4) { client.paused_until = new Date(+now + 45 * DAY).toISOString(); client.note = 'שהייה ארוכה בחו״ל, תפנה בעצמה.'; }
      if (special === 6) { client.marketing_consent = false; client.consent_source = ''; }
      if (special === 8) { client.reviews_enabled = false; client.note = 'לא רוצה בקשות לביקורת.'; }

      db.clients.push(client);
      clientInfo.push({ client, special, lastDaysAgo, fav });
    }

    // A few appointments today (or on the next open day) for the appointments screen.
    const slots = [[10, 0], [11, 30], [14, 0], [16, 30]];
    clientInfo
      .filter(ci => ci.lastDaysAgo > 21 && ![2, 4, 6].includes(ci.special) &&
        !db.appointments.some(a => a.client_id === ci.client.id && new Date(a.starts_at) > now))
      .slice(0, salonIndex === 0 ? 4 : 2)
      .forEach((ci, k) => {
        const start = dayAt(0, ...slots[k]);
        db.appointments.push({
          id: id('a'), salon_id: salon.id, client_id: ci.client.id, service_id: ci.fav.id, staff_id: staff[k % staff.length].id,
          starts_at: start.toISOString(), duration_min: ci.fav.duration_min, price: ci.fav.price, status: 'booked',
          source: 'bot', booked_at: new Date(+start - 4 * DAY).toISOString(),
        });
      });

    const settings = db.settings[salon.id];
    const apptsOf = c => db.appointments.filter(a => a.client_id === c.id).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    const serviceOf = a => services.find(s => s.id === a.service_id);

    clientInfo.forEach(({ client, special, lastDaysAgo }) => {
      const appts = apptsOf(client);
      const past = appts.filter(a => a.status === 'booked' && new Date(a.starts_at) <= now);
      const future = appts.filter(a => a.status === 'booked' && new Date(a.starts_at) > now);
      const last = past.at(-1);
      const first = client.name.split(' ')[0];

      // Booking chat with Gili for the most recent appointment booked through the bot.
      const botAppt = [...appts].reverse().find(a => a.source === 'bot' && a.status === 'booked');
      if (botAppt) {
        client.source = 'bot';
        const svc = serviceOf(botAppt);
        const start = new Date(botAppt.starts_at);
        const t0 = Math.min(+new Date(botAppt.booked_at), +now - 3600000);
        const time = start.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit', hour12: false });
        addMsg(salon, client, 'in', 'chat', `היי, יש לכן מקום ב${WEEKDAYS[start.getDay()]} ל${svc.name}?`, t0);
        addMsg(salon, client, 'out', 'chat', `היי ${first}, ב${WEEKDAYS[start.getDay()]} יש מקום ב־${time}. זה מתאים לך?`, t0 + 60000);
        addMsg(salon, client, 'in', 'chat', 'כן, מתאים.', t0 + 5 * 60000);
        addMsg(salon, client, 'out', 'chat', confirmation(salon, client, svc, start), t0 + 6 * 60000);
        setConv(salon, client, 'booked', t0 + 6 * 60000);
      }

      if (special === 10) {
        const t = +now - 20 * 3600000;
        addMsg(salon, client, 'in', 'chat', 'היי, הייתי אצלכן בשבוע שעבר והצבע לא יצא כמו שרציתי.', t);
        addMsg(salon, client, 'out', 'chat', 'מצטערת לשמוע. אני מעבירה את ההודעה לצוות, ונחזור אלייך בהקדם.', t + 60000);
        setConv(salon, client, 'handoff', t + 60000);
      }

      if (special === 2) {
        const t = +now - 20 * DAY;
        addMsg(salon, client, 'out', 'reinvite', fill(TEMPLATES.reinvite, { שם: first, סלון: salon.name }), t, { result: 'opted_out', ref_appointment_id: last?.id });
        addMsg(salon, client, 'in', 'chat', 'בבקשה בלי הודעות יותר.', t + 2 * 3600000);
        addMsg(salon, client, 'out', 'chat', 'בסדר גמור, לא נשלח לך יותר הודעות. תודה שעדכנת.', t + 2 * 3600000 + 60000);
        setConv(salon, client, 'closed', t + 2 * 3600000 + 60000);
        client.do_not_contact = true;
        client.dnc_reason = 'ביקשה להסיר בוואטסאפ';
      }

      // Review requests that already went out.
      if (client.reviews_enabled && special !== 2) {
        past.filter(a => +now - +new Date(a.starts_at) < 40 * DAY).forEach(a => {
          const at = nextSlot(new Date(+new Date(a.starts_at) + a.duration_min * 60000 + settings.review.delay_hours * 3600000), settings, new Date(a.starts_at));
          if (at < now) addMsg(salon, client, 'out', 'review', fill(TEMPLATES.review, { שם: first, סלון: salon.name, קישור: salon.review_url }), at, { ref_appointment_id: a.id });
        });
      }

      const reachable = !client.do_not_contact && client.marketing_consent && client.invites_enabled && !client.paused_until && special !== 10;
      if (!last || !reachable) return;

      if (future.length && lastDaysAgo > 7 && rnd() < 0.7) {
        // Came back after an invitation: invitation, reply, booking.
        const next = future[0];
        const t = Math.max(+new Date(last.starts_at) + 7 * DAY, +now - (2 + Math.floor(rnd() * 8)) * DAY);
        addMsg(salon, client, 'out', 'reinvite', fill(TEMPLATES.reinvite, { שם: first, סלון: salon.name }), t, { result: 'booked', ref_appointment_id: last.id });
        addMsg(salon, client, 'in', 'chat', 'כן בשמחה, יש לכן מקום בשבוע הבא?', t + 3 * 3600000);
        addMsg(salon, client, 'out', 'chat', confirmation(salon, client, serviceOf(next), next.starts_at), t + 3 * 3600000 + 5 * 60000);
        setConv(salon, client, 'booked', t + 3 * 3600000 + 5 * 60000);
        next.source = 'reinvite';
        next.booked_at = new Date(t + 3 * 3600000 + 5 * 60000).toISOString();
        return;
      }

      if (future.length) return;
      const weeks = serviceOf(last).reinvite_weeks;
      const due = +new Date(last.starts_at) + weeks * 7 * DAY;
      if (due < +now - 2 * DAY && rnd() < 0.85) {
        const at = nextSlot(new Date(due), settings, new Date(due));
        addMsg(salon, client, 'out', 'reinvite', fill(TEMPLATES.reinvite, { שם: first, סלון: salon.name }), at, { result: 'no_reply', ref_appointment_id: last.id });
        if (+now - +at > (settings.reinvite.followup_days + 1) * DAY && rnd() < 0.5) {
          const at2 = nextSlot(new Date(+at + settings.reinvite.followup_days * DAY), settings, at);
          addMsg(salon, client, 'out', 'followup', fill(TEMPLATES.followup, { שם: first, סלון: salon.name }), at2, { result: 'no_reply', ref_appointment_id: last.id });
        }
      }
    });

    // Two open questions that didn't lead to a booking.
    clientInfo.filter(ci => !db.conversations.some(c => c.client_id === ci.client.id)).slice(0, 2).forEach((ci, k) => {
      const t = +now - (k + 1) * 26 * 3600000;
      const svc = services[services.length > 3 ? 3 : 0];
      addMsg(salon, ci.client, 'in', 'chat', `כמה עולה אצלכן ${svc.name}?`, t);
      addMsg(salon, ci.client, 'out', 'chat', `${svc.name} עולה אצלנו ${svc.price} ₪. רוצה לקבוע תור?`, t + 60000);
      setConv(salon, ci.client, 'open', t + 60000);
    });
  });

  db.users.push(
    { id: 'u_maya', name: 'מאיה', email: 'maya@demo.gili.live' },
    { id: 'u_shira', name: 'שירה', email: 'shira@demo.gili.live' },
  );
  const shiraStaff = db.staff.find(s => s.salon_id === 's_maya' && s.name === 'שירה');
  db.memberships.push(
    { user_id: 'u_maya', salon_id: 's_maya', role: 'owner' },
    { user_id: 'u_maya', salon_id: 's_noa', role: 'owner' },
    { user_id: 'u_shira', salon_id: 's_maya', role: 'staff', staff_id: shiraStaff.id },
  );

  return db;
}
