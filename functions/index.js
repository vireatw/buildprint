/* 築跡 — notification sender (Firebase Cloud Functions; needs the Blaze plan). Deploy: firebase deploy --only functions
   keys     are made by the first run (start `morning` once by hand after deploying); publishing the public half is what makes the 手機通知 card appear
   morning  08:00  文件回覆期限          evening  17:30  日報還沒填          hello  confirms a phone that has just been switched on */
const { initializeApp } = require('firebase-admin/app'), { getFirestore } = require('firebase-admin/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler'), { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { setGlobalOptions } = require('firebase-functions/v2'), webpush = require('web-push'), N = require('./notify');
initializeApp(); const db = getFirestore(); setGlobalOptions({ region: 'asia-east1', maxInstances: 2, memory: '256MiB' });

/* the private half lives in pushPrivate/keys: no rule mentions that path, so no app or person can read it */
let keys = null;
async function sender() {
  if (!keys) keys = await db.runTransaction(async t => { const r = db.doc('pushPrivate/keys'), s = await t.get(r); if (s.exists) return s.data(); const k = webpush.generateVAPIDKeys(); t.set(r, k); t.set(db.doc('pushKey/web'), { key: k.publicKey }); return k; });
  return (sub, body) => webpush.sendNotification(sub, body, { TTL: 6 * 3600, urgency: 'normal', vapidDetails: { subject: 'https://buildprint.tw', publicKey: keys.publicKey, privateKey: keys.privateKey } });
}
const at = (schedule, kind) => onSchedule({ schedule, timeZone: 'Asia/Taipei', retryCount: 0 }, async () => { console.log(kind, await N.run(db, kind, await sender())); });
exports.morning = at('0 8 * * *', 'due');
exports.evening = at('30 17 * * *', 'daily');
exports.hello = onDocumentCreated('push/{id}', async e => { const d = e.data; if (d && await N.roleOf(db, d.get('uid'), d.get('org'))) await N.one(d, { title: '築跡通知已開啟', body: '文件快到期、日報還沒填時，會在這裡提醒你。', tag: 'hello', to: 'today' }, await sender()); });
