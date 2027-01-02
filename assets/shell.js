(function () {
  'use strict';

  var THEME_KEY = 'site-theme';
  var STAR_KEY = 'site-stars';
  var RECENT_KEY = 'site-recent';

  var GROUP_ICONS = {
    text: '<path d="M4 6h16M4 12h10M4 18h14"/><path d="m16 15 3 3 3-3"/>',
    calc: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    chart: '<path d="M4 20h16"/><path d="M7 16v-5M12 16V7M17 16v-8"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m4 17 5-5 3.5 3.5 2.5-2.5 5 5"/>',
    db: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/><path d="M4 11.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    game: '<path d="M7 8h10a5 5 0 0 1 4.9 5.9l-.7 3.6a2.4 2.4 0 0 1-4.1 1.2L15 16H9l-2.1 2.7a2.4 2.4 0 0 1-4.1-1.2l-.7-3.6A5 5 0 0 1 7 8Z"/><path d="M8 11v4M6 13h4M15.5 12h.01M18 14h.01"/>',
    ui: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>'
  };

  function iconSvg(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + (GROUP_ICONS[name] || GROUP_ICONS.ui) + '</svg>';
  }

  function loadJson(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key));
      return v !== null && v !== undefined ? v : fallback;
    } catch (e) { return fallback; }
  }
  function saveJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  var stars = new Set(loadJson(STAR_KEY, []));
  var recent = loadJson(RECENT_KEY, []);
  if (!Array.isArray(recent)) recent = [];

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    var btn = document.getElementById('theme-toggle');
    if (btn) btn.textContent = theme === 'dark' ? '浅色' : '深色';
  }

  function initTheme() {
    var saved = localStorage.getItem(THEME_KEY);
    var theme = saved || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applyTheme(theme);
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.addEventListener('click', function () {
        var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        localStorage.setItem(THEME_KEY, next);
        applyTheme(next);
      });
    }
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function accentFor(i) {
    return 'var(--viz-series-' + ((i % 9) + 1) + ')';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function highlight(text, tokens) {
    text = String(text || '');
    if (!tokens.length) return escapeHtml(text);
    var lower = text.toLowerCase();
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
      var prev = merged[merged.length - 1], cur = ranges[i];
      if (cur[0] <= prev[1]) prev[1] = Math.max(prev[1], cur[1]);
      else merged.push(cur);
    }
    var out = '', pos = 0;
    merged.forEach(function (r) {
      out += escapeHtml(text.slice(pos, r[0])) + '<mark>' + escapeHtml(text.slice(r[0], r[1])) + '</mark>';
      pos = r[1];
    });
    return out + escapeHtml(text.slice(pos));
  }

  function toast(msg) {
    var n = document.getElementById('site-toast');
    if (!n) {
      n = el('div', 'toast');
      n.id = 'site-toast';
      document.body.appendChild(n);
    }
    n.textContent = msg;
    n.classList.add('show');
    clearTimeout(n._timer);
    n._timer = setTimeout(function () { n.classList.remove('show'); }, 1700);
  }

  function showError(main, message, detail) {
    var box = el('div', 'error-box');
    box.appendChild(el('h2', '', message));
    box.appendChild(el('p', '', detail));
    var cmd = el('code', '', 'python -m http.server 8000');
    box.appendChild(document.createTextNode(' 本地预览：'));
    box.appendChild(cmd);
    box.appendChild(document.createTextNode(' 然后访问 http://localhost:8000'));
    main.innerHTML = '';
    main.appendChild(box);
  }

  function renderNav(groups, visibleCounts, nav) {
    nav.innerHTML = '';
    var shown = 0;
    groups.forEach(function (g, i) {
      if (!visibleCounts[g.id]) return;
      shown++;
      var chip = el('button', 'cat-chip');
      chip.type = 'button';
      chip.dataset.group = g.id;
      chip.style.setProperty('--group-accent', accentFor(i));
      chip.appendChild(document.createTextNode(g.name));
      chip.appendChild(el('small', '', visibleCounts[g.id]));
      chip.addEventListener('click', function () {
        var target = document.getElementById('group-' + g.id);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      nav.appendChild(chip);
    });
    nav.hidden = shown === 0;
  }

  function syncActiveChip(main, nav) {
    var chips = nav.querySelectorAll('.cat-chip');
    if (!chips.length) return;
    var groups = main.querySelectorAll('.group');
    var current = groups.length ? groups[0].id.slice(6) : '';
    for (var i = 0; i < groups.length; i++) {
      if (groups[i].getBoundingClientRect().top <= 160) current = groups[i].id.slice(6);
    }
    for (var j = 0; j < chips.length; j++) {
      chips[j].classList.toggle('active', chips[j].dataset.group === current);
    }
  }

  function renderQuickStrip(strip, itemMap, groupAccent) {
    strip.innerHTML = '';
    var starred = Array.from(stars).map(function (id) { return itemMap[id]; }).filter(Boolean);
    var rec = recent.map(function (id) { return itemMap[id]; }).filter(Boolean).slice(0, 8);
    if (starred.length) {
      var r1 = el('div', 'quick-row');
      r1.appendChild(el('span', 'quick-label', '★ 常用'));
      starred.forEach(function (it) {
        var a = el('a', 'quick-chip star', it.name);
        a.href = it.path;
        a.style.setProperty('--chip-accent', groupAccent[it.groupId] || 'var(--accent)');
        a.title = it.desc || '';
        r1.appendChild(a);
      });
      strip.appendChild(r1);
    }
    if (rec.length) {
      var r2 = el('div', 'quick-row');
      r2.appendChild(el('span', 'quick-label', '↺ 最近'));
      rec.forEach(function (it) {
        var a = el('a', 'quick-chip', it.name);
        a.href = it.path;
        a.style.setProperty('--chip-accent', groupAccent[it.groupId] || 'var(--accent)');
        a.title = it.desc || '';
        r2.appendChild(a);
      });
      strip.appendChild(r2);
    }
    strip.hidden = !strip.childNodes.length;
  }

  function render(tree, state, main, nav, strip, onChange) {
    var groups = (tree.groups || []).slice().sort(function (a, b) {
      return (a.order || 99) - (b.order || 99);
    });
    var itemMap = {};
    var groupAccent = {};
    groups.forEach(function (g, i) {
      groupAccent[g.id] = accentFor(i);
      (g.items || []).forEach(function (it) {
        itemMap[it.id] = {
          id: it.id, name: it.name, desc: it.desc, path: it.path,
          tags: it.tags || [], status: it.status || 'ready', groupId: g.id
        };
      });
    });

    var tokens = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var visibleGroups = 0;
    var visibleCounts = {};

    main.innerHTML = '';
    groups.forEach(function (g, i) {
      var items = (g.items || []).filter(function (it) {
        if (!tokens.length) return true;
        var hay = [it.name, it.desc, g.name, (it.tags || []).join(' ')].join(' ').toLowerCase();
        return tokens.every(function (t) { return hay.indexOf(t) !== -1; });
      });
      if (!items.length) return;
      visibleGroups++;
      visibleCounts[g.id] = items.length;

      var accent = accentFor(i);
      var section = el('section', 'group');
      section.id = 'group-' + g.id;
      section.style.setProperty('--group-accent', accent);

      var head = el('div', 'group-head');
      head.appendChild(el('span', 'group-index', String(i + 1).padStart(2, '0')));
      var icon = el('span', 'group-icon');
      icon.innerHTML = iconSvg(g.icon);
      head.appendChild(icon);
      head.appendChild(el('h2', '', g.name));
      head.appendChild(el('span', 'group-count', items.length + ' 项'));
      section.appendChild(head);

      var grid = el('div', 'card-grid');
      items.forEach(function (it, k) {
        var isReady = (it.status || 'ready') === 'ready';
        var card = el('div', 'card' + (isReady ? '' : ' is-planned'));
        card.style.setProperty('--group-accent', accent);
        card.style.animationDelay = Math.min(k, 12) * 18 + 'ms';

        if (isReady) {
          var hit = el('a', 'card-hit');
          hit.href = it.path;
          hit.setAttribute('aria-label', it.name + '：' + (it.desc || ''));
          hit.addEventListener('click', function () {
            recent = [it.id].concat(recent.filter(function (x) { return x !== it.id; })).slice(0, 8);
            saveJson(RECENT_KEY, recent);
          });
          card.appendChild(hit);
        } else {
          card.setAttribute('aria-disabled', 'true');
        }

        var top = el('div', 'card-top');
        top.appendChild(el('span', 'card-dot'));
        var name = el('span', 'card-name');
        name.innerHTML = highlight(it.name, tokens);
        top.appendChild(name);

        if (isReady) {
          var starBtn = el('button', 'card-star' + (stars.has(it.id) ? ' on' : ''), stars.has(it.id) ? '★' : '☆');
          starBtn.type = 'button';
          starBtn.setAttribute('aria-label', (stars.has(it.id) ? '取消收藏 ' : '收藏 ') + it.name);
          starBtn.title = stars.has(it.id) ? '取消收藏' : '收藏到常用';
          starBtn.addEventListener('click', function () {
            if (stars.has(it.id)) { stars.delete(it.id); toast('已取消收藏'); }
            else { stars.add(it.id); toast('已加入常用'); }
            saveJson(STAR_KEY, Array.from(stars));
            if (onChange) onChange();
          });
          top.appendChild(starBtn);
        }
        top.appendChild(el('span', 'card-arrow', isReady ? '↗' : '·'));
        card.appendChild(top);

        var desc = el('div', 'card-desc');
        desc.innerHTML = highlight(it.desc || '', tokens);
        card.appendChild(desc);

        var foot = el('div', 'card-foot');
        (it.tags || []).forEach(function (t) {
          var tag = el('span', 'tag');
          tag.innerHTML = highlight(t, tokens);
          foot.appendChild(tag);
        });
        if (foot.childNodes.length) card.appendChild(foot);
        grid.appendChild(card);
      });
      section.appendChild(grid);
      main.appendChild(section);
    });

    renderNav(groups, visibleCounts, nav);
    renderQuickStrip(strip, itemMap, groupAccent);

    if (visibleGroups === 0) {
      var empty = el('div', 'empty-state');
      empty.appendChild(el('strong', '', '没有匹配的工具'));
      empty.appendChild(el('span', '', '换个关键词试试，或按 Esc 清空搜索。'));
      main.appendChild(empty);
    }
  }

  function init() {
    initTheme();

    var main = document.getElementById('main');
    var nav = document.getElementById('cat-nav');
    var strip = document.getElementById('quick-strip');
    var search = document.getElementById('search');
    var clearBtn = document.getElementById('search-clear');
    var hint = document.getElementById('search-hint');
    var state = { q: '' };
    var tree = null;

    function update() {
      if (tree) {
        render(tree, state, main, nav, strip, update);
        syncActiveChip(main, nav);
      }
      if (clearBtn && hint) {
        var on = !!search && search.value.length > 0;
        clearBtn.classList.toggle('show', on);
        hint.classList.toggle('hide', on);
      }
    }
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        syncActiveChip(main, nav);
        ticking = false;
      });
    }, { passive: true });

    if (search) {
      search.addEventListener('input', function () {
        state.q = search.value;
        update();
      });
    }
    if (clearBtn && search) {
      clearBtn.addEventListener('click', function () {
        search.value = '';
        state.q = '';
        update();
        search.focus();
      });
    }
    document.addEventListener('keydown', function (e) {
      var typing = /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '');
      if (e.key === '/' && !typing) {
        e.preventDefault();
        if (search) search.focus();
      } else if (e.key === 'Escape' && document.activeElement === search && search.value) {
        search.value = '';
        state.q = '';
        update();
        search.blur();
      }
    });

    fetch('./tree.json', { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        tree = data;
        if (data.site && data.site.title) {
          document.getElementById('brand-title').textContent = data.site.title;
          document.title = data.site.title;
        }
        if (data.site && data.site.subtitle) {
          document.getElementById('brand-sub').textContent = data.site.subtitle;
        }
        window.__AHX_TREE__ = data;
        update();
      })
      .catch(function (err) {
        var isFile = location.protocol === 'file:';
        showError(
          main,
          isFile ? '无法加载 tree.json（file:// 限制）' : 'tree.json 加载失败',
          isFile
            ? '浏览器禁止本地文件直接 fetch JSON。请起一个静态服务，或把站点部署到任意静态托管后访问。错误：' + err.message
            : '请确认 tree.json 与 index.html 在同一目录且 JSON 格式合法。错误：' + err.message
        );
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
