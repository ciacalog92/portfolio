/* IGroup Staff — barra di navigazione comune (in alto su computer, in basso su telefono).
   Uso: <body data-staff="home|ricondizionati|magazzino|riparazioni|impegni" data-base="../">  (base = percorso della cartella prova/) */
(function () {
  'use strict';
  var APP = 'IGroup Staff';
  var body = document.body;
  var page = body.getAttribute('data-staff') || '';
  var base = body.getAttribute('data-base') || './';

  var I = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    ricondizionati: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg>',
    magazzino: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>',
    riparazioni: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3.5" width="14" height="18" rx="2.5"/><path d="M9 3.5h6v3H9zM8.5 11h7M8.5 15h4.5"/></svg>',
    impegni: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L4 16.8V20h3.2l5.3-5.3a4 4 0 0 0 5.2-5.4l-2.4 2.4-2.6-.6-.6-2.6z"/></svg>'
  };
  var LINKS = [
    ['home', 'Home', ''],
    ['ricondizionati', 'Ricondizionati', 'ricondizionati/'],
    ['magazzino', 'Ricambi e accessori', 'magazzino/'],
    ['riparazioni', 'Riparazioni', 'riparazioni/'],
    ['impegni', 'Impegni', 'impegni/']
  ];
  var SHORT = { home: 'Home', ricondizionati: 'Ricondizionati', magazzino: 'Magazzino', riparazioni: 'Riparazioni', impegni: 'Impegni' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var top = document.createElement('header');
  top.className = 'st-top';
  top.innerHTML = '<div class="st-in">'
    + '<a class="st-brand" href="' + base + '"><img src="' + base + '../logo192.png" alt=""><b>' + APP + '</b></a>'
    + '<nav class="st-nav" aria-label="Sezioni">' + LINKS.map(function (l) { return '<a href="' + base + l[2] + '"' + (l[0] === page ? ' class="on" aria-current="page"' : '') + '>' + I[l[0]] + l[1] + '</a>'; }).join('') + '</nav>'
    + '<div class="st-me"><button type="button" id="st-me-btn" aria-haspopup="true" aria-expanded="false"><span class="st-av" id="st-av">·</span><span class="st-lbl" id="st-lbl">Accesso</span></button>'
    + '<div class="st-menu" id="st-menu" role="menu"></div></div>'
    + '</div>';
  body.insertBefore(top, body.firstChild);

  var tabs = document.createElement('nav');
  tabs.className = 'st-tabs';
  tabs.setAttribute('aria-label', 'Sezioni');
  tabs.innerHTML = LINKS.map(function (l) { return '<a href="' + base + l[2] + '"' + (l[0] === page ? ' class="on" aria-current="page"' : '') + '>' + I[l[0]] + '<span>' + SHORT[l[0]] + '</span></a>'; }).join('');
  body.appendChild(tabs);
  body.classList.add('st-has-tabs');

  function refresh() {
    var A = window.IGAuth;
    var lbl = document.getElementById('st-lbl'), av = document.getElementById('st-av'), menu = document.getElementById('st-menu');
    if (!A || !A.isLogged()) { lbl.textContent = 'Accesso'; av.textContent = '·'; menu.innerHTML = ''; return; }
    var who = A.isAdmin() ? 'Amministratore' : (A.sede() || 'Sede da scegliere');
    lbl.textContent = who;
    av.textContent = (who[0] || '·').toUpperCase();
    menu.innerHTML = '<div class="st-who"><b>' + esc(who) + '</b>' + esc(A.email()) + '</div>'
      + (A.isAdmin() ? '' : '<button type="button" data-st="sede">Cambia sede</button>')
      + (A.isAdmin() ? '<a href="' + base + '../controllo/">Pannello di controllo</a>' : '')
      + '<button type="button" class="st-out" data-st="logout">Esci</button>';
  }
  var btn = document.getElementById('st-me-btn'), menu = document.getElementById('st-menu');
  btn.addEventListener('click', function (e) { e.stopPropagation(); var o = !menu.classList.contains('open'); menu.classList.toggle('open', o); btn.setAttribute('aria-expanded', o); });
  document.addEventListener('click', function () { menu.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); });
  menu.addEventListener('click', function (e) {
    var a = e.target.getAttribute('data-st');
    if (a === 'logout' && window.IGAuth) window.IGAuth.logout();
    if (a === 'sede' && window.IGAuth && window.IGAuth.chooseSede) window.IGAuth.chooseSede();
  });
  ['igauth:login', 'igauth:logout', 'igauth:sede'].forEach(function (ev) { window.addEventListener(ev, refresh); });
  document.addEventListener('DOMContentLoaded', refresh);
  setTimeout(refresh, 0);
  window.StaffNavRefresh = refresh;
})();
