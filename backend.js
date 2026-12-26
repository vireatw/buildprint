/*! 築跡 Buildprint — website backend (Firebase)
 *
 * index.html was first written to run inside Claude, where `window.claude.use(name)` hands out
 * the database, the signed-in user, file storage and downloads. On buildprint.tw this file
 * provides the same four things on top of Firebase, so index.html barely needs to know the
 * difference. It also owns the sign-in screen and the 成員與邀請碼 card in 設定.
 *
 *   db        → Firestore (same paths as before: site/info, sites/{id}, reports/{date}, punch/{uid}, …)
 *   user      → Firebase Auth + members/{uid} (role 'owner' | 'edit' | 'view', org) + admins/{uid}
 *   orgs      → one per customer company (orgs/{orgId}: name, taxId, siteLimit, paidUntil). Everything a
 *               member reads or writes is kept to their org here and in firestore.rules. 綠建築建設 is the
 *               home org 'greenbuild'; the original site/info + reports/* belong to it.
 *   assets    → photos and drawings stored in Firestore (blobs/{id} + blobs/{id}/parts/{n}),
 *               so the free Spark plan is enough; no Firebase Storage needed
 *   downloads → a normal browser download
 */
import * as CONF from './config.js';
const FIREBASE_CONFIG = CONF.FIREBASE_CONFIG;

const FB = window.BP_FB_BASE || 'https://www.gstatic.com/firebasejs/10.12.2/';
const W = window.BP_WEB;                       // stub created in index.html <head>
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let A, F, app, auth, db;                       // firebase-auth / firebase-firestore modules
let me = null;                                 // { uid, email, name, role: 'admin'|'owner'|'edit'|'view' }
const HOME = 'greenbuild';                     // 綠建築建設股份有限公司, the company that runs 築跡
let ORG = HOME, ORGINFO = null;                // the org being shown, and its orgs/{id} record

/* ---------------- start ---------------- */
async function boot() {
  overlay('loading');
  try {
    const [fa, aa, fs] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')]);
    A = aa; F = fs;
    app = fa.initializeApp(FIREBASE_CONFIG);
    auth = A.getAuth(app);
    try {
      db = F.initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
    } catch (e) { db = F.initializeFirestore(app, { ignoreUndefinedProperties: true }); }
  } catch (e) {
    console.error(e); overlay('error', '連不上伺服器，請確認網路後重新整理。'); return;
  }
  A.onAuthStateChanged(auth, async u => {
    if (registering) return;   // the 註冊 form finishes its own sign-up
    if (u && handled === u.uid) return;   // already dealt with this sign-in (e.g. right after 註冊)
    handled = u ? u.uid : null;
    if (!u) { me = null; overlay('signin'); return; }
    overlay('loading');
    try { await resolveMember(u); }
    catch (e) { console.error(e); overlay('error', '讀取帳號資料失敗（' + (e.code || e.message) + '）。請重新整理。'); return; }
    if (!me.role) { overlay('join'); return; }
    enter();
  });
}

async function resolveMember(u) {
  me = { uid: u.uid, email: u.email || '', name: u.displayName || '', role: null };
  // on a slow or blocked connection getDoc can wait a long time: after 8 s use what this phone already has
  const look = path => { const r = F.doc(db, path); return Promise.race([F.getDoc(r), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 8000))]).catch(() => F.getDocFromCache(r)).catch(() => null); };
  const [ad, mb] = await Promise.all([look('admins/' + u.uid), look('members/' + u.uid)]);
  if (ad && ad.exists()) me.role = 'admin';
  else if (mb && mb.exists()) { const r = mb.data().role; me.role = (r === 'owner' || r === 'edit') ? r : 'view'; }
  // which company's data to show: a member's own org; an admin picks one (default 綠建築建設)
  // an admin (築跡 itself) only ever sees 綠建築建設's own data; customer companies' sites, reports and photos stay theirs
  if (me.role === 'admin') { ORG = HOME; try { localStorage.removeItem('bp.org'); } catch (e) {} }
  else if (mb && mb.exists()) ORG = mb.data().org || HOME;
  if (me.role === 'admin' && ORG === HOME) await migrateHome().catch(e => console.warn('migrate', e));
  if (me.role) await loadOrg(look);
  if (!me.name && mb && mb.exists()) me.name = mb.data().name || '';
  if (!me.name) me.name = (me.email || '').split('@')[0];
  if (me.role) {   // keep the public name card up to date (used for 「誰填的」 and 打卡 names)
    F.setDoc(F.doc(db, 'profiles/' + u.uid), { name: me.name }, { merge: true }).catch(() => {});
  }
}

/* the org record: name, plan, paid-until. A missing or unreadable record never blocks reading; the rules have the last word on writing */
async function loadOrg(look) {
  ORGINFO = null;
  const s = await look('orgs/' + ORG);
  if (s && s.exists()) { const v = s.data(); ORGINFO = Object.assign({ id: ORG }, v, { trialUntil: v.trialUntil && v.trialUntil.toDate ? v.trialUntil.toDate() : (v.trialUntil ? new Date(v.trialUntil) : null), paidUntil: v.paidUntil && v.paidUntil.toDate ? v.paidUntil.toDate() : (v.paidUntil ? new Date(v.paidUntil) : null) }); }
}
/* 免費方案 (Danny 2026-12-26): a company that signed itself up (orgs/{id}.free) drops to the free plan when it is not paid, and has a trial week
   first. free = 填日報, 今日重點, CAD 看圖, 天氣, 看以前的日報, with 1 site, 3 people, 3 photos a report. trial = also the paid paper features, never 3D.
   Everyone else (the home company, companies 築跡 opened) is 'paid' here and works as before. firestore.rules has the last word. */
const paidUp = () => ORG === HOME || !ORGINFO || !ORGINFO.paidUntil || ORGINFO.paidUntil > new Date();
const small = () => !paidUp() && ORGINFO.free === true;
const orgActive = () => paidUp() || small();
W.plan = () => { if (!small()) return { level: 'paid', days: null, photos: 0 }; const t = ORGINFO.trialUntil, d = t ? Math.ceil((t - new Date()) / 864e5) : 0; return { level: d > 0 ? 'trial' : 'free', days: Math.max(0, d), photos: 3 }; };
W.freeSite = () => small() ? (ORGINFO.freeSite || '') : '';
const LINE_URL = 'https://line.me/R/ti/p/%40buildprint';
const ymd = d => d ? d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0') : '';
// what index.html needs to know about the company: banners, read-only state, the site limit
W.org = () => {
  const days = ORGINFO && ORGINFO.paidUntil ? Math.ceil((ORGINFO.paidUntil - new Date()) / 864e5) : null;
  return { id: ORG, home: ORG === HOME, name: (ORGINFO && ORGINFO.name) || (ORG === HOME ? '綠建築建設股份有限公司' : ''), role: me ? me.role : null,
    siteLimit: ORG === HOME ? 0 : small() ? 1 : ((ORGINFO && +ORGINFO.siteLimit) || 0), paidUntil: ORGINFO && ORGINFO.paidUntil && !small() ? ymd(ORGINFO.paidUntil) : '', daysLeft: ORG === HOME || small() ? null : days, active: orgActive() };
};
W.readonlyReason = () => orgActive() ? '' : `「${W.org().name || '你的公司'}」的方案已在 ${W.org().paidUntil} 到期，目前只能查看資料，不能新增或修改。續約請聯絡築跡（綠建築建設股份有限公司）。`;

/* one-time move of the data from before companies were separated: everything so far is 綠建築建設's.
   Runs when an admin opens the app; each step is skipped once done, and nothing is deleted. */
async function migrateHome() {
  const flag = F.doc(db, 'orgs/' + HOME);
  try { const f = await F.getDoc(flag); if (f.exists()) return; } catch (e) { /* rules from before orgs: carry on with the moves they allow */ }
  for (const col of ['sites', 'punch', 'visits', 'members', 'joinCodes']) {
    try {   // with the new rules some collections can no longer be listed whole: those were tagged before the rules went live
      const qs = await F.getDocs(F.collection(db, col));
      for (const d of qs.docs) if (!d.data().org) await F.updateDoc(d.ref, { org: HOME });
    } catch (e) { /* skip */ }
  }
  try {
    const old = await F.getDoc(F.doc(db, 'settings/codes'));
    if (old.exists()) await F.setDoc(F.doc(db, `orgs/${HOME}/private/codes`), old.data());
    await F.setDoc(flag, { name: '綠建築建設股份有限公司', taxId: '27262511', home: true, created: new Date().toISOString() });
  } catch (e) { console.warn('orgs not writable yet (publish the new firestore.rules)', e.code || e); }
}

let entered = null, handled = null;
function enter() {
  overlay(null);
  if (entered) { if (entered !== me.uid) location.reload(); return; }   // switching accounts: start the app fresh
  entered = me.uid;
  puStart();
  window.claude = { use: async name => CAPS[name] ? CAPS[name]() : null };
  W._resolve();
}

/* ---------------- db: the small Firestore-like API index.html was written against ---------------- */
const docSnap = s => ({ id: s.id, exists: s.exists(), data: () => s.data(), metadata: { fromCache: !!(s.metadata && s.metadata.fromCache) } });
const qSnap = q => ({ size: q.size, docs: q.docs.map(d => ({ id: d.id, exists: true, data: () => d.data() })), metadata: { fromCache: !!(q.metadata && q.metadata.fromCache) } });
const fsErr = e => { if (e && !e.code) e.code = 'unknown'; return e; };
/* keep every read and write to the current org: the original site (site/info, reports/*) is the home org's,
   and sites, punches and visits carry `org` */
const homeOnly = path => path === 'site/info' || path === 'reports' || path.startsWith('reports/');
const orgScoped = path => path === 'sites' || path === 'punch' || path === 'visits';
const orgTagged = path => /^(sites|punch|visits)\/[^/]+$/.test(path);
const denied = () => { const e = new Error('permission-denied'); e.code = 'permission-denied'; return Promise.reject(e); };
const noDoc = { id: '', exists: false, data: () => undefined, metadata: { fromCache: false } };
const noCol = { size: 0, docs: [], metadata: { fromCache: false } };
function docApi(path) {
  if (ORG !== HOME && homeOnly(path)) return { get: async () => noDoc, set: denied, update: denied, delete: denied, onSnapshot: ok => { setTimeout(() => ok(noDoc), 0); return () => {}; } };
  const tag = v => (orgTagged(path) && v && typeof v === 'object') ? Object.assign({}, v, { org: ORG }) : v;
  const r = F.doc(db, path);
  return {
    get: async () => docSnap(await F.getDoc(r)),
    set: (v, o) => F.setDoc(r, tag(v), o || {}).catch(e => { throw fsErr(e); }),
    update: v => F.updateDoc(r, v).catch(e => { throw fsErr(e); }),
    delete: () => F.deleteDoc(r).catch(e => { throw fsErr(e); }),
    onSnapshot: (ok, err) => F.onSnapshot(r, { includeMetadataChanges: true }, s => ok(docSnap(s)), e => err && err(fsErr(e))),
  };
}
function colApi(path, cons) {
  if (ORG !== HOME && homeOnly(path)) { const empty = { orderBy: () => empty, limit: () => empty, where: () => empty, get: async () => noCol, onSnapshot: ok => { setTimeout(() => ok(noCol), 0); return () => {}; } }; return empty; }
  cons = cons || (orgScoped(path) ? [F.where('org', '==', ORG)] : []);
  const q = () => F.query(F.collection(db, path), ...cons);
  return {
    orderBy: (f, d) => colApi(path, cons.concat(F.orderBy(f, d || 'asc'))),
    limit: n => colApi(path, cons.concat(F.limit(n))),
    where: (f, op, v) => colApi(path, cons.concat(F.where(f, op, v))),
    get: async () => qSnap(await F.getDocs(q())),
    onSnapshot: (ok, err) => F.onSnapshot(q(), { includeMetadataChanges: true }, s => ok(qSnap(s)), e => err && err(fsErr(e))),
  };
}
const DBAPI = { doc: docApi, collection: path => colApi(path) };

/* ---------------- user ---------------- */
const USERAPI = {
  id: async () => me && me.uid,
  can: async what => what === 'data.write' ? !!(me && (me.role === 'admin' || ((me.role === 'owner' || me.role === 'edit') && orgActive()))) : !!me,
  profiles: async ids => {
    const out = {};
    await Promise.all((ids || []).map(async id => {
      try { const s = await F.getDoc(F.doc(db, 'profiles/' + id)); out[id] = { name: s.exists() ? (s.data().name || '') : '' }; }
      catch (e) { out[id] = { name: '' }; }
    }));
    return out;
  },
};

/* ---------------- assets: images and PDFs kept in Firestore, in ≤700 KB pieces ---------------- */
const PART = 700000;                                    // base64 characters per Firestore document (limit is 1 MiB)
const PLACEHOLDER = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#bp-';
const blobUrl = {}, blobLoading = {};
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
const b64Of = blob => new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] || ''); fr.onerror = no; fr.readAsDataURL(blob); });

async function fitImage(blob) {   // big drawings: keep them sharp but under ~2 MB
  if (!/^image\/(jpeg|png|webp)/.test(blob.type) || blob.size < 1.8e6) return blob;
  const bmp = await createImageBitmap(blob);
  let max = 3000, q = 0.85, out = blob;
  for (let i = 0; i < 5; i++) {
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    out = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    if (out && out.size < 1.8e6) break;
    max *= 0.8; q = Math.max(0.6, q - 0.08);
  }
  return out || blob;
}
/* Cloud Storage: about a seventh of the price of the database per GB. Used for new photos once config.js says PHOTO_STORE = true
   (needs the Blaze plan, a bucket with CORS, and storage.rules published). The record in blobs/{id} stays in Firestore either way and
   says where the bytes are (st: 1 = Storage at org/{org}/{id}); photos saved before that stay in the database and still load. */
let S = null, bucket = null;
async function store() { if (!S) { S = await import(FB + 'firebase-storage.js'); bucket = S.getStorage(app); bucket.maxUploadRetryTime = 60000; bucket.maxOperationRetryTime = 30000; } return S; }
const bytesOf = b64 => { const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8; };
const SAFE_TYPE = /^(image\/(jpeg|png|webp|gif|avif|bmp|heic|heif)|application\/pdf)$/;
/* the free plan's files have fixed names, 8 a day for the whole company (see slotOk in firestore.rules): take the first one nobody has used */
async function freeSlot() {
  const base = String(ORGINFO.id || ORG).slice(2) + '-' + Math.floor((Date.now() + 288e5) / 864e5) + '-';
  for (let k = freeSlot.n || 0; k < 8; k++) { const q = await F.getDoc(F.doc(db, 'blobs/' + base + k)).catch(e => e && e.code === 'permission-denied' ? null : Promise.reject(e)); if (!q || !q.exists()) { freeSlot.n = k + 1; return base + k; } }
  const e = new Error('免費方案今天能上傳的檔案已經用完了，明天可以再傳'); e.code = 'free_limit'; throw e;
}
async function putBlob(id, type, b64) {
  if (CONF.PHOTO_STORE === true && SAFE_TYPE.test(type || '')) {
    const u8 = bytesOf(b64); let up = false;
    try { await store(); await S.uploadBytes(S.ref(bucket, `org/${ORG}/${id}`), u8, { contentType: type, cacheControl: 'private,max-age=31536000' }); up = true; }
    catch (e) { console.warn('photo storage refused, using the database', e.code || e); }
    if (up) { await F.setDoc(F.doc(db, 'blobs/' + id), { type, n: 0, st: 1, size: u8.length, at: new Date().toISOString(), by: me ? me.uid : '', org: ORG }); return; }
  }
  const n = Math.max(1, Math.ceil(b64.length / PART));
  for (let i = 0; i < n; i++) await F.setDoc(F.doc(db, `blobs/${id}/parts/${String(i).padStart(3, '0')}`), { d: b64.slice(i * PART, (i + 1) * PART) });
  await F.setDoc(F.doc(db, 'blobs/' + id), { type, n, at: new Date().toISOString(), by: me ? me.uid : '', org: ORG });   // written last: readers never see half a file
}
const ASSETAPI = {
  upload: async (blob, opts) => {
    if (blob.size > 25e6) { const e = new Error('檔案太大'); e.code = 'too_large'; throw e; }
    let b = await fitImage(blob);
    const type = (opts && opts.type && b === blob) ? opts.type : (b.type || 'application/octet-stream');
    const id = small() ? await freeSlot() : rid();
    try { await putBlob(id, type, await b64Of(b)); } catch (e) { throw fsErr(e); }
    blobUrl[id] = URL.createObjectURL(b);
    return { id };
  },
};
async function loadBlob(id) {
  try {
    const m = await F.getDoc(F.doc(db, 'blobs/' + id));
    if (!m.exists()) throw new Error('missing');
    const { type, n, st, org } = m.data();
    /* only picture and PDF types are honoured: a stored file must never open as a web page or script (SVG included) */
    const safe = SAFE_TYPE.test(String(type || '')) ? type : (type ? 'application/octet-stream' : 'image/jpeg');
    let u8;
    if (st) { await store(); u8 = await S.getBytes(S.ref(bucket, `org/${org || HOME}/${id}`)); }
    else {
      const ps = await F.getDocs(F.query(F.collection(db, `blobs/${id}/parts`), F.orderBy(F.documentId())));
      if (ps.size < n) throw new Error('incomplete');
      u8 = bytesOf(ps.docs.map(d => d.data().d || '').join(''));
    }
    blobUrl[id] = URL.createObjectURL(new Blob([u8], { type: safe }));
  } catch (e) { console.warn('blob', id, e); blobUrl[id] = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="4" height="3"><rect width="4" height="3" fill="#ddd"/></svg>'); }
  const ph = PLACEHOLDER + id;
  document.querySelectorAll('img').forEach(im => { if (im.getAttribute('src') === ph) im.src = blobUrl[id]; });
}
W.blobSrc = id => {
  if (blobUrl[id]) return blobUrl[id];
  if (!blobLoading[id] && db) blobLoading[id] = loadBlob(id);
  return PLACEHOLDER + id;
};
W.isPending = src => String(src || '').indexOf('#bp-') > 0;

/* ---------------- downloads ---------------- */
const DLAPI = {
  save: async ({ filename, data }) => {
    const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data]));
    const a = document.createElement('a'); a.href = u; a.download = filename || 'download'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  },
};
const CAPS = { db: () => DBAPI, user: () => USERAPI, assets: () => ASSETAPI, downloads: () => DLAPI };

/* ---------------- sign-in screen ---------------- */
const AUTH_ERR = {
  'auth/invalid-credential': 'Email 或密碼不對', 'auth/wrong-password': 'Email 或密碼不對', 'auth/user-not-found': 'Email 或密碼不對',
  'auth/email-already-in-use': '這個 Email 已經註冊過了，請直接登入', 'auth/weak-password': '密碼至少要 8 個字',
  'auth/invalid-email': 'Email 格式不對', 'auth/too-many-requests': '嘗試太多次，請稍後再試', 'auth/network-request-failed': '網路連線失敗',
  'auth/missing-password': '請輸入密碼',
};
const authMsg = e => AUTH_ERR[e && e.code] || ('發生錯誤：' + ((e && (e.code || e.message)) || e));

const CSS = `
#bpGate{position:fixed;inset:0;z-index:9999;background:#0C151F;color:#fff;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:calc(env(safe-area-inset-top) + 48px) 20px 40px;font-family:"Noto Sans TC","PingFang TC",system-ui,sans-serif}
#bpGate[hidden]{display:none}
#bpGate .pwr{display:flex;align-items:center;gap:8px;margin:8px 0 0;font-size:14px;color:#9fb0bf;transition:color .15s}
#bpGate .pwr i{width:18px;height:18px;border-radius:50%;border:2px solid #5c7080;box-sizing:border-box;display:grid;place-items:center;flex:none;transition:background .15s,border-color .15s}
#bpGate .pwr.ok{color:#7FE0A8}#bpGate .pwr.ok i{background:#4CB97C;border-color:#4CB97C}
#bpGate .pwr.ok i::after{content:"";width:8px;height:4px;border:2px solid #fff;border-top:0;border-right:0;transform:rotate(-45deg) translate(1px,-1px)}
#bpGate .bx{width:100%;max-width:380px}
#bpGate .hd{display:flex;align-items:center;gap:14px;margin-bottom:26px}
#bpGate .hd .bplogo{width:56px;height:56px;flex:none;display:block}
#bpGate .hd b{display:block;font-size:26px;letter-spacing:.06em}
#bpGate .hd small{color:#9fb0bf;font-size:14px}
#bpGate .tabs{display:flex;background:#22343f;border-radius:12px;padding:4px;margin-bottom:18px}
#bpGate input::placeholder{color:#8FA0AF!important;opacity:1}
#bpGate .tabs button{flex:1;border:0;background:none;color:#cfd8e0;font:inherit;font-weight:700;padding:10px;border-radius:9px}
#bpGate .tabs button[aria-pressed=true]{background:#fff;color:#15232E}
#bpGate label{display:block;font-size:14px;color:#cfd8e0;margin:12px 0 6px}
#bpGate input{width:100%;box-sizing:border-box;font:inherit;font-size:17px;padding:12px 14px;border-radius:12px;border:1px solid #3a4d5b;background:#0f1a22;color:#fff}
#bpGate input:focus{outline:2px solid #F2A900;border-color:transparent}
#bpGate .go{width:100%;margin-top:20px;border:0;border-radius:12px;padding:14px;font:inherit;font-weight:700;font-size:17px;background:#F2A900;color:#15232E}
#bpGate .go:disabled{opacity:.6}
#bpGate .lnk{background:none;border:0;color:#9fc3ea;font:inherit;padding:10px 0;text-decoration:underline}
#bpGate .err{color:#ffb4a8;min-height:1.4em;margin-top:12px;font-size:15px}
#bpGate .note{color:#9fb0bf;font-size:14px;line-height:1.6}
#bpGate .uid{display:flex;gap:8px;align-items:center;margin-top:8px}
#bpGate .uid code{flex:1;min-width:0;overflow:auto;background:#0f1a22;border-radius:8px;padding:8px 10px;font-size:13px;color:#cfd8e0}
#bpGate .uid button{border:1px solid #3a4d5b;background:none;color:#fff;border-radius:8px;padding:8px 10px;font:inherit;font-size:14px}
#bpGate .spin{width:28px;height:28px;border:3px solid #3a4d5b;border-top-color:#F2A900;border-radius:50%;animation:bpspin .8s linear infinite;margin:40px auto}
#bpGate.splash{align-items:center;padding-top:env(safe-area-inset-top);padding-bottom:calc(env(safe-area-inset-bottom) + 40px)}
#bpGate.splash .hd{flex-direction:column;gap:0;text-align:center;margin-bottom:0}
#bpGate.splash .hd .bplogo{width:128px;height:128px;margin-bottom:22px}
#bpGate.splash .hd b{font-size:34px;letter-spacing:.18em;padding-left:.18em;line-height:1.2}
#bpGate.splash .hd small{display:block;margin-top:6px;font-size:14px;letter-spacing:.04em}
#bpGate.splash .spin{display:block;margin:34px auto 0}
#bpGate .lockup{display:block;width:220px;max-width:58vw;height:auto;margin:0 auto}
#bpGate .walk{position:relative;width:236px;height:64px;margin:30px auto 0}
#bpGate .walk i{position:absolute;width:44px;height:21px;background:url(logo-print.png?v=2) center/contain no-repeat;opacity:0;transform:rotate(var(--r));animation:bpstep 2.5s cubic-bezier(.3,.7,.4,1) infinite}
@keyframes bpstep{0%{opacity:0;transform:translateY(-6px) scale(.7) rotate(var(--r))}7%{opacity:1;transform:translateY(0) scale(1.1) rotate(var(--r))}13%{transform:scale(1) rotate(var(--r))}55%{opacity:.9}78%,100%{opacity:0;transform:scale(1) rotate(var(--r))}}
#bpGate .ld{margin:18px 0 0;text-align:center;color:#cfd8e0;font-size:16px;font-weight:700;letter-spacing:.14em}
#bpGate .ld span{animation:bpdot 1.2s infinite}#bpGate .ld span:nth-child(2){animation-delay:.2s}#bpGate .ld span:nth-child(3){animation-delay:.4s}
@keyframes bpdot{0%,60%,100%{opacity:.2}30%{opacity:1}}
@media (prefers-reduced-motion:reduce){#bpGate .walk i{animation:none;opacity:.85}#bpGate .ld span{animation:none}}
#bpGate.splash .err{text-align:center;margin-top:28px}
/* sign-in and join: the look of the homepage (2026-12-26: black and violet). Phone: the site film on top, the form under it; from 700px wide: film left, form right */
#bpGate.auth{display:block;padding:0;background:#040406}
#bpGate .au{min-height:100%;display:flex;flex-direction:column}
#bpGate .au-film{position:relative;flex:none;height:calc(clamp(120px,27vh,270px) + env(safe-area-inset-top));overflow:hidden;background:#040406}
#bpGate .au-film img.pic,#bpGate .au-film video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:47% 50%}
#bpGate .au-film video{opacity:0;transition:opacity .4s}#bpGate .au-film video.on{opacity:1}
#bpGate .au-film::after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(4,4,6,.82),rgba(4,4,6,0) 46%),linear-gradient(0deg,#040406,rgba(4,4,6,0) 45%)}
#bpGate .au-logo{position:absolute;z-index:1;left:20px;top:calc(env(safe-area-inset-top) + 10px);display:block;padding:6px 0}
#bpGate .au-logo img{display:block;height:38px;width:auto}
#bpGate .au-say{display:none}
#bpGate .au-form{flex:1;padding:18px 20px calc(env(safe-area-inset-bottom) + 32px)}
#bpGate .au-form .bx{margin:0 auto}
#bpGate.auth h1{margin:0 0 20px;font-size:32px;line-height:1.25;font-weight:500;letter-spacing:0;color:#fff}
#bpGate.auth .tabs{background:none;border-radius:0;padding:0;gap:24px;margin:0 0 20px;border-bottom:1px solid #26263a}
#bpGate.auth .tabs button{flex:none;min-height:44px;padding:0;border-radius:0;color:#a6a7ba;font-size:18px;margin-bottom:-1px;border-bottom:2px solid transparent}
#bpGate.auth .tabs button[aria-pressed=true]{background:none;color:#fff;border-bottom-color:#fff}
#bpGate.auth label{color:#c9cadb}
#bpGate.auth input{min-height:50px;background:#0e0e17;border-color:#66678a}
#bpGate.auth input:focus{outline:2px solid #fff;outline-offset:0}
#bpGate.auth .go{min-height:52px;margin-top:24px;border-radius:999px;background:linear-gradient(180deg,#5a49ff,#3d2de6 58%,#4a3aff);color:#fff;box-shadow:inset 0 0 0 1px rgba(190,180,255,.28),inset 0 1px 1px rgba(255,255,255,.45),0 8px 30px -8px rgba(96,76,255,.8);transition:filter .15s}
#bpGate.auth .go:active{filter:brightness(.88)}
@media (hover:hover){#bpGate.auth .go:hover{filter:brightness(1.12)}}
#bpGate.auth .err:empty{display:none}
#bpGate.auth .lnk{color:#fff;min-height:44px;margin-top:8px;text-underline-offset:4px}
#bpGate.auth .note{color:#a6a7ba}#bpGate.auth form~.note{margin-top:18px}#bpGate.auth .note a{display:inline-block;padding:11px 0;margin:-6px 0;color:#fff;text-underline-offset:4px}
#bpGate.auth .go:focus-visible,#bpGate.auth button:focus-visible,#bpGate.auth a:focus-visible{outline:2px solid #fff;outline-offset:3px}
@media (min-width:700px){
  #bpGate .au{flex-direction:row}
  #bpGate .au-film{flex:1;height:100vh;height:100dvh;position:sticky;top:0}
  #bpGate .au-film::after{background:linear-gradient(rgba(4,4,6,.8),rgba(4,4,6,0) 24%),linear-gradient(0deg,rgba(4,4,6,.95),rgba(4,4,6,.6) 30%,rgba(4,4,6,0) 62%)}
  #bpGate .au-form{flex:0 0 min(46%,520px);box-sizing:border-box;padding:40px;display:flex}
  #bpGate .au-form .bx{margin:auto}
  #bpGate .au-logo{left:max(32px,env(safe-area-inset-left));top:24px}#bpGate .au-logo img{height:46px}
  #bpGate .au-say{display:block;position:absolute;z-index:1;left:max(32px,env(safe-area-inset-left));right:24px;bottom:32px;margin:0;font-size:clamp(26px,3.7vw,56px);line-height:1.25;font-weight:500}
  #bpGate .au-say span{display:block;white-space:nowrap}#bpGate .au-say em{font-style:normal;color:#c0b3ff}
}
@media (min-width:700px) and (max-height:480px){#bpGate .au-form{padding:20px 32px}}
@keyframes bpspin{to{transform:rotate(360deg)}}
.bp-codes{display:grid;gap:10px;margin:10px 0}
.bp-code{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.bp-code b{font-family:"IBM Plex Mono",ui-monospace,monospace;font-size:18px;letter-spacing:.08em}
.bp-code .k{min-width:4.5em;color:var(--muted);font-size:15px}
.bp-mem li{display:flex;align-items:center;gap:8px;padding:10px 0;border-top:1px solid var(--line)}
.bp-mem li:first-child{border-top:0}
.bp-mem .who{flex:1 1 auto;min-width:0}
.bp-mem .who b,.bp-mem .who .note{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bp-mem .seg{flex:none}
.bp-mem .seg button{padding:6px 10px}
.bp-mem .mini{flex:none}
.bp-mem ul{list-style:none;margin:0;padding:0}
.bp-pt{display:flex;align-items:flex-start;gap:12px;min-height:44px;padding:8px 0;cursor:pointer}.bp-pt input{width:22px;height:22px;flex:none;margin:1px 0 0}.bp-pt b{display:block;font-size:16px;font-weight:600}.bp-pt small{display:block;font-size:14px;color:var(--muted);line-height:1.45}
.bp-st{margin:0;padding-left:1.4em;font-size:15px;line-height:1.7}#bpPuMsg:empty{display:none}
@media (max-width:560px){.bp-mem li{flex-wrap:wrap}.bp-mem .who{flex:1 1 calc(100% - 60px)}.bp-mem .mini{order:1}.bp-mem .seg{order:2;flex:1 1 100%;flex-wrap:nowrap}.bp-mem .seg button{flex:1;white-space:nowrap}}
.bp-orgs{list-style:none;margin:8px 0 0;padding:0}
.bp-orgs li{display:flex;flex-direction:column;gap:8px;padding:12px 0;border-top:1px solid var(--line)}
.bp-orgs li:first-child{border-top:0}
.bp-orgs .who b{font-size:16px}
.bp-orgs .me{margin-left:8px;font-size:12px;color:var(--accent);font-weight:500}
.bp-orgs .actions{gap:8px}
.bp-neworg{margin-top:12px;border-top:1px solid var(--line);padding-top:12px}
.bp-neworg summary{cursor:pointer;font-weight:600;min-height:44px;display:flex;align-items:center;list-style:none}.bp-neworg summary::-webkit-details-marker{display:none}
.bp-neworg .field{margin-top:10px}
#bpOMsg{margin-top:12px}
#bpStatus{position:fixed;left:16px;right:16px;bottom:calc(env(safe-area-inset-bottom) + 90px);z-index:9000;background:#15232E;color:#fff;border-radius:14px;padding:14px 16px;box-shadow:0 8px 30px rgba(0,0,0,.35);display:flex;gap:12px;align-items:center;justify-content:space-between;font-size:15px;line-height:1.5}
#bpStatus[hidden]{display:none}
#bpStatus .btn{flex:none}
`;
function ensureGate() {
  let g = $('#bpGate');
  if (!ensureGate.css) { ensureGate.css = true; const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st); }
  if (g) { g.removeAttribute('data-static'); return g; }   // index.html ships a static splash so it is the first paint; take it over
  g = document.createElement('div'); g.id = 'bpGate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-label', '登入築跡');
  document.body.appendChild(g); return g;
}
let tab = /[?&]up=1(&|$)/.test(location.search) ? 'up' : 'in';   /* 免費開始 on the homepage opens 註冊 */
/* the sign-in frame: the homepage's site film beside (or above) the form. Kept while switching 登入／註冊, so the film does not start again */
function authPane(g) {
  g.scrollTop = 0;
  let p = g.querySelector('.au-form'); if (p) return p;
  g.innerHTML = `<div class="au"><div class="au-film"><img class="pic" src="product/img/hero.webp?v=8" alt=""><video muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video>
    <a class="au-logo" href="./?home=1" aria-label="築跡首頁"><img src="logo-wordmark.svg" alt="築跡 BuildPrint" width="63" height="42"></a>
    <p class="au-say"><span>日報填一次，</span><span><em>報表、S 曲線</em></span><span><em>自動出來</em></span></p></div><div class="au-form"></div></div>`;
  const v = g.querySelector('video');
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) {
    v.muted = true; v.src = innerWidth <= 980 ? 'product/img/hero-m.mp4?v=8' : 'product/img/hero.mp4?v=8';
    v.addEventListener('playing', () => v.classList.add('on'), { once: true });
    const pl = v.play(); if (pl) pl.catch(() => {});   // low power mode: the still picture stays
  }
  return g.querySelector('.au-form');
}
function overlay(state, msg) {
  const g = ensureGate();
  if (!state) { g.hidden = true; g.innerHTML = ''; return; }
  g.hidden = false;
  g.classList.toggle('auth', state === 'signin' || state === 'join');
  g.classList.toggle('splash', state === 'loading' || state === 'error');   // loading: big centred logo, 築跡 underneath
  const lock = `<img class="lockup" src="logo-wordmark.png?v=2" alt="築跡 BuildPrint" width="600" height="386">`;   // 築跡 + BuildPrint in white (Danny 2026-12-04: no big BUILD footprint on the splash; the walking footprints stay)
  if (state === 'loading') {   // footprints walking from right to left under the logo, one step at a time (築跡: the traces of building); toes turned slightly out, never in
    const steps = [0, 1, 2, 3, 4].map(i => `<i style="left:${(4 - i) * 48}px;top:${i % 2 ? 36 : 6}px;--r:${i % 2 ? -6 : 6}deg;animation-delay:${(i * 0.32).toFixed(2)}s"></i>`).join('');
    g.innerHTML = `<div class="bx">${lock}<div class="walk" role="img" aria-label="載入中">${steps}</div><p class="ld" aria-hidden="true">Loading<span>.</span><span>.</span><span>.</span></p><p class="note slow" hidden style="text-align:center;margin-top:22px">連線比較慢，還在載入…<br><button class="lnk" type="button" onclick="location.reload()">重新整理</button></p></div>`;
    clearTimeout(overlay.slowT); overlay.slowT = setTimeout(() => { const n = g.querySelector('.slow'); if (n && g.classList.contains('splash') && !g.hidden) n.hidden = false; }, 15000); return; }
  if (state === 'error') { g.innerHTML = `<div class="bx">${lock}<p class="err">${esc(msg)}</p><button class="go" onclick="location.reload()">重新整理</button></div>`; return; }
  if (state === 'join' && CONF.FREE_PLAN === true && msg !== 'code') {
    authPane(g).innerHTML = `<div class="bx"><h1>免費開始</h1>
      <p class="note">你好，<b>${esc(me.name)}</b>。填上公司名稱就能開始填日報，不用付款。前 7 天可以試用週報、月報、表單和進度，3D 動畫是付費功能。</p>
      <label for="bpCo">公司或團隊名稱</label><input id="bpCo" autocomplete="organization" maxlength="60" placeholder="例如 ○○營造">
      <button class="go" id="bpStart">免費開始</button><p class="err" id="bpErr"></p>
      <button class="lnk" id="bpHave">我有邀請碼，要加入別人的公司</button>
      <button class="lnk" id="bpOut">登出，換一個帳號</button></div>`;
    $('#bpOut').onclick = () => A.signOut(auth); $('#bpHave').onclick = () => overlay('join', 'code');
    const go = async () => { const b = $('#bpStart'), err = $('#bpErr'), n = $('#bpCo').value.trim(); err.textContent = ''; if (!n) { err.textContent = '請填公司或團隊名稱'; return; }
      b.disabled = true; try { await startFree(n); enter(); } catch (e) { err.textContent = e.message || authMsg(e); b.disabled = false; } };
    $('#bpStart').onclick = go; $('#bpCo').onkeydown = e => { if (e.key === 'Enter') go(); };
    return;
  }
  if (state === 'join') {
    authPane(g).innerHTML = `<div class="bx"><h1>輸入邀請碼</h1>
      <p class="note">你好，<b>${esc(me.name)}</b>（${esc(me.email)}）。輸入工地管理員給你的邀請碼就能加入。</p>
      <label for="bpCode">邀請碼（管理員給你的）</label><input id="bpCode" autocomplete="off" autocapitalize="characters" placeholder="例如 K7Q2-M9PX">
      <button class="go" id="bpJoin">加入</button><p class="err" id="bpErr"></p>
      ${CONF.FREE_PLAN === true ? '<button class="lnk" id="bpFree">沒有邀請碼，自己免費開始</button>' : ''}
      <p class="note" style="margin-top:28px"${CONF.FREE_PLAN === true ? ' hidden' : ''}>你是工地管理員嗎？第一次設定時，要把下面這串帳號 ID 加到 Firebase 的 admins 名單（設定說明第 8 步），再重新整理這頁。</p>
      <div class="uid"${CONF.FREE_PLAN === true ? ' hidden' : ''}><code id="bpUid">${esc(me.uid)}</code><button id="bpCopy">複製</button></div>
      <button class="lnk" id="bpOut">登出，換一個帳號</button></div>`;
    { const f = $('#bpFree'); if (f) f.onclick = () => overlay('join'); }
    $('#bpCopy').onclick = () => copy(me.uid, $('#bpCopy'));
    $('#bpOut').onclick = () => A.signOut(auth);
    const go = async () => {
      const b = $('#bpJoin'), err = $('#bpErr'); err.textContent = '';
      const code = normCode($('#bpCode').value); if (!code) { err.textContent = '請輸入邀請碼'; return; }
      b.disabled = true;
      try { await joinWith(code); enter(); }
      catch (e) { err.textContent = e.message || authMsg(e); b.disabled = false; }
    };
    $('#bpJoin').onclick = go; $('#bpCode').onkeydown = e => { if (e.key === 'Enter') go(); };
    return;
  }
  // signin
  authPane(g).innerHTML = `<div class="bx">
    <div class="tabs" role="group" aria-label="登入或註冊"><button data-t="in" aria-pressed="${tab === 'in'}">登入</button><button data-t="up" aria-pressed="${tab === 'up'}">註冊</button></div>
    <form id="bpForm" novalidate>
      ${tab === 'up' ? '<label for="bpName">名字（同事會看到）</label><input id="bpName" autocomplete="name" placeholder="例如 王小明">' : ''}
      <label for="bpEmail">Email</label><input id="bpEmail" type="email" autocomplete="email" inputmode="email" autocapitalize="off">
      <label for="bpPw">密碼</label><input id="bpPw" type="password" autocomplete="${tab === 'up' ? 'new-password' : 'current-password'}">
      ${tab === 'up' ? '<p class="pwr" id="bpPwR" aria-live="polite"><i></i><span>至少 8 個字</span></p>' : ''}
      ${tab === 'up' ? '<label for="bpCode">' + (CONF.FREE_PLAN === true ? '邀請碼（沒有就空著）' : '邀請碼（管理員給你的）') + '</label><input id="bpCode" autocomplete="off" autocapitalize="characters" placeholder="例如 K7Q2-M9PX">' : ''}
      <button class="go" id="bpGo" type="submit">${tab === 'up' ? (CONF.FREE_PLAN === true ? '註冊' : '註冊並加入') : '登入'}</button>
    </form>
    <p class="err" id="bpErr"></p>
    ${tab === 'in' ? '<button class="lnk" id="bpReset">忘記密碼</button>' : CONF.FREE_PLAN === true ? '<p class="note">有邀請碼會加入同事的公司；沒有的話，下一步可以免費開始。</p>' : '<p class="note">工地管理員第一次註冊時，邀請碼可以留空。<br>公司還沒開通？<a href="./?home=1#start">看怎麼申請</a></p>'}
  </div>`;
  g.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; overlay('signin'); });
  /* the rule turns green while typing, not after 註冊 is pressed */
  { const pr = $('#bpPwR'), pi = $('#bpPw'); if (pr) pi.addEventListener('input', () => { const n = pi.value.length, ok = n >= 8; pr.classList.toggle('ok', ok); pr.lastElementChild.textContent = ok ? '長度可以了' : n ? '至少 8 個字，還差 ' + (8 - n) + ' 個' : '至少 8 個字'; }); }
  const err = $('#bpErr');
  $('#bpForm').onsubmit = async ev => {
    ev.preventDefault(); err.textContent = '';
    const email = $('#bpEmail').value.trim(), pw = $('#bpPw').value, b = $('#bpGo');
    if (!email) { err.textContent = '請輸入 Email'; return; }
    b.disabled = true;
    try {
      if (tab === 'in') { await A.signInWithEmailAndPassword(auth, email, pw); return; }
      const name = $('#bpName').value.trim(), code = normCode($('#bpCode').value);
      if (!name) { err.textContent = '請輸入名字'; b.disabled = false; return; }
      if (name.length > 40) { err.textContent = '名字太長了（最多 40 個字）'; b.disabled = false; return; }
      if (pw.length < 8) { err.textContent = '密碼至少要 8 個字'; b.disabled = false; return; }   /* new accounts only; existing passwords keep working */
      const jc = code || null;
      registering = true;
      const cred = await A.createUserWithEmailAndPassword(auth, email, pw);
      handled = cred.user.uid;
      await A.updateProfile(cred.user, { displayName: name });
      // onAuthStateChanged fired before the name was set: finish here
      me = { uid: cred.user.uid, email, name, role: null };
      await F.setDoc(F.doc(db, 'profiles/' + cred.user.uid), { name }, { merge: true }).catch(() => {});
      if (jc) {
        try { await joinWith(jc); enter(); return; }
        catch (e) { overlay('join', 'code'); const er = $('#bpErr'); if (er) er.textContent = e.message; return; }
      }
      await resolveMember(cred.user); if (me.role) enter(); else overlay('join');
    } catch (e) { err.textContent = authMsg(e); b.disabled = false; }
    finally { registering = false; }
  };
  const r = $('#bpReset'); if (r) r.onclick = async () => {
    const email = $('#bpEmail').value.trim(); if (!email) { err.textContent = '先在上面輸入你的 Email，再按忘記密碼'; return; }
    /* same answer whether or not the address has an account, so nobody can use this to find out who is registered */
    const sent = '如果這個 Email 有註冊，重設密碼的信已經寄出，請到信箱收信（也看看垃圾郵件）';
    try { await A.sendPasswordResetEmail(auth, email); err.textContent = sent; }
    catch (e) { err.textContent = (e && e.code === 'auth/user-not-found') ? sent : authMsg(e); }
  };
}
let registering = false;
const normCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^(.{4})(.+)$/, '$1-$2');
async function joinWith(code) {
  let jc;
  try { jc = await F.getDoc(F.doc(db, 'joinCodes/' + code)); } catch (e) { throw new Error('邀請碼不對，請跟管理員確認'); }
  if (!jc.exists()) throw new Error('邀請碼不對，請跟管理員確認');
  const r0 = jc.data().role, role = (r0 === 'owner' || r0 === 'edit') ? r0 : 'view', org = jc.data().org || HOME;
  const rec = { role, code, org, name: me.name || '', email: me.email || '', at: new Date().toISOString() };
  try { await F.setDoc(F.doc(db, 'members/' + me.uid), rec); }
  catch (e) {   // a company on the free plan: three seats, take a free one together with the membership
    if (!(e && e.code === 'permission-denied') || !/^u_/.test(org)) throw e;
    let ok = false;
    for (const n of ['1', '2', '3']) { try { const b = F.writeBatch(db); b.set(F.doc(db, 'members/' + me.uid), Object.assign({ seat: n }, rec)); b.set(F.doc(db, `orgs/${org}/seats/${n}`), { uid: me.uid }); await b.commit(); ok = true; break; } catch (x) { if (!(x && x.code === 'permission-denied')) throw x; } }
    if (!ok) throw new Error('這家公司用的是免費方案，最多 3 個人，現在已經滿了。請公司負責人升級，或先移除一位成員。');
  }
  await F.setDoc(F.doc(db, 'profiles/' + me.uid), { name: me.name || '' }, { merge: true }).catch(() => {});
  if (role === 'owner') await F.deleteDoc(F.doc(db, 'joinCodes/' + code)).catch(() => {});   // a 負責人 code works once
  me.role = role; ORG = org;
  await loadOrg(path => F.getDoc(F.doc(db, path)).catch(() => null));
}
/* 免費開始: opens a company of one's own, with its owner's membership and seat, in one go */
async function startFree(company) {
  const oid = 'u_' + me.uid, b = F.writeBatch(db), now = new Date();
  b.set(F.doc(db, 'orgs/' + oid), { name: company, free: true, freeSite: 'f_' + me.uid, siteLimit: 1, paidUntil: F.serverTimestamp(), trialUntil: new Date(now.getTime() + 7 * 864e5 - 6e4), created: now.toISOString(), by: me.uid });
  b.set(F.doc(db, 'members/' + me.uid), { role: 'owner', code: '', org: oid, name: me.name || '', email: me.email || '', at: now.toISOString(), seat: '1' });
  b.set(F.doc(db, `orgs/${oid}/seats/1`), { uid: me.uid });
  try { await b.commit(); } catch (e) { throw new Error(e && e.code === 'permission-denied' ? '現在還不能自己開通，請用 LINE 聯絡我們' : authMsg(e)); }
  await F.setDoc(F.doc(db, 'profiles/' + me.uid), { name: me.name || '' }, { merge: true }).catch(() => {});
  me.role = 'owner'; ORG = oid;
  await loadOrg(path => F.getDoc(F.doc(db, path)).catch(() => null));
}
async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); if (btn) { const t = btn.textContent; btn.textContent = '已複製'; setTimeout(() => btn.textContent = t, 1500); } }
  catch (e) { prompt('複製這段文字', text); }
}

/* ---------------- 設定 → 成員與邀請碼（and 登出、從舊版匯入） ---------------- */
const ROLE_T = { admin: '管理員', owner: '負責人', edit: '可編輯', view: '只能看' };
const canManage = () => me && (me.role === 'admin' || me.role === 'owner');
W.membersCard = () => {
  if (!me) return '';
  const o = W.org();
  const pl = W.plan(), plan = pl.level !== 'paid' ? `<div class="card" id="bpPlan"><h2>方案</h2>
    <p>${pl.level === 'trial' ? `試用中，還有 <b>${pl.days} 天</b>` : '<b>免費方案</b>'}</p>
    <p class="note">免費方案有 1 個工地、3 個人，每份日報 3 張照片。${pl.level === 'trial' ? '試用期間也能用週報、月報、表單和進度，結束後日報照樣可以填。' : ''}3D 動畫、報表、進度與估驗，付費後就能用。</p>
    <div class="actions"><button class="btn primary" type="button" id="bpUp">看付費方案</button></div></div>` : (!o.home && o.paidUntil) ? `<div class="card" id="bpPlan"><h2>方案</h2>
    <p class="note">${esc(o.name)}${o.siteLimit ? ` · 最多 ${o.siteLimit} 個工地` : ' · 工地數不限'}</p>
    <p>${o.active ? `使用到 <b>${esc(o.paidUntil)}</b>${o.daysLeft != null && o.daysLeft <= 30 ? `（還有 ${o.daysLeft} 天）` : ''}` : `已在 <b>${esc(o.paidUntil)}</b> 到期，目前只能查看`}</p>
    <p class="note">續約、加工地數或開發票，請聯絡築跡（綠建築建設股份有限公司，統一編號 27262511）。</p></div>` : '';
  if (!canManage()) return plan;
  return `${me.role === 'admin' ? W.orgsCard() : ''}${plan}<div class="card" id="bpMembers"><h2>成員與邀請碼${me.role === 'admin' && !o.home ? `<span class="k">${esc(o.name)}</span>` : ''}</h2>
    <p class="note">把邀請碼傳給同事（LINE 就可以），對方在 buildprint.tw 註冊時輸入就會加入${o.home ? '' : `「${esc(o.name)}」`}。${pl.level === 'paid' ? '老闆、主管給「只能看」；工地主任、工程師要填日報，給「可編輯」。' : pl.level === 'trial' ? '免費方案和試用期間最多 3 個人。' : '免費方案最多 3 個人；「只能看」的帳號是付費功能。'}</p>
    <div class="bp-codes" id="bpCodes"><span class="note">讀取中…</span></div>
    <div class="actions"><button class="btn" id="bpNewCodes" type="button">換新邀請碼</button></div>
    <p class="note">換新之後舊的邀請碼就不能用了；已經加入的人不受影響。</p>
    <h2 style="margin-top:18px">成員</h2><div class="bp-mem" id="bpMem"><span class="note">讀取中…</span></div>
  </div>
  ${me.role === 'admin' ? `<div class="card"><h2>從舊版匯入</h2><p class="note">在舊版（Claude 裡的築跡）設定頁按「匯出全部資料」，再到這裡選那個檔案。同一個工地重複匯入，會用檔案裡的內容覆蓋。</p>
    <div class="actions"><label class="btn"><input type="file" id="bpImport" accept="application/json,.json" hidden>選擇搬家檔案</label></div></div>` : ''}`;
};
// who is signed in, with 登出: the first card on 工地設定 so it is easy to find
W.accountCard = () => {
  if (!me) return '';
  const o = W.org();
  return `<div class="card bp-acct" id="bpAcct"><div class="who"><b>${esc(me.name)}</b><span class="note">${esc(me.email)} · ${ROLE_T[me.role] || ''}${o.name ? ' · ' + esc(o.name) : ''}</span></div><button class="btn" id="bpSignOut" type="button">登出</button></div>`;
};
W.wireAccount = () => { const so = $('#bpSignOut'); if (so) so.onclick = async () => { if (!confirm('要登出嗎？')) return; await W.pushOff(); await A.signOut(auth); location.reload(); }; };

/* ---------------- 設定 → 手機通知 (Danny 2026-12-24) ----------------
   The card shows only once the sender is running: it publishes pushKey/web. iPhone allows this only from the home-screen icon (iOS 16.4+), and only after a tap. */
const PU = { key: null, sub: null, set: null, busy: false, msg: '' };
const puId = async u => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(u)))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 40);
const puB64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const puKey = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const puIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const puHome = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const puCan = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const puPref = () => { try { return Object.assign({ due: true, daily: true }, JSON.parse(localStorage.getItem('bp.push') || '{}')); } catch (e) { return { due: true, daily: true }; } };
async function puSave() {
  const j = PU.sub, p = puPref(), v = { uid: me.uid, org: ORG, endpoint: j.endpoint, p256dh: puB64(j.getKey('p256dh')), auth: puB64(j.getKey('auth')), due: !!p.due, daily: !!p.daily && me.role !== 'view', at: new Date().toISOString() };
  await F.setDoc(F.doc(db, 'push/' + await puId(j.endpoint)), v);
  try { localStorage.setItem('bp.pushOn', [me.uid, ORG, me.role, j.endpoint, PU.key].join('|')); } catch (e) {}
}
async function puStart() {
  try { const k = await F.getDoc(F.doc(db, 'pushKey/web')); PU.key = k.exists() ? k.data().key : null; } catch (e) { return; }
  if (!PU.key) return;
  if (puCan()) try {
    navigator.serviceWorker.addEventListener('message', e => { if (e.data && ['today', 'report'].includes(e.data.bpGo)) location.hash = '#' + e.data.bpGo; });
    const r = await navigator.serviceWorker.getRegistration(); PU.sub = r && Notification.permission === 'granted' ? await r.pushManager.getSubscription() : null;
    let on = ''; try { on = localStorage.getItem('bp.pushOn') || ''; } catch (e) {}
    if (PU.sub && !on) PU.sub = null;   /* switched off here */
    else if (PU.sub && on !== [me.uid, ORG, me.role, PU.sub.endpoint, PU.key].join('|')) await puSave();   /* another person, company or role on this phone */
  } catch (e) { console.warn('push', e); }
  puPaint();
}
W.pushCard = () => PU.key ? `<div class="card form" id="bpPush">${puBody()}</div>` : '<div id="bpPush" hidden></div>';
const puBody = () => { const p = puPref(), chk = (k, t, n) => `<label class="bp-pt"><input type="checkbox" data-pu="${k}" ${p[k] ? 'checked' : ''}><span><b>${t}</b><small>${n}</small></span></label>`;
  let h = '<h2>手機通知</h2>';
  if (PU.sub) h += `<p class="note">這支手機的通知已經開啟。</p>${chk('due', '文件回覆期限', '到期前 3 天起，每天早上 8 點提醒')}${me.role === 'view' ? '' : chk('daily', '日報還沒填', '下午 5 點半還沒填時提醒，星期日不提醒')}<div class="actions"><button class="btn" type="button" id="bpPuOff">關閉通知</button></div>`;
  else if (puIOS() && !puHome()) h += '<p class="note">iPhone 要從主畫面的圖示打開築跡，才能收通知：</p><ol class="bp-st"><li>用 Safari 打開 buildprint.tw</li><li>按「分享」，選「加入主畫面」</li><li>從主畫面打開築跡，回到這裡開啟通知</li></ol>';
  else if (!puCan()) h += `<p class="note">${puIOS() ? '這支 iPhone 的系統太舊，請更新到 iOS 16.4 以上。' : '這個瀏覽器不支援通知，請改用 Chrome。'}</p>`;
  else if (Notification.permission === 'denied') h += `<p class="note">通知被關掉了。請到手機的「設定 → ${puIOS() ? '通知 → 築跡' : '應用程式 → Chrome → 通知'}」打開，再回來這裡。</p>`;
  else h += '<p class="note">文件快到期、日報還沒填時，手機會跳出提醒。</p><div class="actions"><button class="btn primary" type="button" id="bpPuOn">開啟通知</button></div>';
  return h + `<p class="note" id="bpPuMsg" role="status">${esc(PU.msg)}</p>`; };
function puPaint() { const c = $('#bpPush'); if (!c || !PU.key) return; if (c.hidden) { c.outerHTML = W.pushCard(); } else c.innerHTML = puBody(); W.wirePush(); }
W.wirePush = () => {
  const on = $('#bpPuOn'), off = $('#bpPuOff');
  if (on) on.onclick = async () => { if (PU.busy) return; PU.busy = true; on.disabled = true; PU.msg = '';
    try {
      const perm = await Notification.requestPermission();   /* must come first: iPhone only asks straight after the tap */
      if (perm === 'granted') { const r = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; const old = await r.pushManager.getSubscription(); if (old && old.options && old.options.applicationServerKey && puB64(old.options.applicationServerKey) !== PU.key) await old.unsubscribe();
        PU.sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: puKey(PU.key) }); await puSave(); PU.msg = '開好了，等一下會收到一則確認通知。'; }
      else if (perm !== 'denied') PU.msg = '還沒有允許通知，請再按一次，選「允許」。';
    } catch (e) { console.warn('push', e); if (PU.sub) { try { await PU.sub.unsubscribe(); } catch (x) {} PU.sub = null; } PU.msg = '開啟失敗，請檢查網路再試一次。'; }
    PU.busy = false; puPaint(); };
  if (off) off.onclick = async () => { off.disabled = true; await W.pushOff(); PU.msg = '通知已關閉。'; puPaint(); };
  document.querySelectorAll('[data-pu]').forEach(i => i.onchange = async () => { const p = puPref(); p[i.dataset.pu] = i.checked; try { localStorage.setItem('bp.push', JSON.stringify(p)); await puSave(); PU.msg = ''; } catch (e) { PU.msg = '沒有存成功，請檢查網路再試一次。'; p[i.dataset.pu] = !i.checked; try { localStorage.setItem('bp.push', JSON.stringify(p)); } catch (x) {} } puPaint(); });
};
/* off, and on 登出: the next person on this phone must not get this company's reminders */
W.pushOff = async () => { if (!PU.sub) return; const s = PU.sub; PU.sub = null; try { localStorage.removeItem('bp.pushOn'); } catch (e) {}
  try { await Promise.race([F.deleteDoc(F.doc(db, 'push/' + await puId(s.endpoint))), new Promise(r => setTimeout(r, 4000))]); } catch (e) { console.warn('push', e); } try { await s.unsubscribe(); } catch (e) {} };
W.wireMembers = () => {
  if (me && me.role === 'admin') wireOrgs();
  if (!canManage() || !$('#bpMembers')) return;
  showCodes(); showMembers();
  $('#bpNewCodes').onclick = async () => { if (!confirm('換新邀請碼？舊的邀請碼會失效。')) return; await makeCodes(true); showCodes(); };
  const imp = $('#bpImport'); if (imp) imp.onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); };
};
const newCode = () => { const A_ = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint8Array(8)); let s = ''; r.forEach(x => s += A_[x % A_.length]); return s.slice(0, 4) + '-' + s.slice(4); };
// the current edit/view codes of the org on screen live in orgs/{org}/private/codes
async function makeCodes(replace) {
  const ref = F.doc(db, `orgs/${ORG}/private/codes`), cur = await F.getDoc(ref);
  const lite = W.plan().level === 'free';
  if (cur.exists() && cur.data().edit && (lite || cur.data().view) && !replace) return cur.data();
  if (cur.exists()) { const o = cur.data(); for (const c of [o.edit, o.view]) if (c) await F.deleteDoc(F.doc(db, 'joinCodes/' + c)).catch(() => {}); }
  const v = { edit: newCode(), view: lite ? '' : newCode(), at: new Date().toISOString() };
  await F.setDoc(F.doc(db, 'joinCodes/' + v.edit), { role: 'edit', org: ORG });
  if (v.view) await F.setDoc(F.doc(db, 'joinCodes/' + v.view), { role: 'view', org: ORG });
  await F.setDoc(ref, v, { merge: true });
  return v;
}
const inviteText = (code, t, org) => `邀請你加入「築跡」工地日報${org ? '・' + org : ''}（${t}）\n1. 打開 https://buildprint.tw\n2. 按「註冊」，邀請碼輸入：${code}`;
async function showCodes() {
  const box = $('#bpCodes'); if (!box) return;
  try {
    const v = await makeCodes(false), on = W.org().home ? '' : W.org().name;
    box.innerHTML = [['edit', '可編輯'], ['view', '只能看']].filter(x => v[x[0]] && (x[0] === 'edit' || W.plan().level !== 'free')).map(([k, t]) => `<div class="bp-code"><span class="k">${t}</span><b>${esc(v[k])}</b><button class="btn" type="button" data-cp="${esc(v[k])}" data-t="${t}">複製邀請訊息</button></div>`).join('');
    box.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => copy(inviteText(b.dataset.cp, b.dataset.t, on), b));
  } catch (e) { box.innerHTML = `<span class="note">讀取邀請碼失敗（${esc(e.code || e.message)}）</span>`; }
}
async function showMembers() {
  const box = $('#bpMem'); if (!box) return;
  try {
    const qs = await F.getDocs(F.query(F.collection(db, 'members'), F.where('org', '==', ORG)));
    const rows = qs.docs.map(d => Object.assign({ uid: d.id }, d.data())).sort((a, b) => (b.role === 'owner') - (a.role === 'owner') || String(a.at || '').localeCompare(String(b.at || '')));
    if (!rows.length) { box.innerHTML = '<p class="muted">還沒有成員。把上面的邀請碼傳給同事吧。</p>'; return; }
    const opts = me.role === 'admin' ? [['owner', '負責人'], ['edit', '可編輯'], ['view', '只能看']] : [['edit', '可編輯'], ['view', '只能看']].filter(x => x[0] === 'edit' || W.plan().level !== 'free');
    box.innerHTML = `<ul>${rows.map(m => {
      const fixed = m.role === 'owner' && me.role !== 'admin';   // a 負責人 can only be changed by 築跡
      return `<li><div class="who"><b>${esc(m.name || '未具名')}</b><div class="note">${esc(m.email || '')}</div></div>
      ${fixed ? '<span class="note">負責人</span>' : `<div class="seg">${opts.map(([k, t]) => `<button type="button" data-mr="${m.uid}" data-v="${k}" aria-pressed="${m.role === k}">${t}</button>`).join('')}</div>
      ${m.uid === me.uid ? '' : `<button class="mini" type="button" data-mx="${m.uid}" data-n="${esc(m.name || m.email || '')}" aria-label="移除">✕</button>`}`}</li>`; }).join('')}</ul>`;
    box.querySelectorAll('[data-mr]').forEach(b => b.onclick = async () => { try { await F.updateDoc(F.doc(db, 'members/' + b.dataset.mr), { role: b.dataset.v }); } catch (e) { alert('改不了（' + (e.code || e.message) + '）'); } showMembers(); });
    box.querySelectorAll('[data-mx]').forEach(b => b.onclick = async () => { if (!confirm(`把「${b.dataset.n}」移出？對方之後就看不到這個 app 了。\n邀請碼會同時換新，舊的會失效；還沒加入的同事，請傳新的邀請碼給他。`)) return; try { await makeCodes(true); { const m = rows.find(x => x.uid === b.dataset.mx), w = F.writeBatch(db); w.delete(F.doc(db, 'members/' + b.dataset.mx)); if (m && m.seat) w.delete(F.doc(db, `orgs/${ORG}/seats/${m.seat}`)); await w.commit(); } showCodes();   /* the person knows the old code: change it first, or he could join again with it */ } catch (e) { alert('移除不了（' + (e.code || e.message) + '）'); } showMembers(); });
  } catch (e) { box.innerHTML = `<span class="note">讀取成員失敗（${esc(e.code || e.message)}）</span>`; }
}

/* ---------------- 設定 → 客戶公司（admins only）: open a company, extend its plan, hand its 負責人 a one-time code ---------------- */
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const addMonths = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };
const endOfDay = d => { const x = new Date(d); x.setHours(23, 59, 59, 0); return x; };
W.orgsCard = () => `<div class="card" id="bpOrgs"><h2>客戶公司<span class="k">只有管理員看得到</span></h2>
  <p class="note">每家公司只看得到自己的工地和資料。開一家公司後，把「負責人邀請碼」給對方的負責人，他註冊加入後就能自己發邀請碼給同事。到期後那家公司只能查看、不能新增。<br>你在這裡只能管方案、工地上限和邀請碼，看不到客戶的工地、日報和照片。</p>
  <div id="bpOrgList"><span class="note">讀取中…</span></div>
  <details class="bp-neworg"><summary>＋ 新增客戶公司</summary>
    <div class="field"><label for="bpOName">公司名稱</label><input type="text" id="bpOName" maxlength="60" placeholder="例如：○○營造"></div>
    <div class="field"><label for="bpOTax">統一編號（開發票用，可以之後再填）</label><input type="text" id="bpOTax" inputmode="numeric" maxlength="8" placeholder="8 碼"></div>
    <div class="field"><label for="bpOLimit">工地數上限（填 0 就是不限）</label><input type="number" id="bpOLimit" min="0" step="1" value="3"></div>
    <div class="field"><label for="bpOTrial">免費試用天數</label><input type="number" id="bpOTrial" min="0" step="1" value="30"></div>
    <div class="actions"><button class="btn primary" type="button" id="bpOAdd">建立並產生負責人邀請碼</button></div>
  </details>
  <div id="bpOMsg" role="status"></div></div>`;
async function ownerCode(oid, name) {
  const code = newCode();
  await F.setDoc(F.doc(db, 'joinCodes/' + code), { role: 'owner', org: oid });
  await F.setDoc(F.doc(db, `orgs/${oid}/private/codes`), { owner: code, ownerAt: new Date().toISOString() }, { merge: true });
  const box = $('#bpOMsg'); if (!box) return;
  box.innerHTML = `<div class="bp-code"><span class="k">${esc(name)} 負責人</span><b>${esc(code)}</b><button class="btn" type="button" id="bpOCp">複製邀請訊息</button></div><p class="note">只能用一次。對方加入後，這組碼就失效。</p>`;
  $('#bpOCp').onclick = e => copy(inviteText(code, '負責人', name), e.currentTarget);
}
async function showOrgs() {
  const box = $('#bpOrgList'); if (!box) return;
  try {
    const qs = await F.getDocs(F.collection(db, 'orgs'));
    const rows = qs.docs.map(d => { const v = d.data(); return Object.assign({ id: d.id }, v, { until: v.paidUntil && v.paidUntil.toDate ? v.paidUntil.toDate() : null }); })
      .sort((a, b) => (b.id === HOME) - (a.id === HOME) || String(a.name || '').localeCompare(String(b.name || '')));
    if (!rows.some(r => r.id === HOME)) rows.unshift({ id: HOME, name: '綠建築建設股份有限公司' });
    box.innerHTML = `<ul class="bp-orgs">${rows.map(o => {
      const home = o.id === HOME, now = new Date(), left = o.until ? Math.ceil((o.until - now) / 864e5) : null;
      const tr = o.free && o.trialUntil && o.trialUntil.toDate ? Math.ceil((o.trialUntil.toDate() - now) / 864e5) : 0;
      const st = home ? '自家公司・不會到期' : o.free && left != null && left <= 0 ? (tr > 0 ? `試用中，還有 ${tr} 天` : '免費方案') : !o.until ? '沒有設定到期日' : left < 0 ? `已在 ${ymd(o.until)} 到期` : `到 ${ymd(o.until)}（還有 ${left} 天）`;
      return `<li data-o="${esc(o.id)}"><div class="who"><b>${esc(o.name || o.id)}</b>${o.id === ORG ? '<span class="me">目前</span>' : ''}
        <div class="note">${o.taxId ? '統編 ' + esc(o.taxId) + ' · ' : ''}${home ? '' : (+o.siteLimit ? '工地上限 ' + (+o.siteLimit) : '工地數不限') + ' · '}${esc(st)}</div></div>
        <div class="actions">
        ${home ? '' : `<button class="btn small" type="button" data-oext="${esc(o.id)}" data-m="1">＋1 個月</button><button class="btn small" type="button" data-oext="${esc(o.id)}" data-m="12">＋1 年</button>
        <button class="btn small" type="button" data-olim="${esc(o.id)}" data-v="${+o.siteLimit || 0}">工地上限</button>
        <button class="btn small" type="button" data-oown="${esc(o.id)}" data-n="${esc(o.name || '')}">負責人邀請碼</button>`}</div></li>`; }).join('')}</ul>`;
    box.querySelectorAll('[data-oext]').forEach(b => b.onclick = async () => {
      const o = rows.find(r => r.id === b.dataset.oext), from = o.until && o.until > new Date() ? o.until : new Date();
      const to = endOfDay(addMonths(from, +b.dataset.m));
      if (!confirm(`把「${o.name}」延長到 ${ymd(to)}？`)) return;
      try { await F.updateDoc(F.doc(db, 'orgs/' + o.id), { paidUntil: to, extended: new Date().toISOString() }); } catch (e) { alert('延長失敗（' + (e.code || e.message) + '）'); }
      showOrgs(); });
    box.querySelectorAll('[data-olim]').forEach(b => b.onclick = async () => {
      const v = prompt('這家公司最多可以有幾個工地？（填 0 就是不限）', b.dataset.v || '3'); if (v == null || !/^\s*\d+\s*$/.test(v)) return; const n = +v;
      try { await F.updateDoc(F.doc(db, 'orgs/' + b.dataset.olim), { siteLimit: n }); } catch (e) { alert('改不了（' + (e.code || e.message) + '）'); } showOrgs(); });
    box.querySelectorAll('[data-oown]').forEach(b => b.onclick = async () => { try { await ownerCode(b.dataset.oown, b.dataset.n); } catch (e) { alert('產生失敗（' + (e.code || e.message) + '）'); } });
  } catch (e) { box.innerHTML = `<span class="note">讀取客戶公司失敗（${esc(e.code || e.message)}）。新的資料庫規則發布了嗎？</span>`; }
}
function wireOrgs() {
  if (!$('#bpOrgs')) return;
  showOrgs();
  const add = $('#bpOAdd'); if (add) add.onclick = async () => {
    const name = $('#bpOName').value.trim(), tax = $('#bpOTax').value.replace(/\D/g, ''), lim = $('#bpOLimit').value.trim() === '' ? 3 : Math.max(0, Math.round(+$('#bpOLimit').value || 0)), trial = Math.max(0, Math.round(+$('#bpOTrial').value || 0));
    if (!name) { alert('請填公司名稱'); return; }
    if (tax && tax.length !== 8) { alert('統一編號是 8 碼數字'); return; }
    add.disabled = true;
    try {
      const id = 'o' + rid().slice(0, 10);
      await F.setDoc(F.doc(db, 'orgs/' + id), { name, taxId: tax, siteLimit: lim, paidUntil: endOfDay(addDays(new Date(), trial)), created: new Date().toISOString(), by: me.uid });
      $('#bpOName').value = ''; $('#bpOTax').value = '';
      await showOrgs(); await ownerCode(id, name);
    } catch (e) { alert('建立失敗（' + (e.code || e.message) + '）'); }
    add.disabled = false;
  };
}

/* ---------------- 從舊版匯入：the file made by 「匯出全部資料」 in the Claude version ---------------- */
async function importFile(file) {
  // the 設定 page re-renders as soon as the first site arrives, so progress goes in a floating box of our own
  let box = $('#bpStatus'); if (!box) { box = document.createElement('div'); box.id = 'bpStatus'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
  const say = (t, done) => { box.innerHTML = t + (done ? '<button class="btn" type="button" id="bpStatusOk">好</button>' : ''); box.hidden = false; const ok = $('#bpStatusOk'); if (ok) ok.onclick = () => { box.hidden = true; }; };
  let j; try { j = JSON.parse(await file.text()); } catch (e) { say('這不是搬家檔案（讀不出內容）'); return; }
  if (!j || j.format !== 'buildprint-export-1') { say('這不是築跡的搬家檔案'); return; }
  // the person who exported is the person importing: their old Claude ID becomes their new account
  const swap = o => { if (!j.me) return o; return JSON.parse(JSON.stringify(o).split(JSON.stringify(j.me).slice(1, -1)).join(me.uid)); };
  try {
    const ids = Object.keys(j.blobs || {}); let n = 0;
    for (const id of ids) {
      n++; say(`<span class="spin"></span> 上傳照片和圖 ${n}／${ids.length}…`);
      const ex = await F.getDoc(F.doc(db, 'blobs/' + id)); if (ex.exists()) continue;
      await putBlob(id, j.blobs[id].type || 'image/jpeg', j.blobs[id].b64 || '');
    }
    say('<span class="spin"></span> 寫入工地和日報…');
    for (const [sid, site] of Object.entries(j.sites || {})) {
      await F.setDoc(F.doc(db, sid === 'main' ? 'site/info' : 'sites/' + sid), sid === 'main' ? swap(site) : Object.assign(swap(site), { org: ORG }));
      for (const [date, r] of Object.entries((j.reports || {})[sid] || {}))
        await F.setDoc(F.doc(db, (sid === 'main' ? 'reports/' : `sites/${sid}/reports/`) + date), swap(r));
    }
    for (const [pid, p] of Object.entries(j.punch || {})) {
      const v = swap(p); const id = pid === j.me ? me.uid : pid; v.id = id;
      Object.values(v.sites || {}).forEach(days => Object.values(days || {}).forEach(d => { if (d && Array.isArray(d.log)) d.log = d.log.map(x => Array.isArray(x) ? { k: x[0], at: x[1] } : x); }));
      if (id === me.uid && v.name == null) v.name = me.name;
      v.org = ORG;
      await F.setDoc(F.doc(db, 'punch/' + id), v);
    }
    for (const [pid, name] of Object.entries(j.names || {})) if (pid !== j.me && name) await F.setDoc(F.doc(db, 'profiles/' + pid), { name, legacy: true }, { merge: true });
    const nr = Object.values(j.reports || {}).reduce((a, R) => a + Object.keys(R).length, 0);
    say(`匯入完成：${Object.keys(j.sites || {}).length} 個工地、${nr} 份日報、${ids.length} 張照片和圖。`, true);
  } catch (e) { console.error(e); say('匯入到一半失敗（' + esc(e.code || e.message) + '），可以再匯入一次，已完成的部分會被覆蓋。', true); }
}

boot();
