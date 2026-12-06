// 締切の計算ロジック（アプリと毎朝の通知スクリプトで共用）
export const WD = '日月火水木金土';
export const HOL = new Set([
  '2026-01-01','2026-01-12','2026-02-11','2026-02-23','2026-03-20','2026-04-29','2026-05-03','2026-05-04','2026-05-05','2026-05-06',
  '2026-07-20','2026-08-11','2026-09-21','2026-09-22','2026-09-23','2026-10-12','2026-11-03','2026-11-23',
  '2027-01-01','2027-01-11','2027-02-11','2027-02-23','2027-03-21','2027-03-22','2027-04-29','2027-05-03','2027-05-04','2027-05-05',
  '2027-07-19','2027-08-11','2027-09-20','2027-09-23','2027-10-11','2027-11-03','2027-11-23'
]);
const pad = n => String(n).padStart(2, '0');
export const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const pd = s => { const [a, b, c] = String(s).split('-').map(Number); return new Date(a, b - 1, c); };
export const isOff = d => d.getDay() === 0 || d.getDay() === 6 || HOL.has(ymd(d));

export function today(now = new Date()) { const d = new Date(now); d.setHours(0, 0, 0, 0); return d; }
/** 今月1日〜再来月末 */
export function range(t0) { return [new Date(t0.getFullYear(), t0.getMonth(), 1), new Date(t0.getFullYear(), t0.getMonth() + 3, 0)]; }

export function shift(d, m) {
  if (!m || m === 'none') return d;
  const s = m === 'before' ? -1 : 1, x = new Date(d); let i = 0;
  while (isOff(x) && i++ < 15) x.setDate(x.getDate() + s);
  return x;
}

/** タスクの締切日（YYYY-MM-DD）を from〜to の範囲で列挙 */
export function occ(t, from, to, ignoreStart) {
  if (t.kind !== 'repeat') return t.due ? [t.due] : [];
  const r = t.rule || {}, st = ignoreStart ? from : (t.start ? pd(t.start) : from), out = new Set();
  const n = (to.getFullYear() - from.getFullYear()) * 12 + to.getMonth() - from.getMonth();
  for (let k = -1; k <= n + 1; k++) {
    const b = new Date(from.getFullYear(), from.getMonth() + k, 1), yy = b.getFullYear(), mm = b.getMonth(), last = new Date(yy, mm + 1, 0).getDate();
    let ds = [];
    if (r.type === 'monthDay') ds = [new Date(yy, mm, Math.min(+r.day || 1, last))];
    else if (r.type === 'monthStart') ds = [new Date(yy, mm, 1)];
    else if (r.type === 'monthEnd') ds = [new Date(yy, mm, last)];
    else if (r.type === 'nthWeekday') {
      const wd = +r.wd;
      if (+r.nth === -1) { const d = new Date(yy, mm, last); while (d.getDay() !== wd) d.setDate(d.getDate() - 1); ds = [d]; }
      else { const d = new Date(yy, mm, 1); while (d.getDay() !== wd) d.setDate(d.getDate() + 1); d.setDate(d.getDate() + 7 * ((+r.nth || 1) - 1)); if (d.getMonth() === mm) ds = [d]; }
    } else if (r.type === 'weekly') {
      const d = new Date(yy, mm, 1); while (d.getDay() !== +r.wd) d.setDate(d.getDate() + 1);
      while (d.getMonth() === mm) { ds.push(new Date(d)); d.setDate(d.getDate() + 7); }
    }
    for (const d of ds) { const s = shift(d, r.shift); if (s >= from && s <= to && s >= st) out.add(ymd(s)); }
  }
  return [...out].sort();
}

export function ruleText(r) {
  r = r || {}; const w = WD[+r.wd] || '';
  return ({ monthDay: `毎月${r.day}日`, nthWeekday: `毎月${+r.nth === -1 ? '最終' : '第' + r.nth}${w}曜`, weekly: `毎週${w}曜`, monthStart: '毎月初', monthEnd: '毎月末' }[r.type] || '定例')
    + (r.shift === 'before' ? '・休日は前倒し' : r.shift === 'after' ? '・休日は後ろ倒し' : '');
}

/** 経過バーの起点：前回の締切（単発は登録日） */
export function startOf(t, date) {
  const d = pd(date);
  if (t.kind === 'repeat') {
    const prev = occ(t, new Date(d.getFullYear(), d.getMonth() - 2, 1), new Date(d.getTime() - 864e5), true);
    if (prev.length) return pd(prev[prev.length - 1]);
    const x = new Date(d); x.setMonth(x.getMonth() - 1); return x;
  }
  const c = new Date(t.createdAt || Date.now()); c.setHours(0, 0, 0, 0);
  if (c >= d) { const x = new Date(d); x.setDate(x.getDate() - 7); return x; }
  return c;
}

/** 表示対象の締切一覧。done = 自分の完了マップ { "taskId|日付": 時刻 } */
export function occurrences(tasks, done, t0) {
  const [from, to] = range(t0), out = [];
  for (const t of tasks) {
    for (const date of occ(t, from, to)) {
      const key = t.id + '|' + date, doneMe = !!done?.[key];
      if (t.kind !== 'repeat' && pd(date) < from && doneMe) continue;
      if (t.kind !== 'repeat' && pd(date) > to) continue;
      const days = Math.round((pd(date) - t0) / 864e5);
      out.push({ t, date, key, days, doneMe, soon: !doneMe && days >= 0 && days <= (t.remind ?? 3) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.t.time || '99').localeCompare(b.t.time || '99'));
}

/** リマインド対象（自分が未完了で、超過または通知期間内） */
export function reminders(tasks, done, t0) {
  return occurrences(tasks, done, t0).filter(x => !x.doneMe && x.days <= (x.t.remind ?? 3));
}
