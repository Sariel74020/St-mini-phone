import { getContext } from '../../../extensions.js';

const LOG = (...a) => console.log('[mini-phone]', ...a);

/* ---------- IndexedDB ---------- */
const DB_NAME = 'st_mini_phone';
const STORE = 'messages';
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const os = db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
        os.createIndex('contact', 'contact', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function addMsg(contact, role, text) {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readwrite');
    const req = tx.objectStore(STORE).add({ contact, role, text, ts: Date.now() });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}
async function getMsgs(contact) {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readonly');
    const idx = tx.objectStore(STORE).index('contact');
    const req = idx.getAll(contact);
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => resolve([]);
  });
}
async function allMsgs() {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => resolve([]);
  });
}

/* ---------- 状态 ---------- */
let current = null;       // 当前联系人
let cache = [];           // 当前会话消息
let chars = [];           // 角色列表

const root = document.createElement('div');
root.id = 'mp-root';
document.body.appendChild(root);

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function avatarUrl(c) {
  try { return c.avatar ? ('/characters/' + encodeURIComponent(c.avatar)) : 'img/ai4.png'; } catch { return 'img/ai4.png'; }
}

/* ---------- 主界面 ---------- */
function renderHome() {
  const ctx = getContext();
  chars = (ctx.characters || []).map((c) => ({ name: c.name, avatar: c.avatar, data: c }));
  root.innerHTML = `
    <div class="mp-status"></div>
    <div class="mp-head">微信<span class="mp-more" id="mp-close">✕</span></div>
    <div class="mp-body"><div class="mp-list" id="mp-list"></div></div>
    <div class="mp-tab">
      <div class="on"><i>💬</i>微信</div>
      <div><i>👥</i>通讯录</div>
      <div><i>🧭</i>发现</div>
      <div><i>👤</i>我</div>
    </div>`;
  document.getElementById('mp-close').onclick = () => root.classList.remove('on');
  const list = document.getElementById('mp-list');
  if (!chars.length) {
    list.innerHTML = '<div class="mp-empty">还没有角色，先去酒馆创建一张角色卡</div>';
  } else {
    chars.forEach((c) => {
      const row = document.createElement('div');
      row.className = 'mp-item';
      row.innerHTML = `<img class="mp-avatar" src="${esc(avatarUrl(c))}">
        <div class="mp-item-main">
          <div class="mp-item-top"><span class="mp-item-name">${esc(c.name)}</span><span class="mp-item-time"></span></div>
          <div class="mp-item-msg">点开开始聊天</div>
        </div>`;
      row.onclick = () => openChat(c);
      list.appendChild(row);
    });
    hydratePreviews();
  }
}

async function hydratePreviews() {
  const all = await allMsgs();
  const by = {};
  for (const m of all) {
    if (!by[m.contact] || m.ts > by[m.contact].ts) by[m.contact] = m;
  }
  document.querySelectorAll('.mp-item').forEach((row, i) => {
    const c = chars[i];
    const last = by[c.name];
    if (!last) return;
    const t = row.querySelector('.mp-item-time');
    const d = new Date(last.ts);
    t.textContent = d.getHours().toString().padStart(2, '0') + ':' + d.getMinutes().toString().padStart(2, '0');
    row.querySelector('.mp-item-msg').textContent = last.text;
  });
}

/* ---------- 聊天页 ---------- */
async function openChat(c) {
  current = c;
  cache = await getMsgs(c.name);
  root.innerHTML = `
    <div class="mp-status"></div>
    <div class="mp-head"><span class="mp-back" id="mp-back">‹</span>${esc(c.name)}<span class="mp-more">···</span></div>
    <div class="mp-body"><div class="mp-chat" id="mp-chat"></div></div>
    <div class="mp-inputbar">
      <textarea class="mp-input" id="mp-input" rows="1" placeholder="发送消息"></textarea>
      <button class="mp-send" id="mp-send">发送</button>
    </div>`;
  document.getElementById('mp-back').onclick = () => { current = null; renderHome(); };
  renderChat();
  const input = document.getElementById('mp-input');
  const send = async () => {
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    await addMsg(c.name, 'user', text);
    cache.push({ role: 'user', text, ts: Date.now() });
    renderChat();
    await reply(c);
  };
  document.getElementById('mp-send').onclick = send;
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
  hintKey();
}

function renderChat() {
  const box = document.getElementById('mp-chat');
  if (!box) return;
  box.innerHTML = '';
  for (const m of cache) {
    const mine = m.role === 'user';
    const div = document.createElement('div');
    div.className = 'mp-msg' + (mine ? ' me' : '');
    div.innerHTML = `<img class="mp-avatar" src="${mine ? 'img/user-default.png' : esc(avatarUrl(current))}">
      <div class="mp-bubble">${esc(m.text)}</div>`;
    box.appendChild(div);
  }
  const body = box.parentElement;
  body.scrollTop = body.scrollHeight;
}

function hintKey() { /* 占位 */ }

/* ---------- AI 回复 ---------- */
async function reply(c) {
  const ctx = getContext();
  const card = c.data || {};
  const history = cache.slice(-12).map((m) => (m.role === 'user' ? '她：' : '你：') + m.text).join('\n');
  const prompt = [
    card.description || '',
    card.personality ? '性格：' + card.personality : '',
    '【场景】你在微信上和' + (ctx.name1 || '她') + '聊天，回复要像微信消息，短句，口语，1~3行。',
    '【最近聊天】',
    history,
    '只输出你要发的内容，不要加名字前缀。',
  ].filter(Boolean).join('\n');

  let text = '';
  try {
    const g = ctx.generateQuietPrompt || window.generateQuietPrompt;
    if (g) text = await g(prompt, false);
  } catch (e) { LOG('gen fail', e); }
  if (!text) text = '（他好像在忙，没回）';
  text = String(text).trim().slice(0, 500);
  await addMsg(c.name, 'char', text);
  cache.push({ role: 'char', text, ts: Date.now() });
  if (current && current.name === c.name) renderChat();
}

/* ---------- 入口 ---------- */
function openPhone() {
  root.classList.add('on');
  renderHome();
}
function mountButton() {
  const menu = document.getElementById('extensionsMenu');
  if (menu) {
    const item = document.createElement('div');
    item.className = 'list-group-item flex-container flexGap5 interactable';
    item.tabIndex = 0;
    item.innerHTML = '<i class="fa-solid fa-mobile-screen"></i><span>微信</span>';
    item.onclick = () => { openPhone(); document.body.click(); };
    menu.appendChild(item);
  }
  const fab = document.createElement('div');
  fab.textContent = '微信';
  fab.style.cssText = 'position:fixed;right:12px;bottom:86px;z-index:9998;background:#07C160;color:#fff;border-radius:50%;width:52px;height:52px;display:flex;align-items:center;justify-content:center;font-size:13px;box-shadow:0 4px 12px #0003;cursor:pointer';
  fab.onclick = openPhone;
  document.body.appendChild(fab);
}

jQuery(async () => {
  mountButton();
  LOG('mounted');
});
