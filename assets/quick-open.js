(function () {
  'use strict';

  var root = (function () {
    var parts = location.pathname.split('/').filter(Boolean);
    var depth = Math.max(0, parts.length - 1);
    return depth ? new Array(depth + 1).join('../') : './';
  })();

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function mark(text, tokens) {
    if (!tokens.length) return escapeHtml(text);
    var lower = String(text || '').toLowerCase();
    var ranges = [];
    tokens.forEach(function (t) {
      var from = 0, idx;
      while ((idx = lower.indexOf(t, from)) !== -1) {
        ranges.push([idx, idx + t.length]);
        from = idx + t.length;
      }
    });
    if (!ranges.length) return escapeHtml(text);
    ranges.sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; });
    var merged = [ranges[0]];
    for (var i = 1; i < ranges.length; i++) {
      var p = merged[merged.length - 1], c = ranges[i];
      if (c[0] <= p[1]) p[1] = Math.max(p[1], c[1]);
      else merged.push(c);
    }
    var out = '', pos = 0;
    merged.forEach(function (r) {
      out += escapeHtml(text.slice(pos, r[0])) + '<mark>' + escapeHtml(text.slice(r[0], r[1])) + '</mark>';
      pos = r[1];
    });
    return out + escapeHtml(text.slice(pos));
  }

  /* 顶部阅读进度 + 返回顶部 */
  function initScrollUi() {
    var bar = el('div');
    bar.id = 'scroll-progress';
    bar.appendChild(el('i'));
    document.body.appendChild(bar);

    var top = el('button', 'to-top');
    top.type = 'button';
    top.setAttribute('aria-label', '返回顶部');
    top.title = '返回顶部';
    top.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 14 7-7 7 7M12 7v12"/></svg>';
    top.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    document.body.appendChild(top);

    var ticking = false;
    function sync() {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      var pct = h > 0 ? Math.min(100, Math.max(0, window.scrollY / h * 100)) : 0;
      bar.firstChild.style.width = pct + '%';
      top.classList.toggle('show', window.scrollY > 420);
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(sync);
    }, { passive: true });
    window.addEventListener('resize', sync);
    sync();
  }

  var mask = null, input = null, list = null, counter = null;
  var entries = [];
  var filtered = [];
  var active = 0;

  function buildEntries(tree) {
    var out = [];
    (tree.groups || []).slice().sort(function (a, b) { return (a.order || 99) - (b.order || 99); }).forEach(function (g, i) {
      var accent = 'var(--viz-series-' + ((i % 9) + 1) + ')';
      (g.items || []).forEach(function (it) {
        if ((it.status || 'ready') !== 'ready') return;
        out.push({
          id: it.id, name: it.name, desc: it.desc || '',
          tags: (it.tags || []).join(' '), group: g.name,
          path: root + it.path, accent: accent,
          hay: [it.name, it.desc || '', g.name, (it.tags || []).join(' ')].join(' ').toLowerCase()
        });
      });
    });
    return out;
  }

  function getTree() {
    if (window.__AHX_TREE__) return Promise.resolve(window.__AHX_TREE__);
    return fetch(root + 'tree.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      window.__AHX_TREE__ = data;
      return data;
    });
  }

  function score(e, tokens, lowerQ) {
    var s = 0;
    var name = e.name.toLowerCase();
    if (name === lowerQ) s += 100;
    else if (name.indexOf(lowerQ) === 0) s += 60;
    else if (name.indexOf(lowerQ) !== -1) s += 40;
    tokens.forEach(function (t) {
      if (name.indexOf(t) !== -1) s += 20;
      if (e.tags.toLowerCase().indexOf(t) !== -1) s += 8;
      if (e.desc.toLowerCase().indexOf(t) !== -1) s += 4;
      if (e.group.toLowerCase().indexOf(t) !== -1) s += 3;
    });
    return s;
  }

  function draw() {
    list.innerHTML = '';
    var tokens = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var lowerQ = input.value.trim().toLowerCase();
    filtered = entries.filter(function (e) {
      return tokens.every(function (t) { return e.hay.indexOf(t) !== -1; });
    }).map(function (e) { return { e: e, s: score(e, tokens, lowerQ) }; })
      .sort(function (a, b) { return b.s - a.s || a.e.name.localeCompare(b.e.name, 'zh'); })
      .slice(0, 40).map(function (x) { return x.e; });

    if (!filtered.length) {
      list.appendChild(el('div', 'qo-empty', '没有匹配的工具，换个关键词试试'));
      counter.textContent = '0 项';
      return;
    }
    counter.textContent = filtered.length + (filtered.length === entries.length ? ' 项' : ' / ' + entries.length + ' 项');
    active = Math.min(active, filtered.length - 1);
    filtered.forEach(function (e, idx) {
      var row = el('div', 'qo-item' + (idx === active ? ' active' : ''));
      row.style.setProperty('--qo-accent', e.accent);
      row.dataset.idx = String(idx);
      var main = el('div', 'qo-item-main');
      var name = el('div', 'qo-item-name');
      name.innerHTML = mark(e.name, tokens);
      var desc = el('div', 'qo-item-desc');
      desc.innerHTML = mark(e.desc, tokens);
      main.appendChild(name);
      main.appendChild(desc);
      row.appendChild(el('span', 'qo-item-dot'));
      row.appendChild(main);
      row.appendChild(el('span', 'qo-item-group', e.group));
      row.addEventListener('mouseenter', function () { setActive(idx); });
      row.addEventListener('click', function () { location.href = e.path; });
      list.appendChild(row);
    });
  }

  function setActive(idx) {
    active = idx;
    var rows = list.querySelectorAll('.qo-item');
    for (var i = 0; i < rows.length; i++) rows[i].classList.toggle('active', i === active);
    var cur = rows[active];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest' });
  }

  function open() {
    if (!mask) return;
    mask.hidden = false;
    document.body.style.overflow = 'hidden';
    input.value = '';
    active = 0;
    draw();
    setTimeout(function () { input.focus(); }, 10);
  }

  function close() {
    if (!mask) return;
    mask.hidden = true;
    document.body.style.overflow = '';
  }

  function initPalette() {
    mask = el('div', 'qo-mask');
    mask.hidden = true;
    var dialog = el('div', 'qo-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-label', '快速跳转');
    var inputWrap = el('div', 'qo-input-wrap');
    inputWrap.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.7" cy="10.7" r="6.7"/><path d="m15.7 15.7 4.6 4.6"/></svg>';
    input = el('input');
    input.type = 'search';
    input.placeholder = '输入工具名、分类或标签快速跳转...';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', '搜索工具');
    input.addEventListener('input', function () { active = 0; draw(); });
    inputWrap.appendChild(input);
    dialog.appendChild(inputWrap);

    list = el('div', 'qo-list');
    dialog.appendChild(list);

    var foot = el('div', 'qo-foot');
    var left = el('span');
    left.innerHTML = '<kbd class="qo-kbd">↑</kbd><kbd class="qo-kbd">↓</kbd> 选择 &nbsp; <kbd class="qo-kbd">Enter</kbd> 打开 &nbsp; <kbd class="qo-kbd">Esc</kbd> 关闭';
    counter = el('span', '', '');
    foot.appendChild(left);
    foot.appendChild(counter);
    dialog.appendChild(foot);
    mask.appendChild(dialog);
    document.body.appendChild(mask);

    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    document.addEventListener('keydown', function (e) {
      var isOpen = !mask.hidden;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) close(); else open();
        return;
      }
      if (!isOpen) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); if (filtered.length) setActive((active + 1) % filtered.length); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (filtered.length) setActive((active - 1 + filtered.length) % filtered.length); }
      else if (e.key === 'Enter') { e.preventDefault(); if (filtered[active]) location.href = filtered[active].path; }
    });

    var headerBtn = document.getElementById('quick-open-btn');
    if (headerBtn) headerBtn.addEventListener('click', open);

    if (!document.body.classList.contains('catalog-page')) {
      var trigger = el('button', 'qo-trigger');
      trigger.type = 'button';
      trigger.setAttribute('aria-label', '打开快速跳转面板');
      trigger.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m13 2-9 12h7l-1 8 9-12h-7z"/></svg> 快速跳转 <kbd>Ctrl K</kbd>';
      trigger.addEventListener('click', open);
      document.body.appendChild(trigger);
    }

    getTree().then(function (tree) {
      entries = buildEntries(tree);
      if (!mask.hidden) draw();
    }).catch(function () {});
  }

  function init() {
    initScrollUi();
    initPalette();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
