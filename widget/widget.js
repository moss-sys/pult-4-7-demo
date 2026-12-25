/* Тестовая страница Феди. Этот файл подключается с GitHub Pages.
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
  function cleanText(value) {
    return String(value || "")
      .replace(/(?:\+?\d[\s\-\u2012-\u2015().]*){9,14}\d/g, function (n) {
        return /^(74959897677|74991948313|74991943092)$/.test(n.replace(/\D/g, "")) ? n : "[телефон скрыт]";
      })
      .replace(/[^\s@]+@[^\s@]+\.[a-zа-я]{2,}/ig, function (s) {
        return /^info@4-7\.ru$/i.test(s) ? s : "[почта скрыта]";
      });
  }
  function save() {
    try {
      st.msgs = st.msgs.slice(-MAX_SAVED);
      // The form is transient. Persist only the redacted conversation.
      var messages = st.msgs.map(function (m) {
        var t = m.r === "u" && PD_RE.test(m.t) ? "[Контактные данные скрыты]" : cleanText(m.t);
        if (m.r === "b" && /Заявка №\d+/.test(t)) t = t.replace(/^Спасибо, [\s\S]*?!\s*(?=Заявка №)/,"");
        return { r:m.r, t:t, blocks:m.blocks, lead:m.lead };
      });
      localStorage.setItem(KEY, JSON.stringify({sid:st.sid,open:!!st.open,consent:!!st.consent,
        msgs:messages,leadNo:st.leadNo || null,deliveryIssue:!!st.deliveryIssue}));
    } catch (e) { /* приватный режим: работаем без сохранения */ }
  }
  function pageUrl() {
    try {
      var u = new URL(CFG.pageUrl || location.href, location.href);
      return /^https?:$/.test(u.protocol) ? u.origin + u.pathname : "";
    } catch (e) { return ""; }
  }
  function catalogUrl(value) {
    if (!value) return "";
    try {
      var u = new URL(value,"https://www.4-7.ru/");
      if (!/^https?:$/.test(u.protocol) || !/(^|\.)4-7\.ru$/i.test(u.hostname)) return "";
      u.protocol = "https:"; u.username = ""; u.password = "";
      return u.href;
    } catch (e) { return ""; }
  }
  function newSid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  var st = load();
  if (!st || typeof st !== "object" || Array.isArray(st)) st = {};
  delete st.form;
  if (!st.sid) st.sid = newSid();
  if (!Array.isArray(st.msgs)) st.msgs = [];
  st.msgs = st.msgs.filter(function (m) { return m && typeof m.t === "string" && (!m.blocks || Array.isArray(m.blocks)); });
  // согласие на ПДн по умолчанию не отмечено: сохраняется только внутри уже начатой переписки
  if (!st.msgs.length) st.consent = false;
  var busy = false, sendingForm = false;

  /* ---------- разметка ---------- */
  var CSS = "\
:host{all:initial}\
*{box-sizing:border-box}\
.w{--acc:#e57405;--acc-d:#c96402;--ink:#222;--mut:#6b6b6b;--line:#e3e3e3;--soft:#f5f5f5;--you:#fff5d9;\
font-family:'Open Sans',Arial,sans-serif;font-size:14px;line-height:1.45;color:var(--ink)}\
.dock{position:fixed;right:max(20px,env(safe-area-inset-right));bottom:calc(20px + env(safe-area-inset-bottom));display:flex;align-items:stretch;gap:8px;max-width:calc(100vw - 40px);z-index:2147483000}\
.dock[hidden]{display:none}\
.dock button{min-width:0;min-height:46px;padding:11px 15px;display:inline-flex;align-items:center;justify-content:center;gap:8px;border:1px solid #b65300;border-radius:6px;cursor:pointer;font:600 14px/1.3 'Open Sans',Arial,sans-serif;box-shadow:0 2px 9px rgba(62,34,8,.16)}\
.dock svg{flex:none}\
.dock .btn{color:#fff;background:#b65300}\
.dock .btn:hover{background:#904100}\
.quick{background:#fff;color:#974000}\
.quick:hover{background:#fff5e9}\
.quick:disabled{background:#fafafa;color:#766458;cursor:progress}\
.dock :focus-visible,.lb:focus-visible{outline:3px solid #763900;outline-offset:3px}\
.short{display:none}\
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
.ls{flex:1;min-height:0;overflow-y:auto;padding:14px 16px 8px;overscroll-behavior:contain}\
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
.ch{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 2px}\
.c{padding:5px 11px;border:1px solid var(--line);border-radius:16px;background:#fff;color:var(--ink);cursor:pointer;\
font:12.5px/1.3 'Open Sans',Arial,sans-serif;white-space:nowrap}\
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
.ft{padding:0 12px 8px;font-size:11px;line-height:1.4;color:#9a9a9a;text-align:center}\
.ft a{color:#8a8a8a}\
.pc{padding:10px 12px;border-top:1px solid var(--line);background:#fffdf6;display:flex;flex-direction:column;gap:8px;font-size:13px}\
.pc[hidden]{display:none}\
.pc .pt{font-weight:600}\
.pa{display:flex;gap:12px;align-items:center}\
.pok{padding:8px 14px;border:0;border-radius:4px;background:var(--acc);color:#fff;font:600 13px 'Open Sans',Arial,sans-serif;cursor:pointer}\
.pok:disabled{background:#d9d9d9;cursor:default}\
.pno{border:0;background:none;color:var(--mut);font:13px 'Open Sans',Arial,sans-serif;cursor:pointer;padding:0}\
.x{width:auto;gap:4px;padding:0 6px}\
.x .xm{display:none;font:600 13px 'Open Sans',Arial,sans-serif}\
.la{flex:none;padding:10px 12px 0;border-top:1px solid var(--line)}\
.la[hidden]{display:none}\
.lb{width:100%;min-height:44px;display:flex;align-items:center;justify-content:center;gap:8px;padding:9px 12px;border:1px solid var(--acc);border-radius:4px;background:#fff;color:#994500;font:600 14px 'Open Sans',Arial,sans-serif;cursor:pointer}\
.lb:hover{background:var(--you)}\
.lb svg{flex:none}\
.lb:disabled{border-color:var(--line);background:var(--soft);color:var(--mut);cursor:default}\
.fc{display:flex;gap:8px;align-items:flex-start;font-size:12px;color:var(--mut)}\
.fc input{margin:2px 0 0;accent-color:var(--acc);width:16px;height:16px;flex:none}\
.fc a{color:var(--acc-d)}\
.fc.bad{color:#c62828}\
.fc[hidden]{display:none}\
.pc[hidden]+.f{border-top:0}\
.btn .short i{font-style:normal}\
@media (max-height:560px){.p>.hd .t2{display:none}}\
@media (max-height:420px){.p>.hd{padding:5px 12px}.la{padding:5px 12px 0}.lb{padding:6px 8px;min-height:40px}.f{padding:5px 12px 7px}.ft{font-size:10px;padding-bottom:4px}.pc{padding:5px 12px;gap:4px;max-height:33vh;overflow-y:auto}}\
.fo{position:absolute;inset:0;z-index:3;background:#fff;display:flex;flex-direction:column}\
.fo[hidden]{display:none}\
.fo>.hd,.fa,.fl,.fc{flex:none}\
.fw{display:flex;flex-direction:column;flex:1;min-height:0;margin:0}\
.fb{flex:1;min-height:0;overscroll-behavior:contain;overflow-y:auto;padding:14px 16px;display:flex;flex-direction:column;gap:12px}\
.fb p{margin:0;color:var(--mut);font-size:13px}\
.fl{display:flex;flex-direction:column;gap:4px;font-size:13px;font-weight:600}\
.fl span i{font-style:normal;color:var(--acc-d)}\
.fl input,.fl textarea{width:100%;padding:9px 10px;border:1px solid #cfcfcf;border-radius:4px;font:400 14px/1.4 'Open Sans',Arial,sans-serif;color:var(--ink);background:#fff;outline:none}\
.fl textarea{resize:vertical;min-height:70px}\
.fl input:focus,.fl textarea:focus{border-color:var(--acc)}\
.fl.bad input,.fl.bad textarea{border-color:#c62828}\
.fl em{font-style:normal;font-weight:400;font-size:12px;color:#c62828}\
.fa{display:flex;gap:12px;align-items:center;padding:10px 16px 14px;border-top:1px solid var(--line)}\
.fa .sb{padding:10px 18px;border:0;border-radius:4px;background:var(--acc);color:#fff;font:600 14px 'Open Sans',Arial,sans-serif;cursor:pointer}\
.fa .sb:disabled{background:#d9d9d9;cursor:default}\
.fa .cb{border:0;background:none;color:var(--mut);font:14px 'Open Sans',Arial,sans-serif;cursor:pointer}\
.fe{flex:none;max-height:24%;overflow-y:auto;color:#a42222;background:#fff2ef;font-size:13px;line-height:1.35;padding:9px 16px;margin:0;overflow-wrap:anywhere}\
.fe[hidden],.wait[hidden],.help[hidden]{display:none}\
.wait{margin:0;padding:7px 16px;flex:none;background:#fff6e8;color:#644117;font-size:13px}\
.help{padding:5px 16px;flex:none;background:#fff;border-top:1px solid #eee;font-size:13px}\
.help button{border:0;background:#fff;padding:6px 0;color:#974000;text-decoration:underline;font:inherit;cursor:pointer}\
.help button:disabled{color:#626262;cursor:progress}\
.help span{margin-left:7px;font-size:12px}\
.fc.bad input{outline:2px solid #c62828;outline-offset:2px}\
.fc input:focus-visible,.sb:focus-visible,.cb:focus-visible{outline:2px solid #944300;outline-offset:3px}\
.fw[aria-busy=true] .sb{cursor:progress;background:#a44d00;color:#fff}\
@media (max-height:420px){.fo .t2{display:none}.fo>.hd{padding:5px 12px}.fa{padding:6px 12px}.fb{padding:10px 12px}.fe{padding:5px 12px}}\
@media (max-width:560px){.fl input,.fl textarea{font-size:16px}}\
@media (max-width:560px){\
.p{right:0;bottom:0;left:0;top:0;width:auto;height:100%;height:100dvh;border-radius:0;border-left:0;border-right:0;border-bottom:0}\
.dock{right:calc(12px + env(safe-area-inset-right));bottom:calc(12px + env(safe-area-inset-bottom));max-width:calc(100vw - 24px - env(safe-area-inset-left) - env(safe-area-inset-right));gap:7px}\
.dock button{min-height:44px;padding:10px 12px;gap:7px}\
.dock{left:calc(12px + env(safe-area-inset-left));justify-content:center}\
.dock:before{content:'';position:absolute;inset:-12px calc(-12px - env(safe-area-inset-right)) calc(-12px - env(safe-area-inset-bottom)) calc(-12px - env(safe-area-inset-left));background:#fff;border-top:1px solid #e1ddd9;z-index:-1;pointer-events:none}\
.dock button{flex:1 1 auto;box-shadow:none}\
.btn .long{display:none}.btn .short{display:inline}\
.x{order:-1;color:var(--acc-d);padding:0 8px 0 2px}.x svg{display:none}.x .xm{display:inline}\
.f textarea{font-size:16px;min-width:0}}\
@media (max-width:360px){.dock button{gap:5px;font-size:13px;padding:10px 9px}.dock .quick svg{display:none}.btn .short i{display:none}}\
";

  var ICON_CHAT = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';
  var ICON_X = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  var ICON_MIN = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';
  var ICON_NEW = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>';
  var ICON_PHONE = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>';
  var ICON_SEND = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  var STARTERS = [   // [подпись на кнопке, вопрос боту]
    ["Камень для дорожки", "Подобрать камень для садовой дорожки"],
    ["Гальки на 10 м²", "Сколько гальки нужно на 10 м²?"],
    ["Доставка", "Как работает доставка?"],
    ["Посмотреть вживую", "Где посмотреть камень вживую?"]
  ];
  // в сообщении есть телефон или почта: перед отправкой нужно явное согласие на обработку ПДн
  var PD_RE = /(?:\+?\d[\s\-\u2012-\u2015().]*){10,}|[^\s@]+@[^\s@]+\.[a-zа-я]{2,}/i;

  var host = document.createElement("div");
  save();
  host.id = "fs47-chat";
  var root = host.attachShadow({ mode: "open" });
  root.innerHTML =
    '<style>' + CSS + '</style>' +
    '<div class="w">' +
    '<div class="dock" role="group" aria-label="Связаться с нами">' +
    '<button class="quick" type="button" aria-haspopup="dialog">' + ICON_PHONE + '<span>Оставить заявку</span></button>' +
    '<button class="btn" type="button" aria-label="Открыть чат с Федей" aria-haspopup="dialog">' + ICON_CHAT + '<span class="long">Спросить консультанта</span><span class="short">Чат<i> с Федей</i></span></button>' +
    '</div>' +
    '<section class="p" hidden role="dialog" aria-label="Консультант 4-7.ru">' +
    '<div class="hd"><div class="tt"><div class="t1">Консультант «Четыре Седьмых»</div>' +
    '<div class="t2">Подберёт камень, посчитает объём и стоимость, передаст заявку менеджеру</div></div>' +
    '<button class="ib nw" type="button" title="Начать заново" aria-label="Начать заново">' + ICON_NEW + '</button>' +
    '<button class="ib x" type="button" title="Свернуть окно" aria-label="Свернуть окно">' + ICON_MIN + '<span class="xm">← Назад</span></button></div>' +
    '<div class="ls" aria-live="polite"></div>' +
    '<div class="la" role="status" aria-live="polite"><button class="lb" type="button" aria-haspopup="dialog">' + ICON_PHONE + '<span>Оставить заявку менеджеру</span></button></div>' +
    '<div class="pc" hidden><div class="pt">Чтобы передать контакты менеджеру, подтвердите согласие</div>' +
    '<label class="fc"><input type="checkbox"><span>Согласен на обработку персональных данных в соответствии с <a href="' + POLICY + '" target="_blank" rel="noopener">политикой конфиденциальности</a></span></label>' +
    '<div class="pa"><button class="pok" type="button" disabled>Отправить</button><button class="pno" type="button">Изменить сообщение</button></div></div>' +
    '<form class="f"><textarea rows="1" placeholder="Напишите вопрос" maxlength="1500"></textarea>' +
    '<button class="sd" type="submit" aria-label="Отправить">' + ICON_SEND + '</button></form>' +
    '<div class="ft">Отвечает ИИ, цены и наличие подтвердит менеджер. Отправляя сообщение, вы соглашаетесь с <a href="' + POLICY + '" target="_blank" rel="noopener">политикой конфиденциальности</a></div>' +
    '<div class="fo" hidden role="dialog" aria-label="Заявка менеджеру">' +
    '<div class="hd"><div class="tt"><div class="t1">Заявка менеджеру</div><div class="t2">Менеджер перезвонит, уточнит наличие, доставку и цену</div></div>' +
    '<button class="ib fx" type="button" title="Закрыть" aria-label="Закрыть">' + ICON_X + '</button></div>' +
    '<form class="fw" novalidate aria-label="Контакты для заявки"><div class="fb">' +
    '<label class="fl" data-f="name"><span>Имя <i>*</i></span><input name="name" required autocomplete="name" maxlength="80"><em></em></label>' +
    '<label class="fl" data-f="phone"><span>Телефон <i>*</i></span><input name="phone" required type="tel" autocomplete="tel" inputmode="tel" placeholder="+7 (___) ___-__-__" maxlength="20"><em></em></label>' +
    '<label class="fl" data-f="email"><span>Почта</span><input name="email" type="email" autocomplete="email" maxlength="120" placeholder="необязательно"><em></em></label>' +
    '<label class="fl" data-f="comment"><span>Комментарий</span><textarea name="comment" maxlength="1000" placeholder="Например, нужна галька для дорожки"></textarea><em></em></label>' +
    '<label class="fc" hidden><input type="checkbox" name="agree" aria-describedby="fs47-form-error"><span>Согласен на обработку персональных данных в соответствии с <a href="' + POLICY + '" target="_blank" rel="noopener">политикой конфиденциальности</a></span></label>' +
    '</div><p class="fe" id="fs47-form-error" role="alert" hidden></p>' +
    '<p class="wait" role="status" hidden></p>' +
    '<div class="help" hidden><button type="button">Проверить связь</button><span role="status"></span></div>' +
    '<div class="fa"><button class="sb" type="submit">Отправить</button><button class="cb" type="button">Отмена</button></div></form></div>' +
    '</section></div>';

  function mount() { document.body.appendChild(host); }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);

  var $ = function (s) { return root.querySelector(s); };
  var dock = $(".dock"), quick = $(".quick"), btn = $(".btn"), panel = $(".p"), list = $(".ls"), form = $(".f"), ta = $("textarea"),
      send = $(".sd"), pc = $(".pc"), pcBox = $(".pc input"), pcOk = $(".pok"),
      leadBtn = $(".lb"), fo = $(".fo"), fw = $(".fw"), fe = $(".fe");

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
    // телефоны: +7 (495) 989-76-77, 8 800 123-45-67 и т. п. По нажатию звонок
    s = s.replace(/(^|[^\d+\/])((?:\+7|8)[\s\u00a0-]*\(?\d{3}\)?[\s\u00a0-]*\d{3}[\s\u00a0-]*\d{2}[\s\u00a0-]*\d{2})(?!\d)/g, function (m, pre, ph) {
      var d = ph.replace(/\D/g, ""); if (d[0] === "8") d = "7" + d.slice(1);
      return pre + '<a href="tel:+' + d + '">' + ph + "</a>";
    });
    s = s.replace(/(^|[\s(])([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/gi, '$1<a href="mailto:$2">$2</a>');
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
    return named;   // бот не назвал ни одного товара: карточки не показываем, иначе вылезает случайное
  }

  function productsEl(items, reply) {
    var shown = pickProducts(items, reply);
    if (!shown.length) return null;
    var box = document.createElement("div");
    box.className = "pr";
    function row(p) {
      var a = document.createElement("a");
      a.className = "pi";
      var href = catalogUrl(p.url), image = catalogUrl(p.image);
      if (href) a.href = href;
      a.target = "_blank"; a.rel = "noopener noreferrer";
      a.innerHTML = (image ? '<img loading="lazy" alt="" src="' + esc(image) + '">' : "") +
        '<div><div class="pn">' + esc(p.name) + '</div><div class="pp">' + esc(p.price) +
        (p.in_stock ? ' · <span class="ok">в наличии</span>' : (p.stock_note ? " · "+esc(p.stock_note) : "")) + "</div></div>";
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
        if (bl.type === "products" && bl.items && bl.items.length) { var pe = productsEl(bl.items, m.t); if (pe) list.appendChild(pe); }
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
    d.innerHTML = "<p>Здравствуйте! Я Федя. Помогу подобрать камень, рассчитать объём и стоимость или передать заявку менеджеру.</p>" +
      "<p>Опишите задачу своими словами" + (st.msgs.length ? "." : " или выберите вопрос.") + "</p>";
    if (!st.msgs.length) {   // после первого сообщения кнопки не нужны и не засоряют историю
      var ch = document.createElement("div");
      ch.className = "ch";
      STARTERS.forEach(function (s) {
        var c = document.createElement("button");
        c.type = "button"; c.className = "c"; c.textContent = s[0]; c.title = s[1];
        c.onclick = function () { ask(s[1]); };
        ch.appendChild(c);
      });
      d.appendChild(ch);
    }
    list.appendChild(d);
  }

  function render() {
    list.innerHTML = "";
    intro();
    st.msgs.forEach(function (m) { add(m, false); });
    list.scrollTop = st.msgs.length ? list.scrollHeight : 0;
    syncConsent();
  }

  function syncConsent() {
    send.disabled = busy || sendingForm;
    root.querySelectorAll(".c").forEach(function (c) { c.disabled = busy || sendingForm; });
    // В форме и в переписке один номер заявки на диалог. Повторно его не отправляем.
    leadBtn.disabled = !!st.leadNo || busy || sendingForm;
    leadBtn.querySelector("span").textContent = st.leadNo ? "Заявка №" + st.leadNo + (st.deliveryIssue ? " · проверьте доставку" : " передана менеджеру") : "Оставить заявку менеджеру";
    quick.disabled = busy || sendingForm;
    quick.querySelector("span").textContent = st.leadNo ? "Заявка №" + st.leadNo : "Оставить заявку";
  }
  /* согласие спрашиваем, только когда человек отправляет телефон или почту */
  var pendingText = null;
  function askConsent(text) {
    pendingText = text; pcBox.checked = false; pcOk.disabled = true; pc.hidden = false;
    pcBox.focus();
  }
  pcBox.onchange = function () { pcOk.disabled = !pcBox.checked; };
  pcOk.onclick = function () {
    if (!pcBox.checked) return;
    st.consent = true; save(); pc.hidden = true;
    var t = pendingText; pendingText = null; ask(t);
  };
  $(".pno").onclick = function () { pc.hidden = true; pendingText = null; ta.focus(); };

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
    if (!text || busy || sendingForm || !fo.hidden) return;
    if (!st.consent && PD_RE.test(text)) { askConsent(text); return; }
    pc.hidden = true;
    var chips = list.querySelector(".ch"); if (chips) chips.remove();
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
      body: JSON.stringify({ session_id: st.sid, message: text, page_url: pageUrl() }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (r.status === 429) throw { soft: "Слишком много сообщений подряд. Подождите минуту и напишите снова." };
      return r.json().then(function (d) {
        if (!r.ok || !d || typeof d.reply !== "string") throw { soft: d && d.message || null };
        return d;
      });
    }).then(function (d) {
      var bm = { r: "b", t: d.reply, blocks: d.blocks || [], lead: d.lead ? d.lead.no : null };
      if (bm.lead) { st.leadNo = bm.lead; st.deliveryIssue = false; }
      if (d.deliveryIssue && d.savedNo) { st.leadNo = d.savedNo; st.deliveryIssue = true; }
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

  /* ---------- форма заявки ---------- */
  function fmtPhone(v) {
    var d = String(v).replace(/\D/g, "");
    if (!d) return "";
    if (d[0] === "8") d = "7" + d.slice(1);
    if (d[0] !== "7") d = "7" + d;
    d = d.slice(0, 11);
    var o = "+7";
    if (d.length > 1) o += " (" + d.slice(1, 4);
    if (d.length >= 4) o += ")";
    if (d.length > 4) o += " " + d.slice(4, 7);
    if (d.length > 7) o += "-" + d.slice(7, 9);
    if (d.length > 9) o += "-" + d.slice(9, 11);
    return o;
  }
  function lastCalc() {
    for (var i = st.msgs.length - 1; i >= 0; i--) {
      var blocks = st.msgs[i].blocks || [];
      var bl = blocks.filter(function (b) { return b.type === "calc"; });
      if (!bl.length && blocks.some(function (b) { return b.type === "products"; })) return "";
      if (bl.length) return bl.map(function (b) {
        var q = (b.rows || []).filter(function (r) { return r[0] === "Количество"; }).map(function (r) { return r[1]; }).join(", ");
        return b.title + (q ? ", " + q : "") + (b.total ? ", итого " + b.total : "");
      }).join("; ");
    }
    return "";
  }
  // The separate consent prompt for text messages also contains .fc. All form
  // controls, hints and validation must stay scoped to the lead form.
  var fc = fw.querySelector(".fc"), sb = fw.querySelector(".sb"), formBack = fw.querySelector(".cb");
  function field(key) { return fw.elements.namedItem(key); }
  function fieldErr(key, text) {
    var label = fw.querySelector('.fl[data-f="' + key + '"]');
    label.classList.toggle("bad", !!text);
    label.querySelector("em").textContent = text || "";
    field(key).setAttribute("aria-invalid", text ? "true" : "false");
  }
  function formError(text, target) {
    fe.hidden = false; fe.textContent = text;
    if (target) {
      target.focus();
      if (target.scrollIntoView) target.scrollIntoView({block:"nearest"});
    }
  }
  var progress = fw.querySelector(".wait"), help = fw.querySelector(".help"), probe = help.querySelector("button");
  var checking = null, helpAttempt = 0;
  function clearNotice() {
    fe.hidden = true; fe.textContent = "";
    help.hidden = true; help.querySelector("span").textContent = ""; helpAttempt++;
  }

  // Timeouts cover both response headers and JSON. Timers may be suspended in a webview.
  // Never resend an order automatically, even if a response was lost.
  function postForm(payload, maxWait, onSlow) {
    return new Promise(function (resolve, reject) {
      var start = Date.now(), controller = null, finished = false, slowTimer;
      function settle(value, error) {
        if (finished) return;
        finished = true;
        clearTimeout(deadline); clearTimeout(slowTimer);
        window.removeEventListener("pageshow", checkTime);
        window.removeEventListener("focus", checkTime);
        document.removeEventListener("visibilitychange", checkTime);
        if (error) reject(error); else resolve(value);
      }
      function expire() {
        if (finished) return;
        settle(null, new Error("timeout"));
        if (controller) { try { controller.abort(); } catch (_) {} }
      }
      function checkTime() { if (Date.now() - start >= maxWait) expire(); }
      var deadline = setTimeout(expire, maxWait);
      window.addEventListener("pageshow", checkTime);
      window.addEventListener("focus", checkTime);
      document.addEventListener("visibilitychange", checkTime);
      if (onSlow) slowTimer = setTimeout(function () { if (!finished) onSlow(); }, 3500);
      try { if (typeof window.AbortController === "function") controller = new window.AbortController(); } catch (_) {}
      try {
        var request = window.fetch(API, {
          method:"POST", headers:{"Content-Type":"application/json"},
          signal:controller ? controller.signal : undefined, body:payload
        });
        Promise.resolve(request).then(function (r) {
          if (r.status === 429) return {ok:false,status:429,d:{message:"Слишком много запросов. Подождите минуту и попробуйте снова."}};
          return r.json().then(function (d) { return {ok:r.ok,status:r.status,d:d || {}}; });
        }).then(function (x) { settle(x); }, function (err) { settle(null, err || new Error("network")); });
      } catch (e) { settle(null, e || new Error("network")); }
    });
  }

  // Empty fields and a reserved simulation session. No name, phone, current dialog or comment.
  function checkConnection() {
    if (checking) return checking;
    if (busy || sendingForm) return Promise.resolve({ok:false, text:"Дождитесь ответа на текущий запрос."});
    var test = JSON.stringify({session_id:"test-panel-connection-check",lead_form:{}});
    checking = postForm(test, 10000).then(function (x) {
      if (x.ok && x.d.simulation === true && !x.d.lead && !x.d.savedNo)
        return {ok:true,text:"Связь с Федей есть. Проверка не создаёт заявку."};
      if (x.status === 429) return {ok:false,text:"Слишком много запросов. Повторите проверку через минуту."};
      return {ok:false,text:"Сервер ответил, но проверка не прошла. Код " + x.status + "."};
    }, function (e) {
      if (navigator.onLine === false) return {ok:false,text:"Нет подключения к интернету."};
      return {ok:false,text:e && e.message === "timeout" ?
        "За 10 секунд сервер не ответил. Откройте ссылку в другом браузере или проверьте сеть." :
        "Связь не установлена. Проверьте сеть и откройте ссылку в обычном браузере."};
    }).then(function (result) { checking = null; return result; });
    return checking;
  }

  probe.onclick = function () {
    if (sendingForm || checking) return;
    var current = ++helpAttempt;
    probe.disabled = true; sb.disabled = true;
    help.querySelector("span").textContent = "Проверяем…";
    checkConnection().then(function (result) {
      if (!sendingForm) { probe.disabled = false; sb.disabled = false; }
      if (current === helpAttempt && !fo.hidden) help.querySelector("span").textContent = result.text;
    });
  };
  function setSending(on) {
    sendingForm = on;
    if (!on) { progress.hidden = true; progress.textContent = ""; }
    fw.setAttribute("aria-busy", String(on));
    fw.querySelectorAll("input,textarea,button").forEach(function (el) { el.disabled = on; });
    $(".fx").disabled = on;
    sb.textContent = on ? "Отправляем…" : "Отправить";
    syncConsent();
  }
  var fromPage = false;
  function showForm(on) {
    fo.hidden = !on;
    Array.prototype.forEach.call(panel.children, function (part) {
      if (part !== fo) part.toggleAttribute("inert", on);
    });
  }
  function openForm(direct) {
    if (!fo.hidden || st.leadNo || busy || sendingForm) return;
    if (anotherTabSent()) return;
    fromPage = direct === true;
    fw.reset();
    pendingText = null; pc.hidden = true;
    field("comment").value = lastCalc();
    ["name", "phone", "email", "comment"].forEach(function (n) { fieldErr(n, ""); });
    fc.hidden = !!st.consent; fc.classList.remove("bad");
    field("agree").checked = false;
    field("agree").setAttribute("aria-invalid", "false");
    field("agree").required = !st.consent;
    clearNotice();
    showForm(true);
    fw.querySelector(".fb").scrollTop = 0;
    setTimeout(function () { if (!fo.hidden && !sendingForm && !fw.contains(root.activeElement)) field("name").focus(); }, 30);
  }
  function closeForm(reset) {
    if (sendingForm) return;
    var back = fromPage;
    fromPage = false;
    showForm(false); fw.reset(); clearNotice();
    if (reset === true || panel.hidden) return;
    if (back) { close(); quick.focus(); }
    else leadBtn.focus();
  }
  field("phone").addEventListener("input", function () { field("phone").value = fmtPhone(field("phone").value); });
  fw.addEventListener("input", function (e) {
    var key = e.target.name;
    if (key === "agree") {
      fc.classList.remove("bad");
      field("agree").setAttribute("aria-invalid", "false");
    } else if (["name", "phone", "email", "comment"].indexOf(key) >= 0) fieldErr(key, "");
    clearNotice();
  });
  function resultNumber(no) { return /^[1-9][0-9]{0,11}$/.test(String(no)) ? Number(no) : 0; }
  function showResult(no, issue, text) {
    st.leadNo = no;
    st.deliveryIssue = !!issue;
    var message = {r:"b", t:text || ("Заявка №" + no + (issue ? " сохранена. Доставку менеджеру подтвердить не удалось. Позвоните на склад " + PHONE + "." : " передана менеджеру.")), blocks:[], lead:null};
    st.msgs.push(message);
    fromPage = false; showForm(false); fw.reset(); clearNotice();
    save(); render();
    if (!panel.hidden) {
      var receipt = list.lastElementChild;
      if (receipt) { receipt.tabIndex = -1; receipt.focus({preventScroll:true}); }
    }
  }
  function anotherTabSent() {
    // A previous tab may have completed the same dialog while this form was open.
    var saved = load();
    if (st.leadNo || !saved || saved.sid !== st.sid || !resultNumber(saved.leadNo)) return false;
    showResult(resultNumber(saved.leadNo), saved.deliveryIssue, "");
    return true;
  }
  fw.onsubmit = function (e) {
    e.preventDefault();
    if (fo.hidden || sendingForm || busy || st.leadNo || anotherTabSent()) return;
    if (checking) { formError("Дождитесь окончания проверки связи.", null); return; }
    var name = field("name").value.trim(), phone = field("phone").value.trim(),
        email = field("email").value.trim(), comment = field("comment").value.trim();
    var first = null, reason = "";
    function check(key, text) {
      fieldErr(key, text);
      if (text && !first) { first = field(key); reason = text; }
    }
    check("name", name ? "" : "Укажите имя");
    check("phone", /^7\d{10}$/.test(phone.replace(/\D/g, "")) ? "" : "Укажите телефон полностью");
    check("email", email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "Проверьте почту" : "");
    check("comment", "");
    var needsConsent = !st.consent && !field("agree").checked;
    fc.classList.toggle("bad", needsConsent);
    field("agree").setAttribute("aria-invalid", String(needsConsent));
    if (needsConsent) {
      fc.hidden = false;
      if (!first) { first = field("agree"); reason = "Отметьте согласие на обработку персональных данных"; }
    }
    if (first) { formError(reason + ".", first); return; }
    var payload = JSON.stringify({session_id:st.sid, page_url:pageUrl(),
      lead_form:{name:name, phone:phone, email:email, comment:comment}});
    clearNotice(); setSending(true);
    postForm(payload, 30000, function () {
      progress.textContent = "Ждём ответ сервера. Не отправляйте заявку повторно.";
      progress.hidden = false;
    }).then(function (x) {
      setSending(false);
      var d = x.d;
      if (x.ok && d.deliveryIssue && resultNumber(d.savedNo)) {
        st.consent = true;
        showResult(resultNumber(d.savedNo), true, d.message || d.reply);
        return;
      }
      if (x.ok && !d.simulation && d.lead && resultNumber(d.lead.no) && !d.deliveryIssue) {
        st.consent = true;
        showResult(resultNumber(d.lead.no), false, d.reply);
        return;
      }
      var msg = d.message || (d.simulation ? "Тестовый режим. Заявка менеджеру не отправлена." :
        "Отправку не удалось подтвердить. Повторите в этом диалоге или позвоните на склад " + PHONE + ".");
      if (/^(name|phone|email|comment)$/.test(d.error)) {
        fieldErr(d.error, msg); formError(msg, field(d.error));
      } else {
        if (!d.simulation && x.status !== 429) help.hidden = false;
        formError(msg, sb);
      }
    }, function (err) {
      setSending(false);
      if (anotherTabSent()) return;
      var reason = navigator.onLine === false ? "Нет подключения к интернету." :
        (err && err.message === "timeout") ? "За 30 секунд сервер не подтвердил отправку." : "Не удалось подтвердить отправку.";
      help.hidden = false;
      formError(reason + " Данные остались в форме. Сначала проверьте связь.", probe);
    });
  };
  leadBtn.onclick = function () { openForm(false); };
  quick.onclick = function () {
    if (!panel.hidden || sendingForm || busy) return;
    open(true);
    if (!st.leadNo) openForm(true);
    else $(".x").focus();
  };
  $(".fx").onclick = closeForm;
  formBack.onclick = closeForm;

  /* ---------- события ---------- */
  function grow() { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 120) + "px"; }
  function open(direct) {
    if (!fo.hidden) return;
    panel.hidden = false; dock.hidden = true;
    st.open = true;
    if (!anotherTabSent()) { save(); render(); }
    if (direct !== true && window.matchMedia && !matchMedia("(max-width:560px)").matches) ta.focus();
  }
  function close() {
    if (!fo.hidden) return;
    panel.hidden = true; dock.hidden = false; st.open = false;
    if (!anotherTabSent()) save();
    btn.focus();
  }

  btn.onclick = open;
  $(".x").onclick = close;
  $(".nw").onclick = function () {
    if (busy || sendingForm) return;
    if (st.msgs.length && !confirm("Начать новый диалог? Текущая переписка в окне очистится.")) return;
    resetDialog();
  };
  form.onsubmit = function (e) { e.preventDefault(); ask(ta.value); };
  ta.addEventListener("input", grow);
  ta.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(ta.value); }
  });
  root.addEventListener("keydown", function (e) { if (e.key === "Escape") { if (!fo.hidden) closeForm(); else if (!pc.hidden) { pc.hidden = true; pendingText = null; } else close(); } });

  function resetDialog() {
    st.sid = newSid(); st.msgs = []; st.leadNo = null; st.deliveryIssue = false;
    st.consent = false; pendingText = null; pc.hidden = true; pcBox.checked = false;
    ta.value = ""; grow(); closeForm(true); save(); if (!panel.hidden) render(); else syncConsent();
  }

  /* для тестовой страницы: сбросить диалог и задать адрес страницы */
  window.FS47Chat = {
    open: open,
    checkConnection: checkConnection,
    reset: function (pageUrl) {
      if (busy || sendingForm) return false;
      if (pageUrl !== undefined) CFG.pageUrl = pageUrl;
      resetDialog(); return true;
    }
  };

  syncConsent();
  if (st.open && !CFG.checkLink) open();
})();
