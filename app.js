import { getContext } from '../../../extensions.js';

const APP_VERSION = '0.4.0';
const LOG = (...a) => console.log('[mini-phone]', ...a);
const HK = 'mp_v3';

/* ---------- 数据（localStorage） ---------- */
function loadMsgs() {
  try { return JSON.parse(localStorage.getItem(HK + '_msgs') || '{}'); } catch { return {}; }
}
function saveMsgs(o) { try { localStorage.setItem(HK + '_msgs', JSON.stringify(o)); } catch {} }

/* ---------- 宿主 + Shadow DOM ---------- */
const host = document.createElement('div');
host.id = 'mp-host';
host.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;width:100%;height:100%;z-index:2147483000;display:none;background:#EDEDED;';
document.body.appendChild(host);
const shadow = host.attachShadow({ mode: 'open' });
shadow.innerHTML = `<style>
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
.app { position: fixed; top: 0; left: 0; right: 0; bottom: 0; width: 100vw; height: 100vh; overflow: hidden; display: flex; flex-direction: column; background: #EDEDED; color: #000; font-family: -apple-system, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif; font-size: 17px; }
.status { height: 24px; flex: 0 0 auto; background: #EDEDED; }
.hd { height: 44px; flex: 0 0 auto; display: flex; align-items: center; justify-content: center; position: relative; background: #EDEDED; font-size: 17px; font-weight: 600; }
.hd .left, .hd .right { position: absolute; top: 0; height: 44px; display: flex; align-items: center; gap: 18px; }
.hd .left { left: 14px; } .hd .right { right: 14px; }
.hd svg { width: 24px; height: 24px; display: block; }
.body { flex: 1 1 auto; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; background: #EDEDED; }
.tabbar { height: 56px; flex: 0 0 auto; display: flex; background: #F7F7F7; border-top: 0.5px solid rgba(0,0,0,.12); }
.tabbar .t { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; font-size: 10px; color: #7a7a7a; position: relative; }
.tabbar .t.on { color: #07C160; }
.tabbar svg { width: 26px; height: 26px; }
.tabbar .badge { position: absolute; top: 4px; left: 50%; margin-left: 4px; min-width: 16px; height: 16px; border-radius: 8px; background: #FA5151; color: #fff; font-size: 10px; display: flex; align-items: center; justify-content: center; padding: 0 4px; }
.row { display: flex; align-items: center; padding: 10px 14px; background: #fff; border-bottom: 0.5px solid rgba(0,0,0,.08); gap: 12px; }
.row:active { background: #e5e5e5; }
.av { width: 48px; height: 48px; border-radius: 6px; object-fit: cover; background: #ddd; flex: 0 0 auto; }
.av.sm { width: 40px; height: 40px; }
.av.xs { width: 24px; height: 24px; border-radius: 4px; }
.rmain { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.rtop { display: flex; justify-content: space-between; align-items: baseline; }
.rname { font-size: 17px; color: #000; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rtime { font-size: 12px; color: #b2b2b2; flex: 0 0 auto; margin-left: 8px; }
.rmsg { font-size: 14px; color: #999; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.unread { min-width: 18px; height: 18px; border-radius: 9px; background: #FA5151; color: #fff; font-size: 11px; display: flex; align-items: center; justify-content: center; padding: 0 5px; flex: 0 0 auto; }
.muted { width: 14px; height: 14px; flex: 0 0 auto; opacity: .45; }
.sechead { padding: 8px 14px; font-size: 13px; color: #888; background: #EDEDED; }
.list { background: #fff; }
.me-head { display: flex; gap: 14px; padding: 22px 16px 16px; background: #fff; }
.me-head .av { width: 62px; height: 62px; border-radius: 8px; }
.me-name { font-size: 20px; font-weight: 600; }
.me-id { font-size: 14px; color: #8a8a8a; margin-top: 6px; }
.me-head .right { margin-left: auto; align-self: flex-start; }
.chat { flex: 1 1 auto; overflow-y: auto; padding: 12px 10px; background: #EDEDED; }
.msg { display: flex; gap: 8px; margin-bottom: 14px; align-items: flex-start; }
.msg.me { flex-direction: row-reverse; }
.msg .av { width: 40px; height: 40px; border-radius: 4px; }
.bub { max-width: 68%; padding: 9px 12px; border-radius: 4px; background: #fff; font-size: 16px; line-height: 1.45; word-break: break-word; position: relative; }
.msg.me .bub { background: #95EC69; }
.inputbar { flex: 0 0 auto; display: flex; gap: 8px; padding: 8px 10px; background: #F7F7F7; border-top: 0.5px solid rgba(0,0,0,.12); align-items: flex-end; }
.input { flex: 1; min-height: 36px; max-height: 100px; padding: 8px 10px; border-radius: 4px; border: none; outline: none; font-size: 16px; background: #fff; color: #000; resize: none; }
.send { background: #07C160; color: #fff; border: none; border-radius: 4px; padding: 9px 14px; font-size: 15px; }
.empty { padding: 80px 20px; text-align: center; color: #b2b2b2; font-size: 14px; }
.dot { width: 8px; height: 8px; border-radius: 50%; background: #FA5151; display: inline-block; }
.composer { padding: 10px 12px; background: #fff; display: flex; flex-direction: column; gap: 8px; border-bottom: 8px solid #EDEDED; }
.composer .send { align-self: flex-end; }
.post { background: #fff; padding: 14px 14px 10px; border-bottom: 1px solid #f0f0f0; }
.post-head { display: flex; gap: 10px; align-items: center; }
.post-text { margin: 8px 0 6px; font-size: 16px; line-height: 1.5; white-space: pre-wrap; }
.post-actions { display: flex; gap: 22px; color: #576B95; font-size: 14px; padding-top: 4px; }
.like.on { color: #FA5151; }
.cmts { margin-top: 8px; background: #f7f7f7; border-radius: 4px; padding: 8px; font-size: 14px; line-height: 1.7; }
.cmt b { color: #576B95; font-weight: 600; }
</style>
<div class="app" id="app"></div>`;

const app = shadow.getElementById('app');
let ctx = getContext();
let chars = [];
let tab = 'weixin';
let current = null;
let msgs = loadMsgs();

/* ---------- 图标 ---------- */
const ICON = {
  chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 12a8 8 0 1 1-3.2-6.4L21 5l-1.2 3.6A7.9 7.9 0 0 1 20 12z"/><path d="M11 11h.01M15 11h.01"/></svg>',
  chatFill: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.2 1.1 4.2 2.9 5.6L4 21l4.2-2.2c1.2.3 2.5.5 3.8.5 5.5 0 10-3.6 10-8S17.5 3 12 3zm-5 9.2a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4zm5 0a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4zm5 0a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4z"/></svg>',
  contacts: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="9" cy="9" r="3"/><path d="M3 19c0-3 2.7-5 6-5s6 2 6 5"/><path d="M17 8h4M17 12h4M17 16h3"/></svg>',
  discover: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5 5-2z"/></svg>',
  me: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="8" r="3.2"/><path d="M5 20c0-3.4 3.1-5.6 7-5.6s7 2.2 7 5.6"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 4v16M4 12h16"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="#c7c7c7" stroke-width="1.6"><path d="M9 5l7 7-7 7"/></svg>',
};


/* ---------- 第二套图标（彩色方块） ---------- */
function sqIcon(color, glyph) {
  return '<span style="width:40px;height:40px;border-radius:6px;background:' + color + ';display:flex;align-items:center;justify-content:center;flex:0 0 auto">' + glyph + '</span>';
}
const GLYPH = {
  userplus: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><circle cx="10" cy="8" r="3.4"/><path d="M3.5 19c0-3.3 3-5.4 6.5-5.4 1 0 2 .2 2.8.5-1.3 1-2 2.5-2 4.9H3.5z"/><path d="M18 11v6M15 14h6" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>',
  user: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><circle cx="12" cy="8" r="3.6"/><path d="M4 20c0-3.6 3.6-5.8 8-5.8s8 2.2 8 5.8H4z"/></svg>',
  users: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><circle cx="8.5" cy="9" r="3"/><circle cx="16" cy="9.5" r="2.5"/><path d="M2.5 19c0-3 2.8-4.8 6-4.8s6 1.8 6 4.8h-12z"/><path d="M15 19c0-2.2 1.9-3.6 4-3.6s3 1.4 3 3.6h-7z"/></svg>',
  tag: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M4 5h9l7 7-8 8-7-7V5z"/><circle cx="8.5" cy="9" r="1.4" fill="#2782D7"/></svg>',
  leaf: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M12 3c4 2 7 5.5 7 9a7 7 0 0 1-14 0c0-3.5 3-7 7-9z" opacity=".95"/><path d="M12 7v11" stroke="#2782D7" stroke-width="1.6"/></svg>',
  diamond: '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M12 3l9 9-9 9-9-9 9-9z"/></svg>',
  moments: '<svg width="26" height="26" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="#8E8E93" stroke-width="1.4"/><circle cx="12" cy="12" r="4.2" fill="#FF6B6B"/><circle cx="9" cy="9" r="2" fill="#FFD93D"/><circle cx="15" cy="15" r="2" fill="#4D96FF"/></svg>',
  search2: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#8E8E93" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg>',
  game: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#8E8E93" stroke-width="1.6"><rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 11v3M6.5 12.5h3"/><circle cx="16" cy="12" r="1"/><circle cx="18" cy="14" r="1"/></svg>',
  mini: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#8E8E93" stroke-width="1.6"><circle cx="12" cy="12" r="8"/><path d="M9 14c1.5-3 3-3 4.5 0"/></svg>',
};

function avatarOf(c) {
  if (!c) return 'img/ai4.png';
  if (c.avatar) return '/characters/' + encodeURIComponent(c.avatar);
  return 'img/ai4.png';
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
function lastOf(name) {
  const arr = msgs[name] || [];
  return arr.length ? arr[arr.length - 1] : null;
}
function fmtTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  const same = d.toDateString() === now.toDateString();
  if (same) return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');
  const yest = new Date(now.getTime() - 86400000);
  if (d.toDateString() === yest.toDateString()) return 'Yesterday';
  return (d.getMonth() + 1) + '/' + d.getDate();
}

/* ---------- 视图 ---------- */
function header(title, opts = {}) {
  const left = opts.back ? '<div class="left" id="h-back">' + ICON.back + '</div>' : '';
  const right = opts.right !== false ? '<div class="right">' + (opts.search === false ? '' : ICON.search) + (opts.plus === false ? '' : ICON.plus) + '</div>' : '';
  return '<div class="hd">' + left + '<span>' + esc(title) + '</span>' + right + '</div>';
}

function tabbar(active) {
  const items = [
    ['weixin', ICON.chat, 'Weixin', 94],
    ['contacts', ICON.contacts, 'Contacts', 0],
    ['discover', ICON.discover, 'Discover', 0],
    ['me', ICON.me, 'Me', 0],
  ];
  return '<div class="tabbar">' + items.map(([id, icon, label, badge]) =>
    '<div class="t ' + (active === id ? 'on' : '') + '" data-tab="' + id + '">' + icon + '<span>' + label + '</span>' +
    (badge ? '<div class="badge">' + badge + '</div>' : '') + '</div>').join('') + '</div>';
}

function viewWeixin() {
  const rows = chars.map((c) => {
    const last = lastOf(c.name);
    const time = last ? fmtTime(last.ts) : '';
    const preview = last ? esc(last.text).slice(0, 60) : '开始聊天';
    return '<div class="row" data-open="' + esc(c.name) + '">' +
      '<img class="av" src="' + esc(avatarOf(c)) + '">' +
      '<div class="rmain"><div class="rtop"><span class="rname">' + esc(c.name) + '</span><span class="rtime">' + time + '</span></div>' +
      '<div class="rmsg">' + preview + '</div></div></div>';
  }).join('');
  return header('Weixin' + (chars.length ? ' (94)' : '')) +
    '<div class="body"><div class="list">' + (rows || '<div class="empty">还没有角色卡</div>') + '</div></div>' + tabbar('weixin');
}

function viewContacts() {
  const entries = [
    ['New Friends', '#FA9D3B', 'userplus'],
    ['Chats-Only Friends', '#FA9D3B', 'user'],
    ['Group Chats', '#07C160', 'users'],
    ['Tags', '#2782D7', 'tag'],
    ['Official Accounts', '#2782D7', 'leaf'],
    ['Service Accounts', '#2782D7', 'diamond'],
  ];
  const special = entries.map(([n, color, g]) => '<div class="row">' + sqIcon(color, GLYPH[g]) + '<div class="rmain"><span class="rname">' + n + '</span></div></div>').join('');
  const people = chars.map((c) => '<div class="row" data-open="' + esc(c.name) + '"><img class="av sm" src="' + esc(avatarOf(c)) + '"><div class="rmain"><span class="rname">' + esc(c.name) + '</span></div></div>').join('');
  return header('Contacts') + '<div class="body">' + special + '<div class="sechead">Starred</div>' + (people || '<div class="empty">还没有角色卡</div>') + '</div>' + tabbar('contacts');
}

function viewDiscover() {
  const rows = [
    ['Moments', GLYPH.moments, 'moments'],
    ['Search', GLYPH.search2, ''],
    ['Games', GLYPH.game, ''],
    ['Mini Programs', GLYPH.mini, ''],
  ].map(([n, icon, act]) => '<div class="row" ' + (act ? 'data-act="' + act + '"' : '') + '><span style="width:26px;height:26px;display:flex;align-items:center;justify-content:center">' + icon + '</span><div class="rmain"><span class="rname">' + n + '</span></div><span style="opacity:.5">' + ICON.arrow + '</span></div>').join('');
  return header('Discover') + '<div class="body"><div class="list">' + rows + '</div></div>' + tabbar('discover');
}

function viewMe() {
  const rows = ['Pay and Services', 'Favorites', 'My Posts', 'Works', 'Stores and Cards', 'Sticker Gallery', 'Settings']
    .map((n) => '<div class="row"><div class="rmain"><span class="rname">' + n + '</span></div><span class="arrow">' + ICON.arrow + '</span></div>').join('');
  const userId = 'wxid_' + String(ctx.name1 || 'user').toLowerCase().replace(/\s+/g, '');
  return header('Me', { search: false, plus: false }) +
    '<div class="body"><div class="me-head"><img class="av" src="' + '/User Avatars/' + encodeURIComponent(ctx.user_avatar || 'user-default.png') + '">' +
    '<div><div class="me-name">' + esc(ctx.name1 || '我') + '</div><div class="me-id">Weixin ID: ' + esc(userId) + '</div></div>' +
    '<div class="right">' + ICON.grid + '</div></div>' +
    '<div class="list">' + rows + '</div></div>' + tabbar('me');
}

function viewChat(name) {
  const c = chars.find((x) => x.name === name);
  const arr = msgs[name] || [];
  const bubbles = arr.map((m) => {
    const me = m.role === 'user';
    return '<div class="msg ' + (me ? 'me' : '') + '">' +
      '<img class="av" src="' + (me ? ('/User Avatars/' + encodeURIComponent(ctx.user_avatar || 'user-default.png')) : esc(avatarOf(c))) + '">' +
      '<div class="bub">' + esc(m.text) + '</div></div>';
  }).join('');
  return '<div class="hd"><div class="left" id="h-back">' + ICON.back + '</div><span>' + esc(name) + '</span><div class="right">' + ICON.plus + '</div></div>' +
    '<div class="body" id="chat-body" style="display:flex;flex-direction:column"><div class="chat" id="chat-scroll">' + (bubbles || '') + '</div></div>' +
    '<div class="inputbar"><textarea class="input" id="chat-input" rows="1" placeholder=""></textarea><button class="send" id="chat-send">Send</button></div>';
}


/* ---------- 朋友圈 ---------- */
const MK = 'mp_v3_moments';
function loadMoments() { try { return JSON.parse(localStorage.getItem(MK) || '[]'); } catch { return []; } }
function saveMoments(list) { try { localStorage.setItem(MK, JSON.stringify(list)); } catch {} }
let page = null;

function fmtFull(ts) {
  const d = new Date(ts);
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function viewMoments() {
  const list = loadMoments().sort((a, b) => b.ts - a.ts);
  const posts = list.map((p) => {
    const liked = (p.likes || []).includes(ctx.name1 || '我');
    const cmts = (p.comments || []).map((c) => '<div class="cmt"><b>' + esc(c.by) + '</b>：' + esc(c.text) + '</div>').join('');
    return '<div class="post"><div class="post-head"><img class="av sm" src="' + (p.mine ? ('/User Avatars/' + encodeURIComponent(ctx.user_avatar || 'user-default.png')) : esc(avatarOf(chars.find((c) => c.name === p.author)))) + '">' +
      '<div><div class="rname">' + esc(p.author) + '</div><div class="rtime">' + fmtFull(p.ts) + '</div></div></div>' +
      '<div class="post-text">' + esc(p.text) + '</div>' +
      '<div class="post-actions"><span class="like ' + (liked ? 'on' : '') + '" data-like="' + p.id + '">' + (liked ? '♥' : '♡') + ' ' + ((p.likes || []).length || '') + '</span>' +
      '<span data-cmt="' + p.id + '">💬</span></div>' + (cmts ? '<div class="cmts">' + cmts + '</div>' : '') + '</div>';
  }).join('');
  return '<div class="hd"><div class="left" id="h-back">' + ICON.back + '</div><span>Moments</span><div class="right" id="mom-publish">' + ICON.plus + '</div></div>' +
    '<div class="body" id="mom-body"><div class="composer"><textarea class="input" id="mom-input" rows="2" placeholder="这一刻的想法..."></textarea><button class="send" id="mom-send">发表</button></div>' + (posts || '<div class="empty">还没有动态</div>') + '</div>';
}

function addPost(text) {
  const list = loadMoments();
  list.push({ id: 'p' + Date.now(), author: ctx.name1 || '我', mine: true, text, ts: Date.now(), likes: [], comments: [] });
  saveMoments(list);
  render();
  aiReactToPosts();
}

function toggleLike(id) {
  const list = loadMoments();
  const p = list.find((x) => x.id === id);
  if (!p) return;
  p.likes = p.likes || [];
  const me = ctx.name1 || '我';
  const i = p.likes.indexOf(me);
  if (i >= 0) p.likes.splice(i, 1); else p.likes.push(me);
  saveMoments(list);
  render();
}

async function addComment(id) {
  const text = window.prompt('评论');
  if (!text) return;
  const list = loadMoments();
  const p = list.find((x) => x.id === id);
  if (!p) return;
  p.comments = p.comments || [];
  p.comments.push({ by: ctx.name1 || '我', text, ts: Date.now() });
  saveMoments(list);
  render();
  aiReactToPosts();
}

/* 打开朋友圈时，让角色补一条动态或评论（低频） */
async function aiReactToPosts() {
  try {
    const list = loadMoments();
    const c = chars[0];
    if (!c) return;
    const g = ctx.generateQuietPrompt || window.generateQuietPrompt;
    if (!g) return;
    const myPost = list.filter((p) => p.mine && !(p.comments || []).some((x) => x.by !== (ctx.name1 || '我'))).sort((a, b) => b.ts - a.ts)[0];
    if (myPost) {
      const prompt = [(c.data && c.data.description) || '', '【场景】你在刷朋友圈，看到' + (ctx.name1 || '她') + '发了：' + myPost.text, '写一句评论，25字以内，口语，只输出评论。'].filter(Boolean).join('\n');
      const r = (await g(prompt, false) || '').trim().slice(0, 60);
      if (r) {
        const l2 = loadMoments();
        const p2 = l2.find((x) => x.id === myPost.id);
        if (p2) {
          p2.comments = p2.comments || [];
          p2.comments.push({ by: c.name, text: r, ts: Date.now() });
          p2.likes = p2.likes || [];
          if (!p2.likes.includes(c.name)) p2.likes.push(c.name);
          saveMoments(l2);
        }
      }
      return;
    }
    const has = list.some((p) => !p.mine && Date.now() - p.ts < 6 * 3600000);
    if (!has) {
      const prompt = [(c.data && c.data.description) || '', '【场景】你要发一条微信朋友圈，一句话，40字以内，符合你的性格，不打标签，只输出内容。'].filter(Boolean).join('\n');
      const r = (await g(prompt, false) || '').trim().slice(0, 80);
      if (r) {
        const l3 = loadMoments();
        l3.push({ id: 'p' + Date.now(), author: c.name, mine: false, text: r, ts: Date.now(), likes: [], comments: [] });
        saveMoments(l3);
      }
    }
  } catch (e) { LOG('moments ai fail', e); }
}

/* ---------- 渲染 ---------- */
function render() {
  let html = '';
  if (page === 'moments') html = viewMoments();
  else if (current) html = viewChat(current);
  else if (tab === 'weixin') html = viewWeixin();
  else if (tab === 'contacts') html = viewContacts();
  else if (tab === 'discover') html = viewDiscover();
  else html = viewMe();
  app.innerHTML = html;
  bind();
}

function bind() {
  app.querySelectorAll('[data-tab]').forEach((el) => { el.onclick = () => { current = null; page = null; tab = el.dataset.tab; render(); }; });
  app.querySelectorAll('[data-act="moments"]').forEach((el) => { el.onclick = () => { page = 'moments'; render(); aiReactToPosts(); }; });
  app.querySelectorAll('[data-like]').forEach((el) => { el.onclick = () => toggleLike(el.dataset.like); });
  app.querySelectorAll('[data-cmt]').forEach((el) => { el.onclick = () => addComment(el.dataset.cmt); });
  const momSend = app.querySelector('#mom-send');
  if (momSend) momSend.onclick = () => { const i = app.querySelector('#mom-input'); const v = (i.value || '').trim(); if (v) { i.value = ''; addPost(v); } };
  app.querySelectorAll('[data-open]').forEach((el) => { el.onclick = () => { current = el.dataset.open; render(); }; });
  const back = app.querySelector('#h-back');
  if (back) back.onclick = () => { if (page === 'moments') { page = null; render(); } else { current = null; render(); } };
  const send = app.querySelector('#chat-send');
  if (send) {
    const input = app.querySelector('#chat-input');
    send.onclick = () => doSend();
    input.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(); } };
    const sc = app.querySelector('#chat-scroll');
    if (sc) sc.scrollTop = sc.scrollHeight;
  }
}

async function doSend() {
  const input = app.querySelector('#chat-input');
  const text = (input.value || '').trim();
  if (!text || !current) return;
  input.value = '';
  push(current, 'user', text);
  render();
  const reply = await gen(current, text);
  push(current, 'char', reply);
  render();
}

function push(name, role, text) {
  msgs[name] = msgs[name] || [];
  msgs[name].push({ role, text, ts: Date.now() });
  saveMsgs(msgs);
}

async function gen(name, userText) {
  const c = chars.find((x) => x.name === name) || {};
  const arr = (msgs[name] || []).slice(-12);
  const history = arr.map((m) => (m.role === 'user' ? '她：' : '你：') + m.text).join('\n');
  const prompt = [(c.data && c.data.description) || '', '【场景】你在微信上和' + (ctx.name1 || '她') + '聊天，回复短句口语，1~3行，直接说内容。', '【最近】', history].filter(Boolean).join('\n');
  try {
    const g = ctx.generateQuietPrompt || window.generateQuietPrompt;
    if (g) {
      const r = await g(prompt, false);
      if (r && r.trim()) return r.trim().slice(0, 600);
    }
  } catch (e) { LOG('gen fail', e); }
  return '（在忙，稍后回你）';
}

/* ---------- 入口 ---------- */
function openPhone() {
  ctx = getContext();
  chars = (ctx.characters || []).map((c) => ({ name: c.name, avatar: c.avatar, data: c }));
  host.style.display = 'block';
  current = null;
  tab = 'weixin';
  render();
}
function closePhone() { host.style.display = 'none'; }

function mount() {
  const menu = document.getElementById('extensionsMenu');
  if (menu && !document.getElementById('mp-menu-item')) {
    const item = document.createElement('div');
    item.id = 'mp-menu-item';
    item.className = 'list-group-item flex-container flexGap5 interactable';
    item.tabIndex = 0;
    item.innerHTML = '<i class="fa-solid fa-mobile-screen"></i><span>微信</span>';
    item.onclick = openPhone;
    menu.appendChild(item);
  }
  const fab = document.createElement('div');
  fab.id = 'mp-fab';
  fab.textContent = '微';
  fab.style.cssText = 'position:fixed;right:14px;bottom:90px;z-index:9998;background:#07C160;color:#fff;border-radius:50%;width:52px;height:52px;display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 4px 12px rgba(0,0,0,.25);cursor:pointer';
  fab.onclick = openPhone;
  if (!document.getElementById('mp-fab')) document.body.appendChild(fab);
}

jQuery(() => { mount(); LOG('mounted', APP_VERSION); });