/* In-page editor for the portal's admin preview. The portal (parent window) sends
 * postMessage({eeEdit: ...}); this page answers with postMessage({eeEdit: ...}).
 * Only elements with data-edit="name" become editable; live widgets (.eew) and the
 * worked example stay as they are. Equations: click one to change its TeX. */
(function () {
  'use strict';
  var EE = window.EE = window.EE || {};
  var editing = false, range = null;
  function regions() { return [].slice.call(document.querySelectorAll('[data-edit]')); }
  function reply(msg) { try { parent.postMessage(Object.assign({ eeEdit: true }, msg), '*'); } catch (e) { /* no parent */ } }
  function lockAtoms(root) {
    root.querySelectorAll('[data-tex],[data-itex],.eew').forEach(function (x) { x.setAttribute('contenteditable', 'false'); });
  }
  function texOf(el) {
    var a = el.hasAttribute('data-tex') ? 'data-tex' : 'data-itex';
    var t = el.getAttribute(a) || '';
    try { t = decodeURIComponent(t); } catch (e) { /* raw */ }
    return { attr: a, tex: t };
  }
  function renderMath(el) {
    var t = texOf(el);
    EE.tex ? EE.tex(el, t.tex, t.attr === 'data-tex') : (el.textContent = t.tex);
  }
  function texBox(el) {
    var cur = texOf(el);
    var box = document.createElement('div');
    box.className = 'ee-texbox';
    box.innerHTML = '<b>Equation (TeX)</b> <span class="muted" style="font-size:12px">e.g. V_L = \\sqrt3\\,V_p, \\frac{a}{b}, \\angle 30^\\circ</span>' +
      '<textarea spellcheck="false"></textarea><div class="pv"></div>' +
      '<div class="row"><label style="margin-right:auto;font-size:13px"><input type="checkbox" class="disp"> own line (display)</label>' +
      '<button type="button" class="del">Delete</button><button type="button" class="cancel">Cancel</button><button type="button" class="primary ok">OK</button></div>';
    document.body.appendChild(box);
    var ta = box.querySelector('textarea'), pv = box.querySelector('.pv'), disp = box.querySelector('.disp');
    ta.value = cur.tex; disp.checked = cur.attr === 'data-tex';
    function prev() { EE.tex ? EE.tex(pv, ta.value, disp.checked) : (pv.textContent = ta.value); }
    ta.addEventListener('input', prev); disp.addEventListener('change', prev); prev(); ta.focus();
    box.querySelector('.cancel').onclick = function () { box.remove(); };
    box.querySelector('.del').onclick = function () { el.remove(); box.remove(); };
    box.querySelector('.ok').onclick = function () {
      var want = disp.checked ? 'data-tex' : 'data-itex';
      var target = el;
      if (want !== cur.attr) { // swap span <-> div
        target = document.createElement(disp.checked ? 'div' : 'span');
        if (disp.checked) target.className = 'eq';
        el.replaceWith(target);
      }
      target.removeAttribute('data-tex'); target.removeAttribute('data-itex');
      target.setAttribute(want, encodeURIComponent(ta.value));
      target.setAttribute('contenteditable', 'false');
      renderMath(target); box.remove();
    };
  }
  document.addEventListener('click', function (e) {
    if (!editing) return;
    var m = e.target.closest && e.target.closest('[data-tex],[data-itex]');
    if (m && m.closest('[data-edit]')) { e.preventDefault(); texBox(m); }
  }, true);
  document.addEventListener('selectionchange', function () {
    if (!editing) return;
    var s = document.getSelection();
    if (s.rangeCount && s.anchorNode && s.anchorNode.parentElement && s.anchorNode.parentElement.closest('[data-edit]')) range = s.getRangeAt(0).cloneRange();
  });
  function restore() {
    if (!range) return false;
    var host = range.startContainer.parentElement && range.startContainer.parentElement.closest('[data-edit]');
    if (host) host.focus();
    var s = document.getSelection(); s.removeAllRanges(); s.addRange(range);
    return true;
  }
  function insertNode(node) {
    if (!restore()) { var r = regions()[regions().length - 1]; if (r) r.appendChild(node); return; }
    range.collapse(false); range.insertNode(node);
    range.setStartAfter(node); range.collapse(true);
  }
  function clean(node) {
    var c = node.cloneNode(true);
    c.removeAttribute('contenteditable');
    c.querySelectorAll('[contenteditable]').forEach(function (x) { x.removeAttribute('contenteditable'); });
    c.querySelectorAll('[data-tex],[data-itex]').forEach(function (x) { x.innerHTML = ''; });
    c.querySelectorAll('.eew').forEach(function (x) { x.innerHTML = ''; x.className = 'eew'; x.removeAttribute('style'); });
    return c.outerHTML;
  }
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || !d.eeEdit || e.source !== parent) return;
    if (d.cmd === 'start') {
      editing = true;
      document.body.classList.add('ee-editing');
      regions().forEach(function (r) { r.setAttribute('contenteditable', 'true'); lockAtoms(r); });
      reply({ cmd: 'started', regions: regions().map(function (r) { return r.getAttribute('data-edit'); }), widgets: Object.keys(EE.widgets || {}).sort() });
    } else if (d.cmd === 'exec') {
      restore();
      if (d.name === 'formatBlock') document.execCommand('formatBlock', false, '<' + d.value + '>');
      else document.execCommand(d.name, false, d.value || null);
    } else if (d.cmd === 'math') {
      var el = document.createElement(d.display ? 'div' : 'span');
      if (d.display) el.className = 'eq';
      el.setAttribute(d.display ? 'data-tex' : 'data-itex', encodeURIComponent(d.display ? 'x = y' : 'x'));
      el.setAttribute('contenteditable', 'false');
      insertNode(el); renderMath(el); texBox(el);
    } else if (d.cmd === 'widget') {
      var w = document.createElement('div');
      w.className = 'eew'; w.setAttribute('data-w', d.name); w.setAttribute('contenteditable', 'false');
      insertNode(w); if (EE.boot) EE.boot(w.parentNode);
    } else if (d.cmd === 'save') {
      var out = {};
      regions().forEach(function (r) { out[r.getAttribute('data-edit')] = clean(r); });
      reply({ cmd: 'result', regions: out });
    }
  });
  reply({ cmd: 'ready', editable: regions().length > 0 });
})();
