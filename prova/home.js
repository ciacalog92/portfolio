/* IGroup Staff — Home: saluto, numeri delle tre sezioni e "Da fare" */
(function () {
  'use strict';
  var BASE = 'https://veirkdcidicngnbomgel.supabase.co/rest/v1/';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function euro(n) { return '€' + (Number(n) || 0).toLocaleString('it-IT', { maximumFractionDigits: 0 }); }
  function quando(iso) {
    var d = new Date(iso), oggi = new Date(); oggi.setHours(0, 0, 0, 0);
    var g = Math.round((oggi - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
    return g <= 0 ? 'oggi' : g === 1 ? 'ieri' : g + ' giorni fa';
  }
  function conta(el, n) {
    var ridotto = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (ridotto || n < 2) { el.textContent = n; return; }
    var t0 = null, dur = 700;
    function step(t) { if (!t0) t0 = t; var k = Math.min(1, (t - t0) / dur); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); }
    requestAnimationFrame(step);
  }
  function pezzi(x) { var p = x.pezzi && x.pezzi.length ? x.pezzi : [{ pezzo: x.pezzo }]; return p.map(function (y) { return y.pezzo; }).join(' + '); }

  function header() {
    var h = new Date().getHours();
    var saluto = h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
    var A = window.IGAuth, chi = A && A.isLogged() ? (A.isAdmin() ? '' : A.sede()) : '';
    $('hello').innerHTML = esc(saluto + (chi ? ', ' + chi : '')) + '. <span>Cosa facciamo oggi?</span>';
    $('date').textContent = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, function (c) { return c.toUpperCase(); });
    if (A && A.isAdmin() && !document.getElementById('lnk-pannello')) {
      var a = document.createElement('a'); a.id = 'lnk-pannello'; a.href = '../controllo/'; a.innerHTML = 'Pannello di controllo <span>›</span>';
      $('links').appendChild(a);
    }
  }

  function magazzino() {
    var sent = load('mag_inviati_v1', []);
    if (sent.length) { $('s-mag').textContent = quando(sent[0].ts); $('s-mag-l').textContent = 'ultimo ordine · ' + sent[0].pezzi + (sent[0].pezzi === 1 ? ' pezzo' : ' pezzi'); }
    else { $('s-mag').textContent = 'Nessuno'; $('s-mag-l').textContent = 'ordini inviati da questo dispositivo'; }
  }

  function dati() {
    var A = window.IGAuth;
    if (!A || !A.ready()) return;
    var sede = A.isAdmin() ? '' : '&sede=eq.' + encodeURIComponent(A.sede());
    var m = new Date(); var inizio = new Date(m.getFullYear(), m.getMonth(), 1).toISOString();
    Promise.all([
      A.fetch(BASE + 'impegni?select=id,stato,pezzo,pezzi,modello,codice,cliente_nome,cliente_cognome,data,sede&stato=neq.chiuso&order=created_at.desc' + sede, { headers: {} }).then(function (r) { return r.ok ? r.json() : []; }),
      A.fetch(BASE + 'ordini?select=id,total,created_at&created_at=gte.' + encodeURIComponent(inizio) + sede, { headers: {} }).then(function (r) { return r.ok ? r.json() : []; })
    ]).then(function (res) {
      var imp = res[0] || [], ord = res[1] || [];
      var arr = imp.filter(function (x) { return x.stato === 'arrivato'; }), daOrd = imp.filter(function (x) { return x.stato === 'da_ordinare'; });
      conta($('s-imp'), imp.length);
      $('s-imp-l').textContent = (imp.length === 1 ? 'impegno aperto' : 'impegni aperti') + (arr.length ? ' · ' + arr.length + ' da avvisare' : '');
      conta($('s-ord'), ord.length);
      $('s-ord-l').textContent = (ord.length === 1 ? 'ordine' : 'ordini') + ' questo mese' + (ord.length ? ' · ' + euro(ord.reduce(function (a, o) { return a + (Number(o.total) || 0); }, 0)) : '');
      var todo = arr.map(function (x) { return [x, 'arr']; }).concat(daOrd.map(function (x) { return [x, 'ord']; })).slice(0, 6);
      $('todo').innerHTML = todo.length ? todo.map(function (t) {
        var x = t[0], a = t[1] === 'arr';
        return '<li><a href="./impegni/"><span class="dot" style="background:' + (a ? '#0a7d32' : '#c7c7cc') + '"></span><span class="tx"><b>' + esc(pezzi(x)) + ' · ' + esc(x.modello || x.codice || '') + '</b><span>' + esc(((x.cliente_nome || '') + ' ' + (x.cliente_cognome || '')).trim()) + (A.isAdmin() ? ' · ' + esc(x.sede) : '') + '</span></span><span class="pill ' + (a ? 'p-arr' : 'p-ord') + '">' + (a ? 'Avvisa cliente' : 'Da ordinare') + '</span></a></li>';
      }).join('') : '<li class="empty">Niente in sospeso. Ottimo lavoro.</li>';
    }).catch(function () { $('todo').innerHTML = '<li class="empty">Non riesco a leggere i dati: controlla la connessione.</li>'; });
  }

  function refresh() { header(); magazzino(); dati(); }
  ['igauth:login', 'igauth:sede'].forEach(function (e) { window.addEventListener(e, refresh); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh); else refresh();
})();
