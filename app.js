import { getContext, extension_settings, saveSettingsDebounced } from '../../../extensions.js';


const CSS = `
#mp-root{position:fixed;top:0;left:0;right:0;bottom:0;width:100%;height:100%;z-index:2147483000;display:none;flex-direction:column;background:#EDEDED;color:#111;font-family:-apple-system,"PingFang SC","Noto Sans SC",sans-serif}
#mp-root.on{display:flex}
.mp-status{flex:0 0 auto;height:0}
.mp-head{flex:0 0 auto;height:48px;display:flex;align-items:center;justify-content:center;background:#EDEDED;font-size:17px;font-weight:600;position:relative;border-bottom:1px solid #dcdcdc}
.mp-head .mp-back{position:absolute;left:10px;font-size:24px;padding:0 8px;cursor:pointer}
.mp-head .mp-more{position:absolute;right:12px;font-size:18px;cursor:pointer}
.mp-body{flex:1 1 auto;overflow-y:auto;background:#EDEDED}
.mp-tab{height:52px;display:flex;border-top:1px solid #dcdcdc;background:#F7F7F7;flex:0 0 auto}
.mp-tab div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11px;color:#7a7a7a;gap:2px}
.mp-tab div.on{color:#07C160}
.mp-tab i{font-style:normal;font-size:18px}
.mp-list{background:#fff}
.mp-item{display:flex;padding:12px;gap:12px;border-bottom:1px solid #f0f0f0;cursor:pointer;align-items:center}
.mp-avatar{width:46px;height:46px;border-radius:6px;object-fit:cover;background:#ddd;flex:0 0 auto}
.mp-item-main{flex:1;min-width:0}
.mp-item-top{display:flex;justify-content:space-between;font-size:15px}
.mp-item-name{font-weight:500;color:#111}
.mp-item-time{color:#b2b2b2;font-size:12px}
.mp-item-msg{color:#9a9a9a;font-size:13px;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mp-chat{background:#EDEDED;min-height:100%;padding:12px 10px 8px}
.mp-msg{display:flex;gap:8px;margin-bottom:14px;align-items:flex-start}
.mp-msg.me{flex-direction:row-reverse}
.mp-msg .mp-avatar{width:38px;height:38px;border-radius:5px}
.mp-bubble{max-width:68%;padding:9px 12px;border-radius:5px;background:#fff;font-size:15px;line-height:1.45;word-break:break-word}
.mp-msg.me .mp-bubble{background:#95EC69}
.mp-inputbar{display:flex;gap:8px;padding:8px 10px;background:#F7F7F7;border-top:1px solid #dcdcdc;align-items:flex-end;flex:0 0 auto}
.mp-input{flex:1;min-height:34px;max-height:96px;padding:6px 10px;border-radius:5px;border:none;outline:none;font-size:15px;background:#fff;color:#111}
.mp-send{background:#07C160;color:#fff;border:none;border-radius:5px;padding:8px 14px;font-size:14px;cursor:pointer}
.mp-plus{width:32px;height:32px;border-radius:50%;border:none;background:#fff;color:#333;font-size:20px;line-height:1;margin-right:2px}
.mp-empty{padding:60px 20px;text-align:center;color:#b2b2b2;font-size:13px}
.mp-moments{min-height:100%;background:#fff}
.mp-post-new{padding:12px;border-bottom:8px solid #EDEDED}
.mp-post-actions{display:flex;justify-content:flex-end;margin-top:6px}
.mp-post{padding:12px;border-bottom:1px solid #f0f0f0}
.mp-post-head{display:flex;gap:10px;align-items:center}
.mp-post-text{margin:8px 0;font-size:15px;line-height:1.5;white-space:pre-wrap}
.mp-post-foot{display:flex;gap:18px;color:#576b95;font-size:13px}
.mp-like.on{color:#e64340}
.mp-comments{margin-top:6px;background:#f7f7f7;border-radius:4px;padding:8px;font-size:13px;line-height:1.6}
.mp-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;padding:2px;background:#fff}
.mp-grid-img{width:100%;aspect-ratio:1/1;object-fit:cover}
.mp-img{max-width:180px;border-radius:4px;display:block}
.mp-file{min-width:140px}
.mp-link{max-width:200px}
.mp-link-title{color:#576b95;word-break:break-all}
.mp-me-head{display:flex;gap:12px;align-items:center;padding:20px 14px;background:#fff;margin-bottom:8px}
.mp-notes,.mp-todos{padding:12px;background:#fff;min-height:100%}
.mp-note{padding:10px 0;border-bottom:1px solid #f0f0f0}
.mp-note-text{font-size:15px;line-height:1.5;white-space:pre-wrap}
.mp-del{color:#e64340;margin-left:10px;cursor:pointer}
.mp-todo{display:flex;align-items:center;gap:10px;padding:12px 0;border-bottom:1px solid #f0f0f0;font-size:15px}
.mp-todo.done .mp-todo-text{color:#b2b2b2;text-decoration:line-through}
.mp-check{font-size:20px;color:#07C160;cursor:pointer}
.mp-todo-text{flex:1}
`;
const styleEl = document.createElement('style');
styleEl.id = 'mp-style';
styleEl.textContent = CSS;
document.head.appendChild(styleEl);
const APP_VERSION = '0.2.4';

const LOG = (...a) => console.log('[mini-phone]', ...a);
const DB_NAME = 'st_mini_phone';
const VERSION = 2;
const STORES = ['messages', 'moments', 'notes', 'todos'];

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('messages')) {
        const os = db.createObjectStore('messages', { keyPath: 'id', autoIncrement: true });
        os.createIndex('contact', 'contact');
      }
      for (const s of ['moments', 'notes', 'todos']) {
        if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function dbAdd(store, obj) {
  const db = await openDB();
  return new Promise((res) => {
    const tx = db.transaction(store, 'readwrite');
    const r = tx.objectStore(store).add(obj);
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  });
}
async function dbPut(store, obj) {
  const db = await openDB();
  return new Promise((res) => {
    const tx = db.transaction(store, 'readwrite');
    const r = tx.objectStore(store).put(obj);
    r.onsuccess = () => res(true);
    r.onerror = () => res(false);
  });
}
async function dbAll(store) {
  const db = await openDB();
  return new Promise((res) => {
    const tx = db.transaction(store, 'readonly');
    const r = tx.objectStore(store).getAll();
    r.onsuccess = () => res(r.result || []);
    r.onerror = () => res([]);
  });
}
async function dbDel(store, id) {
  const db = await openDB();
  return new Promise((res) => {
    const tx = db.transaction(store, 'readwrite');
    const r = tx.objectStore(store).delete(id);
    r.onsuccess = () => res(true);
    r.onerror = () => res(false);
  });
}
async function msgsOf(contact) {
  const all = await dbAll('messages');
  return all.filter((m) => m.contact === contact).sort((a, b) => a.ts - b.ts);
}

/* ---------- utils ---------- */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const now = () => Date.now();
function fmtTime(ts) {
  const d = new Date(ts);
  return d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');
}
function fmtDate(ts) {
  const d = new Date(ts);
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + fmtTime(ts);
}
function avatarUrl(name, avatar) {
  if (avatar) return '/characters/' + encodeURIComponent(avatar);
  return 'img/ai4.png';
}
function linkify(text) {
  const urlRe = /(https?:\/\/[^\s]+)/g;
  return text.replace(urlRe, (u) => '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(u) + '</a>');
}

/* ---------- shell ---------- */
const root = document.createElement('div');
root.id = 'mp-root';
root.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;width:100%;height:100%;z-index:2147483000;display:none;flex-direction:column;background:#EDEDED;font-family:-apple-system,"PingFang SC","Noto Sans SC",sans-serif;color:#111';
document.body.appendChild(root);

let ctx = null;
let chars = [];
let userAvatar = 'img/user-default.png';

function shell(title, bodyHtml, opts = {}) {
  root.style.display = 'flex';
  root.innerHTML = `
    <div class="mp-status" style="flex:0 0 auto"></div>
    <div class="mp-head" style="flex:0 0 auto;background:#EDEDED;height:48px;display:flex;align-items:center;justify-content:center;position:relative">
      ${opts.back ? '<span class="mp-back" id="mp-back">‹</span>' : ''}
      ${esc(title)}
      <span class="mp-more" id="mp-close">✕</span>
    </div>
    <div class="mp-body" id="mp-body" style="flex:1 1 auto;overflow-y:auto;background:#EDEDED">${bodyHtml}</div>
    <div id="mp-foot"></div>`;
  document.getElementById('mp-close').onclick = () => { root.classList.remove('on'); root.style.display = 'none'; };
  const back = document.getElementById('mp-back');
  if (back) back.onclick = opts.back;
  return document.getElementById('mp-body');
}

function tabBar(active) {
  const tabs = [
    ['home', '💬', '微信'],
    ['contacts', '👥', '通讯录'],
    ['discover', '🧭', '发现'],
    ['me', '👤', '我'],
  ];
  return '<div class="mp-tab" style="height:52px;display:flex;border-top:1px solid #dcdcdc;background:#F7F7F7;flex:0 0 auto">' + tabs.map(([id, icon, label]) =>
    `<div class="${active === id ? 'on' : ''}" data-tab="${id}"><i>${icon}</i>${label}</div>`).join('') + '</div>';
}
function bindTabs() {
  root.querySelectorAll('[data-tab]').forEach((el) => {
    el.onclick = () => route(el.dataset.tab);
  });
}
function route(tab) {
  if (tab === 'home') renderHome();
  else if (tab === 'contacts') renderContacts();
  else if (tab === 'discover') renderDiscover();
  else if (tab === 'me') renderMe();
}

/* ---------- 微信 ---------- */
async function renderHome() {
  const all = await dbAll('messages');
  const last = {};
  for (const m of all) if (!last[m.contact] || m.ts > last[m.contact].ts) last[m.contact] = m;
  const body = shell('微信 ' + APP_VERSION, '<div class="mp-list" id="mp-list"></div>');
  const list = document.getElementById('mp-list');
  if (!chars.length) {
    list.innerHTML = '<div class="mp-empty">还没有角色卡</div>';
  } else {
    for (const c of chars) {
      const m = last[c.name];
      const row = document.createElement('div');
      row.className = 'mp-item';
      row.innerHTML = `<img class="mp-avatar" src="${esc(avatarUrl(c.name, c.avatar))}">
        <div class="mp-item-main">
          <div class="mp-item-top"><span class="mp-item-name">${esc(c.name)}</span><span class="mp-item-time">${m ? fmtTime(m.ts) : ''}</span></div>
          <div class="mp-item-msg">${esc(m ? previewOf(m) : '点开开始聊天')}</div>
        </div>`;
      row.onclick = () => openChat(c);
      list.appendChild(row);
    }
  }
  root.insertAdjacentHTML('beforeend', tabBar('home'));
  bindTabs();
}
function previewOf(m) {
  if (m.kind === 'image') return '[图片]';
  if (m.kind === 'file') return '[文件] ' + (m.name || '');
  return m.text || '';
}

/* ---------- 通讯录 ---------- */
function renderContacts() {
  shell('通讯录', '<div class="mp-list" id="mp-list"></div>');
  const list = document.getElementById('mp-list');
  for (const c of chars) {
    const row = document.createElement('div');
    row.className = 'mp-item';
    row.innerHTML = `<img class="mp-avatar" src="${esc(avatarUrl(c.name, c.avatar))}">
      <div class="mp-item-main"><div class="mp-item-top"><span class="mp-item-name">${esc(c.name)}</span></div>
      <div class="mp-item-msg">${esc((c.data && c.data.description || '').slice(0, 40))}</div></div>`;
    row.onclick = () => openChat(c);
    list.appendChild(row);
  }
  root.insertAdjacentHTML('beforeend', tabBar('contacts'));
  bindTabs();
}

/* ---------- 发现 / 朋友圈 ---------- */
function renderDiscover() {
  shell('发现', `<div class="mp-list">
      <div class="mp-item" id="go-moments"><div class="mp-item-main"><div class="mp-item-name">朋友圈</div><div class="mp-item-msg">看看大家最近在做什么</div></div></div>
    </div>`);
  document.getElementById('go-moments').onclick = renderMoments;
  root.insertAdjacentHTML('beforeend', tabBar('discover'));
  bindTabs();
}

async function renderMoments() {
  const posts = (await dbAll('moments')).sort((a, b) => b.ts - a.ts);
  const body = shell('朋友圈', `<div class="mp-moments" id="mp-moments">
      <div class="mp-post-new">
        <textarea id="mp-new-post" class="mp-input" rows="2" placeholder="这一刻的想法..."></textarea>
        <div class="mp-post-actions"><button class="mp-send" id="mp-post-btn">发表</button></div>
      </div>
      <div id="mp-feed"></div>
    </div>`, { back: () => renderDiscover() });
  document.getElementById('mp-post-btn').onclick = async () => {
    const t = document.getElementById('mp-new-post').value.trim();
    if (!t) return;
    await dbAdd('moments', { author: ctx.name1 || '我', mine: true, text: t, images: [], likes: [], comments: [], ts: now() });
    renderMoments();
    maybeGenerateMomentReplies();
  };
  const feed = document.getElementById('mp-feed');
  if (!posts.length) feed.innerHTML = '<div class="mp-empty">还没有动态</div>';
  for (const p of posts) {
    const el = document.createElement('div');
    el.className = 'mp-post';
    el.innerHTML = `<div class="mp-post-head"><img class="mp-avatar" src="${p.mine ? userAvatar : esc(avatarUrl(p.author))}"><div><div class="mp-item-name">${esc(p.author)}</div><div class="mp-item-time">${fmtDate(p.ts)}</div></div></div>
      <div class="mp-post-text">${esc(p.text)}</div>
      <div class="mp-post-foot">
        <span class="mp-like ${(p.likes || []).includes(ctx.name1 || '我') ? 'on' : ''}" data-id="${p.id}">♡ ${(p.likes || []).length}</span>
        <span class="mp-comment-btn" data-id="${p.id}">💬 ${(p.comments || []).length}</span>
      </div>
      <div class="mp-comments">${(p.comments || []).map((c) => '<div><b>' + esc(c.by) + '</b>：' + esc(c.text) + '</div>').join('')}</div>`;
    el.querySelector('.mp-like').onclick = async () => {
      const me = ctx.name1 || '我';
      p.likes = p.likes || [];
      const i = p.likes.indexOf(me);
      if (i >= 0) p.likes.splice(i, 1); else p.likes.push(me);
      await dbPut('moments', p);
      renderMoments();
    };
    el.querySelector('.mp-comment-btn').onclick = async () => {
      const text = prompt('评论：');
      if (!text) return;
      p.comments = p.comments || [];
      p.comments.push({ by: ctx.name1 || '我', text, ts: now() });
      await dbPut('moments', p);
      renderMoments();
      maybeGenerateMomentReplies();
    };
    feed.appendChild(el);
  }
}

/* 打开朋友圈时，让角色补评论（低频，一次最多一条） */
async function maybeGenerateMomentReplies() {
  try {
    const posts = await dbAll('moments');
    const mine = posts.filter((p) => p.mine && !(p.comments || []).some((c) => c.by !== (ctx.name1 || '我')));
    if (!mine.length) return;
    const target = mine[0];
    const c = chars[0];
    if (!c) return;
    const prompt = [(c.data && c.data.description) || '', '【场景】你在刷朋友圈，看到' + (ctx.name1 || '她') + '发了一条：' + target.text, '写一句评论，20字以内，口语，只输出评论内容。'].filter(Boolean).join('\n');
    const g = ctx.generateQuietPrompt || window.generateQuietPrompt;
    if (!g) return;
    const text = (await g(prompt, false) || '').trim().slice(0, 60);
    if (!text) return;
    target.comments = target.comments || [];
    target.comments.push({ by: c.name, text, ts: now() });
    target.likes = target.likes || [];
    if (!target.likes.includes(c.name)) target.likes.push(c.name);
    await dbPut('moments', target);
  } catch (e) { LOG('moment gen fail', e); }
}

/* ---------- 我 ---------- */
async function renderMe() {
  shell('我', `<div class="mp-me">
      <div class="mp-me-head"><img class="mp-avatar" style="width:64px;height:64px" src="${userAvatar}"><div><div class="mp-item-name">${esc(ctx.name1 || '我')}</div><div class="mp-item-msg">微信号：st_user</div></div></div>
      <div class="mp-list">
        <div class="mp-item" id="go-album"><div class="mp-item-main"><div class="mp-item-name">相册</div></div></div>
        <div class="mp-item" id="go-notes"><div class="mp-item-main"><div class="mp-item-name">备忘录</div></div></div>
        <div class="mp-item" id="go-todos"><div class="mp-item-main"><div class="mp-item-name">待办清单</div></div></div>
        <div class="mp-item" id="go-settings"><div class="mp-item-main"><div class="mp-item-name">设置</div></div></div>
      </div>
    </div>`);
  document.getElementById('go-album').onclick = renderAlbum;
  document.getElementById('go-notes').onclick = renderNotes;
  document.getElementById('go-todos').onclick = renderTodos;
  document.getElementById('go-settings').onclick = renderSettings;
  root.insertAdjacentHTML('beforeend', tabBar('me'));
  bindTabs();
}

/* ---------- 相册 ---------- */
async function renderAlbum() {
  const all = await dbAll('messages');
  const imgs = all.filter((m) => m.kind === 'image' && m.dataUrl).sort((a, b) => b.ts - a.ts);
  const body = shell('相册', imgs.length ? '<div class="mp-grid" id="mp-grid"></div>' : '<div class="mp-empty">还没有图片</div>', { back: renderMe });
  const grid = document.getElementById('mp-grid');
  if (grid) for (const im of imgs) {
    const d = document.createElement('img');
    d.src = im.dataUrl;
    d.className = 'mp-grid-img';
    d.onclick = () => window.open(im.dataUrl, '_blank');
    grid.appendChild(d);
  }
}

/* ---------- 备忘录 ---------- */
async function renderNotes() {
  const notes = (await dbAll('notes')).sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.ts - a.ts);
  shell('备忘录', `<div class="mp-notes">
      <textarea id="mp-note-input" class="mp-input" rows="3" placeholder="写点什么..."></textarea>
      <div class="mp-post-actions"><button class="mp-send" id="mp-note-add">保存</button></div>
      <div id="mp-note-list">${notes.map((n) => `<div class="mp-note" data-id="${n.id}"><div class="mp-note-text">${esc(n.text)}</div><div class="mp-item-time">${fmtDate(n.ts)} <span class="mp-del" data-del="${n.id}">删除</span></div></div>`).join('')}</div>
    </div>`, { back: renderMe });
  document.getElementById('mp-note-add').onclick = async () => {
    const t = document.getElementById('mp-note-input').value.trim();
    if (!t) return;
    await dbAdd('notes', { text: t, ts: now(), pinned: false });
    renderNotes();
  };
  root.querySelectorAll('[data-del]').forEach((el) => {
    el.onclick = async (e) => { e.stopPropagation(); await dbDel('notes', Number(el.dataset.del)); renderNotes(); };
  });
}

/* ---------- 待办 ---------- */
async function renderTodos() {
  const todos = (await dbAll('todos')).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0) || b.ts - a.ts);
  shell('待办清单', `<div class="mp-todos">
      <div class="mp-inputbar" style="border:none;background:transparent"><input class="mp-input" id="mp-todo-input" placeholder="添加任务"><button class="mp-send" id="mp-todo-add">添加</button></div>
      <div id="mp-todo-list">${todos.map((t) => `<div class="mp-todo ${t.done ? 'done' : ''}" data-id="${t.id}"><span class="mp-check">${t.done ? '☑' : '☐'}</span><span class="mp-todo-text">${esc(t.text)}</span><span class="mp-del" data-tdel="${t.id}">✕</span></div>`).join('')}</div>
    </div>`, { back: renderMe });
  document.getElementById('mp-todo-add').onclick = async () => {
    const t = document.getElementById('mp-todo-input').value.trim();
    if (!t) return;
    await dbAdd('todos', { text: t, done: false, ts: now() });
    renderTodos();
  };
  root.querySelectorAll('.mp-todo').forEach((el) => {
    el.querySelector('.mp-check').onclick = async () => {
      const id = Number(el.dataset.id);
      const all = await dbAll('todos');
      const t = all.find((x) => x.id === id);
      if (!t) return;
      t.done = !t.done;
      await dbPut('todos', t);
      renderTodos();
    };
  });
  root.querySelectorAll('[data-tdel]').forEach((el) => {
    el.onclick = async (e) => { e.stopPropagation(); await dbDel('todos', Number(el.dataset.tdel)); renderTodos(); };
  });
}

/* ---------- 设置 ---------- */
function renderSettings() {
  shell('设置', `<div class="mp-list">
      <div class="mp-item"><div class="mp-item-main"><div class="mp-item-name">数据备份</div><div class="mp-item-msg">导出聊天、朋友圈、备忘录、待办</div></div><button class="mp-send" id="mp-export">导出</button></div>
      <div class="mp-item"><div class="mp-item-main"><div class="mp-item-name">清空数据</div><div class="mp-item-msg">删除全部本地数据，不可恢复</div></div><button class="mp-send" style="background:#e64340" id="mp-clear">清空</button></div>
      <div class="mp-item"><div class="mp-item-main"><div class="mp-item-name">版本</div><div class="mp-item-msg">Mini Phone 0.2.0</div></div></div>
    </div>`, { back: renderMe });
  document.getElementById('mp-export').onclick = async () => {
    const data = { messages: await dbAll('messages'), moments: await dbAll('moments'), notes: await dbAll('notes'), todos: await dbAll('todos') };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mini-phone-backup.json';
    a.click();
  };
  document.getElementById('mp-clear').onclick = async () => {
    if (!confirm('确定清空全部数据？')) return;
    for (const s of ['messages', 'moments', 'notes', 'todos']) {
      const all = await dbAll(s);
      for (const it of all) await dbDel(s, it.id);
    }
    alert('已清空');
  };
}

/* ---------- 聊天 ---------- */
let current = null;
async function openChat(c) {
  current = c;
  const msgs = await msgsOf(c.name);
  shell(c.name, '<div class="mp-chat" id="mp-chat"></div>', { back: renderHome });
  const foot = document.getElementById('mp-foot');
  foot.innerHTML = `<div class="mp-inputbar">
      <button class="mp-plus" id="mp-plus">＋</button>
      <textarea class="mp-input" id="mp-input" rows="1" placeholder="发送消息"></textarea>
      <button class="mp-send" id="mp-send">发送</button>
    </div>`;
  paintChat(msgs);
  const input = document.getElementById('mp-input');
  const send = async () => {
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    const kind = /^https?:\/\//.test(text) ? 'link' : 'text';
    await dbAdd('messages', { contact: c.name, role: 'user', kind, text, ts: now() });
    paintChat(await msgsOf(c.name));
    await reply(c, text);
  };
  document.getElementById('mp-send').onclick = send;
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  document.getElementById('mp-plus').onclick = () => pickFile(c);
}

function pickFile(c) {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*,.pdf,.txt,.zip,.doc,.docx';
  inp.onchange = async () => {
    const f = inp.files[0];
    if (!f) return;
    if (f.type.startsWith('image/')) {
      const dataUrl = await compress(f, 900);
      await dbAdd('messages', { contact: c.name, role: 'user', kind: 'image', dataUrl, text: '[图片]', ts: now() });
    } else {
      await dbAdd('messages', { contact: c.name, role: 'user', kind: 'file', name: f.name, size: f.size, text: '[文件] ' + f.name, ts: now() });
    }
    paintChat(await msgsOf(c.name));
  };
  inp.click();
}
function compress(file, max) {
  return new Promise((res) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * scale);
      cv.height = Math.round(img.height * scale);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      res(cv.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => res('');
    img.src = url;
  });
}

function paintChat(msgs) {
  const box = document.getElementById('mp-chat');
  if (!box) return;
  box.innerHTML = '';
  for (const m of msgs) {
    const mine = m.role === 'user';
    const el = document.createElement('div');
    el.className = 'mp-msg' + (mine ? ' me' : '');
    let inner = '';
    if (m.kind === 'image' && m.dataUrl) inner = '<img class="mp-img" src="' + m.dataUrl + '">';
    else if (m.kind === 'file') inner = '<div class="mp-file">📎 ' + esc(m.name || '文件') + '<div class="mp-item-time">' + Math.round((m.size || 0) / 1024) + ' KB</div></div>';
    else if (m.kind === 'link') inner = '<div class="mp-link"><div class="mp-link-title">' + esc(m.text) + '</div><div class="mp-item-time">网页链接</div></div>';
    else inner = linkify(esc(m.text));
    el.innerHTML = `<img class="mp-avatar" src="${mine ? userAvatar : esc(avatarUrl(current.name, current.avatar))}"><div class="mp-bubble">${inner}</div>`;
    box.appendChild(el);
  }
  const body = box.parentElement;
  body.scrollTop = body.scrollHeight;
}

async function reply(c, userText) {
  const card = c.data || {};
  const msgs = await msgsOf(c.name);
  const history = msgs.slice(-12).map((m) => (m.role === 'user' ? '她：' : '你：') + (m.text || '')).join('\n');
  const prompt = [
    card.description || '',
    card.personality ? '性格：' + card.personality : '',
    '【场景】你在微信上和' + (ctx.name1 || '她') + '聊天。回复要像微信消息，短句，口语，1~3行。',
    '【最近聊天】',
    history,
    '只输出你要发的内容，不要加名字前缀。',
  ].filter(Boolean).join('\n');
  let text = '';
  try {
    const g = ctx.generateQuietPrompt || window.generateQuietPrompt;
    if (g) text = await g(prompt, false);
  } catch (e) { LOG('gen fail', e); }
  if (!text) text = '（在忙，稍后回你）';
  text = String(text).trim().slice(0, 500);
  await dbAdd('messages', { contact: c.name, role: 'char', kind: 'text', text, ts: now() });
  if (current && current.name === c.name) paintChat(await msgsOf(c.name));
}

/* ---------- 启动 ---------- */
function mount() {
  ctx = getContext();
  chars = (ctx.characters || []).map((c) => ({ name: c.name, avatar: c.avatar, data: c }));
  userAvatar = '/User Avatars/' + encodeURIComponent(ctx.user_avatar || 'user-default.png');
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
  if (!document.getElementById('mp-fab')) {
    const fab = document.createElement('div');
    fab.id = 'mp-fab';
    fab.textContent = '微信';
    fab.style.cssText = 'position:fixed;right:12px;bottom:86px;z-index:9998;background:#07C160;color:#fff;border-radius:50%;width:52px;height:52px;display:flex;align-items:center;justify-content:center;font-size:13px;box-shadow:0 4px 12px #0003;cursor:pointer';
    fab.onclick = openPhone;
    document.body.appendChild(fab);
  }
}
function openPhone() {
  root.classList.add('on');
  root.style.display = 'flex';
  ctx = getContext();
  chars = (ctx.characters || []).map((c) => ({ name: c.name, avatar: c.avatar, data: c }));
  renderHome();
}


/* ---------- 手机模块空气泡清洗器 ---------- */
function cleanPhoneMessages() {
  try {
    const phone = extension_settings && extension_settings.acsusPawsPuffs && extension_settings.acsusPawsPuffs.phone;
    if (!phone || !phone.chats) return;
    let removed = 0;
    for (const key of Object.keys(phone.chats)) {
      const arr = phone.chats[key];
      if (!Array.isArray(arr)) continue;
      const filtered = arr.filter((m) => String((m && m.content) || '').trim() !== '[消息]');
      if (filtered.length !== arr.length) {
        removed += arr.length - filtered.length;
        phone.chats[key] = filtered;
      }
    }
    if (removed > 0) {
      saveSettingsDebounced();
      console.log('[mini-phone cleaner] removed', removed, 'empty [消息] bubbles');
    }
  } catch (e) { /* ignore */ }
}
setInterval(cleanPhoneMessages, 5000);
setTimeout(cleanPhoneMessages, 1500);

jQuery(() => { mount(); cleanPhoneMessages(); LOG('mounted'); });