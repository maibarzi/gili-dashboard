// WhatsApp message templates. Outside the 24h window Meta only allows
// pre-approved templates, so the text is fixed and only the {placeholders} vary.
// In production these live in the backend together with their Meta template ids.

export const TEMPLATES = {
  reinvite: 'היי {שם}, מזמן לא התראינו ב{סלון} ונשמח לראות אותך שוב. רוצה לקבוע תור חדש? אפשר פשוט לענות להודעה הזו. 🌸',
  reinvite_multi: 'היי, מזמן לא ראינו את {שמות} ב{סלון} ונשמח לראות אתכן שוב. לקבוע תורים חדשים? אפשר פשוט לענות להודעה הזו. 🌸',
  followup: 'היי {שם}, רק תזכורת קצרה: ב{סלון} עדיין יש תורים פנויים בימים הקרובים. לשמור לך אחד?',
  review: 'היי {שם}, תודה שביקרת ב{סלון}. אם היית מרוצה, נשמח מאוד לביקורת קצרה: {קישור}',
};

export function fill(template, vars) {
  return template.replace(/\{([^}]+)\}/g, (m, k) => vars[k] ?? m);
}
