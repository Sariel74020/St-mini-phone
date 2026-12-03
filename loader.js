// 永远从最新文件加载，避免酒馆/浏览器缓存
const t = Date.now();
import('./app.js?v=' + t).catch((e) => {
  console.error('[mini-phone] load failed', e);
  try {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;left:8px;top:8px;z-index:2147483001;background:#c00;color:#fff;padding:6px 10px;font-size:12px;border-radius:6px';
    el.textContent = 'mini-phone load error: ' + (e && e.message ? e.message : e);
    document.body.appendChild(el);
  } catch (_) {}
});
