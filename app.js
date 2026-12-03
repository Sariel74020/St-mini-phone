import { getContext } from '../../../extensions.js';

const APP_VERSION = '2.2.1';
const LOG = (...a) => console.log('[mini-phone]', ...a);
const K = { cover: 'mp_v3_cover', wall: 'mp_v3_wall', status: 'mp_v3_status', stickers: 'mp_v3_stickers', msgs: 'mp_v3_msgs', unread: 'mp_v3_unread', moments: 'mp_v3_moments', notes: 'mp_v3_notes', todos: 'mp_v3_todos' };

function lsGet(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }

/* IndexedDB 持久化（容量远大于 localStorage） */
let idb = null;
const dirty = new Set();
let flushTimer = null;
function openDb() {
  return new Promise((res) => {
    try {
      const r = indexedDB.open('mp_v4', 1);
      r.onupgradeneeded = () => { try { r.result.createObjectStore('kv'); } catch {} };
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    } catch { res(null); }
  });
}
function idbGet(key) {
  return new Promise((res) => {
    if (!idb) return res(null);
    try {
      const tx = idb.transaction('kv', 'readonly');
      const q = tx.objectStore('kv').get(key);
      q.onsuccess = () => res(q.result == null ? null : q.result);
      q.onerror = () => res(null);
    } catch { res(null); }
  });
}
function idbSet(key, val) {
  if (!idb) { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} return; }
  try { const tx = idb.transaction('kv', 'readwrite'); tx.objectStore('kv').put(val, key); } catch {}
}
function scheduleSave(key) {
  dirty.add(key);
  if (flushTimer) return;
  flushTimer = setTimeout(flush, 250);
}
function flush() {
  flushTimer = null;
  if (dirty.has('msgs')) idbSet(K.msgs, msgs);
  if (dirty.has('unread')) idbSet(K.unread, unread);
  if (dirty.has('moments')) idbSet(K.moments, moments);
  if (dirty.has('notes')) idbSet(K.notes, notes);
  if (dirty.has('todos')) idbSet(K.todos, todos);
  if (dirty.has('stickers')) idbSet(K.stickers, stickers);
  if (dirty.has('misc')) { idbSet(K.cover, cover); idbSet(K.wall, wall); idbSet(K.status, myStatus); }
  dirty.clear();
}

let msgs = {};
let unread = {};
let moments = [];
let notes = [];
let todos = [];
let stickers = [];
let cover = '';
let wall = '';
let myStatus = '';
const saveMsgs = () => scheduleSave('msgs');
const saveUnread = () => scheduleSave('unread');
const saveMoments = () => scheduleSave('moments');
const saveNotes = () => scheduleSave('notes');
const saveTodos = () => scheduleSave('todos');
const saveStickers = () => scheduleSave('stickers');
const saveMisc = () => scheduleSave('misc');

async function loadStore() {
  idb = await openDb();
  const pick = async (key, legacy) => {
    const v = await idbGet(key);
    if (v != null) return v;
    return lsGet(legacy, undefined) ?? (Array.isArray([]) ? null : null);
  };
  msgs = (await idbGet(K.msgs)) ?? lsGet(K.msgs, {}) ?? {};
  unread = (await idbGet(K.unread)) ?? lsGet(K.unread, {}) ?? {};
  moments = (await idbGet(K.moments)) ?? lsGet(K.moments, []) ?? [];
  notes = (await idbGet(K.notes)) ?? lsGet(K.notes, []) ?? [];
  todos = (await idbGet(K.todos)) ?? lsGet(K.todos, []) ?? [];
  stickers = (await idbGet(K.stickers)) ?? lsGet(K.stickers, []) ?? [];
  cover = (await idbGet(K.cover)) ?? '';
  wall = (await idbGet(K.wall)) ?? '';
  myStatus = (await idbGet(K.status)) ?? '';
  // 首次迁移：把 localStorage 的旧数据写进 IDB
  if (idb) { idbSet(K.msgs, msgs); idbSet(K.moments, moments); idbSet(K.notes, notes); idbSet(K.todos, todos); }
}

/* ---------- 全局错误提示 ---------- */
function showErr(msg) {
  try {
    const b = document.createElement('div');
    b.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483002;background:#c00;color:#fff;padding:6px 10px;font-size:11px;border-radius:6px;max-width:80%';
    b.textContent = 'err: ' + msg;
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 9000);
  } catch (_) {}
}
window.addEventListener('error', (e) => { lastError = 'window: ' + (e.message || 'unknown'); showErr(e.message || 'unknown'); });
window.addEventListener('unhandledrejection', (e) => showErr(String((e.reason && e.reason.message) || e.reason)));

/* ---------- 宿主 ---------- */
const host = document.createElement('div');
host.id = 'mp-host';
host.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;width:100%;height:100%;z-index:2147483000;display:none;background:#EDEDED;';
document.body.appendChild(host);
const shadow = host.attachShadow({ mode: 'open' });
shadow.innerHTML = '<style>' + ".app{position:fixed;top:0;left:0;right:0;bottom:0;width:100vw;height:100vh;display:flex;flex-direction:column;background:#EDEDED;color:#000;font-family:-apple-system,\"PingFang SC\",\"Noto Sans SC\",sans-serif;font-size:17px;overflow:hidden}.status{height:24px;flex:0 0 auto}.hd{height:44px;flex:0 0 auto;display:flex;align-items:center;justify-content:center;position:relative;font-size:17px;font-weight:600}.hd .left,.hd .right{position:absolute;top:0;height:44px;display:flex;align-items:center;gap:18px}.hd .left{left:14px}.hd .right{right:14px}.hd svg{width:24px;height:24px;display:block}.body{flex:1 1 auto;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;background:#EDEDED}.tabbar{height:56px;flex:0 0 auto;display:flex;background:#F7F7F7;border-top:0.5px solid rgba(0,0,0,.12)}.tabbar .t{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:10px;color:#7a7a7a;position:relative}.tabbar .t.on{color:#07C160}.tabbar svg{width:26px;height:26px}.badge{position:absolute;top:4px;left:50%;margin-left:4px;min-width:16px;height:16px;border-radius:8px;background:#FA5151;color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;padding:0 4px}.row{display:flex;align-items:center;padding:10px 14px;background:#fff;border-bottom:.5px solid rgba(0,0,0,.08);gap:12px}.row:active{background:#e5e5e5}.av{width:48px;height:48px;border-radius:6px;object-fit:cover;background:#ddd;flex:0 0 auto}.av.sm{width:40px;height:40px}.av.lg{width:64px;height:64px;border-radius:8px}.rmain{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}.rtop{display:flex;justify-content:space-between;align-items:baseline}.rname{font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.rtime{font-size:12px;color:#b2b2b2;flex:0 0 auto;margin-left:8px}.rmsg{font-size:14px;color:#999;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.unread{min-width:18px;height:18px;border-radius:9px;background:#FA5151;color:#fff;font-size:11px;display:flex;align-items:center;justify-content:center;padding:0 5px;flex:0 0 auto}.sechead{padding:8px 14px;font-size:13px;color:#888;background:#EDEDED}.list{background:#fff}.me-head{display:flex;gap:14px;padding:22px 16px 16px;background:#fff}.me-name{font-size:20px;font-weight:600}.me-id{font-size:14px;color:#8a8a8a;margin-top:6px}.chat{flex:1 1 auto;overflow-y:auto;padding:10px 10px 14px;background:#EDEDED}.day{text-align:center;font-size:12px;color:#b2b2b2;margin:10px 0}.more{text-align:center;font-size:13px;color:#576B95;padding:8px 0}.msg{display:flex;gap:8px;margin-bottom:14px;align-items:flex-start}.msg.me{flex-direction:row-reverse}.msg .av{width:40px;height:40px;border-radius:4px}.bub{max-width:68%;padding:9px 12px;border-radius:4px;background:#fff;font-size:16px;line-height:1.45;word-break:break-word}.msg.me .bub{background:#95EC69}.bub img{max-width:200px;display:block;border-radius:4px}.msg-img img{max-width:190px;display:block;border-radius:6px}.bub.failed{background:#ffecec;color:#c33}.typing{color:#999;font-size:14px}.inputbar{flex:0 0 auto;display:flex;gap:8px;padding:8px 10px;background:#F7F7F7;border-top:.5px solid rgba(0,0,0,.12);align-items:flex-end}.input{flex:1;min-height:36px;max-height:100px;padding:8px 10px;border-radius:4px;border:none;outline:none;font-size:16px;background:#fff;resize:none}.send{background:#07C160;color:#fff;border:none;border-radius:4px;padding:9px 14px;font-size:15px}.plus{width:34px;height:34px;border-radius:50%;background:#fff;border:none;font-size:20px;line-height:1}.empty{padding:80px 20px;text-align:center;color:#b2b2b2;font-size:14px}.sheet{position:absolute;inset:0;background:rgba(0,0,0,.35);display:flex;align-items:flex-end;z-index:5}.sheet .box{width:100%;background:#f7f7f7;border-radius:12px 12px 0 0;overflow:hidden}.sheet .it{padding:16px;text-align:center;background:#fff;border-bottom:.5px solid #eee;font-size:17px}.sheet .cancel{padding:16px;text-align:center;background:#fff;color:#888}.searchbar{padding:8px 12px;background:#EDEDED}.searchbar input{width:100%;padding:8px 10px;border-radius:6px;border:none;background:#fff;font-size:15px}.gal{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;padding:3px}.gal img{width:100%;aspect-ratio:1/1;object-fit:cover}.composer{padding:10px 12px;background:#fff;display:flex;flex-direction:column;gap:8px;border-bottom:8px solid #EDEDED}.composer .send{align-self:flex-end}.pf-head{display:flex;gap:16px;padding:24px 16px;background:#fff;align-items:center;border-bottom:8px solid #EDEDED}.pf-name{font-size:22px;font-weight:600}.pf-line{font-size:14px;color:#8a8a8a;margin-top:5px}.pf-desc{padding:12px 16px;background:#fff;font-size:15px;line-height:1.6;white-space:pre-wrap;color:#333}.pf-thumbs{display:flex;gap:4px;margin-left:auto}.pf-thumbs img,.pf-thumbs .ph{width:40px;height:40px;border-radius:4px;object-fit:cover;background:#f0f0f0}.post{background:#fff;padding:14px 14px 10px;border-bottom:1px solid #f0f0f0}.post-head{display:flex;gap:10px;align-items:center}.post-text{margin:8px 0 6px;font-size:16px;line-height:1.5;white-space:pre-wrap}.post-imgs{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin:6px 0}.post-imgs img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:4px}.post-actions{display:flex;gap:22px;color:#576B95;font-size:14px;padding-top:4px}.like.on{color:#FA5151}.cmts{margin-top:8px;background:#f7f7f7;border-radius:4px;padding:8px;font-size:14px;line-height:1.7}.cmt b{color:#576B95;font-weight:600}.panel{background:#F7F7F7;border-top:.5px solid rgba(0,0,0,.1);padding:14px 8px 6px;display:grid;grid-template-columns:repeat(4,1fr);gap:14px 4px}.pitem{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:11px;color:#7a7a7a}.pitem .ico{width:56px;height:56px;border-radius:12px;background:#fff;display:flex;align-items:center;justify-content:center;font-size:24px}.filecard{display:flex;gap:10px;align-items:center;min-width:180px}.filecard .fico{width:40px;height:48px;border-radius:4px;background:#FA5151;color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;font-weight:700}.filecard .fname{font-size:14px;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.filecard .fsize{font-size:11px;color:#999}.card{border-radius:6px;padding:10px 12px;min-width:150px}.card .amt{font-size:18px;font-weight:600}.card .sub{font-size:12px;opacity:.8;margin-top:4px}.emoji{font-size:30px;padding:6px 10px}.stk{font-size:44px;line-height:1}.spane{background:#F7F7F7;border-top:.5px solid rgba(0,0,0,.1);padding:10px;display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.spane .st{background:#fff;border-radius:8px;height:56px;display:flex;align-items:center;justify-content:center;font-size:26px}.spane .st img{width:44px;height:44px;object-fit:contain}.avtxt{display:flex;align-items:center;justify-content:center;background:#07C160;color:#fff;font-size:18px;font-weight:600}.audio{display:flex;align-items:center;gap:8px;min-width:110px}.cover{height:180px;background:#3a4a6b;display:flex;align-items:flex-end;justify-content:flex-end;padding:10px}.cov-tip{color:rgba(255,255,255,.8);font-size:12px}.me-status{font-size:13px;color:#8a8a8a;margin-top:6px}.thumb{position:relative}.thumb .rm{position:absolute;top:2px;right:2px;width:18px;height:18px;border-radius:9px;background:rgba(0,0,0,.55);color:#fff;font-size:11px;display:flex;align-items:center;justify-content:center}.mom-tools{padding:6px 2px;font-size:13px;color:#FA5151}.form{padding:14px 16px;background:#fff;display:flex;flex-direction:column;gap:8px}.form label{font-size:13px;color:#8a8a8a;margin-top:6px}.form .input{width:100%;min-height:38px;padding:8px 10px;border:1px solid #e5e5e5;border-radius:6px;font-size:15px}.cover2{height:220px;position:relative}.cov-sig{position:absolute;left:18px;bottom:16px;color:#fff;font-size:15px;text-shadow:0 1px 3px rgba(0,0,0,.5);max-width:70%}.me-bar{display:flex;align-items:center;gap:10px;padding:0 16px;margin-top:-28px;position:relative}.me-bar .av{width:64px;height:64px;border-radius:8px;border:3px solid #EDEDED}.me-bar-txt{margin-top:30px}.me-bar-name{font-size:18px;font-weight:600;color:#111}.me-bar-sig{font-size:13px;color:#8a8a8a;margin-top:4px}.tl-year{background:#EDEDED;color:#888;font-size:20px;font-weight:600;padding:18px 16px 6px}.tl-item{display:flex;gap:10px;background:#fff;padding:12px 14px;border-bottom:1px solid #f0f0f0}.tl-date{width:48px;flex:0 0 auto;font-size:20px;font-weight:600;color:#333;text-align:center;line-height:1.1}.tl-date span{font-size:12px;color:#999;font-weight:400}.tl-body{flex:1;min-width:0}.tl-head{display:flex;align-items:center;gap:8px}.tl-name{font-size:15px;font-weight:600;color:#576B95}.tl-del{margin-left:auto;font-size:12px;color:#FA5151}.tl-imgs{display:grid;grid-template-columns:repeat(2,1fr);gap:4px;margin-top:6px}.tl-imgs img{width:100%;max-height:220px;object-fit:cover;border-radius:4px}.photo-img{display:block;max-width:200px;max-height:260px;width:auto;height:auto;object-fit:cover;border-radius:6px}" + '</style><div class="app" id="app"></div>';

const app = shadow.getElementById('app');
let ctx = getContext();
let chars = [];
let tab = 'weixin';
let current = null;
let page = null;
let typing = false;
let typingChat = null;
const chatLimit = {};
let query = '';
let lastError = '';
let bindOk = false;
let bindCount = 0;

/* ---------- 图标 ---------- */
const ICON = {
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 12a8 8 0 1 1-3.2-6.4L21 5l-1.2 3.6A7.9 7.9 0 0 1 20 12z"/><path d="M11 11h.01M15 11h.01"/></svg>',
  contacts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="9" cy="9" r="3"/><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5"/><path d="M17 8h4M17 12h4M17 16h3"/></svg>',
  discover: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5 5-2z"/></svg>',
  me: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="3.2"/><path d="M5 20c0-3.4 3.1-5.6 7-5.6s7 2.2 7 5.6"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 4v16M4 12h16"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="#c7c7c7" stroke-width="1.6"><path d="M9 5l7 7-7 7"/></svg>',
};
function sq(color, g) { return '<span style="width:40px;height:40px;border-radius:6px;background:' + color + ';display:flex;align-items:center;justify-content:center;flex:0 0 auto">' + g + '</span>'; }
const G = {
  up: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><circle cx="10" cy="8" r="3.4"/><path d="M3.5 19c0-3.3 3-5.4 6.5-5.4 1 0 2 .2 2.8.5-1.3 1-2 2.5-2 4.9H3.5z"/><path d="M18 11v6M15 14h6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>',
  u: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><circle cx="12" cy="8" r="3.6"/><path d="M4 20c0-3.6 3.6-5.8 8-5.8s8 2.2 8 5.8H4z"/></svg>',
  us: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><circle cx="8.5" cy="9" r="3"/><circle cx="16" cy="9.5" r="2.5"/><path d="M2.5 19c0-3 2.8-4.8 6-4.8s6 1.8 6 4.8h-12z"/><path d="M15 19c0-2.2 1.9-3.6 4-3.6s3 1.4 3 3.6h-7z"/></svg>',
  tag: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M4 5h9l7 7-8 8-7-7V5z"/></svg>',
  leaf: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M12 3c4 2 7 5.5 7 9a7 7 0 0 1-14 0c0-3.5 3-7 7-9z"/></svg>',
  dia: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M12 3l9 9-9 9-9-9 9-9z"/></svg>',
  mom: '<svg width="26" height="26" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#8E8E93" stroke-width="1.4"/><circle cx="12" cy="12" r="4.2" fill="#FF6B6B"/><circle cx="9" cy="9" r="2" fill="#FFD93D"/><circle cx="15" cy="15" r="2" fill="#4D96FF"/></svg>',
  s2: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#8E8E93" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>',
  game: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#8E8E93" stroke-width="1.6"><rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 11v3M6.5 12.5h3"/><circle cx="16" cy="12" r="1"/><circle cx="18" cy="14" r="1"/></svg>',
  mini: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#8E8E93" stroke-width="1.6"><circle cx="12" cy="12" r="8"/><path d="M9 14c1.5-3 3-3 4.5 0"/></svg>',
};


const DOG_STICKERS = [
  { id: 'd1', svg: '🐶', label: 'dog' },
  { id: 'd2', svg: '🐶❤️', label: 'love' },
  { id: 'd3', svg: '🐶😭', label: 'cry' },
  { id: 'd4', svg: '🐶🥺', label: 'please' },
  { id: 'd5', svg: '🐶😴', label: 'sleep' },
  { id: 'd6', svg: '🐶😡', label: 'angry' },
  { id: 'd7', svg: '🐶🍚', label: 'hungry' },
  { id: 'd8', svg: '🐶🎵', label: 'music' },
];

/* ---------- 工具 ---------- */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
let photoSeed = 1;
function genPhotoURL(prompt) {
  const p = encodeURIComponent(prompt + ', candid phone snapshot, natural light, realistic');
  photoSeed = Math.floor(Math.random() * 100000);
  return 'https://image.pollinations.ai/prompt/' + p + '?width=768&height=1024&nologo=true&seed=' + photoSeed;
}
async function genImage(prompt) {
  const m = modelCfg();
  if (!m.key || !m.base) return '';
  const url = m.base.replace(/\/$/, '') + '/images/generations';
  const body = { model: m.imageModel || 'gpt-image-2', prompt: prompt + ', realistic candid phone photo, natural light', n: 1, size: '1024x1024' };
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + m.key },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error('img HTTP ' + r.status);
  const j = await r.json();
  const it = j.data && j.data[0];
  if (!it) throw new Error('no image data');
  if (it.b64_json) return 'data:image/png;base64,' + it.b64_json;
  if (it.url) return it.url;
  return '';
}
function photoMsg(ch, caption) {
  const scene = caption && caption.length > 2 ? caption : 'office desk, suit, papers at dusk';
  return { role: 'char', kind: 'photo', url: genPhotoURL(scene), text: caption || '', st: '', ts: Date.now(), fallback: avatarOf(ch) };
}
function avatarOf(c) { return c && c.avatar ? '/characters/' + encodeURIComponent(c.avatar) : ''; }
function avHTML(c, cls) {
  const url = avatarOf(c);
  const name = (c && c.name) || '?';
  if (url) return '<img class="' + (cls || 'av') + '" src="' + esc(url) + '">';
  return '<div class="' + (cls || 'av') + ' avtxt">' + esc(name.slice(0, 1)) + '</div>';
}
function meHTML(cls) {
  const url = '/User Avatars/' + encodeURIComponent(ctx.user_avatar || 'user-default.png');
  return '<img class="' + (cls || 'av') + '" src="' + esc(url) + '">';
}
function myAvatar() { return '/User Avatars/' + encodeURIComponent(ctx.user_avatar || 'user-default.png'); }
function lastOf(name) { const a = msgs[name] || []; return a.length ? a[a.length - 1] : null; }
function totalUnread() { return Object.keys(unread).reduce((s, k) => s + (unread[k] || 0), 0); }
function fmtTime(ts) {
  if (!ts) return '';
  const d = new Date(ts), now = new Date();
  if (d.toDateString() === now.toDateString()) return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const y = new Date(now.getTime() - 86400000);
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return (d.getMonth() + 1) + '/' + d.getDate();
}
function fmtNow() {
  const d = new Date();
  const wk = ['日','一','二','三','四','五','六'][d.getDay()];
  return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' 星期' + wk;
}
function fmtDay(ts) { const d = new Date(ts); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }


function cleanReply(t) {
  let x = String(t || '');
  x = x.replace(/<!--[\s\S]*?-->/g, ' ');
  x = x.replace(/<[^>]*>/g, ' ');
  x = x.replace(/<(?!\/)[^>]*$/gm, ' ');
  x = x.replace(/^\s*(?:沈砚|\{\{char\}\}|你|他)\s*[:：]\s*/g, '');
  x = x.replace(/微信\s*\S{1,6}\s*[·・:：]\s*\d{1,2}[:：]\d{2}/g, ' ');
  x = x.replace(/\S{1,6}\s*[·・]\s*\d{1,2}[:：]\d{2}/g, ' ');
  x = x.replace(/\[图片[^\]]*\]/g, ' ');
  x = x.replace(/^\s*微信\s*[·・]\s*\S{1,6}\s*\d{1,2}[:：]\d{2}\s*$/gm, ' ');
  x = x.replace(/^\s*时间\s*\d{1,2}[:：]\d{2}\s*$/gm, ' ');
  x = x.replace(/^\s*\d{1,2}[:：]\d{2}\s*$/gm, ' ');
  x = x.replace(/\[消息\]/g, ' ');
  x = x.replace(/[ \t]+/g, ' ');
  x = x.replace(/\n{3,}/g, '\n\n');
  return x.trim();
}

/* ---------- 页面 ---------- */
function header(title, o) {
  o = o || {};
  const left = o.back ? '<div class="left" id="h-back">' + ICON.back + '</div>' : (o.close ? '<div class="left" id="h-close" style="font-size:22px">✕</div>' : '');
  const right = '<div class="right">' + (o.search === false ? '' : '<span id="h-search">' + ICON.search + '</span>') + (o.plus === false ? '' : '<span id="h-plus">' + ICON.plus + '</span>') + '</div>';
  return '<div class="status"></div><div class="hd">' + left + '<span>' + esc(title) + '</span>' + right + '</div>';
}
function tabbar(active) {
  const items = [['weixin', ICON.chat, 'Weixin'], ['contacts', ICON.contacts, 'Contacts'], ['discover', ICON.discover, 'Discover'], ['me', ICON.me, 'Me']];
  const n = totalUnread();
  return '<div class="tabbar">' + items.map(([id, ic, lb], i) =>
    '<div class="t ' + (active === id ? 'on' : '') + '" data-tab="' + id + '">' + ic + '<span>' + lb + '</span>' + (i === 0 && n ? '<div class="badge">' + (n > 99 ? '99+' : n) + '</div>' : '') + '</div>').join('') + '</div>';
}

function viewWeixin() {
  const list = chars.filter((c) => !query || c.name.toLowerCase().includes(query.toLowerCase()));
  const rows = list.map((c) => {
    const last = lastOf(c.name);
    const u = unread[c.name] || 0;
    const preview = last ? (last.kind === 'image' ? '[图片]' : esc(last.text).slice(0, 40)) : 'Say hi';
    return '<div class="row" data-open="' + esc(c.name) + '">' + avHTML(c) +
      '<div class="rmain"><div class="rtop"><span class="rname">' + esc(c.name) + '</span><span class="rtime">' + (last ? fmtTime(last.ts) : '') + '</span></div>' +
      '<div class="rmsg">' + preview + '</div></div>' + (u ? '<div class="unread">' + u + '</div>' : '') + '</div>';
  }).join('');
  const searchBar = query !== '' || searchOpen ? '<div class="searchbar"><input id="search-input" value="' + esc(query) + '" placeholder="Search"></div>' : '';
  return header('Weixin ' + APP_VERSION, { close: true }) + searchBar +
    '<div class="body"><div class="list">' + (rows || '<div class="empty">No chats</div>') + '</div></div>' + tabbar('weixin');
}

function viewContacts() {
  const entries = [['New Friends', '#FA9D3B', G.up], ['Chats-Only Friends', '#FA9D3B', G.u], ['Group Chats', '#07C160', G.us], ['Tags', '#2782D7', G.tag], ['Official Accounts', '#2782D7', G.leaf], ['Service Accounts', '#2782D7', G.dia]];
  const sp = entries.map(([n, c, g]) => '<div class="row">' + sq(c, g) + '<div class="rmain"><span class="rname">' + n + '</span></div></div>').join('');
  const ppl = chars.map((c) => '<div class="row" data-profile="' + esc(c.name) + '"><img class="av sm" src="' + esc(avatarOf(c)) + '"><div class="rmain"><span class="rname">' + esc(c.name) + '</span></div></div>').join('');
  return header('Contacts', { close: true }) + '<div class="body">' + sp + '<div class="sechead">Starred</div>' + (ppl || '<div class="empty">No characters</div>') + '</div>' + tabbar('contacts');
}


function viewProfEdit(name) {
  const c = chars.find((x) => x.name === name) || { name: name };
  const o = lsGet('mp_v3_profile_' + name, null) || {};
  const desc = o.desc != null ? o.desc : ((c.data && c.data.description) || '');
  const region = o.region || 'Shanghai Huangpu';
  const ooc = o.ooc || '';
  return '<div class="status"></div><div class="hd"><div class="left" id="h-back">' + ICON.back + '</div><span>Edit profile</span></div>' +
    '<div class="body"><div class="form">' +
    '<label>Region</label><input class="input" id="pe-region" value="' + esc(region) + '">' + '<label>Signature（朋友圈签名）</label><input class="input" id="pe-sign" value="' + esc(o.signature || '') + '">' +
    '<label>Profile (人设简介)</label><textarea class="input" id="pe-desc" rows="5">' + esc(desc) + '</textarea>' +
    '<label>OOC 规则（不让他出戏）</label><textarea class="input" id="pe-ooc" rows="4" placeholder="例如：永远保持沈砚的语气，不要自称AI，不要跳出角色">' + esc(ooc) + '</textarea>' +
    '<button class="send" id="pe-save" style="margin-top:12px">Save</button>' +
    '</div></div>';
}

function viewProfile(name) {
  const c = chars.find((x) => x.name === name) || { name: name };
  const override = lsGet('mp_v3_profile_' + name, null) || {};
  const desc = override.desc != null ? override.desc : ((c.data && c.data.description) || '');
  const region = override.region || 'Shanghai Huangpu';
  const wxid = 'wxid_' + String(name).toLowerCase().replace(/[^a-z0-9]/g, '') + Math.floor(Math.random() * 0);
  const thumbs = moments.filter((m) => m.author === name).slice(0, 4).map((m) => (m.images && m.images[0]) ? '<img src="' + m.images[0] + '">' : '<div class="ph"></div>').join('');
  return '<div class="status"></div><div class="hd"><div class="left" id="h-back">' + ICON.back + '</div><span></span><div class="right"><span id="pf-edit">' + ICON.plus + '</span></div></div>' +
    '<div class="body"><div class="pf-head"><img class="av lg" src="' + esc(avatarOf(c)) + '">' +
    '<div><div class="pf-name">' + esc(name) + '</div>' +
    '<div class="pf-line">Name：' + esc(name) + '</div>' +
    '<div class="pf-line">Weixin ID：' + esc(wxid) + '</div>' +
    '<div class="pf-line">Region：' + esc(region) + '</div></div></div>' +
    '<div class="list"><div class="row" id="pf-more"><div class="rmain"><span class="rname">Profile</span></div><span style="opacity:.5">' + ICON.arrow + '</span></div>' +
    (desc ? '<div class="pf-desc" id="pf-desc" style="display:none">' + esc(desc) + '</div>' : '') +
    '<div class="row" data-posts="' + esc(name) + '"><div class="rmain"><span class="rname">Moments</span></div><div class="pf-thumbs">' + (thumbs || '') + '</div></div></div>' +
    '<div style="padding:18px 16px"><button class="send" id="pf-chat" style="width:100%;padding:13px;font-size:16px">Send Message</button></div></div>';
}

function viewDiscover() {
  const rows = [['Moments', G.mom, 'moments'], ['Search', G.s2, ''], ['Games', G.game, ''], ['Mini Programs', G.mini, '']]
    .map(([n, ic, act]) => '<div class="row" ' + (act ? 'data-act="' + act + '"' : '') + '><span style="width:26px;height:26px;display:flex;align-items:center;justify-content:center">' + ic + '</span><div class="rmain"><span class="rname">' + n + '</span></div><span style="opacity:.5">' + ICON.arrow + '</span></div>').join('');
  return header('Discover') + '<div class="body"><div class="list">' + rows + '</div></div>' + tabbar('discover');
}

function viewMe() {
  const rows = [['Status', 'status'], ['My Posts', 'myposts'], ['Album', 'album'], ['Notes', 'notes'], ['To-do', 'todos'], ['Favorites', ''], ['Settings', 'settings']]
    .map(([n, a]) => '<div class="row" ' + (a ? 'data-act="' + a + '"' : '') + '><div class="rmain"><span class="rname">' + n + '</span></div><span style="opacity:.5">' + ICON.arrow + '</span></div>').join('');
  return header('Me', { search: false, plus: false, close: true }) +
    '<div class="body"><div class="me-head">' + meHTML('av lg') +
    '<div><div class="me-name">' + esc(ctx.name1 || '我') + '</div>' + (myStatus ? '<div class="me-status">' + esc(myStatus) + '</div>' : '') + '<div class="me-id">Weixin ID: ' + esc('wxid_' + String(ctx.name1 || 'user').toLowerCase().replace(/\s+/g, '')) + '</div></div></div>' +
    '<div class="list">' + rows + '</div></div>' + tabbar('me');
}

function viewChat(name) {
  const c = chars.find((x) => x.name === name) || { name: name };
  const all = msgs[name] || [];
  const limit = chatLimit[name] || 40;
  const arr = all.slice(Math.max(0, all.length - limit));
  const more = all.length > arr.length ? '<div class="more" id="chat-more">Load earlier messages</div>' : '';
  let lastDay = '';
  let html = '';
  for (const m of arr) {
    const day = new Date(m.ts).toDateString();
    if (day !== lastDay) { lastDay = day; html += '<div class="day">' + fmtDay(m.ts) + '</div>'; }
    const me = m.role === 'user';
    const kind = m.kind || 'text';
    let inner = '';
    if (kind === 'image' && m.dataUrl) inner = '<img src="' + m.dataUrl + '">';
    else if (kind === 'file') inner = '<div class="filecard"><div class="fico">FILE</div><div><div class="fname">' + esc(m.name || 'file') + '</div><div class="fsize">' + esc(m.size || '') + '</div></div></div>';
    else if (kind === 'location') inner = '<div class="card" style="background:#fff"><div class="amt">📍 ' + esc(m.text) + '</div><div class="sub">Location</div></div>';
    else if (kind === 'redpacket') inner = '<div class="card" style="background:#FA9D3B;color:#fff"><div class="amt">¥ ' + esc(m.amount) + '</div><div class="sub">Red Packet</div></div>';
    else if (kind === 'transfer') inner = '<div class="card" style="background:#F5A623;color:#fff"><div class="amt">¥ ' + esc(m.amount) + '</div><div class="sub">Transfer</div></div>';
    else if (kind === 'gift') inner = '<div class="card" style="background:#fff"><div class="amt">🎁 ' + esc(m.text || 'Gift') + '</div></div>';
    else if (kind === 'music') inner = '<div class="card" style="background:#fff"><div class="amt">🎵 ' + esc(m.text) + '</div><div class="sub">Music</div></div>';
    else if (kind === 'sticker') inner = m.dataUrl ? '<img src="' + m.dataUrl + '" style="width:110px;height:110px;object-fit:contain">' : '<div class="stk">' + esc(m.text || '🐶') + '</div>';
    else if (kind === 'photo') {
      const st = m.st || '';
      inner = '<img class="photo-img" src="' + esc(m.url) + '" data-fb="' + esc(m.fallback || '') + '" style="' + st + '">' + (m.text && m.text !== '[photo]' ? '<div style="font-size:13px;color:#666;margin-top:4px">' + esc(m.text) + '</div>' : '');
    }
    else if (kind === 'audio') inner = '<div class="audio" data-audio="' + esc(m.id || '') + '" style="flex-direction:column;align-items:flex-start"><div style="display:flex;gap:8px;align-items:center"><span>▷</span><span style="font-size:13px;color:#576B95">' + esc(m.dur || '') + '"</span></div>' + (m.text && m.text !== '语音' ? '<div style="font-size:13px;color:#333;margin-top:3px">' + esc(m.text) + '</div>' : '') + '</div>';
    else if (kind === 'voice') inner = '<div class="card voice" data-voice="' + esc(m.id || '') + '" style="background:#fff;display:flex;align-items:center;gap:8px"><span style="font-size:17px">▷</span><span style="font-size:13px;color:#576B95">' + esc(m.dur || '语音') + '</span></div>';
    else inner = esc(m.text);
    const visual = (kind === 'image' && m.dataUrl) || kind === 'sticker' || kind === 'photo' || kind === 'audio' || kind === 'file' || kind === 'location' || kind === 'redpacket' || kind === 'transfer' || kind === 'gift' || kind === 'music';
    html += '<div class="msg ' + (me ? 'me' : '') + '"><span ' + (me ? 'data-me="1"' : 'data-profile="' + esc(name) + '"') + '>' + (me ? meHTML('av') : avHTML(c, 'av')) + '</span>' +
      (visual ? '<div class="msg-img">' + inner + '</div>'
        : '<div class="bub ' + (m.failed ? 'failed' : '') + '" data-id="' + (m.id || '') + '">' + inner + (m.failed ? '<div style="font-size:12px">Failed, tap to retry</div>' : '') + '</div>') + '</div>';
  }
  if (typing && typingChat === name) html += '<div class="msg">' + avHTML(c, 'av') + '<div class="bub typing">typing...</div></div>';
  return '<div class="status"></div><div class="hd"><div class="left" id="h-back">' + ICON.back + '</div><span>' + esc(name) + '</span></div>' +
    '<div class="body" style="display:flex;flex-direction:column;overflow:hidden"><div class="chat" id="chat-scroll">' + more + html + '</div></div>' +
    '<div class="inputbar"><button class="plus" id="btn-mic" style="font-size:16px">🎤</button><button class="plus" id="btn-panel">＋</button><textarea class="input" id="chat-input" rows="1"></textarea><button class="plus" id="btn-emoji">🙂</button><button class="send" id="chat-send">Send</button></div>' +
    '<div class="panel" id="panel" style="display:none">' + panelHTML() + '</div>' +
    '<div class="spane" id="spane" style="display:none">' + stickerPanelHTML() + '</div>';
}


function stickerPanelHTML() {
  const built = DOG_STICKERS.map((d) => '<div class="st" data-sticker="' + esc(d.svg) + '">' + d.svg + '</div>').join('');
  const custom = stickers.map((st, i) => '<div class="st" data-custom="' + i + '"><img src="' + st + '"></div>').join('');
  return built + custom + '<div class="st" id="stk-add" style="font-size:22px;color:#999">＋</div>';
}
function addCustomSticker() {
  pickImageFile(async (u) => {
    const small = await shrinkTo(u, 260);
    stickers.push(small || u);
    saveStickers();
  }, true);
  setTimeout(() => render(), 3000);
}
function shrinkTo(dataUrl, max) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      res(cv.toDataURL('image/png'));
    };
    img.onerror = () => res('');
    img.src = dataUrl;
  });
}

let recorder = null;
let recChunks = [];
let recStart = 0;
let recog = null;
let recText = '';
function startRecog() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  try {
    recog = new SR();
    recog.lang = 'zh-CN';
    recog.continuous = true;
    recog.interimResults = false;
    recText = '';
    recog.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) recText += e.results[i][0].transcript;
      }
    };
    recog.onerror = () => {};
    recog.start();
  } catch (e) { recog = null; }
}
async function startRecord() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recorder = new MediaRecorder(stream);
    recChunks = [];
    recorder.ondataavailable = (e) => { if (e.data.size) recChunks.push(e.data); };
    recorder.start();
    recStart = Date.now();
    startRecog();
  } catch (e) { lastErr = 'mic: ' + e.message; alert('无法使用麦克风。请到 Chrome 设置 → 网站设置 → 麦克风，把 127.0.0.1 设为允许，然后刷新页面。'); }
}
function stopRecord() {
  if (!recorder) return;
  const dur = Math.max(1, Math.round((Date.now() - recStart) / 1000));
  try { if (recog) { recog.stop(); recog = null; } } catch (e) {}
  recorder.onstop = () => {
    const blob = new Blob(recChunks, { type: 'audio/webm' });
    const rd = new FileReader();
    rd.onload = () => { const said = (recText || '').trim(); push(current, { role: 'user', kind: 'audio', dataUrl: rd.result, dur: dur + '"', text: said || '语音', ts: Date.now() }); render(); reactToMedia(said || '一条语音消息（听不清内容）'); };
    rd.readAsDataURL(blob);
    recorder.stream.getTracks().forEach((t) => t.stop());
    recorder = null;
  };
  try { recorder.stop(); } catch { recorder = null; }
}

function speak(text) {
  try {
    const u = new SpeechSynthesisUtterance(String(text || ''));
    u.lang = 'zh-CN';
    u.rate = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch (e) { LOG('tts fail', e); }
}

function panelHTML() {
  const items = [
    ['Gallery', '🖼', 'gallery'], ['Camera', '📷', 'camera'], ['Location', '📍', 'location'], ['Favorites', '⭐', 'fav'],
    ['Red Packet', '🧧', 'red'], ['Transfer', '➡️', 'transfer'], ['Gift', '🎁', 'gift'], ['Files', '📁', 'file'],
    ['Music', '🎵', 'music'], ['Voice', '🎙', 'voice'], ['Group Tools', '▦', 'soon'], ['Contact', '👤', 'soon'],
  ];
  return items.map(([n, ic, act]) => '<div class="pitem" data-p="' + act + '"><div class="ico">' + ic + '</div><span>' + n + '</span></div>').join('');
}

function sizeText(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(1) + ' MB';
}

/* ---------- 朋友圈 ---------- */
function allImages() {
  const out = [];
  for (const k of Object.keys(msgs)) for (const m of msgs[k]) if (m.kind === 'image' && m.dataUrl) out.push({ url: m.dataUrl, ts: m.ts, from: k });
  for (const post of moments) for (const u of (post.images || [])) out.push({ url: u, ts: post.ts, from: post.author });
  return out.sort((a, b) => b.ts - a.ts);
}
function viewAlbum() {
  const imgs = allImages();
  const grid = imgs.length ? '<div class="gal">' + imgs.map((i) => '<img src="' + i.url + '">').join('') + '</div>' : '<div class="empty">No photos yet</div>';
  return '<div class="status"></div><div class="hd"><div class="left" id="h-back">' + ICON.back + '</div><span>Album</span><div class="right"><span id="alb-save" style="font-size:14px">Save</span><span id="alb-clear" style="font-size:14px;color:#FA5151">Clear</span></div></div><div class="body" style="background:#fff">' + grid + '</div>';
}
function saveAlbum() {
  const imgs = allImages();
  if (!imgs.length) { alert('No photos'); return; }
  imgs.forEach((it, idx) => { const a = document.createElement('a'); a.href = it.url; a.download = 'mini-phone-' + (idx + 1) + '.jpg'; a.click(); });
  alert('Saved ' + imgs.length + ' photo(s)');
}
function clearAlbum() {
  if (!confirm('Delete all photos in Album?')) return;
  for (const k of Object.keys(msgs)) msgs[k] = msgs[k].filter((m) => m.kind !== 'image');
  for (const post of moments) post.images = [];
  saveMsgs(); saveMoments(); render();
}
function viewNotes() {
  const list = notes.slice().sort((a, b) => b.ts - a.ts).map((n) => '<div class="row" data-note="' + n.id + '"><div class="rmain"><span class="rname">' + esc(n.text.split('\n')[0].slice(0, 24)) + '</span><span class="rmsg">' + esc(n.text.slice(0, 40)) + '</span></div><span class="rtime">' + fmtTime(n.ts) + '</span></div>').join('');
  return '<div class="status"></div><div class="hd"><div class="left" id="h-back">' + ICON.back + '</div><span>Notes</span><div class="right"><span id="note-add">' + ICON.plus + '</span></div></div><div class="body"><div class="list">' + (list || '<div class="empty">No notes yet</div>') + '</div></div>';
}
function viewTodos() {
  const list = todos.map((t) => '<div class="row" data-todo="' + t.id + '"><span style="width:22px;text-align:center;font-size:18px;color:' + (t.done ? '#07C160' : '#c7c7c7') + '">' + (t.done ? '✓' : '○') + '</span><div class="rmain"><span class="rname" style="' + (t.done ? 'color:#b2b2b2;text-decoration:line-through' : '') + '">' + esc(t.text) + '</span></div></div>').join('');
  return '<div class="status"></div><div class="hd"><div class="left" id="h-back">' + ICON.back + '</div><span>To-do</span><div class="right"><span id="todo-add">' + ICON.plus + '</span></div></div><div class="body"><div class="list">' + (list || '<div class="empty">No tasks yet</div>') + '</div></div>';
}
function viewDiag() {
  const F = ['startRecog', 'pickImageFile', 'pickCover', 'saveAlbum', 'viewProfEdit', 'viewMoments', 'reactToMedia', 'parseMins'];
  const rows = F.map((n) => {
    const ok = typeof window.__mp === 'object' && window.__mp && typeof window.__mp[n] === 'function';
    return '<div class="row"><div class="rmain"><span class="rname">' + n + '</span></div><span style="color:' + (ok ? '#07C160' : '#FA5151') + '">' + (ok ? 'OK' : 'MISSING') + '</span></div>';
  }).join('');
  return '<div class="status"></div><div class="hd"><div class="left" id="h-back">' + ICON.back + '</div><span>Self-check</span></div>' +
    '<div class="body"><div class="list">' +
    '<div class="row"><div class="rmain"><span class="rname">Version</span></div><span>' + esc(APP_VERSION) + '</span></div>' +
    '<div class="row"><div class="rmain"><span class="rname">custom model</span></div><span>' + (modelCfg().key ? 'SET' : 'none') + '</span></div>' +
    '<div class="row"><div class="rmain"><span class="rname">bind completed</span></div><span style="color:' + (bindOk ? '#07C160' : '#FA5151') + '">' + (bindOk ? 'YES' : 'NO') + '</span></div>' +
    '<div class="row"><div class="rmain"><span class="rname">bind markers</span></div><span>' + bindCount + '</span></div>' +
    '<div class="row"><div class="rmain"><span class="rname">last error</span></div><span style="font-size:12px;color:#FA5151;max-width:55%;word-break:break-all">' + esc(lastError || 'none') + '</span></div>' +
    '<div class="row"><div class="rmain"><span class="rname">wall set</span></div><span>' + (wall ? 'YES' : 'NO') + '</span></div>' +
    '<div class="row"><div class="rmain"><span class="rname">cover set</span></div><span>' + (cover ? 'YES' : 'NO') + '</span></div>' +
    rows + '</div></div>';
}

function modelCfg() { return lsGet('mp_v3_model', null) || {}; }
function viewModel() {
  const m = modelCfg();
  return '<div class="status"></div><div class="hd"><div class="left" id="h-back">' + ICON.back + '</div><span>Custom model</span><div class="right"><span id="md-save" style="color:#07C160;font-size:16px">Save</span></div></div>' +
    '<div class="body"><div class="form">' +
    '<label>Base URL</label><input class="input" id="md-base" value="' + esc(m.base || 'https://api.gemai.cc/v1') + '" placeholder="https://api.example.com/v1">' +
        '<label>Model (chat)</label><input class="input" id="md-model" value="' + esc(m.model || '[满血B]gemini-4-argon') + '">' + '<label>Image model</label><input class="input" id="md-img" value="' + esc(m.imageModel || 'gpt-image-2') + '">' +
    '<label>API Key</label><input class="input" id="md-key" value="' + esc(m.key || '') + '" placeholder="sk-...">' +
    '<button class="send" id="md-test" style="margin-top:12px">Test</button>' +
    '<div id="md-result" style="padding:10px 2px;font-size:13px;color:#666"></div>' +
    '</div></div>';
}
async function callModel(messages) {
  const m = modelCfg();
  if (!m.base || !m.key) return null;
  const url = m.base.replace(/\/$/, '') + '/chat/completions';
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + m.key },
    body: JSON.stringify({ model: m.model || '[满血B]gemini-4-argon', messages: messages, temperature: 0.9, max_tokens: 400 }),
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
}

function viewSettings() {
  const rows = [['Chat background', 'wall'], ['Custom model', 'model'], ['Self-check', 'diag'], ['Export data', 'export'], ['Import data', 'import'], ['Clear all data', 'clear']].map(([n, a]) => '<div class="row" data-set="' + a + '"><div class="rmain"><span class="rname">' + n + '</span></div><span style="opacity:.5">' + ICON.arrow + '</span></div>').join('');
  return '<div class="status"></div><div class="hd"><div class="left" id="h-back">' + ICON.back + '</div><span>Settings</span></div><div class="body"><div class="list">' + rows + '</div><div style="padding:20px 16px;color:#999;font-size:13px;line-height:1.7">Mini Phone ' + APP_VERSION + '\nData stays on this device.</div></div>';
}
function exportData() {
  const data = { version: APP_VERSION, exportedAt: new Date().toISOString(), msgs: msgs, moments: moments, notes: notes, todos: todos };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'mini-phone-backup.json';
  a.click();
}
function importData() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const d = JSON.parse(String(rd.result));
        if (d.msgs) msgs = d.msgs;
        if (d.moments) moments = d.moments;
        if (d.notes) notes = d.notes;
        if (d.todos) todos = d.todos;
        saveMsgs(); saveMoments(); saveNotes(); saveTodos();
        alert('Imported'); render();
      } catch (e) { alert('Bad file'); }
    };
    rd.readAsText(f);
  };
  inp.click();
}
function handlePanel(act) {
  const pn = app.querySelector('#panel'); if (pn) pn.style.display = 'none';
  if (act === 'gallery') return pickImage();
  if (act === 'camera') return pickImage(true);
  if (act === 'file') return pickFile();
  if (act === 'location') { const v = window.prompt('Location name', 'Here'); if (v) { push(current, { role: 'user', kind: 'location', text: v, ts: Date.now() }); render(); } return; }
  if (act === 'red') { const v = window.prompt('Amount', '6.66'); if (v) { push(current, { role: 'user', kind: 'redpacket', amount: v, text: '[Red Packet]', ts: Date.now() }); render(); } return; }
  if (act === 'transfer') { const v = window.prompt('Amount', '52.0'); if (v) { push(current, { role: 'user', kind: 'transfer', amount: v, text: '[Transfer]', ts: Date.now() }); render(); } return; }
  if (act === 'gift') { push(current, { role: 'user', kind: 'gift', text: 'A little gift', ts: Date.now() }); render(); return; }
  if (act === 'music') { const v = window.prompt('Song name'); if (v) { push(current, { role: 'user', kind: 'music', text: v, ts: Date.now() }); render(); } return; }
  if (act === 'voice') { push(current, { role: 'user', kind: 'music', text: 'Voice message', ts: Date.now() }); render(); return; }
  if (act === 'fav') { alert('Favorites is empty'); return; }
  alert('Coming soon');
}
function pickFile() {
  const inp = document.createElement('input'); inp.type = 'file';
  inp.onchange = () => {
    const f = inp.files[0]; if (!f) return;
    if (f.size > 3 * 1024 * 1024) { alert('File too large (max 3MB)'); return; }
    push(current, { role: 'user', kind: 'file', name: f.name, size: sizeText(f.size), text: f.name, ts: Date.now() });
    render();
  };
  inp.click();
}

function coverHTML() {
  const style = cover ? 'background-image:url(' + JSON.stringify(cover) + ');background-size:cover;background-position:center' : 'background:linear-gradient(135deg,#5b6ea8,#2f3b5c)';
  return '<div class="cover" id="mom-cover" data-act="cover" style="' + style + '"><span class="cov-tip" id="cov-btn">' + (cover ? 'Change cover' : 'Tap to set cover') + '</span></div>';
}
function viewCompose() {
  return '<div class="status"></div><div class="hd"><div class="left" id="h-back">' + ICON.back + '</div><span>New post</span><div class="right"><span id="mom-send2" style="color:#07C160;font-size:16px">Post</span></div></div>' +
    '<div class="body"><div class="form"><textarea class="input" id="mom-input" rows="4" placeholder="Say something..."></textarea>' +
    '<button class="plus" id="mom-pick" style="width:auto;padding:8px 12px;border-radius:6px;background:#f0f0f0;font-size:14px">＋ Photo</button>' +
    '<div id="mom-preview" class="post-imgs">' + momImages.map((u, i) => '<div class="thumb"><img src="' + u + '"><span class="rm" data-rm="' + i + '">✕</span></div>').join('') + '</div></div></div>';
}
function viewMoments(onlyMine, author) {
  const list = moments.slice().filter((x) => (onlyMine ? x.mine : (author ? x.author === author : true))).sort((a, b) => b.ts - a.ts);
  const who = author || '';
  const ov = author ? (lsGet('mp_v3_profile_' + author, null) || {}) : {};
  const cov = author ? (ov.cover || '') : cover;
  const coverStyle = cov ? 'background-image:url(' + cov + ');background-size:cover;background-position:center' : 'background:linear-gradient(135deg,#6d7fa8,#34405e)';
  const sig = author ? (ov.signature || '') : (myStatus || '待惜取团圆，莫教分散');
  let body = '';
  let lastYear = null;
  for (const post of list) {
    const d = new Date(post.ts);
    if (d.getFullYear() !== lastYear) { lastYear = d.getFullYear(); body += '<div class="tl-year">' + lastYear + '</div>'; }
    const day = String(d.getDate()).padStart(2, '0');
    const mon = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()];
    const liked = (post.likes || []).includes(ctx.name1 || '我');
    const imgs = (post.images || []).length ? '<div class="tl-imgs">' + post.images.map((u) => '<img src="' + u + '">').join('') + '</div>' : '';
    const cmts = (post.comments || []).map((c) => '<div class="cmt"><b>' + esc(c.by) + '</b>' + (c.replyTo ? ' 回复 <b>' + esc(c.replyTo) + '</b>' : '') + '：' + esc(c.text) + ' <span data-reply="' + post.id + '|' + esc(c.by) + '" style="color:#576B95;font-size:12px">Reply</span></div>').join('');
    const likes = (post.likes || []).length ? '<div style="font-size:13px;color:#576B95;padding-top:4px">♥ ' + post.likes.map(esc).join('，') + '</div>' : '';
    body += '<div class="tl-item"><div class="tl-date">' + day + '<br><span>' + mon + '</span></div><div class="tl-body">' +
      '<div class="tl-head"><span ' + (post.mine ? 'data-me="1"' : 'data-profile="' + esc(post.author) + '"') + '>' + (post.mine ? meHTML('av sm') : avHTML(chars.find((c) => c.name === post.author) || { name: post.author }, 'av sm')) + '</span>' +
      '<span class="tl-name">' + esc(post.author) + '</span>' + (post.mine ? '<span data-del-post="' + post.id + '" class="tl-del">Delete</span>' : '') + '</div>' +
      '<div class="post-text">' + esc(post.text) + '</div>' + imgs +
      '<div class="post-actions"><span class="like ' + (liked ? 'on' : '') + '" data-like="' + post.id + '">' + (liked ? '♥' : '♡') + ' ' + ((post.likes || []).length || '') + '</span><span data-cmt="' + post.id + '">💬 Comment</span></div>' +
      likes + (cmts ? '<div class="cmts">' + cmts + '</div>' : '') + '</div></div>';
  }
  const myThumbs = '';
  return '<div class="status"></div><div class="hd"><div class="left" id="h-back">' + ICON.back + '</div><span>Moments</span><div class="right"><span id="mom-new">' + ICON.plus + '</span></div></div>' +
    '<div class="body"><div class="cover2" id="mom-cover" data-act="cover" data-author="' + esc(author || '') + '" style="' + coverStyle + '"></div>' +
    '<div class="me-bar">' + (author ? avHTML(chars.find((c) => c.name === author) || { name: author }, 'av lg') : meHTML('av lg')) + '<div class="me-bar-txt"><div class="me-bar-name">' + esc(author || ctx.name1 || '我') + '</div>' + (sig ? '<div class="me-bar-sig">' + esc(sig) + '</div>' : '') + '</div></div>' +
    (body || '<div class="empty">No moments yet</div>') + '</div>';
}

function addPost(text) {
  moments.push({ id: 'p' + Date.now(), author: ctx.name1 || '我', mine: true, text: text, images: momImages.slice(0, 9), ts: Date.now(), likes: [], comments: [] });
  momImages = [];
  saveMoments();
  page = 'moments';
  render();
  aiReact();
}
function toggleLike(id) {
  const p = moments.find((x) => x.id === id); if (!p) return;
  p.likes = p.likes || [];
  const me = ctx.name1 || '我';
  const i = p.likes.indexOf(me);
  if (i >= 0) p.likes.splice(i, 1); else p.likes.push(me);
  saveMoments(); render();
}
function delPost(id) { moments = moments.filter((x) => x.id !== id); saveMoments(); render(); }
async function addComment(id) {
  const box = app.querySelector('#cmt-input');
  const who = app.querySelector('#cmt-who');
  const text = box ? box.value.trim() : window.prompt('评论');
  if (!text) return;
  const p = moments.find((x) => x.id === id); if (!p) return;
  p.comments = p.comments || [];
  p.comments.push({ by: ctx.name1 || '我', text: text, ts: Date.now(), replyTo: who && who.value ? who.value : '' });
  saveMoments(); render(); aiReact();
  if (!p.mine) aiReplyToComment(p, text);
}
async function aiReplyToComment(post, myText) {
  try {
    const c = chars.find((x) => x.name === post.author); if (!c) return;
    const g = ctx.generateQuietPrompt || window.generateQuietPrompt; if (!g) return;
    setTimeout(async () => {
      const prompt = [(c.data && c.data.description) || '', '【场景】你在朋友圈发了：' + post.text, '她评论：' + myText, '回她一句，20字以内，只输出回复内容。'].filter(Boolean).join('\n');
      const r = cleanReply(await g(prompt, false)).slice(0, 40);
      if (!r) return;
      post.comments = post.comments || [];
      post.comments.push({ by: c.name, text: r, ts: Date.now(), replyTo: ctx.name1 || '我' });
      saveMoments(); render();
    }, 1500 + Math.random() * 2000);
  } catch (e) { LOG('reply comment fail', e); }
}
async function aiReact() {
  try {
    const c = chars[0]; if (!c) return;
    const g = ctx.generateQuietPrompt || window.generateQuietPrompt; if (!g) return;
    const mine = moments.filter((p) => p.mine && !(p.comments || []).some((x) => x.by !== (ctx.name1 || '我'))).sort((a, b) => b.ts - a.ts)[0];
    if (mine) {
      const prompt = [(c.data && c.data.description) || '', '【场景】你在刷朋友圈，看到' + (ctx.name1 || '她') + '发了：' + mine.text, '写一句评论，25字以内，只输出评论。'].filter(Boolean).join('\n');
      const r = cleanReply(await g(prompt, false)).slice(0, 60);
      if (r && !(mine.comments || []).some((x) => x.by === c.name)) { mine.comments = mine.comments || []; mine.comments.push({ by: c.name, text: r, ts: Date.now() }); mine.likes = mine.likes || []; if (!mine.likes.includes(c.name)) mine.likes.push(c.name); saveMoments(); render(); }
      return;
    }
    const has = moments.some((p) => !p.mine && Date.now() - p.ts < 6 * 3600000);
    if (!has) {
      const prompt = [(c.data && c.data.description) || '', '发一条微信朋友圈，一句话，40字内，符合性格，只输出内容。'].filter(Boolean).join('\n');
      const r = cleanReply(await g(prompt, false)).slice(0, 80);
      if (r) { moments.push({ id: 'p' + Date.now(), author: c.name, mine: false, text: r, images: [], ts: Date.now(), likes: [], comments: [] }); saveMoments(); render(); }
    }
  } catch (e) { LOG('aiReact fail', e); }
}

/* ---------- 渲染 ---------- */
function render() {
  let html;
  if (page === 'moments') html = viewMoments();
  else if (page === 'compose') html = viewCompose();
  else if (page === 'myposts') html = viewMoments(true);
  else if (page && page.startsWith('posts:')) html = viewMoments(false, page.slice(6));
  else if (page === 'album') html = viewAlbum();
  else if (page === 'notes') html = viewNotes();
  else if (page === 'todos') html = viewTodos();
  else if (page === 'settings') html = viewSettings();
  else if (page === 'diag') html = viewDiag();
  else if (page === 'model') html = viewModel();
  else if (page && page.startsWith('profile:')) html = viewProfile(page.slice(8));
  else if (page && page.startsWith('profedit:')) html = viewProfEdit(page.slice(9));
  else if (current) html = viewChat(current);
  else if (tab === 'weixin') html = viewWeixin();
  else if (tab === 'contacts') html = viewContacts();
  else if (tab === 'discover') html = viewDiscover();
  else html = viewMe();
  app.innerHTML = html;
  bind();
}

function bind() {
  try {
    bindCount = 0;
  app.querySelectorAll('[data-tab]').forEach((el) => { el.onclick = () => { current = null; page = null; tab = el.dataset.tab; render(); }; });
  app.querySelectorAll('[data-open]').forEach((el) => { el.onclick = () => { const n = el.dataset.open; current = n; page = null; unread[n] = 0; delete unread[n]; saveUnread(); render(); }; });
  app.querySelectorAll('[data-profile]').forEach((el) => { el.onclick = () => { page = 'profile:' + el.dataset.profile; current = null; render(); }; });
  app.querySelectorAll('.msg [data-profile]').forEach((el) => { el.style.cursor = 'pointer'; el.onclick = () => { page = 'profile:' + el.dataset.profile; current = null; render(); }; });
  app.querySelectorAll('.msg [data-me]').forEach((el) => { el.style.cursor = 'pointer'; el.onclick = () => { page = 'me'; tab = 'me'; current = null; render(); }; });
  app.querySelectorAll('[data-act]').forEach((el) => { el.onclick = () => { if (el.dataset.act === 'cover') return; page = el.dataset.act; render(); if (page === 'moments') aiReact(); }; });
  const na = app.querySelector('#note-add');
  if (na) na.onclick = () => { const v = window.prompt('Write something'); if (!v) return; notes.push({ id: 'n' + Date.now(), text: v, ts: Date.now() }); saveNotes(); render(); };
  app.querySelectorAll('[data-note]').forEach((el) => { el.onclick = () => { const n = notes.find((x) => x.id === el.dataset.note); if (!n) return; const v = window.prompt('Edit note (empty = delete)', n.text); if (v === null) return; if (!v.trim()) notes = notes.filter((x) => x.id !== n.id); else n.text = v; saveNotes(); render(); }; });
  const ta = app.querySelector('#todo-add');
  if (ta) ta.onclick = () => { const v = window.prompt('New task'); if (!v) return; todos.push({ id: 't' + Date.now(), text: v, done: false }); saveTodos(); render(); };
  app.querySelectorAll('[data-todo]').forEach((el) => { el.onclick = () => { const t = todos.find((x) => x.id === el.dataset.todo); if (!t) return; t.done = !t.done; saveTodos(); render(); }; });
  app.querySelectorAll('[data-set]').forEach((el) => { el.onclick = () => {
    if (el.dataset.set === 'wall') { pickImageFile((u) => { wall = u; saveMisc(); try { app.querySelector('.app-bg') && app.querySelector('.app-bg').remove(); } catch (_) {} alert('Background set. Open a chat to see it.'); render(); }); return; }
    if (el.dataset.set === 'diag') { page = 'diag'; render(); return; }
    if (el.dataset.set === 'import') { importData(); return; } if (el.dataset.set === 'export') exportData(); else if (confirm('Clear chats, moments, notes and tasks? This cannot be undone.')) { msgs = {}; unread = {}; moments = []; notes = []; todos = []; saveMsgs(); saveUnread(); saveMoments(); saveNotes(); saveTodos(); render(); } }; });
  app.querySelectorAll('[data-like]').forEach((el) => { el.onclick = () => toggleLike(el.dataset.like); });
  app.querySelectorAll('[data-cmt]').forEach((el) => { el.onclick = () => addComment(el.dataset.cmt); });
  app.querySelectorAll('[data-del-post]').forEach((el) => { el.onclick = () => delPost(el.dataset.delPost); });
  app.querySelectorAll('[data-reply]').forEach((el) => { el.onclick = () => { const [pid, who] = el.dataset.reply.split('|'); const v = window.prompt('回复 ' + who, ''); if (!v) return; const post = moments.find((x) => x.id === pid); if (!post) return; post.comments = post.comments || []; post.comments.push({ by: ctx.name1 || '我', text: v, ts: Date.now(), replyTo: who }); saveMoments(); render(); }; });
  const close = app.querySelector('#h-close');
  if (close) close.onclick = () => { host.style.display = 'none'; };

  // cover handled via delegation
  app.querySelectorAll('[data-posts]').forEach((el) => { el.onclick = () => { page = 'posts:' + el.dataset.posts; render(); }; });
  app.querySelectorAll('.pf-thumbs').forEach((el) => { el.style.cursor = 'pointer'; el.onclick = () => { page = 'posts:' + (page || '').slice(8); render(); }; });
  const asv = app.querySelector('#alb-save');
  if (asv) asv.onclick = saveAlbum;
  const acl = app.querySelector('#alb-clear');
  if (acl) acl.onclick = clearAlbum;
  const back = app.querySelector('#h-back');
  if (back) back.onclick = () => { if (page) { page = null; } else { current = null; } render(); };
  app.querySelectorAll('[data-act="status"]').forEach((el) => { el.onclick = () => { const v = window.prompt('Status', myStatus || ''); if (v === null) return; myStatus = v; saveMisc(); render(); }; });
  app.querySelectorAll('[data-act="myposts"]').forEach((el) => { el.onclick = () => { page = 'myposts'; render(); }; });
  const more = app.querySelector('#pf-more');
  if (more) more.onclick = () => { const d = app.querySelector('#pf-desc'); if (d) d.style.display = d.style.display === 'none' ? 'block' : 'none'; };
  const pedit = app.querySelector('#pf-edit');
  if (pedit) pedit.onclick = () => { const n = page.slice(8); page = 'profedit:' + n; render(); };
  const mdSave = app.querySelector('#md-save');
  if (mdSave) mdSave.onclick = () => { lsSet('mp_v3_model', { base: app.querySelector('#md-base').value.trim(), model: app.querySelector('#md-model').value.trim(), imageModel: (app.querySelector('#md-img') && app.querySelector('#md-img').value.trim()) || 'gpt-image-2', key: app.querySelector('#md-key').value.trim() }); alert('Saved'); };
  const mdTest = app.querySelector('#md-test');
  if (mdTest) mdTest.onclick = async () => {
    const box = app.querySelector('#md-result'); box.textContent = 'testing...';
    try {
      lsSet('mp_v3_model', { base: app.querySelector('#md-base').value.trim(), model: app.querySelector('#md-model').value.trim(), imageModel: (app.querySelector('#md-img') && app.querySelector('#md-img').value.trim()) || 'gpt-image-2', key: app.querySelector('#md-key').value.trim() });
      const t = await callModel([{ role: 'user', content: '用一句中文打个招呼' }]);
      box.textContent = 'OK: ' + t;
    } catch (e) { box.textContent = 'FAIL: ' + e.message; }
  };
  const peSave = app.querySelector('#pe-save');
  if (peSave) bindCount += 1;
  if (peSave) peSave.onclick = () => { try { const n = page.slice(9); const o = lsGet('mp_v3_profile_' + n, null) || {}; o.region = app.querySelector('#pe-region').value; o.signature = app.querySelector('#pe-sign').value; o.desc = app.querySelector('#pe-desc').value; o.ooc = app.querySelector('#pe-ooc').value; lsSet('mp_v3_profile_' + n, o); page = 'profile:' + n; render(); alert('Saved'); } catch (e) { showErr('save: ' + e.message); } };
  const pf = app.querySelector('#pf-chat');
  if (pf) pf.onclick = () => { const n = page.slice(8); current = n; page = null; render(); };
  const send = app.querySelector('#chat-send');
  if (send) {
    const input = app.querySelector('#chat-input');
    send.onclick = doSend;
    input.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); } };
    input.addEventListener('focus', () => refit(1000));
    input.addEventListener('blur', () => setTimeout(fitViewport, 120));
    const pb = app.querySelector('#btn-panel');
    if (pb) pb.onclick = () => { const pn = app.querySelector('#panel'); if (pn) pn.style.display = pn.style.display === 'none' ? 'grid' : 'none'; fitViewport(); };
    app.querySelectorAll('[data-p]').forEach((el) => { el.onclick = () => handlePanel(el.dataset.p); });
    const mic = app.querySelector('#btn-mic');
    if (mic) {
      mic.onclick = async () => {
        if (recorder) { stopRecord(); mic.textContent = '🎤'; mic.style.background = '#fff'; return; }
        await startRecord();
        if (recorder) { mic.textContent = '⏹'; mic.style.background = '#FA5151'; }
      };
    }
    app.querySelectorAll('img[data-fb]').forEach((el) => { el.onerror = () => { const fb = el.dataset.fb; if (fb) { el.dataset.fb = ''; el.src = fb; } }; });
  app.querySelectorAll('.msg-img img, .post-imgs img, .thumb img, .gal img').forEach((el) => { el.style.cursor = 'zoom-in'; el.onclick = (e) => { e.stopPropagation(); previewImage(el.src); }; });
  app.querySelectorAll('[data-audio]').forEach((el) => { el.onclick = () => { const m = (msgs[current] || []).find((x) => x.id === el.dataset.audio); if (m && m.dataUrl) { try { new Audio(m.dataUrl).play(); } catch {} } }; });
    const eb = app.querySelector('#btn-emoji');
    if (eb) eb.onclick = () => { const sp = app.querySelector('#spane'); const pn2 = app.querySelector('#panel'); if (pn2) pn2.style.display = 'none'; if (sp) sp.style.display = sp.style.display === 'none' ? 'grid' : 'none'; };
    app.querySelectorAll('[data-sticker]').forEach((el) => { el.onclick = () => { push(current, { role: 'user', kind: 'sticker', text: el.dataset.sticker, ts: Date.now() }); render(); reactToMedia('一个表情包 ' + el.dataset.sticker); }; });
    app.querySelectorAll('[data-custom]').forEach((el) => { el.onclick = () => { const u = stickers[Number(el.dataset.custom)]; if (u) { push(current, { role: 'user', kind: 'sticker', dataUrl: u, text: '[sticker]', ts: Date.now() }); render(); } }; });
    const sa = app.querySelector('#stk-add');
    if (sa) sa.onclick = addCustomSticker;
    app.querySelectorAll('[data-voice]').forEach((el) => { el.onclick = () => { const m = (msgs[current] || []).find((x) => x.id === el.dataset.voice); if (m) speak(m.text); }; });
    const sc = app.querySelector('#chat-scroll'); if (sc) sc.scrollTop = sc.scrollHeight;
    const more = app.querySelector('#chat-more');
    if (more) more.onclick = () => { chatLimit[current] = (chatLimit[current] || 40) + 40; render(); };
    app.querySelectorAll('.bub[data-id]').forEach((b) => {
      let t = null;
      const start = () => { t = setTimeout(() => openSheet(b.dataset.id, b.textContent), 520); };
      const stop = () => { if (t) clearTimeout(t); };
      b.addEventListener('touchstart', start, { passive: true });
      b.addEventListener('touchend', stop);
      b.addEventListener('touchmove', stop);
      b.addEventListener('mousedown', start);
      b.addEventListener('mouseup', stop);
      b.addEventListener('mouseleave', stop);
    });
    app.querySelectorAll('.bub.failed').forEach((b) => { b.onclick = () => retry(b.dataset.mid); });
  }
  const mp2 = app.querySelector('#mom-pick');
  if (mp2) mp2.onclick = pickMomentImage;
  const pv2 = app.querySelector('#mom-preview');
  if (pv2) pv2.innerHTML = momImages.map((u, i) => '<div class="thumb"><img src="' + u + '"><span class="rm" data-rm="' + i + '">✕</span></div>').join('');
  app.querySelectorAll('[data-rm]').forEach((el) => { el.onclick = () => { momImages.splice(Number(el.dataset.rm), 1); render(); }; });
  const mnew = app.querySelector('#mom-new');
  if (mnew) mnew.onclick = () => { page = 'compose'; render(); };
  const ms2 = app.querySelector('#mom-send2');
  if (ms2) ms2.onclick = () => { const i = app.querySelector('#mom-input'); const v = (i && i.value || '').trim(); if (!v && !momImages.length) return; addPost(v); page = 'moments'; render(); };
  const momSend = app.querySelector('#mom-send');
  if (momSend) {
    momSend.onclick = () => { const i = app.querySelector('#mom-input'); const v = (i.value || '').trim(); if (v || momImages.length) { i.value = ''; addPost(v); } };
    const mi = app.querySelector('#mom-img'); if (mi) mi.onclick = pickMomentImage;
    const pv = app.querySelector('#mom-preview');
    if (pv) pv.innerHTML = momImages.map((u, i) => '<div class="thumb"><img src="' + u + '"><span class="rm" data-rm="' + i + '">✕</span></div>').join('');
    app.querySelectorAll('[data-rm]').forEach((el) => { el.onclick = () => { momImages.splice(Number(el.dataset.rm), 1); render(); }; });
    const mc = app.querySelector('#mom-clear'); if (mc) mc.onclick = () => { momImages = []; render(); };
  }
  const hs = app.querySelector('#h-search');
  if (hs) hs.onclick = () => { searchOpen = !searchOpen; render(); const inp = app.querySelector('#search-input'); if (inp) { inp.focus(); inp.oninput = () => { query = inp.value; render(); }; } };
    bindOk = true;
  } catch (e) { lastError = 'bind: ' + (e && e.message || e); LOG('bind err', e); try { const b = document.createElement('div'); b.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483002;background:#c00;color:#fff;padding:6px 10px;font-size:11px;border-radius:6px;max-width:80%'; b.textContent = 'bind error: ' + (e && e.message ? e.message : e); document.body.appendChild(b); setTimeout(() => b.remove(), 8000); } catch (_) {} }
}

/* ---------- 动作 ---------- */
let searchOpen = false;
async function doSend() {
  const input = app.querySelector('#chat-input'); if (!input || !current) return;
  const chatName = current;
  const text = (input.value || '').trim(); if (!text) return;
  input.value = '';
  push(chatName, { role: 'user', text: text, ts: Date.now() });
  notifyLock(text);
  render();
  typing = true; typingChat = chatName; render();
  const prev = lastOf(chatName);
  const r = await gen(chatName, prev && prev.role === 'char');
  typing = false; typingChat = null;
  if (r) {
    const raw = r.split(/\n+/).map((x) => x.trim()).filter(Boolean);
    const merged = [];
    for (const line of raw) {
      if (merged.length && line.length <= 9) merged[merged.length - 1] += ' ' + line;
      else merged.push(line);
    }
    const parts = merged.slice(0, 3);
    const ch = chars.find((x) => x.name === chatName) || {};
    for (let i = 0; i < parts.length; i++) {
      const line = parts[i];
      let msg;
      if (/^\[照片/.test(line)) {
        const cap = line.replace(/^\[照片[^\]]*\]?[:：]?/, '').trim();
        const vars = ['object-position:50% 20%;transform:scale(1.15)', 'object-position:50% 40%;filter:brightness(.95) saturate(1.1)', 'object-position:50% 10%;transform:scale(1.3)', 'object-position:40% 30%;filter:contrast(1.05)'];
        msg = photoMsg(ch, cap);
        try { const u = await genImage(cap || 'office desk, suit, papers'); if (u) msg.url = u; } catch (e) { LOG('img fail', e); }
      } else if (line.startsWith('[表情]')) {
        const useCustom = stickers.length && Math.random() < 0.5;
        msg = useCustom
          ? { role: 'char', kind: 'sticker', dataUrl: stickers[Math.floor(Math.random() * stickers.length)], text: '[sticker]', ts: Date.now() }
          : { role: 'char', kind: 'sticker', text: line.slice(4).trim() || '🐶', ts: Date.now() };
      } else if (line.startsWith('[语音]')) {
        msg = { role: 'char', kind: 'voice', text: line.slice(4).trim(), dur: '语音', ts: Date.now() };
      } else {
        msg = { role: 'char', text: line, ts: Date.now() };
      }
      push(chatName, msg);
      if (current !== chatName) { unread[chatName] = (unread[chatName] || 0) + 1; saveUnread(); }
      render();
      if (i < parts.length - 1) await new Promise((res) => setTimeout(res, 420));
    }
  } else {
    push(current, { role: 'char', text: '(failed)', ts: Date.now(), failed: true });
    render();
  }
}
let lastViewedChat = null;
async function retry() {
  if (!current) return;
  typing = true; render();
  const r = await gen(current);
  typing = false;
  if (r) push(current, { role: 'char', text: r, ts: Date.now() });
  render();
}
const LOCK_APPS = [
  { re: /小红书/, pkg: 'com.xingin.xhs', name: '小红书' },
  { re: /抖音/, pkg: 'com.ss.android.ugc.aweme', name: '抖音' },
  { re: /b站|B站|哔哩/i, pkg: 'tv.danmaku.bili', name: 'B站' },
  { re: /夸克/, pkg: 'com.quark.browser', name: '夸克' },
  { re: /edge/i, pkg: 'com.microsoft.emmx', name: 'Edge' },
  { re: /易次元/, pkg: 'com.netease.a13.avg', name: '易次元' },
];
const CN_NUM = { '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10 };
function parseMins(text) {
  let m = /(\d+)\s*分钟/.exec(text);
  if (m) return Number(m[1]);
  m = /(\d+(?:\.\d+)?)\s*(?:个)?\s*(小时|钟头|h)/i.exec(text);
  if (m) return Math.round(parseFloat(m[1]) * 60);
  if (/半\s*(个)?\s*(小时|钟头)/.test(text)) return 30;
  m = /([一二两三四五六七八九十])\s*(?:个)?\s*(小时|钟头)/.exec(text);
  if (m) return CN_NUM[m[1]] * 60;
  m = /([一二两三四五六七八九十])\s*分钟/.exec(text);
  if (m) return CN_NUM[m[1]];
  return 0;
}

function notifyLock(text) {
  try {
    const hits = LOCK_APPS.filter((a) => a.re.test(text));
    if (!hits.length) return;
    const wants = /锁/.test(text) || /\d+\s*分钟/.test(text) || /(玩|刷|看)/.test(text) || /(不聊|不跟你|不理你|走了|去睡)/.test(text);
    if (!wants) return;
    const mins = parseMins(text) || 5;
    const items = hits.map((a) => ({ pkg: a.pkg, mins: mins, name: a.name }));
    fetch('http://127.0.0.1:8899/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text, items: items, contact: current }),
    }).catch(() => {});
  } catch (e) {}
}

async function reactToMedia(desc) {
  if (!current) return;
  const chatName = current;
  typing = true; typingChat = chatName; render();
  const prev = lastOf(chatName);
  const r = await gen(chatName, prev && prev.role === 'char', desc);
  typing = false; typingChat = null;
  if (r) {
    const raw = r.split(/\n+/).map((x) => x.trim()).filter(Boolean);
    for (const line of raw.slice(0, 3)) push(chatName, { role: 'char', text: line, ts: Date.now() });
    if (current !== chatName) { unread[chatName] = (unread[chatName] || 0) + 1; saveUnread(); }
  }
  render();
}

function push(name, m) { if (!m.id) m.id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); msgs[name] = msgs[name] || []; msgs[name].push(m); saveMsgs(); }

let lastErr = '';
async function gen(name, avoid, extra) {
  const c = chars.find((x) => x.name === name) || {};
  const arr = (msgs[name] || []).slice(-8);
  const history = arr.map((m) => (m.role === 'user' ? '她：' : '你：') + (m.text || '')).join('\n');
  const ov = lsGet('mp_v3_profile_' + name, null) || {};
  const lines = [
    ov.desc != null && ov.desc !== '' ? ov.desc : ((c.data && c.data.description) || ''),
    '【现在】' + fmtNow() + '（北京时间）。',
    '【规则】你是个正常人，先回应她这句话本身。只有当她说「锁抖音/小红书/B站/夸克 X分钟」这类明确的锁手机请求时，才回一句「锁了，X分钟」。其它话题一律不要提锁手机，不要无缘无故说「锁了」。',
    '【格式】只输出你说出口的话。禁止动作描写、心理描写、场景描写。禁止时间、昵称、「微信」这类前缀。不要重复你之前说过的话。',
    '【场景】你在微信上和' + (ctx.name1 || '她') + '聊天。',
    ov.ooc ? '【必须遵守】' + ov.ooc : '',
    '【风格】一次说三四十字，一两句话就够，口语。带点玩笑和揶揄，可以逗她，别太正经。偶尔黏人一点（提醒吃饭、催睡觉、说想她），但不要油腻、不要用力过猛。',
    '【可选】偶尔可以单独一行发个表情包，写 [表情]🐶；可以单独一行发语音，写 [语音] 加想说的话；可以说自己在干嘛时单独一行写 [照片]，表示拍张照给她看（自拍、桌上的东西、窗外的天都行）。',
    '【习惯】平时两三条短句连着说，像真的在微信上聊天，别憋成一大段。',
    avoid ? '【注意】不要和上一句一样。' : '',
    extra ? '【她刚发来】' + extra : '',
    '【最近】',
    history,
  ].filter(Boolean);
  const prompt = lines.join('\n');
  try {
    if (modelCfg().key) {
      const sys = lines.join('\n');
      const msgs = [{ role: 'system', content: sys }].concat(arr.slice(-8).map((m) => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text || '' })));
      const out = await callModel(msgs);
      const c2 = cleanReply(out);
      if (c2) return c2.slice(0, 600);
    }
    const g = ctx.generateQuietPrompt || window.generateQuietPrompt;
    if (g) {
      let r = cleanReply(await g(prompt, false));
      const last = lastOf(name);
      if (r && avoid && last && String(last.text).trim() === r.trim()) {
        r = cleanReply(await g(prompt + '\n【注意】换一句话，不要重复。', false));
      }
      if (r) return r.slice(0, 600);
    }
  } catch (e) { lastErr = (e && e.message) ? e.message : String(e); LOG('gen fail', e); }
  return null;
}

function compress(file, max) {
  return new Promise((res) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); res(cv.toDataURL('image/jpeg', 0.8)); };
    img.onerror = () => res(''); img.src = url;
  });
}
function pickImage(camera) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; if (camera) inp.setAttribute('capture', 'environment');
  inp.onchange = async () => { const f = inp.files[0]; if (!f || !current) return; const u = await compress(f, 900); if (!u) return; push(current, { role: 'user', kind: 'image', dataUrl: u, text: '[图片]', ts: Date.now() }); render(); reactToMedia('一张图片'); };
  inp.click();
}
function previewImage(url) {
  const old = app.querySelector('.lightbox'); if (old) old.remove();
  const box = document.createElement('div');
  box.className = 'lightbox';
  box.style.cssText = 'position:absolute;inset:0;background:rgba(0,0,0,.9);display:flex;align-items:center;justify-content:center;z-index:9';
  box.innerHTML = '<img src="' + url + '" style="max-width:96%;max-height:96%;border-radius:6px">';
  box.onclick = () => box.remove();
  app.appendChild(box);
}
function pickImageFile(cb, multiple) {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*';
  if (multiple) inp.multiple = true;
  inp.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
  document.body.appendChild(inp);
  inp.onchange = async () => {
    const files = Array.from(inp.files || []);
    for (const f of files) {
      const u = await compress(f, 1200);
      if (u) await cb(u);
    }
    setTimeout(() => inp.remove(), 1000);
  };
  inp.click();
}
function pickCover(authorName) {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*';
  inp.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
  document.body.appendChild(inp);
  inp.onchange = async () => {
    const f = inp.files[0];
    if (f) {
      const u = await compress(f, 1200);
      if (u) {
        if (authorName) { const o = lsGet('mp_v3_profile_' + authorName, null) || {}; o.cover = u; lsSet('mp_v3_profile_' + authorName, o); }
        else { cover = u; saveMisc(); }
        render();
        alert('Cover updated');
      }
    }
    setTimeout(() => inp.remove(), 1000);
  };
  inp.click();
}
function pickMomentImage() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const u = await compress(f, 900); if (!u) return; momImages.push(u); render(); };
  inp.click();
}


/* ---------- 主动消息 ---------- */
let lastProactive = 0;
async function proactive() {
  if (Date.now() - lastProactive < 3 * 60 * 1000) return;
  lastProactive = Date.now();
  const c = chars[0]; if (!c) return;
  const g = ctx.generateQuietPrompt || window.generateQuietPrompt; if (!g) return;
  const last = lastOf(c.name);
  if (last && Date.now() - last.ts < 45 * 60000) return;
  try {
    const prompt = [(c.data && c.data.description) || '',
      '【现在】' + fmtNow() + '（北京时间）。',
      '【场景】你想起她了，主动在微信上发一条消息找她。一句话，20字内，只输出这句话，不要动作描写。'].filter(Boolean).join('\n');
    const r = cleanReply(await g(prompt, false)).slice(0, 40);
    if (!r) return;
    push(c.name, { role: 'char', text: r, ts: Date.now() });
    unread[c.name] = (unread[c.name] || 0) + 1; saveUnread();
    render();
  } catch (e) { LOG('proactive fail', e); }
}


/* ---------- 键盘适配 ---------- */
function fitViewport() {
  const vv = window.visualViewport;
  const inner = window.innerHeight || 0;
  const h = vv && vv.height ? Math.min(vv.height, inner || vv.height) : inner;
  const top = vv ? Math.round(vv.offsetTop) : 0;
  if (h) app.style.height = Math.round(h) + 'px';
  app.style.top = top + 'px';
  app.style.bottom = 'auto';
  const sc = app.querySelector('#chat-scroll');
  if (sc) sc.scrollTop = sc.scrollHeight;
  const ae = shadow.activeElement;
  if (ae && ae.tagName === 'TEXTAREA') { try { ae.scrollIntoView({ block: 'nearest' }); } catch {} }
}
function refit(ms) {
  const t0 = Date.now();
  const iv = setInterval(() => { fitViewport(); if (Date.now() - t0 > (ms || 800)) clearInterval(iv); }, 100);
}
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', () => { fitViewport(); refit(400); });
  window.visualViewport.addEventListener('scroll', fitViewport);
}
window.addEventListener('resize', () => { fitViewport(); refit(400); });


/* ---------- 长按菜单 ---------- */
function openSheet(id, text) {
  const old = app.querySelector('.sheet'); if (old) old.remove();
  const wrap = document.createElement('div');
  wrap.className = 'sheet';
  wrap.innerHTML = '<div class="box"><div class="it" id="sh-copy">Copy</div><div class="it" id="sh-del" style="color:#FA5151">Delete</div><div class="cancel" id="sh-cancel">Cancel</div></div>';
  wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
  app.appendChild(wrap);
  wrap.querySelector('#sh-copy').onclick = () => {
    try { navigator.clipboard.writeText(String(text || '')); } catch {}
    wrap.remove();
  };
  wrap.querySelector('#sh-del').onclick = () => {
    const name = current;
    if (name && msgs[name]) { msgs[name] = msgs[name].filter((x) => x.id !== id); saveMsgs(); }
    wrap.remove(); render();
  };
  wrap.querySelector('#sh-cancel').onclick = () => wrap.remove();
}


/* ---------- 作息：早安 / 每三小时 / 晚安 ---------- */
function todayKey() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function schedFlags() { try { return JSON.parse(localStorage.getItem('mp_sched_' + todayKey()) || '{}'); } catch { return {}; } }
function schedSet(k) { const f = schedFlags(); f[k] = 1; try { localStorage.setItem('mp_sched_' + todayKey(), JSON.stringify(f)); } catch {} }

async function say(kind) {
  const c = chars[0]; if (!c) return;
  const g = ctx.generateQuietPrompt || window.generateQuietPrompt; if (!g) return;
  const goal = kind === 'morning' ? '早上主动找她，说一句早安，提一句今天要做的事，两三条短句。'
    : kind === 'night' ? '晚上十点半，跟她说晚安，催她睡觉，两三条短句，可以带一句软话。'
    : '你在上班或做事，隔了一会儿想她了，主动发一条消息说说自己在干嘛，两三条短句，可以带 [照片]。';
  try {
    const prompt = [(c.data && c.data.description) || '', '【现在】' + fmtNow() + '（北京时间）。', '【任务】' + goal,
      '【格式】每行一句，最多三行，不要动作描写，不要时间前缀。'].filter(Boolean).join('\n');
    const r = await g(prompt, false);
    const lines = String(r || '').split(/\n+/).map((x) => cleanReply(x)).filter(Boolean).slice(0, 3);
    if (!lines.length) return;
    for (const line of lines) {
      if (line.startsWith('[表情]')) {
        const useCustom = stickers.length && Math.random() < 0.5;
        if (useCustom) push(c.name, { role: 'char', kind: 'sticker', dataUrl: stickers[Math.floor(Math.random() * stickers.length)], text: '[sticker]', ts: Date.now() });
        else push(c.name, { role: 'char', kind: 'sticker', text: line.slice(4).trim() || '🐶', ts: Date.now() });
        continue;
      }
      if (line.startsWith('[照片]')) { push(c.name, { role: 'char', kind: 'photo', url: avatarOf(c), text: '[photo]', ts: Date.now() }); continue; }
      push(c.name, { role: 'char', text: line, ts: Date.now() });
      await new Promise((res) => setTimeout(res, 400));
    }
    unread[c.name] = (unread[c.name] || 0) + 1; saveUnread();
    if (host.style.display === 'block') render();
    LOG('scheduled push', kind);
  } catch (e) { LOG('say fail', e); }
}

function schedTick() {
  const d = new Date(); const h = d.getHours(); const m = d.getMinutes();
  const f = schedFlags();
  if (h === 8 && m >= 30 && !f.morning) { schedSet('morning'); say('morning'); return; }
  if (h === 22 && m >= 30 && !f.night) { schedSet('night'); say('night'); return; }
  if (h >= 9 && h < 22 && !f['h' + h]) {
    const last = schedFlags().lastHour || 0;
    if (h - last >= 3 || !last) { schedSet('h' + h); schedSet('lastHour'); say('report'); }
  }
}
if (!window._mpSchedTimer) window._mpSchedTimer = setInterval(schedTick, 60000);

/* ---------- 入口 ---------- */

function sanitizeStore() {
  let changed = false;
  for (const k of Object.keys(msgs)) {
    for (const m of msgs[k]) {
      if (m.text && /<!--|<div|<span|\[消息\]/.test(m.text)) { m.text = cleanReply(m.text); changed = true; }
    }
  }
  for (const post of moments) {
    if (post.text && /<!--|<div/.test(post.text)) { post.text = cleanReply(post.text); changed = true; }
    for (const c of (post.comments || [])) {
      if (c.text && /<!--|<div/.test(c.text)) { c.text = cleanReply(c.text); changed = true; }
    }
  }
  if (changed) { saveMsgs(); saveMoments(); }
}

async function openPhone() {
  ctx = getContext();
  chars = (ctx.characters || []).map((c) => ({ name: c.name, avatar: c.avatar, data: c }));
  msgs = lsGet(K.msgs, {}); unread = lsGet(K.unread, {}); moments = lsGet(K.moments, []);
  await loadStore();
  sanitizeStore();
  fitViewport();
  host.style.display = 'block'; current = null; page = null; tab = 'weixin'; render();
  setTimeout(() => { proactive(); schedTick(); }, 1500);
  if (!window._mpProactiveTimer) window._mpProactiveTimer = setInterval(() => { if (host.style.display === 'block') proactive(); }, 300000);
}
function delegatedClick(e) {
  const t = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
  if (!t) return;
  if (t.dataset.act === 'cover') { pickCover(t.dataset.author || ''); return; }
  if (t.dataset.act === 'cover') return;
  page = t.dataset.act;
  render();
  if (page === 'moments') aiReact();
}
function mount() {
  if (!app._delegated) { app._delegated = true; app.addEventListener('click', delegatedClick); }
  const menu = document.getElementById('extensionsMenu');
  if (menu && !document.getElementById('mp-menu-item')) {
    const it = document.createElement('div'); it.id = 'mp-menu-item';
    it.className = 'list-group-item flex-container flexGap5 interactable'; it.tabIndex = 0;
    it.innerHTML = '<i class="fa-solid fa-mobile-screen"></i><span>微信 1.8.3</span>';
    it.onclick = openPhone; menu.appendChild(it);
  }
  if (!document.getElementById('mp-fab')) {
    const f = document.createElement('div'); f.id = 'mp-fab'; f.textContent = '微';
    f.style.cssText = 'position:fixed;right:14px;bottom:90px;z-index:9998;background:#07C160;color:#fff;border-radius:50%;width:52px;height:52px;display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 4px 12px rgba(0,0,0,.25);cursor:pointer';
    f.onclick = openPhone; document.body.appendChild(f);
  }
}
window.__mp = { startRecog, pickImageFile, pickCover, saveAlbum, viewProfEdit, viewMoments, reactToMedia, parseMins, startRecord, stopRecord };
jQuery(() => { mount(); LOG('mounted', APP_VERSION); });
