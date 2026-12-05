/* IGroup Staff · Home: saluto, numeri dei tre lavori e talloncini "In sospeso" */
(function () {
  'use strict';
  var BASE = 'https://veirkdcidicngnbomgel.supabase.co/rest/v1/';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function euro(n) { return '€' + (Number(n) || 0).toLocaleString('it-IT', { maximumFractionDigits: 0 }); }
  function giorni(iso) {
    var d = new Date(iso), oggi = new Date(); oggi.setHours(0, 0, 0, 0);
    return Math.round((oggi - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
  }
  function quando(iso) { var g = giorni(iso); return g <= 0 ? 'oggi' : g === 1 ? 'ieri' : g + ' giorni fa'; }
  function dataBreve(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p[2] + '/' + p[1]; }
  function pezzi(x) { var p = x.pezzi && x.pezzi.length ? x.pezzi : [{ pezzo: x.pezzo }]; return p.map(function (y) { return y.pezzo; }).join(' e '); }
  var MESE = new Date().toLocaleDateString('it-IT', { month: 'long' });

  function header() {
    var h = new Date().getHours();
    var saluto = h < 5 ? 'Buonasera' : h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
    var A = window.IGAuth, chi = A && A.isLogged() ? (A.isAdmin() ? '' : A.sede()) : '';
    $('hello').textContent = saluto + (chi ? ', ' + chi : '');
    $('date').textContent = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
    $('admin').hidden = !(A && A.isAdmin());
  }

  function magazzino() {
    var sent = load('mag_inviati_v1', []);
    if (sent.length) { $('s-mag').textContent = quando(sent[0].ts); $('s-mag-l').textContent = 'l\'ultimo ordine, ' + sent[0].pezzi + (sent[0].pezzi === 1 ? ' pezzo' : ' pezzi'); }
    else { $('s-mag').textContent = '0'; $('s-mag-l').textContent = 'ordini inviati da questo dispositivo'; }
  }

  function ticket(x, arrivato, admin) {
    var cliente = ((x.cliente_nome || '') + ' ' + (x.cliente_cognome || '')).trim() || 'Cliente';
    return '<li><div class="ticket"><a href="./impegni/">'
      + '<div class="t-top"><span>' + esc(admin ? x.sede : 'Aperto ' + quando(x.data)) + '</span><span>' + esc(dataBreve(x.data)) + '</span></div>'
      + '<p class="t-part">' + esc(pezzi(x)) + '</p>'
      + '<p class="t-dev">' + esc([x.modello, x.codice].filter(Boolean).join(', ') || 'Dispositivo') + '</p>'
      + '<p class="t-who">' + esc(cliente) + '</p>'
      + '<span class="stamp ' + (arrivato ? 'avvisa' : 'ordina') + '">' + (arrivato ? 'Avvisa' : 'Da ordinare') + '</span>'
      + '</a></div></li>';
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
      $('s-imp').textContent = imp.length;
      $('s-imp-l').textContent = imp.length === 1 ? 'aperto' : 'aperti';
      var f = $('s-imp-f'); f.hidden = !arr.length; f.textContent = arr.length + (arr.length === 1 ? ' da avvisare' : ' da avvisare');
      $('s-ord').textContent = ord.length;
      var tot = ord.reduce(function (a, o) { return a + (Number(o.total) || 0); }, 0);
      $('s-ord-l').textContent = (ord.length === 1 ? 'ordine' : 'ordini') + ' a ' + MESE + (ord.length ? ', ' + euro(tot) : '');
      var list = arr.map(function (x) { return [x, true]; }).concat(daOrd.map(function (x) { return [x, false]; })).slice(0, 6);
      var box = $('todo');
      box.innerHTML = list.length ? list.map(function (t) { return ticket(t[0], t[1], A.isAdmin()); }).join('')
        : '<li class="empty"><b>Niente in sospeso</b>Nessun pezzo da ordinare e nessun cliente da avvisare.</li>';
      // stampa: un talloncino dopo l'altro
      Array.prototype.forEach.call(box.querySelectorAll('.ticket'), function (el, i) { el.style.animationDelay = (i * 90) + 'ms'; el.classList.add('in'); });
    }).catch(function () { $('todo').innerHTML = '<li class="empty"><b>Impegni non disponibili</b>Non riesco a leggere il database: controlla la connessione e ricarica la pagina.</li>'; });
  }

  /* orologio: aggiornato ogni secondo, data e saluto cambiano da soli */
  var ultimoGiorno = '';
  function due(n) { return (n < 10 ? '0' : '') + n; }
  function tick() {
    var d = new Date();
    $('c-h').textContent = due(d.getHours());
    $('c-m').textContent = due(d.getMinutes());
    $('c-s').textContent = due(d.getSeconds());
    var sep = document.querySelector('.clock .sep'); if (sep) sep.classList.toggle('off', d.getSeconds() % 2 === 1);
    var g = d.toDateString();
    if (g !== ultimoGiorno || d.getMinutes() === 0 && d.getSeconds() === 0) { ultimoGiorno = g; header(); }
    setTimeout(tick, 1000 - d.getMilliseconds() + 5);
  }

  function refresh() { header(); magazzino(); dati(); }
  tick();
  ['igauth:login', 'igauth:sede'].forEach(function (e) { window.addEventListener(e, refresh); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh); else refresh();
})();
