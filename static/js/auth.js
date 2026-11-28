/* Accesso con utente e password (Supabase Auth) per tutta l'app.
   - Un account unico per i negozi: al primo accesso il dispositivo sceglie la sua sede.
   - Un account amministratore: vede tutte le sedi e il pannello di controllo.
   Espone window.IGAuth. */
(function () {
  'use strict';

  var SB_URL = 'https://veirkdcidicngnbomgel.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZlaXJrZGNpZGljbmduYm9tZ2VsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODMwODU0OTAsImV4cCI6MjA5ODY2MTQ5MH0.kjrSrlCNIZg9B7luoMwttCFeQy3GhoN-XY_SEfBqfnE';
  var DOMINIO = 'igroupsrl.it';          // "negozi" -> negozi@igroupsrl.it
  var ADMIN_EMAIL = 'admin@igroupsrl.it';
  var KEY_SESSION = 'ig_auth_v1';
  var KEY_SEDE = 'ig_sede_v1';

  var SEDI = ['Siena', 'Pisa', 'Torino', 'Brescia', 'Appia', 'Pescara', 'Roma Tuscolana', 'Roma Talenti',
    'Nardò', 'Maglie', 'Gallipoli', 'Lecce', 'Taranto'];

  var opts = window.IGAuthOptions || {};   // { requireAdmin: true } nel pannello

  /* ---------- sessione ---------- */
  function getSession() { try { return JSON.parse(localStorage.getItem(KEY_SESSION)); } catch (e) { return null; } }
  function setSession(s) { try { if (s) localStorage.setItem(KEY_SESSION, JSON.stringify(s)); else localStorage.removeItem(KEY_SESSION); } catch (e) {} }
  function getSede() { try { return localStorage.getItem(KEY_SEDE) || ''; } catch (e) { return ''; } }
  function setSede(s) { try { localStorage.setItem(KEY_SEDE, s); } catch (e) {} }

  function email() { var s = getSession(); return s && s.user ? (s.user.email || '').toLowerCase() : ''; }
  function isAdmin() { return email() === ADMIN_EMAIL; }
  function isLogged() { var s = getSession(); return !!(s && s.access_token); }
  function ready() { return isLogged() && (isAdmin() || !!getSede()); }

  function storeSession(data) {
    setSession({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
      user: { email: data.user && data.user.email }
    });
  }

  function authCall(grant, body) {
    return window.fetch(SB_URL + '/auth/v1/token?grant_type=' + grant, {
      method: 'POST',
      headers: { apikey: SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error_description || j.msg || j.error || ('http ' + r.status)); e.status = r.status; throw e; }
        return j;
      });
    });
  }

  var refreshing = null;
  function refresh() {
    var s = getSession();
    if (!s || !s.refresh_token) return Promise.reject(new Error('no session'));
    if (!refreshing) {
      refreshing = authCall('refresh_token', { refresh_token: s.refresh_token })
        .then(function (d) { storeSession(d); refreshing = null; return true; })
        .catch(function (e) {
          refreshing = null;
          if (e.status === 400 || e.status === 401) { setSession(null); showLogin('La sessione è scaduta: accedi di nuovo.'); }
          throw e;
        });
    }
    return refreshing;
  }

  function ensureFresh() {
    var s = getSession();
    if (!s) return Promise.reject(new Error('no session'));
    if (s.expires_at - 60 > Date.now() / 1000) return Promise.resolve(true);
    return refresh();
  }

  /* fetch verso il database con il token dell'utente */
  function dbFetch(url, init) {
    init = init || {};
    function go() {
      var s = getSession();
      var h = {};
      var src = init.headers || {};
      for (var k in src) h[k] = src[k];
      h.apikey = SB_KEY;
      h.Authorization = 'Bearer ' + (s ? s.access_token : SB_KEY);
      var o = {};
      for (var j in init) o[j] = init[j];
      o.headers = h;
      return window.fetch(url, o);
    }
    if (!isLogged()) return Promise.reject(new Error('not logged'));
    return ensureFresh().then(go).then(function (r) {
      if (r.status !== 401) return r;
      return refresh().then(go);
    });
  }

  /* ---------- interfaccia di accesso ---------- */
  var root, mode = 'login';

  function injectStyle() {
    if (document.getElementById('ig-auth-style')) return;
    var css = ''
      + '#ig-auth{position:fixed;inset:0;z-index:2147483000;background:#f5f5f7;display:none;align-items:center;justify-content:center;padding:24px 16px;overflow-y:auto;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Inter",system-ui,sans-serif;color:#1d1d1f;-webkit-font-smoothing:antialiased}'
      + '#ig-auth.open{display:flex}'
      + '.ig-box{width:100%;max-width:380px;background:#fff;border-radius:28px;padding:32px 28px 28px;box-shadow:0 10px 40px rgba(0,0,0,.08)}'
      + '.ig-logo{width:56px;height:56px;border-radius:14px;display:block;margin:0 auto 16px}'
      + '.ig-box h1{font-size:26px;font-weight:600;letter-spacing:-.02em;text-align:center;margin:0 0 6px}'
      + '.ig-box p.ig-sub{font-size:14px;color:#6e6e73;text-align:center;margin:0 0 22px;line-height:1.4}'
      + '.ig-f{display:flex;flex-direction:column;gap:5px;margin-bottom:12px}'
      + '.ig-f label{font-size:12px;color:#6e6e73}'
      + '.ig-f input{width:100%;box-sizing:border-box;border:1px solid #d2d2d7;border-radius:12px;padding:13px 14px;font:inherit;font-size:16px;outline:none;background:#fff;color:#1d1d1f}'
      + '.ig-f input:focus{border-color:#0071e3;box-shadow:0 0 0 3px rgba(0,113,227,.18)}'
      + '.ig-btn{width:100%;border:0;border-radius:980px;padding:14px;font:inherit;font-size:16px;font-weight:500;background:#0071e3;color:#fff;cursor:pointer;margin-top:6px}'
      + '.ig-btn:disabled{opacity:.6;cursor:default}'
      + '.ig-err{min-height:18px;font-size:13px;color:#e30000;text-align:center;margin-top:12px}'
      + '.ig-sedi{display:grid;grid-template-columns:1fr 1fr;gap:8px}'
      + '.ig-sede{border:1px solid #d2d2d7;background:#fff;border-radius:12px;padding:12px 8px;font:inherit;font-size:14px;cursor:pointer;color:#1d1d1f}'
      + '.ig-sede:hover{border-color:#0071e3;color:#0071e3}'
      + '.ig-link{display:block;margin:16px auto 0;border:0;background:none;color:#0071e3;font:inherit;font-size:14px;cursor:pointer}'
      + '#ig-bar{max-width:1280px;margin:0 auto;padding:18px 24px 28px;font:13px -apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif;color:#86868b;display:flex;gap:6px 16px;flex-wrap:wrap;justify-content:center;align-items:center}'
      + '#ig-bar b{color:#1d1d1f;font-weight:600}'
      + '#ig-bar button,#ig-bar a{border:0;background:none;color:#0071e3;font:inherit;cursor:pointer;padding:0;text-decoration:none}';
    var st = document.createElement('style');
    st.id = 'ig-auth-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function logoSrc() {
    var base = (document.querySelector('link[rel="apple-touch-icon"]') || {}).href;
    return base || '';
  }

  function render(msg) {
    var logo = logoSrc() ? '<img class="ig-logo" src="' + esc(logoSrc()) + '" alt="">' : '';
    if (mode === 'sede') {
      root.innerHTML = '<div class="ig-box">' + logo
        + '<h1>Quale sede?</h1><p class="ig-sub">Scegli il negozio di questo dispositivo. Vedrai gli impegni e gli ordini di questa sede.</p>'
        + '<div class="ig-sedi">' + SEDI.map(function (s) { return '<button type="button" class="ig-sede" data-sede="' + esc(s) + '">' + esc(s) + '</button>'; }).join('') + '</div>'
        + '<button type="button" class="ig-link" data-act="logout">Esci</button></div>';
      return;
    }
    if (mode === 'need-admin') {
      root.innerHTML = '<div class="ig-box">' + logo
        + '<h1>Serve l\'accesso amministratore</h1><p class="ig-sub">Sei entrato con l\'account dei negozi. Il pannello di controllo è riservato all\'amministratore.</p>'
        + '<button type="button" class="ig-btn" data-act="logout">Accedi come amministratore</button>'
        + '<a class="ig-link" style="text-align:center;text-decoration:none" href="../">Torna al listino</a></div>';
      return;
    }
    root.innerHTML = '<form class="ig-box" id="ig-form" autocomplete="on">' + logo
      + '<h1>' + (opts.requireAdmin ? 'Pannello di controllo' : 'Accedi') + '</h1>'
      + '<p class="ig-sub">' + (opts.requireAdmin ? 'Accesso riservato all\'amministratore.' : 'Inserisci utente e password del negozio.') + '</p>'
      + '<div class="ig-f"><label for="ig-user">Utente</label><input id="ig-user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>'
      + '<div class="ig-f"><label for="ig-pass">Password</label><input id="ig-pass" name="password" type="password" autocomplete="current-password" required></div>'
      + '<button class="ig-btn" type="submit" id="ig-go">Accedi</button>'
      + '<div class="ig-err" id="ig-err">' + esc(msg || '') + '</div></form>';
  }

  function showLogin(msg) { mode = 'login'; build(); render(msg); root.classList.add('open'); var u = document.getElementById('ig-user'); if (u) setTimeout(function () { u.focus(); }, 50); }
  function showSede() { mode = 'sede'; build(); render(); root.classList.add('open'); }
  function hide() { if (root) root.classList.remove('open'); }

  function afterLogin(first) {
    if (opts.requireAdmin && !isAdmin()) { mode = 'need-admin'; build(); render(); root.classList.add('open'); return; }
    if (!isAdmin() && !getSede()) { showSede(); return; }
    hide();
    renderBar();
    if (first) window.dispatchEvent(new CustomEvent('igauth:login', { detail: { email: email(), sede: getSede(), admin: isAdmin() } }));
  }

  function onSubmit(e) {
    e.preventDefault();
    var u = document.getElementById('ig-user').value.trim().toLowerCase();
    var p = document.getElementById('ig-pass').value;
    var err = document.getElementById('ig-err');
    var btn = document.getElementById('ig-go');
    if (!u || !p) { err.textContent = 'Inserisci utente e password.'; return; }
    var mail = u.indexOf('@') >= 0 ? u : u + '@' + DOMINIO;
    btn.disabled = true; btn.textContent = 'Accesso…'; err.textContent = '';
    authCall('password', { email: mail, password: p })
      .then(function (d) { storeSession(d); afterLogin(true); })
      .catch(function (ex) {
        btn.disabled = false; btn.textContent = 'Accedi';
        err.textContent = (ex.status === 400 || ex.status === 401) ? 'Utente o password non corretti.' : 'Accesso non riuscito: controlla la connessione e riprova.';
      });
  }

  function logout() {
    var s = getSession();
    if (s && s.access_token) {
      window.fetch(SB_URL + '/auth/v1/logout', { method: 'POST', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + s.access_token } }).catch(function () {});
    }
    setSession(null);
    window.dispatchEvent(new CustomEvent('igauth:logout'));
    renderBar();
    showLogin();
  }

  function build() {
    if (root) return;
    injectStyle();
    root = document.createElement('div');
    root.id = 'ig-auth';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    document.body.appendChild(root);
    root.addEventListener('submit', onSubmit);
    root.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.getAttribute('data-act') === 'logout') { logout(); return; }
      var sd = b.getAttribute('data-sede');
      if (sd) {
        var had = !!getSede();
        setSede(sd);
        hide();
        renderBar();
        window.dispatchEvent(new CustomEvent(had ? 'igauth:sede' : 'igauth:login', { detail: { email: email(), sede: sd, admin: isAdmin() } }));
      }
    });
  }

  /* riga in fondo alla pagina: chi è collegato, cambio sede, esci */
  function renderBar() {
    if (opts.noBar) return;
    var bar = document.getElementById('ig-bar');
    if (!isLogged()) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'ig-bar'; document.body.appendChild(bar); }
    bar.innerHTML = isAdmin()
      ? '<span>Collegato come <b>amministratore</b></span><a href="./controllo/">Pannello di controllo</a><button type="button" data-ig="logout">Esci</button>'
      : '<span>Sede <b>' + esc(getSede()) + '</b></span><button type="button" data-ig="sede">Cambia sede</button><button type="button" data-ig="logout">Esci</button>';
    bar.onclick = function (e) {
      var a = e.target.getAttribute('data-ig');
      if (a === 'logout') logout();
      if (a === 'sede') showSede();
    };
  }

  window.IGAuth = {
    url: SB_URL,
    fetch: dbFetch,
    isLogged: isLogged,
    isAdmin: isAdmin,
    ready: ready,
    email: email,
    sede: getSede,
    sedi: SEDI.slice(),
    logout: logout
  };

  function init() {
    build();
    if (!isLogged()) { showLogin(); return; }
    ensureFresh().then(function () { afterLogin(false); }).catch(function () { if (!isLogged()) return; afterLogin(false); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
