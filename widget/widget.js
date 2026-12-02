/* ИИ-консультант 4-7.ru: окно чата для сайта.
 * Подключение: <script src="https://ai.4-7.ru/widget.js" defer></script>
 * Настройки (необязательно) до подключения: window.FS47 = { api: "...", pageUrl: "..." }
 * Всё внутри Shadow DOM, стили сайта на окно не влияют и наоборот.
 */
(function () {
  "use strict";
  if (window.__fs47Loaded) return;
  window.__fs47Loaded = true;

  var CFG = window.FS47 || {};
  var API = CFG.api || "https://ai.4-7.ru/functions/v1/chat";
  var POLICY = "https://www.4-7.ru/about/confident/";
  var PHONE = "+7 (495) 989-76-77";
  var KEY = "fs47chat";
  var MAX_SAVED = 80;

  /* ---------- состояние ---------- */
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save() {
    try {
      st.msgs = st.msgs.slice(-MAX_SAVED);
      localStorage.setItem(KEY, JSON.stringify(st));
    } catch (e) { /* приватный режим: работаем без сохранения */ }
  }
  function newSid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  var st = load();
  if (!st.sid) st.sid = newSid();
  if (!st.msgs) st.msgs = [];
  var busy = false;

  /* ---------- разметка ---------- */
  var CSS = "\
:host{all:initial}\
*{box-sizing:border-box}\
.w{--acc:#e57405;--acc-d:#c96402;--ink:#222;--mut:#6b6b6b;--line:#e3e3e3;--soft:#f5f5f5;--you:#fff5d9;\
font-family:'Open Sans',Arial,sans-serif;font-size:14px;line-height:1.45;color:var(--ink)}\
.btn{position:fixed;right:20px;bottom:20px;z-index:2147483000;display:flex;align-items:center;gap:10px;\
padding:12px 18px 12px 14px;border:0;border-radius:4px;background:var(--acc);color:#fff;cursor:pointer;\
font:600 14px/1 'Open Sans',Arial,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.18)}\
.btn:hover{background:var(--acc-d)}\
.btn svg{flex:none}\
.btn[hidden]{display:none}\
.p{position:fixed;right:20px;bottom:20px;z-index:2147483001;width:400px;height:min(640px,calc(100vh - 40px));\
display:flex;flex-direction:column;background:#fff;border:1px solid var(--line);border-top:3px solid var(--acc);\
border-radius:4px;box-shadow:0 8px 30px rgba(0,0,0,.16);overflow:hidden}\
.p[hidden]{display:none}\
.hd{display:flex;align-items:flex-start;gap:8px;padding:12px 12px 10px 16px;border-bottom:1px solid var(--line)}\
.tt{flex:1;min-width:0}\
.t1{font-weight:700;font-size:15px}\
.t2{color:var(--mut);font-size:12px;margin-top:2px}\
.ib{flex:none;width:32px;height:32px;display:grid;place-items:center;border:0;background:none;color:var(--mut);\
cursor:pointer;border-radius:4px}\
.ib:hover{background:var(--soft);color:var(--ink)}\
.ls{flex:1;overflow-y:auto;padding:14px 16px 8px;overscroll-behavior:contain}\
.m{margin:0 0 12px;max-width:100%;word-wrap:break-word}\
.m.u{margin-left:48px;padding:9px 12px;background:var(--you);border-radius:4px;white-space:pre-wrap}\
.m.b p{margin:0 0 8px}.m.b p:last-child{margin-bottom:0}\
.m.b ul{margin:4px 0 8px;padding-left:18px}.m.b li{margin:2px 0}\
.m.b a{color:var(--acc-d)}\
.m.e{color:#a33;font-size:13px}\
.pr{margin:0 0 12px;border:1px solid var(--line);border-radius:4px}\
.pi{display:flex;gap:10px;align-items:center;padding:8px 10px;color:inherit;text-decoration:none;border-top:1px solid var(--line)}\
.pi:first-child{border-top:0}\
.pi:hover{background:var(--soft)}\
.pi img{flex:none;width:52px;height:52px;object-fit:cover;border-radius:3px;background:var(--soft)}\
.pn{font-weight:600;font-size:13px;line-height:1.3}\
.pp{font-size:12px;color:var(--mut);margin-top:3px}\
.ok{color:#2f7d32}\
.more{display:block;width:100%;padding:7px;border:0;border-top:1px solid var(--line);background:none;color:var(--acc-d);\
font:600 12px 'Open Sans',Arial,sans-serif;cursor:pointer}\
.cl{margin:0 0 12px;border:1px solid var(--line);border-radius:4px;padding:10px 12px}\
.ct{font-weight:600;font-size:13px;margin-bottom:6px}\
.cr{display:flex;justify-content:space-between;gap:12px;font-size:13px;padding:2px 0}\
.cr span:first-child{color:var(--mut)}\
.cr span:last-child{text-align:right}\
.cs{display:flex;justify-content:space-between;margin-top:6px;padding-top:6px;border-top:1px solid var(--line);font-weight:700}\
.ld{margin:0 0 12px;padding:9px 12px;border-left:3px solid var(--acc);background:var(--soft);font-size:13px}\
.ty{display:flex;align-items:center;gap:8px;color:var(--mut);font-size:13px;margin:0 0 12px}\
.dt{display:inline-flex;gap:3px}.dt i{width:5px;height:5px;border-radius:50%;background:var(--mut);animation:b 1.2s infinite}\
.dt i:nth-child(2){animation-delay:.2s}.dt i:nth-child(3){animation-delay:.4s}\
@keyframes b{0%,60%,100%{opacity:.25}30%{opacity:1}}\
.in{padding:4px 0 8px}\
.in p{margin:0 0 10px}\
.ch{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px}\
.c{padding:6px 10px;border:1px solid var(--line);border-radius:4px;background:#fff;color:var(--ink);cursor:pointer;\
font:13px 'Open Sans',Arial,sans-serif;text-align:left}\
.c:hover{border-color:var(--acc);color:var(--acc-d)}\
.c:disabled{opacity:.45;cursor:default;border-color:var(--line);color:var(--ink)}\
.cn{display:flex;gap:8px;align-items:flex-start;padding:10px 16px;border-top:1px solid var(--line);font-size:12px;color:var(--mut);background:#fffdf6}\
.cn input{margin:2px 0 0;accent-color:var(--acc);width:16px;height:16px;flex:none}\
.cn a{color:var(--acc-d)}\
.cn[hidden]{display:none}\
.f{display:flex;gap:8px;align-items:flex-end;padding:10px 12px 12px;border-top:1px solid var(--line)}\
.f textarea{flex:1;resize:none;min-height:40px;max-height:120px;padding:9px 10px;border:1px solid #cfcfcf;border-radius:4px;\
font:14px/1.4 'Open Sans',Arial,sans-serif;color:var(--ink);background:#fff;outline:none}\
.f textarea:focus{border-color:var(--acc)}\
.f textarea:disabled{background:var(--soft)}\
.sd{flex:none;width:40px;height:40px;display:grid;place-items:center;border:0;border-radius:4px;background:var(--acc);color:#fff;cursor:pointer}\
.sd:disabled{background:#d9d9d9;cursor:default}\
.ft{padding:0 12px 8px;font-size:11px;color:#9a9a9a;text-align:center}\
@media (max-width:560px){\
.p{right:0;bottom:0;left:0;top:0;width:auto;height:100%;border-radius:0;border-left:0;border-right:0;border-bottom:0}\
.btn{right:12px;bottom:12px}\
.f textarea{font-size:16px}}\
";

  var ICON_CHAT = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';
  var ICON_X = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var ICON_NEW = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>';
  var ICON_SEND = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  var STARTERS = [
    "Подобрать камень для садовой дорожки",
    "Сколько гальки нужно на 10 м²?",
    "Как работает доставка?",
    "Где посмотреть камень вживую?"
  ];

  var host = document.createElement("div");
  host.id = "fs47-chat";
  var root = host.attachShadow({ mode: "open" });
  root.innerHTML =
    '<style>' + CSS + '</style>' +
    '<div class="w">' +
    '<button class="btn" type="button" aria-label="Открыть чат">' + ICON_CHAT + '<span>Спросить консультанта</span></button>' +
    '<section class="p" hidden role="dialog" aria-label="Консультант 4-7.ru">' +
    '<div class="hd"><div class="tt"><div class="t1">Консультант «Четыре Седьмых»</div>' +
    '<div class="t2">Подберёт камень, посчитает объём и стоимость, передаст заявку менеджеру</div></div>' +
    '<button class="ib nw" type="button" title="Начать заново" aria-label="Начать заново">' + ICON_NEW + '</button>' +
    '<button class="ib x" type="button" title="Свернуть" aria-label="Свернуть">' + ICON_X + '</button></div>' +
    '<div class="ls" aria-live="polite"></div>' +
    '<label class="cn"><input type="checkbox"><span>Согласен на обработку персональных данных в соответствии с ' +
    '<a href="' + POLICY + '" target="_blank" rel="noopener">политикой конфиденциальности</a></span></label>' +
    '<form class="f"><textarea rows="1" placeholder="Напишите вопрос" maxlength="1500"></textarea>' +
    '<button class="sd" type="submit" aria-label="Отправить">' + ICON_SEND + '</button></form>' +
    '<div class="ft">Отвечает ИИ. Цены и наличие подтвердит менеджер.</div>' +
    '</section></div>';

  function mount() { document.body.appendChild(host); }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);

  var $ = function (s) { return root.querySelector(s); };
  var btn = $(".btn"), panel = $(".p"), list = $(".ls"), form = $(".f"), ta = $("textarea"),
      send = $(".sd"), consentBox = $(".cn"), consent = $(".cn input");

  /* ---------- форматирование ответа ---------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function inline(s) {
    s = esc(s);
    s = s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
    s = s.replace(/(https?:\/\/[^\s<)]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    return s;
  }
  function md(text) {
    var out = [], ul = null;
    String(text || "").split(/\n/).forEach(function (line) {
      var t = line.trim();
      var li = t.match(/^(?:[-•*]|\d+[.)])\s+(.*)$/);
      if (li) {
        if (!ul) { ul = []; }
        ul.push("<li>" + inline(li[1]) + "</li>");
        return;
      }
      if (ul) { out.push("<ul>" + ul.join("") + "</ul>"); ul = null; }
      if (t) out.push("<p>" + inline(t) + "</p>");
    });
    if (ul) out.push("<ul>" + ul.join("") + "</ul>");
    return out.join("");
  }

  /* карточки показываем только для товаров, названных в ответе; если ни один не назван, первые три */
  function pickProducts(items, reply) {
    var norm = function (s) { return String(s || "").toLowerCase().replace(/ё/g, "е"); };
    var r = norm(reply);
    // основа слова: без окончания, чтобы «кору» совпало с «кора», «гальку» с «галька»
    var stem = function (w) { return w.length > 4 ? w.slice(0, w.length - 2) : w.slice(0, Math.max(3, w.length - 1)); };
    var words = function (s) { return norm(s).split(/[^а-яa-z0-9]+/).filter(function (w) { return w.length >= 3 && !/^(из|для|мм|см)$/.test(w); }); };
    var has = function (s) { var ws = words(s); return ws.length > 0 && ws.every(function (w) { return r.indexOf(stem(w)) !== -1; }); };
    var named = items.filter(function (p) {
      var q = norm(p.name).match(/["«“]([^"»”]+)["»”]/);
      return q ? has(q[1]) : has(p.name);
    });
    return named.length ? named : items.slice(0, 3);
  }

  function productsEl(items, reply) {
    var shown = pickProducts(items, reply);
    var box = document.createElement("div");
    box.className = "pr";
    function row(p) {
      var a = document.createElement("a");
      a.className = "pi";
      a.href = p.url; a.target = "_blank"; a.rel = "noopener";
      a.innerHTML = (p.image ? '<img loading="lazy" alt="" src="' + esc(p.image) + '">' : "") +
        '<div><div class="pn">' + esc(p.name) + '</div><div class="pp">' + esc(p.price) +
        (p.in_stock ? ' · <span class="ok">в наличии</span>' : "") + "</div></div>";
      return a;
    }
    shown.forEach(function (p) { box.appendChild(row(p)); });
    var rest = items.filter(function (p) { return shown.indexOf(p) === -1; });
    if (rest.length) {
      var more = document.createElement("button");
      more.type = "button"; more.className = "more";
      more.textContent = "Ещё варианты: " + rest.length;
      more.onclick = function () { rest.forEach(function (p) { box.insertBefore(row(p), more); }); more.remove(); };
      box.appendChild(more);
    }
    return box;
  }

  function calcEl(b) {
    var d = document.createElement("div");
    d.className = "cl";
    d.innerHTML = '<div class="ct">' + esc(b.title || "Расчёт") + "</div>" +
      (b.rows || []).map(function (r) { return '<div class="cr"><span>' + esc(r[0]) + "</span><span>" + esc(r[1]) + "</span></div>"; }).join("") +
      (b.total ? '<div class="cs"><span>Итого</span><span>' + esc(b.total) + "</span></div>" : "");
    return d;
  }

  /* ---------- вывод сообщений ---------- */
  function add(m, scroll) {
    if (m.r === "u") {
      var u = document.createElement("div");
      u.className = "m u"; u.textContent = m.t;
      list.appendChild(u);
    } else if (m.r === "e") {
      var e = document.createElement("div");
      e.className = "m e"; e.textContent = m.t;
      list.appendChild(e);
    } else {
      var b = document.createElement("div");
      b.className = "m b"; b.innerHTML = md(m.t);
      list.appendChild(b);
      (m.blocks || []).forEach(function (bl) {
        if (bl.type === "products" && bl.items && bl.items.length) list.appendChild(productsEl(bl.items, m.t));
        else if (bl.type === "calc") list.appendChild(calcEl(bl));
      });
      if (m.lead) {
        var l = document.createElement("div");
        l.className = "ld";
        l.textContent = "Заявка №" + m.lead + " передана менеджеру.";
        list.appendChild(l);
      }
    }
    if (scroll !== false) list.scrollTop = list.scrollHeight;
  }

  function intro() {
    var d = document.createElement("div");
    d.className = "in";
    d.innerHTML = "<p>Здравствуйте! Я консультант компании «Четыре Седьмых». Помогу подобрать натуральный камень, " +
      "посчитаю, сколько нужно материала и во что это обойдётся, и передам заявку менеджеру.</p>" +
      "<p>Опишите задачу своими словами или выберите вопрос:</p>";
    var ch = document.createElement("div");
    ch.className = "ch";
    STARTERS.forEach(function (s) {
      var c = document.createElement("button");
      c.type = "button"; c.className = "c"; c.textContent = s;
      c.onclick = function () { if (st.consent) ask(s); else consentNudge(); };
      ch.appendChild(c);
    });
    d.appendChild(ch);
    list.appendChild(d);
  }

  function render() {
    list.innerHTML = "";
    intro();
    st.msgs.forEach(function (m) { add(m, false); });
    list.scrollTop = list.scrollHeight;
    syncConsent();
  }

  function syncConsent() {
    consent.checked = !!st.consent;
    consentBox.hidden = !!st.consent && st.msgs.length > 0;
    var off = !st.consent || busy;
    ta.disabled = !st.consent;
    ta.placeholder = st.consent ? "Напишите вопрос" : "Отметьте согласие ниже";
    send.disabled = off;
    root.querySelectorAll(".c").forEach(function (c) { c.disabled = !st.consent || busy; });
  }
  function consentNudge() {
    consentBox.style.background = "#fff0d6";
    setTimeout(function () { consentBox.style.background = ""; }, 900);
  }

  var typing = null;
  function showTyping(on) {
    if (on) {
      typing = document.createElement("div");
      typing.className = "ty";
      typing.innerHTML = '<span class="dt"><i></i><i></i><i></i></span><span>Консультант печатает</span>';
      list.appendChild(typing);
      list.scrollTop = list.scrollHeight;
    } else if (typing) { typing.remove(); typing = null; }
  }

  /* ---------- запрос к боту ---------- */
  function ask(text) {
    text = String(text || "").trim();
    if (!text || busy || !st.consent) return;
    busy = true;
    var um = { r: "u", t: text };
    st.msgs.push(um); save(); add(um);
    ta.value = ""; grow();
    syncConsent();
    showTyping(true);

    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 110000);
    fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ session_id: st.sid, message: text, page_url: CFG.pageUrl || location.href }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (r.status === 429) throw { soft: "Слишком много сообщений подряд. Подождите минуту и напишите снова." };
      return r.json().then(function (d) {
        if (!r.ok || !d || typeof d.reply !== "string") throw { soft: d && d.error ? d.error : null };
        return d;
      });
    }).then(function (d) {
      var bm = { r: "b", t: d.reply, blocks: d.blocks || [], lead: d.lead ? d.lead.no : null };
      st.msgs.push(bm); save();
      showTyping(false); add(bm);
    }).catch(function (err) {
      showTyping(false);
      var em = { r: "e", t: (err && err.soft) || ("Не получилось получить ответ. Попробуйте ещё раз или позвоните на склад " + PHONE + ".") };
      add(em);
    }).then(function () {
      clearTimeout(timer);
      busy = false; syncConsent();
      if (window.matchMedia && !matchMedia("(max-width:560px)").matches) ta.focus();
    });
  }

  /* ---------- события ---------- */
  function grow() { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 120) + "px"; }
  function open() {
    panel.hidden = false; btn.hidden = true;
    st.open = true; save();
    render();
    if (st.consent && window.matchMedia && !matchMedia("(max-width:560px)").matches) ta.focus();
  }
  function close() { panel.hidden = true; btn.hidden = false; st.open = false; save(); }

  btn.onclick = open;
  $(".x").onclick = close;
  $(".nw").onclick = function () {
    if (busy) return;
    if (st.msgs.length && !confirm("Начать новый диалог? Текущая переписка в окне очистится.")) return;
    st.sid = newSid(); st.msgs = []; save(); render();
  };
  consent.onchange = function () { st.consent = consent.checked; save(); syncConsent(); if (st.consent) ta.focus(); };
  form.onsubmit = function (e) { e.preventDefault(); ask(ta.value); };
  ta.addEventListener("input", grow);
  ta.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(ta.value); }
  });
  root.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });

  /* для тестовой страницы: сбросить диалог и задать адрес страницы */
  window.FS47Chat = {
    open: open,
    reset: function (pageUrl) {
      if (pageUrl !== undefined) CFG.pageUrl = pageUrl;
      st.sid = newSid(); st.msgs = []; save();
      if (!panel.hidden) render();
    }
  };

  if (st.open) open();
})();
