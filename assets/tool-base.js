(function () {
  'use strict';
  var THEME_KEY = 'site-theme';

  function applyTheme() {
    var t = localStorage.getItem(THEME_KEY);
    if (!t && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) t = 'dark';
    if (t) document.documentElement.setAttribute('data-theme', t);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function tag(text, extra) {
    var s = el('span', 'tag', text);
    if (extra) s.style.cssText += extra;
    return s;
  }

  function box(opt) {
    opt = opt || {};
    var b = document.createElement(opt.tag || 'textarea');
    b.readOnly = !!opt.readOnly;
    if (opt.spellcheck === false) b.spellcheck = false;
    if (opt.placeholder) b.placeholder = opt.placeholder;
    b.style.cssText = 'width:100%;min-height:' + (opt.height || 110) + 'px;padding:9px 11px;background:var(--bg);border:1px solid var(--border);border-radius:8px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13px;resize:vertical;';
    return b;
  }

  function field(label, control, hint) {
    var d = el('div', 'field');
    if (label) {
      var l = el('label', '', label);
      d.appendChild(l);
      if (hint) l.textContent += ' ' + hint;
    }
    d.appendChild(control);
    return d;
  }

  function copy(text, btn, label) {
    if (!text) return;
    var done = function () {
      if (btn) {
        var old = btn.textContent;
        btn.textContent = '已复制';
        setTimeout(function () { btn.textContent = old; }, 1200);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallback(text, done); });
    } else fallback(text, done);
  }

  function fallback(text, done) {
    var t = document.createElement('textarea');
    t.value = text;
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    try { document.execCommand('copy'); done(); } catch (e) {}
    document.body.removeChild(t);
  }

  function status(id, msg, isError) {
    var n = typeof id === 'string' ? document.getElementById(id) : id;
    if (!n) return;
    n.textContent = msg;
    n.style.color = isError ? 'var(--wip-text)' : '';
  }

  function btn(text, ghost) {
    var b = el('button', 'btn' + (ghost ? ' ghost' : ''), text);
    b.type = 'button';
    return b;
  }

  function stats(container, pairs) {
    container.innerHTML = '';
    pairs.forEach(function (p) { container.appendChild(tag(p)); });
  }

  function download(filename, blob) {
    var url = URL.createObjectURL(blob);
    var a = el('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function loadOne(url, type, timeout) {
    return new Promise(function (resolve, reject) {
      var node, done = false;
      var timer = setTimeout(function () { finish(false, 'timeout'); }, timeout || 18000);
      function finish(ok, reason) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (ok) resolve();
        else {
          if (node && node.parentNode) node.parentNode.removeChild(node);
          reject(new Error(reason || 'load failed'));
        }
      }
      if (type === 'css') {
        node = document.createElement('link');
        node.rel = 'stylesheet';
        node.href = url;
        node.onload = function () { finish(true); };
        node.onerror = function () { finish(false, 'error'); };
      } else {
        node = document.createElement('script');
        node.src = url;
        node.async = false;
        node.onload = function () { finish(true); };
        node.onerror = function () { finish(false, 'error'); };
      }
      (type === 'css' ? document.head : document.body).appendChild(node);
    });
  }

  function loadUrls(spec, timeout) {
    var urls = spec.css || spec.js || [];
    var type = spec.css ? 'css' : 'js';
    var i = 0;
    return new Promise(function (resolve, reject) {
      function next() {
        if (i >= urls.length) return reject(new Error('all sources failed'));
        loadOne(urls[i++], type, timeout).then(resolve, function () { next(); });
      }
      next();
    });
  }

  function cdnNotice(names) {
    if (document.getElementById('tb-cdn-notice')) return;
    var bar = el('div', 'tb-cdn-notice');
    bar.id = 'tb-cdn-notice';
    bar.style.cssText = 'max-width:900px;margin:16px auto;padding:14px 18px;border:1px solid var(--border);border-left:3px solid var(--wip-text,#e0913a);border-radius:10px;background:var(--surface-alt,var(--surface));font-size:13px;line-height:1.7;';
    var title = el('strong', '', '外部依赖加载失败：' + names.join('、'));
    var desc = el('div', '', '本工具使用固定版本的公共 CDN 资源（jsDelivr / cdnjs）。请检查网络连接后重试；站内的纯本地工具不受影响。');
    desc.style.cssText = 'color:var(--text-sub);margin-top:4px;';
    var retry = btn('重新加载');
    retry.style.marginTop = '10px';
    retry.onclick = function () { location.reload(); };
    bar.appendChild(title);
    bar.appendChild(desc);
    bar.appendChild(retry);
    var host = document.querySelector('.tool-shell') || document.body;
    host.insertBefore(bar, host.firstChild);
  }

  function requireLibs(specs) {
    var failed = [];
    var chain = Promise.resolve();
    specs.forEach(function (spec) {
      chain = chain.then(function () {
        if (spec.check) {
          try { if (spec.check()) return; } catch (e) {}
        }
        return loadUrls(spec).catch(function () { failed.push(spec.name); });
      });
    });
    return chain.then(function () {
      if (failed.length) { cdnNotice(failed); return false; }
      return true;
    });
  }

  applyTheme();
  window.TB = {
    applyTheme: applyTheme, el: el, tag: tag, box: box, field: field,
    copy: copy, status: status, btn: btn, stats: stats, download: download,
    require: requireLibs
  };
})();
