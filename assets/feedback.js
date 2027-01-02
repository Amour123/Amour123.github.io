/* 建议反馈悬浮按钮 + 弹窗表单（formsubmit.co 直投） */
(function () {
  'use strict';

  var EMAIL = '754113220@qq.com';
  var ACCESS_KEY = '6982d134-6419-4f90-a88a-8b8a540a4dc6';
  var AJAX_URL = 'https://api.web3forms.com/submit';
  var FORM_URL = AJAX_URL;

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

  function injectCss() {
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = root + 'assets/feedback.css?v=1';
    document.head.appendChild(link);
  }

  var mask, form, typeSel, pageInput, msg, emailInput, honey, count, submitBtn, alertBox, actions;

  function pageLabel() {
    var t = document.title || '工具站';
    var f = location.pathname.split('/').pop();
    return t + ' (' + f + ')';
  }

  function buildData() {
    var kind = typeSel.value;
    return {
      access_key: ACCESS_KEY,
      subject: '[AHX工具站反馈] ' + kind + ' · ' + (document.title || '工具站'),
      from_name: 'AHX 工具站反馈',
      _gotcha: honey.value,
      botcheck: honey.value,
      type: kind,
      page: pageLabel(),
      email: emailInput.value.trim(),
      message: msg.value.trim()
    };
  }

  function showAlert(kind, text, withActions) {
    alertBox.className = 'fb-alert show ' + kind;
    alertBox.textContent = text;
    actions.innerHTML = '';
    if (withActions) {
      var btn1 = el('button', '', '改用网页表单提交');
      btn1.type = 'button';
      btn1.addEventListener('click', nativeSubmit);
      var btn2 = el('button', '', '复制反馈内容');
      btn2.type = 'button';
      btn2.addEventListener('click', copyContent);
      actions.appendChild(btn1);
      actions.appendChild(btn2);
      alertBox.appendChild(actions);
    }
  }

  function clearAlert() {
    alertBox.className = 'fb-alert';
    alertBox.textContent = '';
    actions.innerHTML = '';
  }

  function setBusy(busy) {
    submitBtn.disabled = busy;
    submitBtn.textContent = busy ? '发送中…' : '发送反馈';
  }

  function nativeSubmit() {
    var data = buildData();
    var f = document.createElement('form');
    f.method = 'POST';
    f.action = FORM_URL;
    f.target = '_blank';
    Object.keys(data).forEach(function (k) {
      var inp = document.createElement('input');
      inp.type = 'hidden';
      inp.name = k;
      inp.value = data[k];
      f.appendChild(inp);
    });
    var redir = document.createElement('input');
    redir.type = 'hidden';
    redir.name = 'redirect';
    redir.value = 'https://web3forms.com/success';
    f.appendChild(redir);
    document.body.appendChild(f);
    f.submit();
    setTimeout(function () { f.remove(); }, 1000);
    showAlert('success', '已在新标签页提交表单，反馈将送达管理员邮箱。', false);
  }

  function copyContent() {
    var data = buildData();
    var text = '【AHX 工具站反馈】\n类型：' + data.type + '\n页面：' + data.page +
      '\n联系邮箱：' + (data.email || '未填写') + '\n\n' + data.message;
    function done() { showAlert('success', '反馈内容已复制，可直接发送到 ' + EMAIL, false); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallback(); });
    } else fallback();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); }
      catch (e) { showAlert('error', '复制失败，请手动选中反馈内容复制到 ' + EMAIL, false); }
      ta.remove();
    }
  }

  function submit(e) {
    e.preventDefault();
    var text = msg.value.trim();
    if (text.length < 5) {
      showAlert('error', '反馈内容太短，请至少写 5 个字。', false);
      msg.focus();
      return;
    }
    if (emailInput.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim())) {
      showAlert('error', '联系邮箱格式不对，或留空。', false);
      emailInput.focus();
      return;
    }
    clearAlert();
    setBusy(true);

    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 18000);
    fetch(AJAX_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(buildData()),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.text().then(function (body) {
        var ok = false;
        try { var j = JSON.parse(body); ok = r.ok && (j.success === true || j.success === 'true'); }
        catch (err) { ok = r.ok; }
        if (!ok) throw new Error('HTTP ' + r.status + ' ' + body.slice(0, 120));
      });
    }).then(function () {
      setBusy(false);
      showAlert('success', '发送成功，感谢反馈！', false);
      msg.value = '';
      updateCount();
    }).catch(function () {
      setBusy(false);
      showAlert('error', '直连发送失败（可能是网络或邮件服务暂不可用）。可选下方方式兜底，不会丢失已填写内容：', true);
    }).finally(function () { clearTimeout(timer); });
  }

  function updateCount() {
    count.textContent = msg.value.trim().length + ' 字';
  }

  function open() {
    if (!mask) return;
    var qo = document.querySelector('.qo-mask');
    if (qo) qo.hidden = true;
    mask.hidden = false;
    document.body.style.overflow = 'hidden';
    clearAlert();
    pageInput.value = pageLabel();
    setTimeout(function () { msg.focus(); }, 30);
  }

  function close() {
    if (!mask) return;
    mask.hidden = true;
    document.body.style.overflow = '';
  }

  function init() {
    injectCss();

    var trigger = el('button', 'fb-trigger');
    trigger.type = 'button';
    trigger.setAttribute('aria-label', '建议与反馈');
    trigger.title = '建议与反馈';
    trigger.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z"/></svg><span>建议反馈</span><i class="fb-dot" aria-hidden="true"></i>';
    trigger.addEventListener('click', open);
    document.body.appendChild(trigger);

    mask = el('div', 'fb-mask');
    mask.hidden = true;
    var dialog = el('div', 'fb-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', '建议与反馈');

    var head = el('div', 'fb-head');
    var icon = el('div', 'fb-head-icon');
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z"/></svg>';
    var h = el('div');
    h.appendChild(el('h2', '', '建议与反馈'));
    h.appendChild(el('p', '', '工具问题、功能建议或想加的新工具，直接发到管理员邮箱'));
    var closeBtn = el('button', 'fb-close', '×');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '关闭');
    closeBtn.addEventListener('click', close);
    head.appendChild(icon);
    head.appendChild(h);
    head.appendChild(closeBtn);
    dialog.appendChild(head);

    form = el('form', 'fb-form');
    form.noValidate = true;

    var row1 = el('div', 'fb-row');
    var fType = el('div', 'fb-field');
    fType.appendChild(el('label', '', '反馈类型'));
    typeSel = el('select');
    [['功能建议', '功能建议'], ['问题反馈', '问题反馈'], ['新增工具请求', '新增工具请求'], ['其他', '其他']].forEach(function (p) {
      var o = document.createElement('option');
      o.value = p[0]; o.textContent = p[1];
      typeSel.appendChild(o);
    });
    fType.appendChild(typeSel);
    row1.appendChild(fType);

    var fPage = el('div', 'fb-field');
    fPage.appendChild(el('label', '', '关联页面'));
    pageInput = el('input');
    pageInput.type = 'text';
    pageInput.readOnly = true;
    fPage.appendChild(pageInput);
    row1.appendChild(fPage);
    form.appendChild(row1);

    var fMsg = el('div', 'fb-field');
    var meta = el('div', 'fb-meta');
    meta.appendChild(el('label', '', '反馈内容 *'));
    count = el('span', 'fb-count', '0 字');
    meta.appendChild(count);
    msg = el('textarea');
    msg.placeholder = '描述遇到的问题、期望的功能，或想新增的工具...';
    msg.maxLength = 3000;
    msg.addEventListener('input', function () { updateCount(); if (alertBox.classList.contains('error')) clearAlert(); });
    fMsg.appendChild(meta);
    fMsg.appendChild(msg);
    form.appendChild(fMsg);

    var fEmail = el('div', 'fb-field');
    fEmail.appendChild(el('label', '', '联系邮箱（选填，方便回复）'));
    emailInput = el('input');
    emailInput.type = 'email';
    emailInput.placeholder = 'you@example.com';
    emailInput.autocomplete = 'email';
    fEmail.appendChild(emailInput);
    form.appendChild(fEmail);

    honey = el('input', 'fb-honey');
    honey.type = 'text';
    honey.name = '_gotcha';
    honey.tabIndex = -1;
    honey.setAttribute('aria-hidden', 'true');
    honey.autocomplete = 'off';
    form.appendChild(honey);

    alertBox = el('div', 'fb-alert');
    actions = el('div', 'fb-actions');
    form.appendChild(alertBox);

    var foot = el('div', 'fb-foot');
    submitBtn = el('button', 'fb-submit');
    submitBtn.type = 'submit';
    submitBtn.textContent = '发送反馈';
    submitBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg> 发送反馈';
    foot.appendChild(submitBtn);
    form.appendChild(foot);
    form.addEventListener('submit', submit);
    dialog.appendChild(form);

    mask.appendChild(dialog);
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    document.addEventListener('keydown', function (e) {
      if (mask.hidden) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    document.body.appendChild(mask);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
