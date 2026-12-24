/* 築跡 — who gets which notification. Kept apart from index.js so it can be tested against the Firestore emulator.
   A subscription (push/{id}) is written by the phone; everything it claims is checked again here before anything is sent. */
const HOME = 'greenbuild', SOON = 3;
const HOSTS = [/^web\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];
const okHost = u => { try { const x = new URL(u); return x.protocol === 'https:' && !x.port && HOSTS.some(h => h.test(x.hostname)); } catch (e) { return false; } };
const ymd = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(d);
const addDays = (k, n) => new Date(Date.parse(k + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const cut = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; };
const dueText = n => n < 0 ? `逾期 ${-n} 天` : n === 0 ? '今天到期' : n === 1 ? '明天到期' : `還有 ${n} 天`;

/* the person's role today: a removed member, or one who moved to another company, gets nothing */
async function roleOf(db, uid, org) {
  const m = await db.doc('members/' + uid).get();
  if (org === HOME && (await db.doc('admins/' + uid).get()).exists) return 'admin';
  return m.exists && (m.get('org') || HOME) === org ? m.get('role') : null;
}
async function sitesOf(db, org) {
  const L = (await db.collection('sites').where('org', '==', org).get()).docs.filter(d => !d.get('deleted')).map(d => ({ name: d.get('name'), start: d.get('start'), end: d.get('end'), rep: d.ref.collection('reports') }));
  if (org === HOME) { const s = await db.doc('site/info').get(); if (s.exists && !s.get('deleted')) L.unshift({ name: s.get('name'), start: s.get('start'), end: s.get('end'), rep: db.collection('reports') }); }
  return L;
}
async function active(db, org, now) { if (org === HOME) return true; const o = await db.doc('orgs/' + org).get(), p = o.exists && o.get('paidUntil'); return !!p && p.toDate() > now; }

/* 08:00 — papers whose reply is due within three days, or overdue */
async function dueFor(db, org, today) {
  const L = []; for (const s of await sitesOf(db, org)) (await s.rep.where('due', '<=', addDays(today, SOON)).orderBy('due').limit(60).get()).docs.forEach(d => { if (d.get('paper') === 1) L.push({ site: s.name, title: d.get('title'), n: gap(today, d.get('due')) }); });
  if (!L.length) return null; L.sort((a, b) => a.n - b.n); const a = L[0];
  return L.length === 1 ? { title: `要回覆的文件：${dueText(a.n)}`, body: `${cut(a.title, 40)}（${cut(a.site, 20)}）`, tag: 'due', to: 'today' }
    : { title: `有 ${L.length} 份文件要回覆`, body: L.slice(0, 3).map(x => `${cut(x.title, 22)}：${dueText(x.n)}`).join('\n'), tag: 'due', to: 'today' };
}
/* 17:30 — sites that are being reported on, but not yet today. Quiet on Sundays and for sites without a report in the last week */
async function dailyFor(db, org, today) {
  if (new Date(today + 'T00:00:00Z').getUTCDay() === 0) return null; const L = [];
  for (const s of await sitesOf(db, org)) { const q = await s.rep.orderBy('date', 'desc').where('date', '<=', today).limit(1).get(); if (q.empty) continue; const last = q.docs[0].get('date'); if (last < today && gap(last, today) <= 7) L.push(s.name); }
  return L.length ? { title: '今天的日報還沒填', body: L.slice(0, 3).map(x => cut(x, 24)).join('、') + (L.length > 3 ? ` 等 ${L.length} 個工地` : ''), tag: 'daily', to: 'report' } : null;
}
async function run(db, kind, send, now = new Date()) {
  const today = ymd(now), subs = (await db.collection('push').where(kind, '==', true).get()).docs, orgs = {}, out = { sent: 0, gone: 0, failed: 0 };
  for (const d of subs) (orgs[d.get('org')] = orgs[d.get('org')] || []).push(d);
  for (const org of Object.keys(orgs)) try {
    if (!await active(db, org, now)) continue;
    const m = await (kind === 'due' ? dueFor : dailyFor)(db, org, today); if (!m) continue; const roles = {};
    for (const d of orgs[org]) { const uid = d.get('uid'); if (!(uid in roles)) roles[uid] = await roleOf(db, uid, org); const r = roles[uid]; if (!r) { await d.ref.delete(); out.gone++; continue; } if (kind === 'daily' && r === 'view') continue; out[await one(d, m, send)]++; }
  } catch (e) { console.error('org ' + org, e); out.failed++; }   /* one company's trouble must not stop the others */
  return out;
}
async function one(d, m, send) {
  const endpoint = d.get('endpoint'); if (!okHost(endpoint)) { await d.ref.delete(); return 'gone'; }
  try { await send({ endpoint, keys: { p256dh: d.get('p256dh'), auth: d.get('auth') } }, JSON.stringify(m)); return 'sent'; }
  catch (e) { if (e && (e.statusCode === 404 || e.statusCode === 410)) { await d.ref.delete(); return 'gone'; } console.error('push', e && e.statusCode, e && e.body); return 'failed'; }
}
module.exports = { run, one, roleOf, ymd, okHost };
