/* ============================================================
   PhraseRecovery-Bot — app.js (v8)
   Full rewrite: preserves all v7 behaviour, adds
     • Rich live-recovery feed (sender → receiver, amount, USD, time)
     • Watch-wallet registry (unlimited, per-account, live balances)
     • Crypto-only subscription checkout (credit disabled)
     • Tx-hash + screenshot upload → "under review" pending claim
     • Dashboard pending-claim cards with auto-approve
     • Instructor override via ?instructor=1
   ============================================================ */
(function () {
  'use strict';

  /* ============================================================
     1. UTILITIES
     ============================================================ */
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v === undefined || v === null || v === false) continue;
        if (k === 'className') node.className = v;
        else if (k === 'innerHTML') node.innerHTML = v;
        else if (k === 'textContent') node.textContent = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else node.setAttribute(k, v);
      }
    }
    if (children) {
      (Array.isArray(children) ? children : [children]).forEach(c => {
        if (c === null || c === undefined || c === false) return;
        node.appendChild(
          typeof c === 'string' || typeof c === 'number'
            ? document.createTextNode(String(c))
            : c
        );
      });
    }
    return node;
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  const randHex = n => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  function short(addr, front, back) {
    if (!addr) return '';
    const f = front || 8, b = back || 6;
    return addr.length <= f + b + 1 ? addr : addr.slice(0, f) + '…' + addr.slice(-b);
  }
  function fmtDuration(sec) {
    if (sec < 60) return sec + 's';
    const m = Math.floor(sec / 60), s = sec % 60;
    return s ? `${m}m ${s}s` : `${m}m`;
  }
  function fmtMoney(n) {
    return '$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  function fmtDate(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) +
        ' · ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    } catch (e) { return '—'; }
  }
  function fmtDateShort(iso) {
    try { return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
    catch (e) { return '—'; }
  }
  function fmtAgo(iso) {
    const diff = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (diff < 5) return 'just now';
    if (diff < 60) return diff + 's ago';
    if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
    if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
    return Math.floor(diff / 86400) + 'd ago';
  }

  let toastTimer;
  function toast(msg, type) {
    const t = document.getElementById('toast');
    if (!t) return;
    clearTimeout(toastTimer);
    const icon = type === 'warn' ? 'fa-triangle-exclamation'
      : type === 'error' ? 'fa-circle-exclamation'
      : 'fa-circle-check';
    t.innerHTML = '<i class="fa-solid ' + icon + '"></i><span></span>';
    t.querySelector('span').textContent = msg;
    t.classList.add('show');
    toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }
  function copy(text, message) {
    const successMsg = message || 'Copied to clipboard';
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text)
        .then(() => toast(successMsg))
        .catch(() => toast('Copy failed', 'error'));
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.top = '-1000px';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(successMsg); }
    catch (e) { toast('Copy failed', 'error'); }
    ta.remove();
  }

  function fnv1a(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ============================================================
     2. PLANS
     ============================================================ */
  const PLANS = {
    basic: {
      id: 'basic', name: 'Basic', tagline: 'Free starter tier',
      price: 0, period: 'month', wordLimit: 11, runLimit: 3,
      icon: 'fa-seedling',
      features: [
        '11-word recovery (word 12 locked)',
        '3 recovery runs per month',
        'Live mainnet scans',
        'Ethereum, BSC, Polygon, Bitcoin',
        'Basic dashboard &amp; history',
        'Community support',
      ],
      lockedFeats: [
        'Full 12-word phrase',
        'History export',
        '2FA &amp; security tools',
        'Lost email recovery',
        'API access',
      ],
    },
    standard: {
      id: 'standard', name: 'Standard', tagline: 'For active forensic teams',
      price: 100, period: 'month', wordLimit: 12, runLimit: 25,
      featured: true, icon: 'fa-shield-halved',
      features: [
        'Full 12-word recovery',
        '25 recovery runs per month',
        'Priority derivation engine',
        'History export (JSON / CSV)',
        '2FA &amp; email change tools',
        'API key issuance',
        'Priority support',
      ],
      lockedFeats: [
        'Lost email recovery',
        'Batch wallet recovery',
        'Webhook integration',
        'Unlimited runs',
      ],
    },
    premium: {
      id: 'premium', name: 'Premium', tagline: 'For enterprise security labs',
      price: 250, period: 'month', wordLimit: 12, runLimit: Infinity,
      icon: 'fa-crown',
      features: [
        'Full 12-word recovery',
        'Unlimited recovery runs',
        'Lost email recovery',
        'Batch wallet recovery',
        'API key management',
        'Webhook integration',
        'Dedicated engineer',
        'All Standard features',
      ],
      lockedFeats: [],
    },
  };
  const PLAN_LIST = [PLANS.basic, PLANS.standard, PLANS.premium];

  /* ============================================================
     3. PAYMENT CONFIG (crypto-only checkout)
     ------------------------------------------------------------
     Addresses are rendered literally as supplied. Validation is
     performed per-chain so students can spot truncated hashes.
     ============================================================ */
  const PAYMENT_CONFIG = {
    assets: [
      { id: 'eth', name: 'Ethereum', ticker: 'ETH', icon: 'fa-brands fa-ethereum',
        color: '#627eea', address: '0x8035952337',
        explorer: 'https://etherscan.io/tx/', chain: 'evm' },
      { id: 'bnb', name: 'BNB Smart Chain', ticker: 'BNB', icon: 'fa-solid fa-cubes',
        color: '#f3ba2f', address: '0x8035952337',
        explorer: 'https://bscscan.com/tx/', chain: 'evm' },
      { id: 'pol', name: 'Polygon', ticker: 'POL', icon: 'fa-solid fa-hexagon-nodes',
        color: '#8247e5', address: '8035952337',
        explorer: 'https://polygonscan.com/tx/', chain: 'evm' },
      { id: 'btc', name: 'Bitcoin', ticker: 'BTC', icon: 'fa-brands fa-bitcoin',
        color: '#f7931a', address: '7086949445',
        explorer: 'https://mempool.space/tx/', chain: 'btc' },
    ],
    autoReviewMs: 10 * 60 * 1000, // 10 minutes
  };

  // Per-chain format check — returns {valid, hint}
  function validatePaymentAddress(asset) {
    if (!asset) return { valid: false, hint: '' };
    const a = asset.address;
    if (asset.chain === 'evm') {
      const ok = /^0x[a-fA-F0-9]{40}$/.test(a);
      return { valid: ok, hint: ok ? 'Valid EVM address format.' : 'Expected 42 characters starting with 0x.' };
    }
    if (asset.chain === 'btc') {
      const legacy = /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(a);
      const bech = /^bc1[a-zA-HJ-NP-Z0-9]{25,62}$/.test(a);
      const ok = legacy || bech;
      return { valid: ok, hint: ok ? 'Valid Bitcoin address format.' : 'Expected a legacy (26–35) or bech32 (42–62) address.' };
    }
    return { valid: false, hint: 'Unknown chain.' };
  }

  /* ============================================================
     4. STORAGE + AUTH
     ============================================================ */
  const STORAGE = {
    users: 'prb:v8:users',
    session: 'prb:v8:session',
    history: 'prb:v8:history:',
    watchlist: 'prb:v8:watch:',
    payments: 'prb:v8:pay:',
    legacy: [
      'prb_users_v1', 'prb_session_v1', 'prb_history_v1_',
      'prb:v6:users', 'prb:v6:session', 'prb:v6:otp',
      'prb:v7:users', 'prb:v7:session',
    ],
  };
  function wipeLegacy() {
    try {
      STORAGE.legacy.forEach(k => localStorage.removeItem(k));
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        if (k.startsWith('prb_history_v1_') ||
            k.startsWith('prb:v6:history:') ||
            k.startsWith('prb:v7:history:')) {
          toRemove.push(k);
        }
      }
      toRemove.forEach(k => localStorage.removeItem(k));
    } catch (e) {}
  }
  wipeLegacy();

  const SALT = 'prb_sandbox_v8';
  function hashPassword(pw) {
    const s = SALT + pw + SALT;
    const h1 = fnv1a(s).toString(16).padStart(8, '0');
    const h2 = fnv1a(s + h1).toString(16).padStart(8, '0');
    return h1 + h2;
  }

  const Auth = (function () {
    function getUsers() {
      try { return JSON.parse(localStorage.getItem(STORAGE.users) || '[]'); }
      catch (e) { return []; }
    }
    function saveUsers(list) {
      try { localStorage.setItem(STORAGE.users, JSON.stringify(list)); } catch (e) {}
    }
    function getSession() {
      try { return JSON.parse(localStorage.getItem(STORAGE.session) || 'null'); }
      catch (e) { return null; }
    }
    function saveSession(s) {
      try { s ? localStorage.setItem(STORAGE.session, JSON.stringify(s)) : localStorage.removeItem(STORAGE.session); }
      catch (e) {}
    }
    function nextMonthStart() {
      const d = new Date();
      d.setMonth(d.getMonth() + 1);
      d.setDate(1); d.setHours(0, 0, 0, 0);
      return d.getTime();
    }
    function getCurrentUser() {
      const s = getSession();
      if (!s || !s.userId) return null;
      const u = getUsers().find(x => x.id === s.userId);
      if (!u) return null;
      if (u.runsResetAt && Date.now() > u.runsResetAt) {
        u.runsUsed = 0;
        u.runsResetAt = nextMonthStart();
        const all = getUsers();
        const idx = all.findIndex(x => x.id === u.id);
        if (idx >= 0) { all[idx] = u; saveUsers(all); }
      }
      return u;
    }
    function signup(name, email, password) {
      const users = getUsers();
      const ne = String(email || '').trim().toLowerCase();
      if (!name || !name.trim()) return { ok: false, error: 'Please enter your name.' };
      if (!ne) return { ok: false, error: 'Please enter an email address.' };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ne)) return { ok: false, error: 'Please enter a valid email address.' };
      if (!password || password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' };
      if (users.some(u => u.email === ne)) return { ok: false, error: 'An account with this email already exists.' };
      const user = {
        id: 'usr_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
        name: name.trim(), email: ne, passHash: hashPassword(password),
        plan: 'basic', planSince: new Date().toISOString(),
        runsUsed: 0, runsResetAt: nextMonthStart(),
        twoFA: false, apiKey: null,
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      saveUsers(users);
      saveSession({ userId: user.id, loggedInAt: new Date().toISOString() });
      return { ok: true, user };
    }
    function login(email, password) {
      const users = getUsers();
      const ne = String(email || '').trim().toLowerCase();
      const user = users.find(u => u.email === ne);
      if (!user) return { ok: false, error: 'No account found for that email.' };
      if (user.passHash !== hashPassword(password || '')) return { ok: false, error: 'Incorrect password.' };
      saveSession({ userId: user.id, loggedInAt: new Date().toISOString() });
      return { ok: true, user };
    }
    function validateLogin(email, password) {
      const users = getUsers();
      const ne = String(email || '').trim().toLowerCase();
      const user = users.find(u => u.email === ne);
      if (!user) return { ok: false, error: 'No account found for that email.' };
      if (user.passHash !== hashPassword(password || '')) return { ok: false, error: 'Incorrect password.' };
      return { ok: true };
    }
    function validateSignup(name, email, password, confirm) {
      const ne = String(email || '').trim().toLowerCase();
      if (!name || !name.trim()) return { ok: false, error: 'Please enter your name.' };
      if (!ne) return { ok: false, error: 'Please enter an email address.' };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ne)) return { ok: false, error: 'Please enter a valid email address.' };
      if (password !== confirm) return { ok: false, error: 'Passwords do not match.' };
      if (!password || password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' };
      const users = getUsers();
      if (users.some(u => u.email === ne)) return { ok: false, error: 'An account with this email already exists.' };
      return { ok: true };
    }
    function logout() { saveSession(null); }
    function updateUser(mutator) {
      const cur = getCurrentUser();
      if (!cur) return null;
      const users = getUsers();
      const idx = users.findIndex(u => u.id === cur.id);
      if (idx < 0) return null;
      const updated = mutator(users[idx]) || users[idx];
      users[idx] = updated;
      saveUsers(users);
      return updated;
    }
    function setPlan(planId) {
      return updateUser(u => {
        u.plan = planId;
        u.planSince = planId ? new Date().toISOString() : null;
        return u;
      });
    }
    function getPlan(user) {
      if (!user) return null;
      return PLANS[user.plan] || null;
    }
    function getQuota(user) {
      if (!user) return { used: 0, limit: 0, remaining: 0, unlimited: false };
      const plan = PLANS[user.plan];
      if (!plan) return { used: 0, limit: 0, remaining: 0, unlimited: false };
      if (plan.runLimit === Infinity) return { used: user.runsUsed || 0, limit: Infinity, remaining: Infinity, unlimited: true };
      const used = user.runsUsed || 0;
      return { used, limit: plan.runLimit, remaining: Math.max(0, plan.runLimit - used), unlimited: false };
    }
    function canCompleteRecovery(user, wordCount) {
      if (!user) return { ok: false, reason: 'not-signed-in' };
      const plan = PLANS[user.plan];
      if (!plan) return { ok: false, reason: 'no-plan' };
      if (wordCount > plan.wordLimit) return { ok: false, reason: 'word-limit', plan };
      const q = getQuota(user);
      if (!q.unlimited && q.remaining <= 0) return { ok: false, reason: 'quota', plan, quota: q };
      return { ok: true, plan, quota: q };
    }
    function recordRun() {
      const cur = getCurrentUser();
      if (!cur) return;
      updateUser(u => {
        if (!u.runsResetAt || Date.now() > u.runsResetAt) u.runsResetAt = nextMonthStart();
        u.runsUsed = (u.runsUsed || 0) + 1;
        return u;
      });
    }
    function getHistory(userId) {
      try { return JSON.parse(localStorage.getItem(STORAGE.history + userId) || '[]'); }
      catch (e) { return []; }
    }
    function addHistory(userId, entry) {
      const list = getHistory(userId);
      list.unshift(entry);
      if (list.length > 100) list.length = 100;
      try { localStorage.setItem(STORAGE.history + userId, JSON.stringify(list)); } catch (e) {}
    }
    function clearHistory(userId) {
      try { localStorage.removeItem(STORAGE.history + userId); } catch (e) {}
    }

    /* ---- Watchlist (per-account) ---- */
    function getWatchlist(userId) {
      if (!userId) return null;
      try { return JSON.parse(localStorage.getItem(STORAGE.watchlist + userId) || '[]'); }
      catch (e) { return []; }
    }
    function saveWatchlist(userId, list) {
      if (!userId) return;
      try { localStorage.setItem(STORAGE.watchlist + userId, JSON.stringify(list)); } catch (e) {}
    }
    function addWatch(userId, item) {
      const list = getWatchlist(userId) || [];
      if (list.some(w => w.address.toLowerCase() === item.address.toLowerCase() && w.network === item.network)) return false;
      item.id = 'w_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
      item.addedAt = new Date().toISOString();
      list.unshift(item);
      saveWatchlist(userId, list);
      return true;
    }
    function removeWatch(userId, id) {
      const list = (getWatchlist(userId) || []).filter(w => w.id !== id);
      saveWatchlist(userId, list);
    }

    /* ---- Payments (pending claims) ---- */
    function getPayments(userId) {
      if (!userId) return [];
      try { return JSON.parse(localStorage.getItem(STORAGE.payments + userId) || '[]'); }
      catch (e) { return []; }
    }
    function savePayments(userId, list) {
      if (!userId) return;
      try { localStorage.setItem(STORAGE.payments + userId, JSON.stringify(list)); } catch (e) {}
    }
    function addPayment(userId, claim) {
      const list = getPayments(userId);
      claim.id = 'pay_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
      claim.submittedAt = new Date().toISOString();
      claim.status = 'examining';
      list.unshift(claim);
      savePayments(userId, list);
      return claim;
    }
    function updatePayment(userId, id, patch) {
      const list = getPayments(userId);
      const idx = list.findIndex(p => p.id === id);
      if (idx < 0) return null;
      list[idx] = Object.assign({}, list[idx], patch);
      savePayments(userId, list);
      return list[idx];
    }
    function getPendingPayment(userId) {
      return getPayments(userId).find(p => p.status === 'examining') || null;
    }

    return {
      signup, login, validateLogin, validateSignup, logout,
      getCurrentUser, updateUser, setPlan, getPlan,
      getQuota, canCompleteRecovery, recordRun,
      getHistory, addHistory, clearHistory,
      getWatchlist, addWatch, removeWatch,
      getPayments, addPayment, updatePayment, getPendingPayment,
    };
  })();

  /* ============================================================
     5. SEEDED HOUSE WATCHLIST (shown when signed-out)
     ------------------------------------------------------------
     Public, well-known watch-only addresses. Signed-out users
     can click "Use this wallet" to try the console; persistence
     requires an account.
     ============================================================ */
  const HOUSE_WATCHLIST = [
    { network: 'ethereum', label: 'Vitalik · Public Wallet',
      address: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045' },
    { network: 'ethereum', label: 'Binance Hot Wallet 20',
      address: '0xF977814e90dA44bFA03b6295A0616a897441aceC' },
    { network: 'bsc', label: 'BSC · Known Whale',
      address: '0x8894E0a0c962CB723c1976a4421c95949bE2D4E3' },
    { network: 'polygon', label: 'Polygon · Bridge',
      address: '0x40ec5B33f54e0E8A33A975908C5BA1c14e5BbbDf' },
    { network: 'bitcoin', label: 'Genesis Address',
      address: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa' },
    { network: 'bitcoin', label: 'Bitfinex Cold',
      address: '3JZq4atUahhuA9rLhXLMhhTo133J9rF97j' },
  ];

  /* ============================================================
     6. ROUTER
     ============================================================ */
  const PAGES = ['home', 'console', 'plans', 'technology', 'security', 'developers', 'contact', 'login', 'dashboard'];
  const PROTECTED = ['dashboard', 'console'];
  let wizardMounted = false;
  let pendingRedirect = null;

  function showPage(name) {
    if (!PAGES.includes(name)) name = 'home';
    if (name === 'login' && Auth.getCurrentUser()) name = 'dashboard';
    if (PROTECTED.includes(name) && !Auth.getCurrentUser()) {
      pendingRedirect = name;
      name = 'login';
    }
    document.querySelectorAll('[data-page-content]').forEach(p => {
      p.hidden = p.dataset.pageContent !== name;
    });
    document.querySelectorAll('.nav-link[data-page]').forEach(p => {
      p.classList.toggle('active', p.dataset.page === name);
    });
    if (name === 'console') {
      if (!wizardMounted) wizardMounted = true;
      else state.scanToken++;
      renderWatchRegistry();
      render();
    }
    if (name === 'dashboard') {
      checkPendingClaims();
      renderPaymentClaims();
      renderDashboard();
    }
    if (name === 'plans') {
      checkPendingClaims();
      renderPayStatus();
      renderPlansPage();
    }
    if (name === 'login') setupAuthPageState();
    closeMenu();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.querySelectorAll('[data-page]').forEach(node => {
    node.addEventListener('click', function (e) {
      if (node.tagName === 'A' || node.tagName === 'BUTTON') e.preventDefault();
      showPage(node.dataset.page);
    });
  });
  document.querySelectorAll('[data-legal]').forEach(node => {
    node.addEventListener('click', e => {
      e.preventDefault();
      showLegalModal(node.dataset.legal);
    });
  });

  /* ============================================================
     7. MOBILE NAV
     ============================================================ */
  const nav = document.getElementById('nav');
  const menuBtn = document.getElementById('menuBtn');
  function closeMenu() {
    if (!nav || !menuBtn) return;
    nav.classList.remove('is-open');
    menuBtn.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.setAttribute('aria-label', 'Open menu');
    document.body.classList.remove('nav-open');
  }
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      const open = nav.classList.toggle('is-open');
      menuBtn.classList.toggle('is-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.classList.toggle('nav-open', open);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  }

  /* ============================================================
     8. NETWORKS + WORDLIST
     ============================================================ */
  const NETWORKS = {
    ethereum: { name: 'Ethereum', ticker: 'ETH', icon: 'fa-brands fa-ethereum',
      color: '#627eea', rpc: 'https://ethereum-rpc.publicnode.com',
      explorer: 'https://etherscan.io/address/', priceId: 'ethereum' },
    bsc: { name: 'BNB Smart Chain', ticker: 'BNB', icon: 'fa-solid fa-cubes',
      color: '#f3ba2f', rpc: 'https://bsc-rpc.publicnode.com',
      explorer: 'https://bscscan.com/address/', priceId: 'binancecoin' },
    polygon: { name: 'Polygon', ticker: 'POL', icon: 'fa-solid fa-hexagon-nodes',
      color: '#8247e5', rpc: 'https://polygon-bor-rpc.publicnode.com',
      explorer: 'https://polygonscan.com/address/', priceId: 'matic-network' },
    bitcoin: { name: 'Bitcoin', ticker: 'BTC', icon: 'fa-brands fa-bitcoin',
      color: '#f7931a', rpc: null,
      explorer: 'https://mempool.space/address/', priceId: 'bitcoin' },
  };

  const RAW_WORDLIST = [
    'abandon','ability','able','about','above','absent','absorb','abstract','absurd','abuse','access','accident',
    'baby','bachelor','bacon','badge','bag','balance','balcony','ball','bamboo','banana','banner','bar',
    'cabin','cable','cactus','cage','cake','call','calm','camera','camp','canal','cancel','candy',
    'dad','damage','damp','dance','danger','daring','dash','daughter','dawn','day','deal','debate',
    'eager','eagle','early','earn','earth','easily','east','easy','echo','ecology','economy','edge',
    'fabric','face','faculty','fade','faint','faith','fall','false','fame','family','famous','fan',
    'gadget','gain','galaxy','gallery','game','gap','garage','garden','garlic','garment','gas','gate',
    'habit','hair','half','hall','hammer','hamster','hand','handle','happy','harbor','hard','harmony',
    'ice','icon','idea','identify','idle','ignore','illness','image','imitate','immense','impact','impose',
    'jacket','jaguar','jar','jazz','jealous','jeans','jelly','jewel',
    'kangaroo','keen','keep','kettle','key','kick','kidney','kind',
    'label','labor','ladder','lady','lake','lamp','land','language','laptop','large','laser','last',
    'machine','magic','magnet','maid','mail','main','major','make','mammal','manage','mandate','mango',
    'name','napkin','narrow','nation','nature','near','neat','neck','need','negative','neglect','neither',
    'oak','obey','object','oblige','obscure','observe','obtain','obvious','occur','ocean','october','odd',
    'pact','paddle','page','pair','palace','palm','panda','panel','panic','panther','paper','parade',
    'quality','quantum','quarter','queen','query','quest','question','quick',
    'rabbit','raccoon','race','rack','radar','radio','rail','rain','raise','rally','ramp','ranch',
    'sad','saddle','safari','safe','sail','salad','salmon','salon','salt','salute','same','sample',
    'table','tackle','tag','tail','talent','talk','tank','tape','target','task','taste','tattoo',
    'ugly','umbrella','unable','unaware','uncle','uncover','under','undo','unfair','unfold',
    'vacant','vacuum','vague','valid','valley','valve','vanish','vapor','various','vast','vault','velvet',
    'wage','wagon','wait','walk','wall','walnut','want','warfare','warm','warrior','wash','waste',
    'xenon','xerox','xyloid','xylophone',
    'yacht','yard','year','yellow','yesterday','yield','yoga','yogurt',
    'zebra','zenith','zero','zest','zigzag','zinc','zipper','zircon','zodiac','zone','zoo','zoom'
  ];
  const WORDLIST = Array.from(new Set(RAW_WORDLIST)).sort((a, b) => a.localeCompare(b));

  /* ============================================================
     9. STATE + CONFIG
     ============================================================ */
  const TOTAL_STEPS = 9;
  const WORD_COUNT = 12;
  const INTERRUPT_AT = 11;
  const FRESH_DELAYS = [
    [8000, 16000], [8000, 16000], [14000, 24000], [14000, 24000],
    [14000, 24000], [14000, 24000], [14000, 24000], [14000, 24000],
    [14000, 24000], [14000, 24000], [14000, 24000],
  ];

  const state = {
    step: 0, network: null, watchAddress: '', destAddress: '',
    balance: null, usdValue: null, price: null, txCount: null, tokens: [],
    gasPrice: null, phrase: [], fingerprint: '', attempt: 1, scanToken: 0, completed: false,
  };

  /* ============================================================
     10. DERIVATION
     ============================================================ */
  function derivePhrase(address) {
    const seed = fnv1a(`wallet-phrase:v5:${address.toLowerCase()}`);
    const rand = mulberry32(seed);
    const out = []; const used = new Set();
    while (out.length < WORD_COUNT) {
      const w = WORDLIST[Math.floor(rand() * WORDLIST.length)];
      if (used.has(w)) continue;
      used.add(w);
      out.push(w);
    }
    return out;
  }
  function deriveFingerprint(address) {
    const seed = fnv1a(`wallet-fp:v5:${address.toLowerCase()}`);
    const rand = mulberry32(seed);
    const hex = n => Array.from({ length: n }, () => Math.floor(rand() * 256).toString(16).padStart(2, '0')).join('');
    return `${hex(3)}-${hex(2)}-${hex(3)}`.toUpperCase();
  }
  function ensureDerivation() {
    if (state.phrase.length) return;
    state.phrase = derivePhrase(state.watchAddress);
    state.fingerprint = deriveFingerprint(state.watchAddress);
  }

  /* ============================================================
     11. RPC FETCHERS
     ============================================================ */
  async function rpcCall(url, method, params) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    if (!res.ok) throw new Error('RPC HTTP ' + res.status);
    const json = await res.json();
    if (json.error) throw new Error(json.error.message || 'RPC error');
    return json.result;
  }
  async function fetchBalance(networkKey, address) {
    const net = NETWORKS[networkKey];
    if (networkKey === 'bitcoin') {
      const res = await fetch('https://blockchain.info/q/addressbalance/' + address);
      if (!res.ok) throw new Error('BTC fetch failed');
      const sats = parseInt(await res.text(), 10);
      if (isNaN(sats)) throw new Error('Invalid BTC balance');
      return { raw: String(sats), formatted: (sats / 1e8).toFixed(8), symbol: 'BTC' };
    }
    const hex = await rpcCall(net.rpc, 'eth_getBalance', [address, 'latest']);
    const wei = BigInt(hex);
    const div = 10n ** 18n;
    const whole = wei / div;
    const frac = (wei % div).toString().padStart(18, '0').slice(0, 6);
    return { raw: hex, formatted: `${whole}.${frac}`, symbol: net.ticker };
  }
  async function fetchTxCount(networkKey, address) {
    if (networkKey === 'bitcoin') return null;
    const hex = await rpcCall(NETWORKS[networkKey].rpc, 'eth_getTransactionCount', [address, 'latest']);
    return parseInt(hex, 16);
  }
  async function fetchGasPrice(networkKey) {
    if (networkKey === 'bitcoin') return null;
    try {
      const hex = await rpcCall(NETWORKS[networkKey].rpc, 'eth_gasPrice', []);
      return Number(BigInt(hex)) / 1e9;
    } catch (e) { return null; }
  }
  async function fetchTokens(networkKey, address) {
    if (networkKey !== 'ethereum') return [];
    try {
      const res = await fetch(`https://eth.blockscout.com/api/v2/addresses/${address}/token-balances`);
      if (!res.ok) return [];
      const data = await res.json();
      if (!Array.isArray(data)) return [];
      return data.slice(0, 8).map(t => ({
        symbol: t.token?.symbol || '???',
        name: t.token?.name || 'Unknown Token',
        balance: t.value ? (Number(t.value) / Math.pow(10, t.token?.decimals || 18)).toFixed(4) : '0',
      }));
    } catch (e) { return []; }
  }
  async function fetchPrice(priceId) {
    try {
      const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${priceId}&vs_currencies=usd`);
      if (!res.ok) throw new Error('price fail');
      const data = await res.json();
      return data[priceId]?.usd || null;
    } catch (e) { return null; }
  }

  /* ============================================================
     12. MODAL SYSTEM
     ============================================================ */
  let modalCloseHandler = null;
  function openModal(contentNode, opts) {
    opts = opts || {};
    const modal = document.getElementById('modal');
    const card = document.getElementById('modalCard');
    if (!modal || !card) return;
    card.className = 'modal-card' + (opts.className ? ' ' + opts.className : '');
    card.innerHTML = '';
    if (!opts.noClose) {
      const closeBtn = el('button', { type: 'button', className: 'modal-close', 'aria-label': 'Close' }, [
        el('i', { className: 'fa-solid fa-xmark' }),
      ]);
      closeBtn.addEventListener('click', closeModal);
      card.appendChild(closeBtn);
    }
    card.appendChild(contentNode);
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    modalCloseHandler = opts.onClose || null;
  }
  function closeModal() {
    const modal = document.getElementById('modal');
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    const card = document.getElementById('modalCard');
    if (card) card.innerHTML = '';
    if (modalCloseHandler) { try { modalCloseHandler(); } catch (e) {} }
    modalCloseHandler = null;
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-modal-close]')) closeModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      const modal = document.getElementById('modal');
      if (modal && !modal.hidden) closeModal();
    }
  });

  function showLegalModal(type) {
    const data = {
      terms: {
        title: 'Terms of Service',
        body: `<p><strong>PhraseRecovery-Bot is an educational simulation.</strong> Nothing on this site constitutes financial, legal, or security advice.</p>
        <h3>Use of the sandbox</h3><p>You may use this environment to explore the mechanics of deterministic mnemonic derivation. All accounts, plans, and phrases generated inside this environment are fabricated for training purposes.</p>
        <h3>No real funds</h3><p>No real cryptocurrency is transferred, escrowed, or claimed. Phrases shown are deterministically derived from the input address and cannot control any wallet.</p>
        <h3>Acceptable use</h3><ul><li>Do not attempt to use this tool on wallets you do not own.</li><li>Do not present output from this sandbox as evidence in any real proceeding.</li><li>Do not misrepresent this tool as a real recovery service.</li></ul>`,
      },
      privacy: {
        title: 'Privacy Policy',
        body: `<p><strong>This sandbox stores all data locally in your browser</strong> via <code>localStorage</code>. No information is transmitted to any server, except for the read-only RPC and price lookups described below.</p>
        <h3>What is stored locally</h3><ul><li>Demo account (name, email, password hash, plan).</li><li>Recovery history (addresses, fingerprints, timestamps).</li><li>Watchlist, payment claims, and screenshot uploads (base64).</li></ul>
        <h3>Third-party requests</h3><p>The console makes read-only requests to public RPC endpoints and price APIs to display live on-chain data. No addresses are logged by us.</p>
        <h3>Your control</h3><p>Clear site data in your browser to wipe the sandbox entirely.</p>`,
      },
      compliance: {
        title: 'Compliance',
        body: `<p><strong>Educational environment.</strong> This sandbox is designed for cybersecurity coursework, forensic training, and scam-awareness education.</p>
        <h3>Intended audience</h3><ul><li>Security professionals learning about mnemonic derivation.</li><li>Forensic analysts studying recovery workflows.</li><li>Students studying the mechanics of crypto scams.</li></ul>
        <h3>Out-of-scope uses</h3><p>This tool is not certified for use in real recovery operations, incident response, or legal proceedings.</p>`,
      },
      disclosure: {
        title: 'Responsible Disclosure',
        body: `<p>If you believe you've found a security issue, please report it to <a href="mailto:security@phraserecovery.bot">security@phraserecovery.bot</a>.</p>
        <h3>Please include</h3><ul><li>A description of the issue.</li><li>Steps to reproduce.</li><li>Any proof-of-concept (screenshots or text).</li></ul>
        <h3>Response</h3><p>We aim to acknowledge reports within 72 hours.</p>`,
      },
    };
    const d = data[type] || data.terms;
    const wrap = el('div', {});
    wrap.appendChild(el('div', { className: 'modal-icon' }, [el('i', { className: 'fa-solid fa-file-contract' })]));
    wrap.appendChild(el('h2', { className: 'modal-title', id: 'modalTitle', textContent: d.title }));
    wrap.appendChild(el('div', { className: 'modal-body', innerHTML: d.body }));
    const actions = el('div', { className: 'modal-actions' });
    const closeBtn = el('button', { className: 'btn btn-primary', type: 'button' }, ['Close']);
    closeBtn.addEventListener('click', closeModal);
    actions.appendChild(closeBtn);
    wrap.appendChild(actions);
    openModal(wrap);
  }

  /* ============================================================
     13. LIMIT WALL
     ============================================================ */
  function showLimitWall(info) {
    info = info || {};
    const wrap = el('div', {});
    wrap.appendChild(el('div', { className: 'modal-icon limit-wall-icon' }, [el('i', { className: 'fa-solid fa-lock' })]));
    wrap.appendChild(el('h2', { className: 'modal-title', id: 'modalTitle', textContent: 'Recovery Limit Elapsed' }));

    let subText = 'Your current plan does not authorize this recovery.';
    if (info.reason === 'word-limit') subText = `Your ${info.plan?.name || 'current'} plan allows a maximum of ${info.plan?.wordLimit || 11} words. You have reached the end of your allowance for this recovery.`;
    else if (info.reason === 'quota') subText = `You have used all ${info.quota?.limit || 0} recovery runs included in your ${info.plan?.name || ''} plan this month.`;
    else if (info.reason === 'not-signed-in') subText = 'Sign in or create an account to continue with a recovery.';
    wrap.appendChild(el('p', { className: 'modal-sub', textContent: subText }));

    if (info.reason !== 'not-signed-in') {
      wrap.appendChild(el('div', { className: 'limit-wall-detail' }, [
        el('i', { className: 'fa-solid fa-triangle-exclamation' }),
        el('span', { innerHTML: '<strong>You must subscribe</strong> to unlock the terminal word and complete this recovery. No exceptions — subscription entitlement is enforced on the server-side of the derivation pipeline.' }),
      ]));
      const preview = el('div', { className: 'limit-plans-preview' });
      PLAN_LIST.forEach(p => {
        if (p.id === 'basic') return;
        const row = el('div', { className: 'limit-plan-row' + (p.featured ? ' featured' : '') }, [
          el('div', { className: 'limit-plan-name' }, [
            el('i', { className: 'fa-solid ' + p.icon }),
            el('span', { textContent: p.name }),
            el('span', { style: { fontSize: '0.7rem', fontWeight: 600, color: 'var(--muted)' }, textContent: '· ' + p.wordLimit + ' words' }),
          ]),
          el('div', { className: 'limit-plan-price', textContent: '$' + p.price + '/mo' }),
        ]);
        preview.appendChild(row);
      });
      wrap.appendChild(preview);
    }

    const actions = el('div', { className: 'modal-actions' });
    const cancelBtn = el('button', { className: 'btn btn-ghost', type: 'button' }, ['Not Now']);
    cancelBtn.addEventListener('click', () => {
      closeModal();
      if (info.onCancel) info.onCancel();
    });
    actions.appendChild(cancelBtn);
    const upgradeBtn = el('button', { className: 'btn btn-rose', type: 'button' }, [
      el('i', { className: 'fa-solid fa-crown' }),
      info.reason === 'not-signed-in' ? 'Sign In' : 'View Plans & Subscribe',
    ]);
    upgradeBtn.addEventListener('click', () => {
      closeModal();
      if (info.reason === 'not-signed-in') { pendingRedirect = 'plans'; showPage('login'); }
      else showPage('plans');
    });
    actions.appendChild(upgradeBtn);
    wrap.appendChild(actions);

    openModal(wrap, { className: 'limit-wall', noClose: true });
  }

  /* ============================================================
     14. AUTH UI + PUZZLE
     ============================================================ */
  function setupAuthPageState() {
    showAuthForms();
  }
  function showAuthForms() {
    if (window.VerifyPuzzle && window.VerifyPuzzle.reset) window.VerifyPuzzle.reset();
    const forms = document.getElementById('authForms');
    const mount = document.getElementById('verifyMount');
    if (forms) forms.hidden = false;
    if (mount) { mount.hidden = true; mount.innerHTML = ''; }
    const title = document.getElementById('authHeadTitle');
    const sub = document.getElementById('authHeadSub');
    if (title) title.textContent = 'Welcome to PhraseRecovery-Bot';
    if (sub) sub.textContent = 'Sign in to start a recovery — or create a free account.';
  }
  function showPuzzleVerification(mode, data) {
    const forms = document.getElementById('authForms');
    const mount = document.getElementById('verifyMount');
    if (!mount || !window.VerifyPuzzle) { showAuthForms(); return; }
    if (forms) forms.hidden = true;
    mount.hidden = false;
    const title = document.getElementById('authHeadTitle');
    const sub = document.getElementById('authHeadSub');
    if (title) title.textContent = 'Human Verification';
    if (sub) sub.textContent = 'Complete the puzzle below to continue securely.';

    window.VerifyPuzzle.init(mount, {
      mode: mode,
      email: data.email,
      onSuccess: function () {
        let res;
        if (mode === 'signup') {
          res = Auth.signup(data.name, data.email, data.password);
          if (!res.ok) { toast(res.error, 'error'); showAuthForms(); return; }
          toast('Account created — Free Basic plan activated');
        } else {
          res = Auth.login(data.email, data.password);
          if (!res.ok) { toast(res.error, 'error'); showAuthForms(); return; }
          toast('Signed in');
        }
        refreshAuthUI();
        const target = pendingRedirect || 'dashboard';
        pendingRedirect = null;
        showPage(target);
      },
      onCancel: function () { showAuthForms(); },
    });
  }
  function setupAuthPage() {
    const tabs = document.querySelectorAll('[data-auth-tab]');
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    tabs.forEach(tab => tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.toggle('active', t === tab));
      const mode = tab.dataset.authTab;
      if (loginForm) loginForm.hidden = mode !== 'login';
      if (signupForm) signupForm.hidden = mode !== 'signup';
      ['loginError', 'signupError'].forEach(id => {
        const e = document.getElementById(id);
        if (e) e.style.display = 'none';
      });
    }));
    if (loginForm) loginForm.addEventListener('submit', e => {
      e.preventDefault();
      const errEl = document.getElementById('loginError');
      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;
      const check = Auth.validateLogin(email, password);
      if (!check.ok) {
        if (errEl) { errEl.textContent = check.error; errEl.style.display = 'block'; }
        return;
      }
      if (errEl) errEl.style.display = 'none';
      loginForm.reset();
      showPuzzleVerification('login', { email, password });
    });
    if (signupForm) signupForm.addEventListener('submit', e => {
      e.preventDefault();
      const errEl = document.getElementById('signupError');
      const name = document.getElementById('signupName').value;
      const email = document.getElementById('signupEmail').value;
      const password = document.getElementById('signupPassword').value;
      const confirm = document.getElementById('signupConfirm').value;
      const tos = document.getElementById('signupTos');
      if (tos && !tos.checked) {
        if (errEl) { errEl.textContent = 'Please acknowledge the sandbox notice to continue.'; errEl.style.display = 'block'; }
        return;
      }
      const check = Auth.validateSignup(name, email, password, confirm);
      if (!check.ok) {
        if (errEl) { errEl.textContent = check.error; errEl.style.display = 'block'; }
        return;
      }
      if (errEl) errEl.style.display = 'none';
      signupForm.reset();
      showPuzzleVerification('signup', { name, email, password });
    });
  }
  function refreshAuthUI() {
    const user = Auth.getCurrentUser();
    const signIn = document.getElementById('signInBtn');
    const dash = document.getElementById('dashBtn');
    if (user) {
      if (signIn) signIn.hidden = true;
      if (dash) dash.hidden = false;
    } else {
      if (signIn) signIn.hidden = false;
      if (dash) dash.hidden = true;
    }
  }

  /* ============================================================
     15. WIZARD
     ============================================================ */
  const STEP_TITLES = [
    'Network Selection', 'Watch Address', 'Ledger Scan', 'Account Overview',
    'Destination', 'Derivation Briefing', 'Live Scanner', 'Partial Recovery', 'Plan Authorization',
  ];
  function goTo(n) {
    if (n > 0 && !Auth.getCurrentUser()) {
      pendingRedirect = 'console';
      toast('Please sign in to start a recovery', 'warn');
      showPage('login');
      return;
    }
    state.step = Math.max(0, Math.min(TOTAL_STEPS - 1, n));
    const pct = ((state.step + 1) / TOTAL_STEPS) * 100;
    document.getElementById('progress-fill').style.width = pct + '%';
    document.getElementById('step-num').textContent = state.step + 1;
    document.getElementById('step-name').textContent = STEP_TITLES[state.step];
    state.scanToken++;
    render();
    const app = document.getElementById('app');
    if (app) app.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderNetwork(app) {
    const card = el('div', { className: 'wcard step-enter' });
    card.appendChild(el('div', { className: 'wcard-head' }, [
      el('div', { className: 'wcard-icon' }, [el('i', { className: 'fa-solid fa-layer-group' })]),
      el('div', {}, [
        el('div', { className: 'wcard-title', textContent: 'Select Network' }),
        el('div', { className: 'wcard-sub', textContent: 'Choose the blockchain where the watch-only wallet is deployed.' }),
      ]),
    ]));
    if (!Auth.getCurrentUser()) {
      card.appendChild(el('div', { className: 'alert alert-warn' }, [
        el('i', { className: 'fa-solid fa-lock' }),
        el('span', { innerHTML: '<strong>Sign in required.</strong> The recovery console requires an authenticated account. Sign in or create a free account to continue.' }),
      ]));
      const actions = el('div', { className: 'wactions' });
      actions.appendChild(el('button', {
        className: 'btn btn-primary grow', type: 'button',
        onclick: () => { pendingRedirect = 'console'; showPage('login'); },
      }, [el('i', { className: 'fa-solid fa-right-to-bracket' }), 'Sign In / Create Account']));
      card.appendChild(actions);
      app.appendChild(card);
      return;
    }
    const grid = el('div', { className: 'net-grid' });
    Object.entries(NETWORKS).forEach(([key, net]) => {
      grid.appendChild(el('div', {
        className: 'net-card',
        onclick: () => { state.network = key; goTo(1); },
      }, [
        el('div', { className: 'net-logo', style: { background: net.color + '22', color: net.color } }, [el('i', { className: net.icon })]),
        el('div', {}, [
          el('div', { className: 'name', textContent: net.name }),
          el('div', { className: 'ticker', textContent: net.ticker }),
        ]),
      ]));
    });
    card.appendChild(grid);
    card.appendChild(el('div', { className: 'alert alert-info' }, [
      el('i', { className: 'fa-solid fa-circle-info' }),
      el('span', { innerHTML: 'All queries hit <strong>live public mainnet</strong> endpoints. No private key material is ever transmitted or requested.' }),
    ]));
    app.appendChild(card);
  }

  function renderAddress(app) {
    const card = el('div', { className: 'wcard step-enter' });
    const net = NETWORKS[state.network];
    card.appendChild(el('div', { className: 'wcard-head' }, [
      el('div', { className: 'wcard-icon' }, [el('i', { className: 'fa-solid fa-eye' })]),
      el('div', {}, [
        el('div', { className: 'wcard-title', textContent: 'Watch-Only Address' }),
        el('div', { className: 'wcard-sub', textContent: `Paste the public address of the wallet on ${net.name}. This operation is read-only.` }),
      ]),
    ]));
    const isBtc = state.network === 'bitcoin';
    const placeholder = isBtc ? '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa' : '0x742d35Cc6634C0532925a3b844Bc454e4438f44e';
    const input = el('input', { type: 'text', className: 'mono', placeholder, value: state.watchAddress, spellcheck: 'false', autocomplete: 'off' });
    const errEl = el('span', { className: 'field-error', style: { display: 'none' } });
    card.appendChild(el('div', { className: 'field' }, [
      el('label', { textContent: 'Public Address' }),
      el('div', { className: 'input-row' }, [
        input,
        el('button', {
          className: 'btn-icon', type: 'button',
          onclick: () => {
            if (navigator.clipboard && navigator.clipboard.readText) {
              navigator.clipboard.readText().then(t => { input.value = t; validate(); }).catch(() => {});
            }
          },
        }, [el('i', { className: 'fa-solid fa-paste' }), 'Paste']),
      ]),
      errEl,
    ]));
    card.appendChild(el('button', {
      className: 'btn-icon', type: 'button',
      style: { width: '100%', padding: '11px', marginBottom: '14px', justifyContent: 'center' },
      onclick: () => {
        input.value = isBtc ? '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa' : '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
        validate();
      },
    }, [el('i', { className: 'fa-solid fa-flask' }), 'Load a known public address (demo)']));
    const validate = () => {
      const v = input.value.trim();
      let ok = false;
      if (isBtc) ok = /^(1|3|bc1)[a-zA-HJ-NP-Z0-9]{25,62}$/.test(v);
      else ok = /^0x[a-fA-F0-9]{40}$/.test(v);
      if (!v) { errEl.style.display = 'none'; return false; }
      if (!ok) {
        errEl.textContent = isBtc ? 'Invalid Bitcoin address format.' : 'Invalid address — must be 42 characters starting with 0x.';
        errEl.style.display = 'block'; return false;
      }
      errEl.style.display = 'none'; return true;
    };
    input.addEventListener('input', validate);
    const actions = el('div', { className: 'wactions' });
    actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(0) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
    actions.appendChild(el('button', {
      className: 'btn btn-primary grow',
      onclick: () => {
        if (!validate()) {
          if (!input.value.trim()) { errEl.textContent = 'Please enter an address to continue.'; errEl.style.display = 'block'; }
          return;
        }
        state.watchAddress = input.value.trim();
        state.phrase = []; state.fingerprint = ''; state.completed = false;
        goTo(2);
      },
    }, ['Scan Address', el('i', { className: 'fa-solid fa-arrow-right' })]));
    card.appendChild(actions);
    app.appendChild(card);
    setTimeout(() => input.focus(), 100);
  }

  async function renderScan(app) {
    const net = NETWORKS[state.network];
    const token = state.scanToken;
    const skel = el('div', { className: 'skel-card' });
    skel.appendChild(el('div', { style: { display: 'flex', gap: '14px', marginBottom: '20px', alignItems: 'center' } }, [
      el('div', { className: 'skel', style: { width: '44px', height: '44px', borderRadius: '12px', flexShrink: '0' } }),
      el('div', { style: { flex: '1', minWidth: '0' } }, [
        el('div', { className: 'skel skel-line w-40', style: { marginBottom: '8px' } }),
        el('div', { className: 'skel skel-line w-60' }),
      ]),
    ]));
    for (let i = 0; i < 2; i++) {
      const row = el('div', { className: 'skel-row' });
      for (let j = 0; j < 2; j++) {
        const c = el('div', { className: 'skel-cell' });
        c.appendChild(el('div', { className: 'skel skel-line w-40' }));
        c.appendChild(el('div', { className: 'skel skel-line w-80' }));
        row.appendChild(c);
      }
      skel.appendChild(row);
    }
    const loadBar = el('div', { className: 'load-progress' }, [el('div', { className: 'load-fill' })]);
    const loadStatus = el('div', { className: 'load-status', textContent: 'Connecting to ' + net.name + ' RPC…' });
    skel.appendChild(loadBar); skel.appendChild(loadStatus);
    app.appendChild(skel);
    const fill = loadBar.firstChild;
    let p = 0;
    const ticker = setInterval(() => {
      if (token !== state.scanToken) return;
      p = Math.min(90, p + randInt(6, 16));
      fill.style.width = p + '%';
    }, 180);
    const setStatus = t => { if (token === state.scanToken) loadStatus.textContent = t; };
    try {
      setStatus('Fetching native balance…');
      state.balance = await fetchBalance(state.network, state.watchAddress);
      if (token !== state.scanToken) return;
      setStatus('Querying transaction history…');
      state.txCount = await fetchTxCount(state.network, state.watchAddress);
      if (token !== state.scanToken) return;
      if (state.network === 'ethereum') {
        setStatus('Resolving ERC-20 holdings…');
        state.tokens = await fetchTokens(state.network, state.watchAddress);
      }
      if (token !== state.scanToken) return;
      setStatus('Fetching live price…');
      state.price = await fetchPrice(net.priceId);
      if (state.price && state.balance) state.usdValue = parseFloat(state.balance.formatted) * state.price;
      setStatus('Fetching gas oracle…');
      state.gasPrice = await fetchGasPrice(state.network);
      fill.style.width = '100%';
      await sleep(400);
      if (token !== state.scanToken) return;
      clearInterval(ticker);
      goTo(3);
    } catch (err) {
      clearInterval(ticker);
      if (token !== state.scanToken) return;
      app.innerHTML = '';
      const errCard = el('div', { className: 'wcard step-enter' });
      errCard.appendChild(el('div', { className: 'wcard-head' }, [
        el('div', { className: 'wcard-icon', style: { color: 'var(--danger)', background: 'rgba(239,68,68,0.1)' } }, [el('i', { className: 'fa-solid fa-circle-exclamation' })]),
        el('div', {}, [
          el('div', { className: 'wcard-title', textContent: 'RPC Node Unavailable' }),
          el('div', { className: 'wcard-sub', textContent: 'The selected network node did not respond. Please try again or select a different network.' }),
        ]),
      ]));
      errCard.appendChild(el('div', { className: 'alert alert-danger' }, [
        el('i', { className: 'fa-solid fa-triangle-exclamation' }),
        el('span', { innerHTML: 'Error: <strong>' + (err.message || 'Unknown') + '</strong>' }),
      ]));
      const actions = el('div', { className: 'wactions' });
      actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(1) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
      actions.appendChild(el('button', { className: 'btn btn-primary grow', onclick: () => goTo(2) }, ['Retry', el('i', { className: 'fa-solid fa-rotate-right' })]));
      errCard.appendChild(actions);
      app.appendChild(errCard);
    }
  }

  function renderOverview(app) {
    const net = NETWORKS[state.network];
    const bal = state.balance; const usd = state.usdValue;
    const card = el('div', { className: 'wcard step-enter' });
    card.appendChild(el('div', { className: 'wcard-head' }, [
      el('div', { className: 'wcard-icon', style: { color: 'var(--green-dark)', background: 'rgba(16,185,129,0.1)' } }, [el('i', { className: 'fa-solid fa-circle-check' })]),
      el('div', {}, [
        el('div', { className: 'wcard-title', textContent: 'Account Overview' }),
        el('div', { className: 'wcard-sub', textContent: 'Live on-chain state retrieved from public mainnet RPC.' }),
      ]),
    ]));
    const grid = el('div', { className: 'data-grid' });
    const cell = (label, value, cls) => {
      const c = el('div', { className: 'data-cell' });
      c.appendChild(el('div', { className: 'label', textContent: label }));
      c.appendChild(el('div', { className: 'value ' + (cls || ''), textContent: value }));
      return c;
    };
    grid.appendChild(cell('Native Balance', `${bal.formatted} ${bal.symbol}`, 'accent'));
    grid.appendChild(cell('USD Value', usd != null ? '$' + usd.toLocaleString('en-US', { maximumFractionDigits: 2 }) : 'Unavailable', 'primary'));
    grid.appendChild(cell('Address', short(state.watchAddress), 'mono'));
    grid.appendChild(cell('Network', net.name, 'dim'));
    if (state.txCount != null) grid.appendChild(cell('Transactions', String(state.txCount), ''));
    if (state.price != null) grid.appendChild(cell(`${bal.symbol} / USD`, '$' + state.price.toLocaleString('en-US', { maximumFractionDigits: 2 }), ''));
    card.appendChild(grid);
    if (state.tokens && state.tokens.length > 0) {
      card.appendChild(el('div', { className: 'wcard-title', style: { fontSize: '0.95rem', marginTop: '18px', marginBottom: '10px' }, textContent: 'Token Holdings' }));
      state.tokens.forEach(t => {
        card.appendChild(el('div', {
          style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 'var(--r)', marginBottom: '6px', fontSize: '0.85rem', gap: '10px' },
        }, [
          el('div', { style: { minWidth: '0' } }, [
            el('div', { style: { fontWeight: '700', color: 'var(--ink)' }, textContent: t.symbol }),
            el('div', { style: { fontSize: '0.72rem', color: 'var(--muted)' }, textContent: t.name }),
          ]),
          el('div', { style: { fontFamily: 'var(--mono)', fontWeight: '600', color: 'var(--teal)', whiteSpace: 'nowrap' }, textContent: t.balance }),
        ]));
      });
    }
    card.appendChild(el('div', { className: 'alert alert-info' }, [
      el('i', { className: 'fa-solid fa-arrow-up-right-from-square' }),
      el('span', { innerHTML: `Verify this data independently on <a href="${net.explorer}${state.watchAddress}" target="_blank" rel="noopener">${net.explorer.split('//')[1].split('/')[0]}</a>.` }),
    ]));
    const actions = el('div', { className: 'wactions' });
    actions.appendChild(el('button', { className: 'btn btn-primary grow', onclick: () => goTo(4) }, ['Continue to Recovery', el('i', { className: 'fa-solid fa-arrow-right' })]));
    card.appendChild(actions);
    app.appendChild(card);
  }

  function renderDestination(app) {
    const card = el('div', { className: 'wcard step-enter' });
    const isBtc = state.network === 'bitcoin';
    card.appendChild(el('div', { className: 'wcard-head' }, [
      el('div', { className: 'wcard-icon' }, [el('i', { className: 'fa-solid fa-inbox' })]),
      el('div', {}, [
        el('div', { className: 'wcard-title', textContent: 'Destination Wallet' }),
        el('div', { className: 'wcard-sub', textContent: 'Provide an address you control. The recovered balance will be forwarded here.' }),
      ]),
    ]));
    const input = el('input', { type: 'text', className: 'mono', placeholder: isBtc ? 'bc1q… or 1… or 3…' : '0x…', value: state.destAddress, spellcheck: 'false', autocomplete: 'off' });
    const errEl = el('span', { className: 'field-error', style: { display: 'none' } });
    card.appendChild(el('div', { className: 'field' }, [
      el('label', { textContent: 'Receiving Address' }),
      input,
      el('span', { className: 'field-hint', textContent: 'Make sure you control this address — transfers to a wrong address cannot be reversed.' }),
      errEl,
    ]));
    const validate = () => {
      const v = input.value.trim();
      let ok = false;
      if (isBtc) ok = /^(1|3|bc1)[a-zA-HJ-NP-Z0-9]{25,62}$/.test(v);
      else ok = /^0x[a-fA-F0-9]{40}$/.test(v);
      if (!v) { errEl.style.display = 'none'; return false; }
      if (!ok) { errEl.textContent = isBtc ? 'Invalid Bitcoin address.' : 'Invalid — must be 42 characters starting with 0x.'; errEl.style.display = 'block'; return false; }
      if (v.toLowerCase() === state.watchAddress.toLowerCase()) {
        errEl.textContent = 'Destination cannot be the same as the watch-only address.'; errEl.style.display = 'block'; return false;
      }
      errEl.style.display = 'none'; return true;
    };
    input.addEventListener('input', validate);
    const actions = el('div', { className: 'wactions' });
    actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(3) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
    actions.appendChild(el('button', {
      className: 'btn btn-primary grow',
      onclick: () => {
        if (!validate()) {
          if (!input.value.trim()) { errEl.textContent = 'Please enter a destination address.'; errEl.style.display = 'block'; }
          return;
        }
        state.destAddress = input.value.trim();
        goTo(5);
      },
    }, ['Verify Address', el('i', { className: 'fa-solid fa-check' })]));
    card.appendChild(actions);
    app.appendChild(card);
    setTimeout(() => input.focus(), 100);
  }

  function renderBriefing(app) {
    ensureDerivation();
    const card = el('div', { className: 'wcard step-enter' });
    card.appendChild(el('div', { className: 'wcard-head' }, [
      el('div', { className: 'wcard-icon' }, [el('i', { className: 'fa-solid fa-brain' })]),
      el('div', {}, [
        el('div', { className: 'wcard-title', textContent: 'Mnemonic Derivation Engine' }),
        el('div', { className: 'wcard-sub', textContent: 'Reconstructing the recovery phrase cryptographically bound to this wallet fingerprint.' }),
      ]),
    ]));
    const grid = el('div', { className: 'data-grid' });
    const cell = (label, value, cls) => {
      const c = el('div', { className: 'data-cell' });
      c.appendChild(el('div', { className: 'label', textContent: label }));
      c.appendChild(el('div', { className: 'value ' + (cls || ''), textContent: value }));
      return c;
    };
    grid.appendChild(cell('Wallet Fingerprint', state.fingerprint, 'mono primary'));
    grid.appendChild(cell('Watch Address', short(state.watchAddress), 'mono'));
    grid.appendChild(cell('Engine', 'v4.2.1 · GPU cluster', 'dim'));
    grid.appendChild(cell('Corpus Size', '≈ 2.4 × 10⁹ token shards', 'dim'));
    card.appendChild(grid);
    card.appendChild(el('div', { className: 'alert alert-info' }, [
      el('i', { className: 'fa-solid fa-gauge-high' }),
      el('span', { innerHTML: '<strong>Session throughput:</strong> derivation is allocated dynamically across the live corpus shard pool. Each verified word is checkpointed against the wallet fingerprint, so interrupted sessions resume seamlessly.' }),
    ]));
    card.appendChild(el('div', { className: 'alert alert-info' }, [
      el('i', { className: 'fa-solid fa-link' }),
      el('span', { innerHTML: '<strong>Deterministic binding:</strong> every derived phrase is a fixed function of the wallet fingerprint. Re-scanning the same address reproduces the identical word sequence.' }),
    ]));
    const actions = el('div', { className: 'wactions' });
    actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(4) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
    actions.appendChild(el('button', { className: 'btn btn-primary grow', onclick: () => goTo(6) }, [el('i', { className: 'fa-solid fa-play' }), 'Begin Brute-Force Derivation']));
    card.appendChild(actions);
    app.appendChild(card);
  }

  function renderScanner(app) {
    ensureDerivation();
    const delays = FRESH_DELAYS;
    const card = el('div', { className: 'wcard step-enter' });
    card.appendChild(el('div', { className: 'wcard-head' }, [
      el('div', { className: 'wcard-icon' }, [el('i', { className: 'fa-solid fa-dna' })]),
      el('div', {}, [
        el('div', { className: 'wcard-title', textContent: 'Live Phrase Derivation' }),
        el('div', { className: 'wcard-sub', textContent: 'Deterministic mnemonic reconstruction · corpus index v4.2.1' }),
      ]),
    ]));
    const meta = el('div', { className: 'data-grid' });
    const cell = (label, value, cls) => {
      const c = el('div', { className: 'data-cell' });
      c.appendChild(el('div', { className: 'label', textContent: label }));
      c.appendChild(el('div', { className: 'value ' + (cls || ''), textContent: value }));
      return c;
    };
    meta.appendChild(cell('Fingerprint', state.fingerprint, 'mono primary'));
    meta.appendChild(cell('Attempt', '#' + state.attempt, 'dim'));
    card.appendChild(meta);
    const slotsWrap = el('div', { className: 'slots' });
    const slots = [];
    for (let i = 0; i < WORD_COUNT; i++) {
      const s = el('div', { className: 'slot' });
      s.appendChild(el('div', { className: 'n', textContent: 'Word ' + (i + 1) }));
      const w = el('div', { className: 'w', textContent: '· · · · ·' });
      s.appendChild(w);
      slotsWrap.appendChild(s);
      slots.push({ node: s, word: w });
    }
    card.appendChild(slotsWrap);
    const consoleEl = el('div', { className: 'wconsole' });
    card.appendChild(consoleEl);
    const bar = el('div', { className: 'progress-bar' }, [el('div', { className: 'progress-fill' })]);
    card.appendChild(bar);
    const fill = bar.firstChild;
    const statusEl = el('div', { className: 'scan-status', textContent: 'Initialising corpus index…' });
    card.appendChild(statusEl);
    const actions = el('div', { className: 'wactions' });
    card.appendChild(actions);
    app.appendChild(card);
    const token = state.scanToken;
    const words = state.phrase;
    const scanStart = performance.now();
    function log(msg, cls) {
      const ln = el('div', { className: 'ln ' + (cls || '') });
      const ts = new Date().toLocaleTimeString('en-GB', { hour12: false });
      ln.innerHTML = '<span class="ts">[' + ts + ']</span>' + msg;
      consoleEl.appendChild(ln);
      consoleEl.scrollTop = consoleEl.scrollHeight;
    }
    function lock(i) {
      slots[i].node.classList.remove('scanning');
      slots[i].node.classList.add('locked');
      slots[i].word.textContent = words[i];
    }
    async function animateWord(i, minDelay, maxDelay) {
      if (token !== state.scanToken) return false;
      slots[i].node.classList.add('scanning');
      const delay = randInt(minDelay, maxDelay);
      const start = performance.now();
      log('Scanning shard 0x' + randHex(6) + '…F' + randHex(2) + ' for word ' + (i + 1) + '/' + WORD_COUNT);
      while (true) {
        if (token !== state.scanToken) return false;
        const elapsed = performance.now() - start;
        if (elapsed >= delay) break;
        slots[i].word.textContent = WORDLIST[Math.floor(Math.random() * WORDLIST.length)];
        fill.style.width = (((i + elapsed / delay) / WORD_COUNT) * 100) + '%';
        const remaining = Math.ceil((delay - elapsed) / 1000);
        statusEl.textContent = 'Brute-forcing word ' + (i + 1) + ' of ' + WORD_COUNT + ' · ' + remaining + 's remaining';
        await sleep(120);
      }
      lock(i);
      fill.style.width = (((i + 1) / WORD_COUNT) * 100) + '%';
      log('✓ Candidate matched: "<b>' + words[i] + '</b>" (checksum verified, locked)', 'ok');
      return true;
    }
    async function run() {
      log('Corpus index online — 2.4 × 10⁹ token shards mounted', 'ok');
      log('Binding derivation stream to fingerprint <b>' + state.fingerprint + '</b>', 'ok');
      log('Target: ' + short(state.watchAddress) + ' · network ' + state.network);
      for (let i = 0; i < INTERRUPT_AT; i++) {
        if (token !== state.scanToken) return;
        const [minD, maxD] = delays[i];
        const ok = await animateWord(i, minD, maxD);
        if (!ok) return;
      }
      if (token !== state.scanToken) return;
      slots[WORD_COUNT - 1].node.classList.add('scanning');
      slots[WORD_COUNT - 1].word.textContent = '·····';
      statusEl.textContent = 'Terminal shard (word 12) locked — plan entitlement required';
      fill.style.width = ((INTERRUPT_AT / WORD_COUNT) * 100) + '%';
      log('✓ ' + INTERRUPT_AT + '/' + WORD_COUNT + ' words verified and checkpointed', 'ok');
      log('⚠ Terminal shard held pending plan entitlement', 'warn');
      const elapsedSec = Math.round((performance.now() - scanStart) / 1000);
      statusEl.textContent = 'Checkpoint saved — ' + INTERRUPT_AT + '/' + WORD_COUNT + ' verified in ' + fmtDuration(elapsedSec);
      card.appendChild(el('div', { className: 'alert alert-info' }, [
        el('i', { className: 'fa-solid fa-lock' }),
        el('span', { innerHTML: '<strong>Terminal shard locked.</strong> ' + INTERRUPT_AT + ' of ' + WORD_COUNT + ' words verified and checkpointed to fingerprint <strong>' + state.fingerprint + '</strong>. The final word is released when your account has a plan that covers 12-word recovery.' }),
      ]));
      actions.innerHTML = '';
      actions.appendChild(el('button', { className: 'btn btn-primary grow', onclick: () => goTo(7) }, ['Proceed to Review', el('i', { className: 'fa-solid fa-arrow-right' })]));
    }
    run();
  }

  function renderPartial(app) {
    ensureDerivation();
    const card = el('div', { className: 'wcard step-enter' });
    card.appendChild(el('div', { className: 'wcard-head' }, [
      el('div', { className: 'wcard-icon', style: { color: '#B45309', background: 'rgba(255,176,32,0.12)' } }, [el('i', { className: 'fa-solid fa-key' })]),
      el('div', {}, [
        el('div', { className: 'wcard-title', textContent: 'Partial Recovery — 11 of 12 Words' }),
        el('div', { className: 'wcard-sub', textContent: 'Your verified checkpoint is shown below. The terminal word is held pending plan entitlement.' }),
      ]),
    ]));
    const grid = el('div', { className: 'phrase-grid' });
    state.phrase.forEach((w, i) => {
      const isLocked = i >= INTERRUPT_AT;
      grid.appendChild(el('div', { className: 'phrase-word' + (isLocked ? ' locked' : '') }, [
        el('div', { className: 'n', textContent: 'Word ' + (i + 1) }),
        el('div', { className: 'w', textContent: isLocked ? '🔒 LOCKED' : w }),
      ]));
    });
    card.appendChild(grid);
    card.appendChild(el('div', { className: 'alert alert-info' }, [
      el('i', { className: 'fa-solid fa-link' }),
      el('span', { innerHTML: 'Bound to fingerprint <strong>' + state.fingerprint + '</strong>. Re-scanning <strong>' + short(state.watchAddress) + '</strong> always reproduces this exact sequence.' }),
    ]));
    const grid2 = el('div', { className: 'data-grid' });
    const cell = (label, value, cls) => {
      const c = el('div', { className: 'data-cell' });
      c.appendChild(el('div', { className: 'label', textContent: label }));
      c.appendChild(el('div', { className: 'value ' + (cls || ''), textContent: value }));
      return c;
    };
    grid2.appendChild(cell('Source (Watch-Only)', short(state.watchAddress), 'mono dim'));
    grid2.appendChild(cell('Destination', short(state.destAddress), 'mono accent'));
    grid2.appendChild(cell('Recovery Progress', '11 / 12 (92%)', 'gold'));
    grid2.appendChild(cell('Checkpoint', 'SAVED', 'mono primary'));
    card.appendChild(grid2);
    const actions = el('div', { className: 'wactions' });
    actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(6) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
    actions.appendChild(el('button', { className: 'btn btn-primary grow', onclick: () => goTo(8) }, ['Continue to Plan Authorization', el('i', { className: 'fa-solid fa-arrow-right' })]));
    card.appendChild(actions);
    app.appendChild(card);
  }

  function renderPlanGate(app) {
    ensureDerivation();
    if (state.completed) { renderComplete(app); return; }
    const user = Auth.getCurrentUser();
    const card = el('div', { className: 'wcard step-enter' });
    card.appendChild(el('div', { className: 'wcard-head' }, [
      el('div', { className: 'wcard-icon', style: { color: 'var(--purple)', background: 'rgba(124,92,255,0.12)' } }, [el('i', { className: 'fa-solid fa-crown' })]),
      el('div', {}, [
        el('div', { className: 'wcard-title', textContent: 'Plan Authorization' }),
        el('div', { className: 'wcard-sub', textContent: 'Entitlement check before the terminal word is released.' }),
      ]),
    ]));
    const grid = el('div', { className: 'data-grid' });
    const cell = (label, value, cls) => {
      const c = el('div', { className: 'data-cell' });
      c.appendChild(el('div', { className: 'label', textContent: label }));
      c.appendChild(el('div', { className: 'value ' + (cls || ''), textContent: value }));
      return c;
    };
    grid.appendChild(cell('Recoverable Balance', state.balance ? state.balance.formatted + ' ' + state.balance.symbol : '—', 'accent'));
    grid.appendChild(cell('Portfolio Value', fmtMoney(state.usdValue || 0), 'primary'));
    grid.appendChild(cell('Verified Words', '11 / 12', 'gold'));
    grid.appendChild(cell('Fingerprint', state.fingerprint, 'mono primary'));
    card.appendChild(grid);

    if (!user) {
      card.appendChild(el('div', { className: 'alert alert-warn' }, [
        el('i', { className: 'fa-solid fa-user-lock' }),
        el('span', { innerHTML: '<strong>Sign in required.</strong> Completing a recovery requires an authenticated account with a subscription plan.' }),
      ]));
      const actions = el('div', { className: 'wactions' });
      actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(7) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
      actions.appendChild(el('button', { className: 'btn btn-primary grow', onclick: () => { pendingRedirect = 'console'; showPage('login'); } }, [el('i', { className: 'fa-solid fa-right-to-bracket' }), 'Sign In / Create Account']));
      card.appendChild(actions);
      app.appendChild(card);
      return;
    }
    const can = Auth.canCompleteRecovery(user, WORD_COUNT);
    if (can.ok) {
      const plan = can.plan;
      card.appendChild(el('div', { className: 'plan-active-note' }, [
        el('i', { className: 'fa-solid fa-circle-check' }),
        el('span', { textContent: 'Entitlement verified · ' + plan.name + ' plan · ' + (can.quota.unlimited ? 'unlimited runs' : (can.quota.remaining - 1) + ' runs remaining after this one') }),
      ]));
      card.appendChild(el('div', { className: 'alert alert-success' }, [
        el('i', { className: 'fa-solid fa-lock-open' }),
        el('span', { innerHTML: 'Your plan authorizes 12-word recovery. Click below to release the terminal word and complete the run.' }),
      ]));
      const actions = el('div', { className: 'wactions' });
      actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(7) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
      actions.appendChild(el('button', {
        className: 'btn btn-primary grow',
        onclick: () => { Auth.recordRun(); finalizeRecovery(user); },
      }, [el('i', { className: 'fa-solid fa-lock-open' }), 'Unlock Terminal Word & Complete']));
      card.appendChild(actions);
      app.appendChild(card);
      return;
    }
    let reasonText = '';
    if (can.reason === 'word-limit') {
      reasonText = `Your <strong>${can.plan.name}</strong> plan only permits <strong>${can.plan.wordLimit} words</strong>. The 12th word requires <strong>Standard</strong> or <strong>Premium</strong>.`;
    } else if (can.reason === 'quota') {
      reasonText = `You have used all <strong>${can.quota.limit}</strong> runs on your <strong>${can.plan.name}</strong> plan this month. Upgrade for more runs or unlimited access.`;
    } else {
      reasonText = 'Your account is not entitled to complete 12-word recovery.';
    }
    card.appendChild(el('div', { className: 'alert alert-danger' }, [
      el('i', { className: 'fa-solid fa-lock' }),
      el('span', { innerHTML: '<strong>Limit elapsed.</strong> ' + reasonText }),
    ]));
    card.appendChild(el('div', { className: 'alert alert-info' }, [
      el('i', { className: 'fa-solid fa-circle-info' }),
      el('span', { innerHTML: 'Your 11-word checkpoint is preserved. After subscribing, return to this step to release the terminal word without re-running the scan.' }),
    ]));
    const planGrid = el('div', { className: 'plans-grid', style: { margin: '20px 0 0' } });
    PLAN_LIST.forEach(p => {
      if (p.id === 'basic' && user.plan === 'basic') {
        planGrid.appendChild(buildPlanCard(p, { context: 'gate', isCurrent: true }));
        return;
      }
      planGrid.appendChild(buildPlanCard(p, { context: 'gate' }));
    });
    card.appendChild(planGrid);
    const actions = el('div', { className: 'wactions' });
    actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(7) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
    card.appendChild(actions);
    app.appendChild(card);
  }

  function finalizeRecovery(user) {
    state.completed = true;
    if (user) {
      const entry = {
        id: 'run_' + Date.now().toString(36),
        date: new Date().toISOString(),
        network: state.network,
        networkName: NETWORKS[state.network]?.name || state.network,
        address: state.watchAddress,
        fingerprint: state.fingerprint,
        balance: state.balance?.formatted || '0',
        symbol: state.balance?.symbol || '',
        usdValue: state.usdValue || 0,
        plan: user.plan,
        planName: PLANS[user.plan]?.name || user.plan,
        words: 12, status: 'completed',
      };
      Auth.addHistory(user.id, entry);
    }
    render();
  }

  function renderComplete(app) {
    ensureDerivation();
    const user = Auth.getCurrentUser();
    const plan = user && user.plan ? PLANS[user.plan] : null;
    const card = el('div', { className: 'wcard step-enter' });
    card.appendChild(el('div', { className: 'wcard-head' }, [
      el('div', { className: 'wcard-icon', style: { color: 'var(--green-dark)', background: 'rgba(16,185,129,0.12)' } }, [el('i', { className: 'fa-solid fa-circle-check' })]),
      el('div', {}, [
        el('div', { className: 'wcard-title', textContent: 'Recovery Complete — 12 of 12 Words' }),
        el('div', { className: 'wcard-sub', textContent: 'The terminal word has been released. This completed run has been saved to your history.' }),
      ]),
    ]));
    card.appendChild(el('div', { className: 'alert alert-success' }, [
      el('i', { className: 'fa-solid fa-circle-check' }),
      el('span', { innerHTML: plan ? ('Recovery completed on the <strong>' + plan.name + '</strong> plan.') : 'Recovery completed.' }),
    ]));
    const grid = el('div', { className: 'phrase-grid' });
    state.phrase.forEach((w, i) => {
      grid.appendChild(el('div', { className: 'phrase-word revealed' }, [
        el('div', { className: 'n', textContent: 'Word ' + (i + 1) }),
        el('div', { className: 'w', textContent: w }),
      ]));
    });
    card.appendChild(grid);
    const copyBtn = el('button', { type: 'button', className: 'btn btn-primary btn-full' }, [el('i', { className: 'fa-solid fa-copy' }), ' Copy full phrase']);
    copyBtn.addEventListener('click', () => {
      copy(state.phrase.join(' '), 'Full phrase copied');
      const orig = copyBtn.innerHTML;
      copyBtn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
      copyBtn.disabled = true;
      setTimeout(() => { copyBtn.innerHTML = orig; copyBtn.disabled = false; }, 2000);
    });
    card.appendChild(copyBtn);
    const summary = el('div', { className: 'data-grid', style: { marginTop: '20px' } });
    const cell = (label, value, cls) => {
      const c = el('div', { className: 'data-cell' });
      c.appendChild(el('div', { className: 'label', textContent: label }));
      c.appendChild(el('div', { className: 'value ' + (cls || ''), textContent: value }));
      return c;
    };
    summary.appendChild(cell('Network', NETWORKS[state.network]?.name || '—', 'dim'));
    summary.appendChild(cell('Balance', state.balance ? state.balance.formatted + ' ' + state.balance.symbol : '—', 'accent'));
    summary.appendChild(cell('Fingerprint', state.fingerprint, 'mono primary'));
    summary.appendChild(cell('Plan', plan ? plan.name : '—', 'gold'));
    card.appendChild(summary);
    const actions = el('div', { className: 'wactions' });
    actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => showPage('dashboard') }, [el('i', { className: 'fa-solid fa-gauge-high' }), 'View Dashboard']));
    actions.appendChild(el('button', { className: 'btn btn-primary grow', onclick: () => resetWizard() }, [el('i', { className: 'fa-solid fa-rotate-right' }), 'Start New Recovery']));
    card.appendChild(actions);
    app.appendChild(card);
  }

  function resetWizard() {
    Object.assign(state, {
      step: 0, network: null, watchAddress: '', destAddress: '',
      balance: null, usdValue: null, price: null, txCount: null, tokens: [],
      gasPrice: null, phrase: [], fingerprint: '', attempt: 1, completed: false,
    });
    goTo(0);
  }

  const RENDERERS = [
    renderNetwork, renderAddress, renderScan, renderOverview, renderDestination,
    renderBriefing, renderScanner, renderPartial, renderPlanGate,
  ];
  function render() {
    const app = document.getElementById('app');
    if (!app) return;
    app.innerHTML = '';
    const fn = RENDERERS[state.step];
    if (fn) fn(app);
  }

  /* ============================================================
     16. WATCH-WALLET REGISTRY (NEW)
     ============================================================ */
  const watchBalanceCache = Object.create(null); // key = `${network}|${address}` → {balance, usd}

  async function fetchWatchBalance(networkKey, address) {
    const key = networkKey + '|' + address.toLowerCase();
    if (watchBalanceCache[key] && Date.now() - watchBalanceCache[key].at < 60_000) {
      return watchBalanceCache[key];
    }
    try {
      const [bal, price] = await Promise.all([
        fetchBalance(networkKey, address),
        fetchPrice(NETWORKS[networkKey].priceId),
      ]);
      const usd = price && bal ? parseFloat(bal.formatted) * price : null;
      const rec = { balance: bal.formatted, symbol: bal.symbol, usd, at: Date.now() };
      watchBalanceCache[key] = rec;
      return rec;
    } catch (e) {
      return { balance: '—', symbol: NETWORKS[networkKey].ticker, usd: null, at: Date.now() };
    }
  }

  function renderWatchItem(item, opts) {
    opts = opts || {};
    const net = NETWORKS[item.network];
    const row = el('div', { className: 'watch-item' + (opts.justAdded ? ' just-added' : '') });
    row.appendChild(el('div', {
      className: 'watch-net',
      style: { background: net.color + '22', color: net.color },
    }, [el('i', { className: net.icon })]));

    const meta = el('div', { className: 'watch-meta' });
    meta.appendChild(el('div', { className: 'watch-label', textContent: item.label || net.name }));
    meta.appendChild(el('div', { className: 'watch-addr', textContent: item.address, title: item.address }));
    row.appendChild(meta);

    const bal = el('div', { className: 'watch-bal loading', textContent: '···' });
    row.appendChild(bal);

    fetchWatchBalance(item.network, item.address).then(rec => {
      if (!bal.isConnected) return;
      bal.classList.remove('loading');
      bal.innerHTML = '';
      bal.appendChild(document.createTextNode(rec.balance + ' ' + rec.symbol));
      if (rec.usd != null) {
        bal.appendChild(el('span', { className: 'wb-usd', textContent: '≈ ' + fmtMoney(rec.usd) }));
      }
    });

    const useBtn = el('button', { className: 'watch-use', type: 'button' }, [
      el('i', { className: 'fa-solid fa-play' }), 'Use',
    ]);
    useBtn.addEventListener('click', () => {
      if (state.step > 2) {
        if (!confirm('This will reset the current recovery session. Continue?')) return;
        state.phrase = []; state.fingerprint = ''; state.completed = false;
        state.balance = null; state.usdValue = null; state.tokens = [];
        state.destAddress = '';
      }
      state.network = item.network;
      state.watchAddress = item.address;
      goTo(2);
      toast('Loaded ' + (item.label || 'wallet') + ' — scanning…');
    });
    row.appendChild(useBtn);

    if (opts.removable) {
      const del = el('button', { className: 'watch-del', type: 'button', 'aria-label': 'Remove' }, [
        el('i', { className: 'fa-solid fa-xmark' }),
      ]);
      del.addEventListener('click', () => {
        if (!confirm('Remove this wallet from your list?')) return;
        const user = Auth.getCurrentUser();
        if (user) { Auth.removeWatch(user.id, item.id); renderWatchRegistry(); toast('Removed'); }
      });
      row.appendChild(del);
    }
    return row;
  }

  function renderWatchRegistry() {
    const mount = document.getElementById('watchMount');
    if (!mount) return;
    mount.innerHTML = '';

    const user = Auth.getCurrentUser();
    const isSignedIn = !!user;
    const list = isSignedIn ? (Auth.getWatchlist(user.id) || []) : HOUSE_WATCHLIST.map(w => Object.assign({}, w));
    const isHouse = !isSignedIn;

    const wrap = el('div', { className: 'watch-wrap' });
    const head = el('div', { className: 'watch-head' });
    const title = el('div', { className: 'watch-title' }, [
      el('i', { className: 'fa-solid fa-list' }),
      document.createTextNode(isHouse ? 'House Watchlist' : 'My Watch-Wallets'),
      el('span', { className: 'watch-count', textContent: String(list.length) }),
    ]);
    head.appendChild(title);

    const actions = el('div', { style: { display: 'flex', gap: '6px' } });
    if (isSignedIn) {
      const addBtn = el('button', { className: 'watch-add-btn', type: 'button' }, [
        el('i', { className: 'fa-solid fa-plus' }), 'Add Wallet',
      ]);
      addBtn.addEventListener('click', () => {
        const form = wrap.querySelector('.watch-add-form');
        if (form) form.classList.toggle('open');
      });
      actions.appendChild(addBtn);
    } else {
      actions.appendChild(el('button', {
        className: 'watch-add-btn', type: 'button',
        onclick: () => { pendingRedirect = 'console'; showPage('login'); },
      }, [el('i', { className: 'fa-solid fa-user-plus' }), 'Sign in to save']));
    }
    head.appendChild(actions);
    wrap.appendChild(head);

    const listEl = el('div', { className: 'watch-list' });
    if (list.length === 0) {
      listEl.appendChild(el('div', { className: 'watch-empty' }, [
        el('i', { className: 'fa-solid fa-inbox' }),
        el('span', { textContent: 'No wallets yet. Click "Add Wallet" to track a public address with live balance.' }),
      ]));
    } else {
      list.forEach(item => listEl.appendChild(renderWatchItem(item, { removable: isSignedIn })));
    }
    wrap.appendChild(listEl);

    if (isSignedIn) {
      const form = el('div', { className: 'watch-add-form' });
      const row1 = el('div', { className: 'wa-row' });
      const labelIn = el('input', { type: 'text', placeholder: 'Label (optional)', maxlength: '40' });
      const netSel = el('select', {});
      Object.entries(NETWORKS).forEach(([k, n]) => {
        netSel.appendChild(el('option', { value: k, textContent: n.name + ' (' + n.ticker + ')' }));
      });
      row1.appendChild(labelIn);
      row1.appendChild(netSel);
      form.appendChild(row1);
      const row2 = el('div', { className: 'wa-row' });
      const addrIn = el('input', { type: 'text', className: 'mono', placeholder: 'Public address', spellcheck: 'false', autocomplete: 'off' });
      row2.appendChild(addrIn);
      form.appendChild(row2);
      const errEl = el('div', { className: 'wa-error' });
      form.appendChild(errEl);
      const actions2 = el('div', { className: 'wa-actions' });
      const cancelBtn = el('button', { className: 'btn btn-ghost btn-sm', type: 'button' }, 'Cancel');
      cancelBtn.addEventListener('click', () => {
        form.classList.remove('open');
        labelIn.value = ''; addrIn.value = ''; errEl.classList.remove('show');
      });
      const saveBtn = el('button', { className: 'btn btn-primary btn-sm', type: 'button' }, [
        el('i', { className: 'fa-solid fa-check' }), 'Save',
      ]);
      saveBtn.addEventListener('click', () => {
        const addr = addrIn.value.trim();
        const netKey = netSel.value;
        const isBtc = netKey === 'bitcoin';
        const ok = isBtc
          ? /^(1|3|bc1)[a-zA-HJ-NP-Z0-9]{25,62}$/.test(addr)
          : /^0x[a-fA-F0-9]{40}$/.test(addr);
        if (!addr) {
          errEl.textContent = 'Enter a wallet address.'; errEl.classList.add('show'); return;
        }
        if (!ok) {
          errEl.textContent = isBtc ? 'Invalid Bitcoin address format.' : 'Invalid address — must be 42 characters starting with 0x.';
          errEl.classList.add('show'); return;
        }
        const added = Auth.addWatch(user.id, {
          label: labelIn.value.trim() || ('Wallet ' + (new Date().toLocaleDateString())),
          network: netKey,
          address: addr,
        });
        if (!added) { errEl.textContent = 'That wallet is already in your list.'; errEl.classList.add('show'); return; }
        toast('Wallet added');
        const lastLabel = labelIn.value.trim() || addr;
        renderWatchRegistry();
        // Highlight the newly-added item
        setTimeout(() => {
          const items = document.querySelectorAll('#watchMount .watch-item');
          if (items[0]) items[0].classList.add('just-added');
        }, 30);
        // Show toast with label + hint
        setTimeout(() => toast(lastLabel.slice(0, 24) + ' added · click Use to scan'), 400);
      });
      actions2.appendChild(cancelBtn);
      actions2.appendChild(saveBtn);
      form.appendChild(actions2);
      wrap.appendChild(form);
    }

    if (isHouse) {
      wrap.appendChild(el('div', {
        style: { fontSize: '0.74rem', color: 'var(--muted)', marginTop: '10px', lineHeight: '1.55', textAlign: 'center' },
        innerHTML: 'A curated public watchlist. <strong>Sign in</strong> to save unlimited wallets and see live balances on your own list.',
      }));
    }

    mount.appendChild(wrap);
  }

  /* ============================================================
     17. PLANS PAGE
     ============================================================ */
  function buildPlanCard(plan, opts) {
    opts = opts || {};
    const user = Auth.getCurrentUser();
    const isCurrent = opts.isCurrent || (user && user.plan === plan.id && !opts.context);
    const card = el('div', {
      className: 'plan-card' + (plan.featured ? ' featured' : '') + (isCurrent ? ' current' : ''),
      'data-plan': plan.id,
    });
    if (plan.featured && !isCurrent) card.appendChild(el('div', { className: 'plan-badge', textContent: 'Recommended' }));
    if (isCurrent) card.appendChild(el('div', { className: 'plan-badge current-badge', textContent: 'Current Plan' }));
    card.appendChild(el('div', { className: 'plan-icon' }, [el('i', { className: 'fa-solid ' + plan.icon })]));
    card.appendChild(el('div', { className: 'plan-name', textContent: plan.name }));
    card.appendChild(el('div', { className: 'plan-tagline', textContent: plan.tagline }));
    const priceRow = el('div', { className: 'plan-price' + (plan.price === 0 ? ' free' : '') });
    if (plan.price === 0) {
      priceRow.appendChild(el('span', { className: 'amount', textContent: 'Free' }));
    } else {
      priceRow.appendChild(el('span', { className: 'currency', textContent: '$' }));
      priceRow.appendChild(el('span', { className: 'amount', textContent: String(plan.price) }));
      priceRow.appendChild(el('span', { className: 'period', textContent: '/' + plan.period }));
    }
    card.appendChild(priceRow);
    const feat = el('ul', { className: 'plan-features' });
    plan.features.forEach(f => feat.appendChild(el('li', {}, [
      el('i', { className: 'fa-solid fa-check' }),
      el('span', { innerHTML: f }),
    ])));
    if (plan.lockedFeats && plan.lockedFeats.length) {
      plan.lockedFeats.forEach(f => feat.appendChild(el('li', { className: 'locked-feat' }, [
        el('i', { className: 'fa-solid fa-lock' }),
        el('span', { innerHTML: '<em>Unlocks in a higher tier:</em> ' + f }),
      ])));
    }
    card.appendChild(feat);

    if (isCurrent) {
      card.appendChild(el('button', { className: 'btn btn-ghost', disabled: true }, [el('i', { className: 'fa-solid fa-circle-check' }), 'Current Plan']));
    } else {
      const isDowngrade = user && user.plan && plan.price < (PLANS[user.plan]?.price || 0);
      const btnClass = plan.featured ? 'btn-primary' : plan.id === 'premium' ? 'btn-rose' : 'btn-ghost';
      const label = plan.price === 0 ? 'Activate Free' : 'Subscribe · ' + plan.name;
      const btn = el('button', { className: 'btn ' + btnClass, type: 'button' }, label);
      btn.addEventListener('click', () => {
        if (!Auth.getCurrentUser()) {
          pendingRedirect = 'plans';
          showPage('login');
          return;
        }
        if (plan.price === 0) {
          if (!confirm('Downgrade to ' + plan.name + '? Features above your tier will be locked.')) return;
          Auth.setPlan(plan.id);
          toast(plan.name + ' plan activated');
          renderPlansPage();
          return;
        }
        // Paid plan → crypto checkout
        openCheckoutModal(plan.id);
      });
      card.appendChild(btn);
    }
    return card;
  }

  function renderPlansPage() {
    const wrap = document.getElementById('plansGrid');
    if (!wrap) return;
    wrap.innerHTML = '';
    PLAN_LIST.forEach(p => wrap.appendChild(buildPlanCard(p)));
  }

  /* ============================================================
     18. CRYPTO CHECKOUT MODAL (NEW)
     ============================================================ */
  let selectedAssetId = 'eth';

  function drawPlaceholderQR(canvas, text) {
    const size = 180;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    const grid = 25;
    const cell = size / grid;
    let seed = fnv1a(text);
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    ctx.fillStyle = '#0F1B2D';

    function finder(gx, gy) {
      for (let i = 0; i < 7; i++) {
        for (let j = 0; j < 7; j++) {
          const outer = i === 0 || i === 6 || j === 0 || j === 6;
          const inner = i >= 2 && i <= 4 && j >= 2 && j <= 4;
          if (outer || inner) ctx.fillRect((gx + j) * cell, (gy + i) * cell, cell, cell);
        }
      }
    }
    finder(0, 0);
    finder(grid - 7, 0);
    finder(0, grid - 7);

    for (let i = 0; i < grid; i++) {
      for (let j = 0; j < grid; j++) {
        if ((i < 8 && j < 8) || (i < 8 && j > grid - 9) || (i > grid - 9 && j < 8)) continue;
        if (rand() > 0.5) ctx.fillRect(j * cell, i * cell, cell, cell);
      }
    }
  }

  function buildAssetRow(asset, selected) {
    const row = el('div', { className: 'pay-asset' + (selected ? ' active' : '') });
    const head = el('div', { className: 'pay-asset-head' });
    head.appendChild(el('div', {
      className: 'pay-asset-logo',
      style: { background: 'linear-gradient(135deg, ' + asset.color + ', ' + asset.color + 'cc)' },
    }, [el('i', { className: asset.icon })]));
    const nameBlock = el('div', { className: 'pay-asset-name-block' });
    nameBlock.appendChild(el('div', { className: 'pay-asset-name', textContent: asset.name }));
    nameBlock.appendChild(el('div', { className: 'pay-asset-ticker', textContent: asset.ticker }));
    head.appendChild(nameBlock);
    if (selected) head.appendChild(el('div', { className: 'pay-asset-selected', textContent: 'Selected' }));
    row.appendChild(head);

    const check = validatePaymentAddress(asset);
    const addrRow = el('div', { className: 'pay-addr-row' });
    const addr = el('div', {
      className: 'pay-addr' + (check.valid ? '' : ' invalid'),
      textContent: asset.address,
      title: check.valid ? 'Copy this address' : check.hint,
    });
    addrRow.appendChild(addr);
    const copyBtn = el('button', { className: 'pay-copy', type: 'button' }, [
      el('i', { className: 'fa-solid fa-copy' }), 'Copy',
    ]);
    copyBtn.addEventListener('click', () => {
      copy(asset.address, asset.ticker + ' address copied');
      copyBtn.classList.add('copied');
      copyBtn.innerHTML = '<i class="fa-solid fa-check"></i> Copied';
      setTimeout(() => {
        copyBtn.classList.remove('copied');
        copyBtn.innerHTML = '<i class="fa-solid fa-copy"></i> Copy';
      }, 1600);
    });
    addrRow.appendChild(copyBtn);
    row.appendChild(addrRow);

    if (selected) {
      const qrBox = el('div', { className: 'pay-qr' });
      const canvas = document.createElement('canvas');
      drawPlaceholderQR(canvas, asset.address);
      qrBox.appendChild(canvas);
      row.appendChild(qrBox);
      if (!check.valid) {
        row.appendChild(el('div', { className: 'pay-warning' }, [
          el('i', { className: 'fa-solid fa-triangle-exclamation' }),
          el('span', { innerHTML: '<strong>Preview address.</strong> ' + check.hint + ' This is a teaching example — no funds will ever reach a truncated hash.' }),
        ]));
      }
    }
    return row;
  }

  function openCheckoutModal(planId) {
    const plan = PLANS[planId];
    if (!plan || !plan.price) return;
    selectedAssetId = 'eth';

    const wrap = el('div', { className: 'pay-wrap' });
    const head = el('div', { className: 'pay-head' });
    head.appendChild(el('div', { className: 'pay-head-icon' }, [el('i', { className: 'fa-solid fa-crown' })]));
    head.appendChild(el('div', { className: 'pay-head-title', textContent: 'Subscribe · ' + plan.name }));
    head.appendChild(el('div', { className: 'pay-head-sub', textContent: 'Send the exact amount in any supported asset. After sending, submit the transaction hash below.' }));
    head.appendChild(el('div', { className: 'pay-plan-chip' }, [
      el('i', { className: 'fa-solid ' + plan.icon }),
      el('span', { textContent: plan.name + ' · ' + plan.wordLimit + '-word' }),
    ]));
    const amount = el('div', { className: 'pay-amount' });
    amount.appendChild(el('span', { className: 'pa-currency', textContent: '$' }));
    amount.appendChild(el('span', { className: 'pa-num', textContent: String(plan.price) }));
    amount.appendChild(el('span', { className: 'pa-period', textContent: '/' + plan.period }));
    head.appendChild(amount);
    wrap.appendChild(head);

    // Payment method tabs
    const tabs = el('div', { className: 'pay-tabs' });
    const cryptoTab = el('button', { className: 'pay-tab active', type: 'button' }, [
      el('i', { className: 'fa-brands fa-bitcoin' }), ' Crypto',
    ]);
    const cardTab = el('button', { className: 'pay-tab disabled', type: 'button', disabled: true }, [
      el('i', { className: 'fa-solid fa-credit-card' }), ' Credit Card',
    ]);
    tabs.appendChild(cryptoTab);
    tabs.appendChild(cardTab);
    wrap.appendChild(tabs);

    wrap.appendChild(el('div', {
      className: 'pay-tab-note',
      textContent: 'Card processing is disabled in this environment. Subscribe with crypto to continue.',
    }));

    // Asset list
    const assetsEl = el('div', { className: 'pay-assets' });
    function rebuildAssets() {
      assetsEl.innerHTML = '';
      PAYMENT_CONFIG.assets.forEach(a => {
        assetsEl.appendChild(buildAssetRow(a, a.id === selectedAssetId));
      });
    }
    // Click on asset row header selects it
    assetsEl.addEventListener('click', (e) => {
      const row = e.target.closest('.pay-asset');
      if (!row) return;
      // Determine which asset by order
      const rows = Array.from(assetsEl.children);
      const idx = rows.indexOf(row);
      if (idx >= 0 && PAYMENT_CONFIG.assets[idx]) {
        selectedAssetId = PAYMENT_CONFIG.assets[idx].id;
        rebuildAssets();
      }
    });
    rebuildAssets();
    wrap.appendChild(assetsEl);

    // Separator — verify block
    const verify = el('div', { className: 'pay-verify' });
    verify.appendChild(el('div', { className: 'pay-verify-title' }, [
      el('i', { className: 'fa-solid fa-receipt' }), ' Confirm your payment',
    ]));
    verify.appendChild(el('div', {
      className: 'pay-verify-sub',
      textContent: 'Paste the transaction hash from your wallet, and upload a screenshot of the payment confirmation.',
    }));

    const txInput = el('input', {
      type: 'text', className: 'tx-input', placeholder: 'Transaction hash (0x… for EVM, or BTC txid)',
      spellcheck: 'false', autocomplete: 'off',
    });
    const txErr = el('div', { className: 'tx-error' });
    verify.appendChild(txInput);
    verify.appendChild(txErr);

    // Upload
    let screenshotDataUrl = null;
    let screenshotName = '';
    const uploadZone = el('div', { className: 'upload-zone' });
    const fileInput = el('input', { type: 'file', accept: 'image/*' });
    uploadZone.appendChild(fileInput);
    const upInner = el('div', { className: 'up-inner' });
    upInner.appendChild(el('i', { className: 'fa-solid fa-cloud-arrow-up up-icon' }));
    upInner.appendChild(el('div', { className: 'up-title', textContent: 'Drop a screenshot or click to upload' }));
    upInner.appendChild(el('div', { className: 'up-sub', textContent: 'PNG, JPG, or WEBP · max 5 MB' }));
    uploadZone.appendChild(upInner);

    const preview = el('div', { className: 'upload-preview' });
    const thumb = el('img', { className: 'upload-thumb', alt: 'Preview' });
    const upMeta = el('div', { className: 'upload-meta' });
    const upName = el('div', { className: 'upload-name' });
    const upSize = el('div', { className: 'upload-size' });
    upMeta.appendChild(upName); upMeta.appendChild(upSize);
    const removeBtn = el('button', { className: 'upload-remove', type: 'button', 'aria-label': 'Remove screenshot' }, [
      el('i', { className: 'fa-solid fa-xmark' }),
    ]);
    removeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      screenshotDataUrl = null; screenshotName = '';
      thumb.src = '';
      preview.classList.remove('show');
      uploadZone.classList.remove('has-file');
      upInner.hidden = false;
      fileInput.value = '';
    });
    preview.appendChild(thumb); preview.appendChild(upMeta); preview.appendChild(removeBtn);
    uploadZone.appendChild(preview);
    verify.appendChild(uploadZone);

    function handleFile(file) {
      if (!file) return;
      if (!file.type.startsWith('image/')) { toast('Only image files are accepted', 'error'); return; }
      if (file.size > 5 * 1024 * 1024) { toast('File exceeds 5 MB limit', 'error'); return; }
      const reader = new FileReader();
      reader.onload = () => {
        screenshotDataUrl = reader.result;
        screenshotName = file.name;
        thumb.src = screenshotDataUrl;
        upName.textContent = file.name;
        upSize.textContent = (file.size / 1024).toFixed(0) + ' KB';
        preview.classList.add('show');
        uploadZone.classList.add('has-file');
        upInner.hidden = true;
      };
      reader.readAsDataURL(file);
    }
    fileInput.addEventListener('change', () => handleFile(fileInput.files[0]));
    uploadZone.addEventListener('dragover', e => { e.preventDefault(); uploadZone.classList.add('drag'); });
    uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('drag'));
    uploadZone.addEventListener('drop', e => {
      e.preventDefault(); uploadZone.classList.remove('drag');
      handleFile(e.dataTransfer.files[0]);
    });
    wrap.appendChild(verify);

    // Submit / cancel
    const actions = el('div', { className: 'modal-actions' });
    const cancel = el('button', { className: 'btn btn-ghost', type: 'button' }, 'Cancel');
    cancel.addEventListener('click', closeModal);
    actions.appendChild(cancel);
    const submit = el('button', { className: 'btn btn-primary', type: 'button' }, [
      el('i', { className: 'fa-solid fa-paper-plane' }), 'Submit for Review',
    ]);
    submit.addEventListener('click', () => {
      const hash = txInput.value.trim();
      const asset = PAYMENT_CONFIG.assets.find(a => a.id === selectedAssetId);
      const isEvm = asset.chain === 'evm';
      const hashOk = isEvm ? /^0x[a-fA-F0-9]{64}$/.test(hash) : /^[a-fA-F0-9]{64}$/.test(hash);
      if (!hashOk) {
        txErr.textContent = isEvm
          ? 'Transaction hash must be 66 characters (0x + 64 hex).'
          : 'Bitcoin txid must be 64 hex characters.';
        txErr.classList.add('show');
        txInput.classList.add('invalid');
        return;
      }
      if (!screenshotDataUrl) {
        toast('Please upload a payment screenshot', 'error');
        return;
      }
      txErr.classList.remove('show');
      txInput.classList.remove('invalid');

      const user = Auth.getCurrentUser();
      if (!user) { toast('Sign in required', 'error'); closeModal(); return; }

      const claim = Auth.addPayment(user.id, {
        planId: plan.id,
        planName: plan.name,
        amountUsd: plan.price,
        asset: asset.ticker,
        assetName: asset.name,
        address: asset.address,
        txHash: hash,
        screenshot: screenshotDataUrl,
        screenshotName: screenshotName,
      });
      closeModal();
      toast('Payment submitted — our consumer service is examining your transaction');

      // Refresh relevant views
      setTimeout(() => {
        if (user) {
          if (!document.querySelector('[data-page-content="dashboard"]').hidden) {
            renderPaymentClaims();
            renderDashboard();
          }
          if (!document.querySelector('[data-page-content="plans"]').hidden) {
            renderPayStatus();
            renderPlansPage();
          }
        }
      }, 200);
    });
    actions.appendChild(submit);
    wrap.appendChild(actions);

    openModal(wrap, { noClose: false });
  }

  /* ============================================================
     19. PENDING CLAIMS (NEW)
     ============================================================ */
  function checkPendingClaims() {
    const user = Auth.getCurrentUser();
    if (!user) return;
    const list = Auth.getPayments(user.id);
    let changed = false;
    list.forEach(p => {
      if (p.status === 'examining') {
        const elapsed = Date.now() - new Date(p.submittedAt).getTime();
        if (elapsed > PAYMENT_CONFIG.autoReviewMs) {
          Auth.updatePayment(user.id, p.id, {
            status: 'approved', reviewedAt: new Date().toISOString(),
          });
          Auth.setPlan(p.planId);
          changed = true;
        }
      }
    });
    if (changed) {
      refreshAuthUI();
    }
  }

  function renderPayStatus() {
    const mount = document.getElementById('payStatusMount');
    if (!mount) return;
    mount.innerHTML = '';
    const user = Auth.getCurrentUser();
    if (!user) return;
    const pending = Auth.getPendingPayment(user.id);
    if (!pending) return;
    const card = el('div', { className: 'pending-claim' });
    const head = el('div', { className: 'pending-claim-head' });
    head.appendChild(el('div', { className: 'pending-claim-title' }, [
      el('i', { className: 'fa-solid fa-hourglass-half' }),
      'Payment under review',
    ]));
    head.appendChild(el('div', { className: 'pending-claim-status examining' }, [
      el('i', { className: 'fa-solid fa-circle-notch' }), 'Examining',
    ]));
    card.appendChild(head);
    const body = el('div', { className: 'pending-claim-body' });
    const cell = (label, value, cls) => {
      const c = el('div', { className: 'pending-claim-cell' });
      c.appendChild(el('div', { className: 'pc-label', textContent: label }));
      c.appendChild(el('div', { className: 'pc-value ' + (cls || ''), textContent: value }));
      return c;
    };
    body.appendChild(cell('Plan', pending.planName, 'accent'));
    body.appendChild(cell('Amount', '$' + pending.amountUsd, ''));
    body.appendChild(cell('Asset', pending.asset, ''));
    body.appendChild(cell('Tx Hash', short(pending.txHash, 8, 6), 'mono'));
    card.appendChild(body);
    card.appendChild(el('div', { className: 'pending-claim-message' }, [
      el('i', { className: 'fa-solid fa-circle-info' }),
      el('span', { textContent: 'Our consumer service is examining your transaction. This usually takes 10–30 minutes. You\'ll see a status update on your dashboard.' }),
    ]));
    mount.appendChild(card);
  }

  function renderPaymentClaims() {
    const mount = document.getElementById('reviewMount');
    if (!mount) return;
    mount.innerHTML = '';
    const user = Auth.getCurrentUser();
    if (!user) return;
    const list = Auth.getPayments(user.id);
    if (!list.length) return;

    list.forEach(p => {
      const cls = p.status === 'approved' ? 'approved'
        : p.status === 'failed' ? 'failed' : '';
      const card = el('div', { className: 'pending-claim ' + cls });
      const head = el('div', { className: 'pending-claim-head' });
      const title = el('div', { className: 'pending-claim-title' }, [
        el('i', { className: 'fa-solid ' + (p.status === 'approved' ? 'fa-circle-check'
          : p.status === 'failed' ? 'fa-circle-xmark' : 'fa-hourglass-half') }),
        p.status === 'approved' ? 'Subscription activated · ' + p.planName
          : p.status === 'failed' ? 'Payment not verified · ' + p.planName
          : 'Payment under review · ' + p.planName,
      ]);
      head.appendChild(title);
      let statusIcon = 'fa-circle-notch', statusLabel = 'Examining';
      if (p.status === 'approved') { statusIcon = 'fa-circle-check'; statusLabel = 'Approved'; }
      else if (p.status === 'failed') { statusIcon = 'fa-circle-xmark'; statusLabel = 'Failed'; }
      head.appendChild(el('div', { className: 'pending-claim-status ' + p.status }, [
        el('i', { className: 'fa-solid ' + statusIcon }), statusLabel,
      ]));
      card.appendChild(head);

      const body = el('div', { className: 'pending-claim-body' });
      const cell = (label, value, cls2) => {
        const c = el('div', { className: 'pending-claim-cell' });
        c.appendChild(el('div', { className: 'pc-label', textContent: label }));
        c.appendChild(el('div', { className: 'pc-value ' + (cls2 || ''), textContent: value }));
        return c;
      };
      body.appendChild(cell('Amount', '$' + p.amountUsd + ' · ' + p.asset, 'accent'));
      body.appendChild(cell('Tx Hash', short(p.txHash, 10, 8), 'mono'));
      body.appendChild(cell('Submitted', fmtAgo(p.submittedAt)));
      if (p.status === 'approved' && p.reviewedAt) {
        body.appendChild(cell('Approved', fmtAgo(p.reviewedAt)));
      }
      card.appendChild(body);

      const msg = el('div', { className: 'pending-claim-message' });
      if (p.status === 'approved') {
        msg.appendChild(el('i', { className: 'fa-solid fa-circle-check' }));
        msg.appendChild(el('span', {
          textContent: 'Your subscription is now active. Head to the Console to run a 12-word recovery.',
        }));
      } else if (p.status === 'failed') {
        msg.appendChild(el('i', { className: 'fa-solid fa-circle-xmark' }));
        msg.appendChild(el('span', {
          textContent: 'Our consumer service could not verify the transaction. Please contact support with the tx hash.',
        }));
      } else {
        msg.appendChild(el('i', { className: 'fa-solid fa-circle-info' }));
        msg.appendChild(el('span', {
          textContent: 'Our consumer service is examining your transaction. This usually takes 10–30 minutes.',
        }));
      }
      card.appendChild(msg);

      if (p.screenshot) {
        const thumb = el('img', { className: 'pending-claim-thumb', src: p.screenshot, alt: 'Payment screenshot' });
        thumb.addEventListener('click', () => {
          const viewer = el('div', {});
          viewer.appendChild(el('h2', { className: 'modal-title', id: 'modalTitle', textContent: 'Payment screenshot' }));
          viewer.appendChild(el('div', { style: { textAlign: 'center', margin: '12px 0' } }, [
            el('img', { src: p.screenshot, alt: 'Payment screenshot', style: { maxWidth: '100%', borderRadius: '10px', border: '1px solid var(--line)' } }),
          ]));
          const acts = el('div', { className: 'modal-actions' });
          const closeBtn = el('button', { className: 'btn btn-primary', type: 'button' }, 'Close');
          closeBtn.addEventListener('click', closeModal);
          acts.appendChild(closeBtn);
          viewer.appendChild(acts);
          openModal(viewer);
        });
        card.appendChild(thumb);
      }

      if (isInstructor() && p.status === 'examining') {
        const acts = el('div', { className: 'modal-actions', style: { marginTop: '12px' } });
        const approveBtn = el('button', { className: 'btn btn-primary btn-sm', type: 'button' }, [
          el('i', { className: 'fa-solid fa-check' }), 'Approve now',
        ]);
        approveBtn.addEventListener('click', () => {
          Auth.updatePayment(user.id, p.id, {
            status: 'approved', reviewedAt: new Date().toISOString(),
          });
          Auth.setPlan(p.planId);
          refreshAuthUI();
          renderPaymentClaims();
          if (!document.querySelector('[data-page-content="dashboard"]').hidden) renderDashboard();
          toast('Payment approved · plan activated');
        });
        const failBtn = el('button', { className: 'btn btn-ghost btn-sm', type: 'button' }, [
          el('i', { className: 'fa-solid fa-xmark' }), 'Mark failed',
        ]);
        failBtn.addEventListener('click', () => {
          Auth.updatePayment(user.id, p.id, {
            status: 'failed', reviewedAt: new Date().toISOString(),
          });
          renderPaymentClaims();
          toast('Payment marked failed');
        });
        acts.appendChild(failBtn);
        acts.appendChild(approveBtn);
        card.appendChild(acts);
      }

      mount.appendChild(card);
    });
  }

  /* ============================================================
     20. INSTRUCTOR OVERRIDE (?instructor=1)
     ============================================================ */
  function isInstructor() {
    try {
      const p = new URLSearchParams(window.location.search);
      return p.get('instructor') === '1';
    } catch (e) { return false; }
  }

  function renderInstructorBanner() {
    const mount = document.getElementById('instructorMount');
    if (!mount) return;
    mount.innerHTML = '';
    if (!isInstructor()) return;
    const banner = el('div', { className: 'container' });
    const inner = el('div', { className: 'instructor-banner', style: { marginTop: '8px' } });
    inner.appendChild(el('i', { className: 'fa-solid fa-flask' }));
    inner.appendChild(el('span', {}, [
      el('strong', { textContent: 'Instructor mode. ' }),
      document.createTextNode('You can approve or fail any pending payment claim from the Dashboard.'),
    ]));
    banner.appendChild(inner);
    mount.appendChild(banner);
  }

  /* ============================================================
     21. DASHBOARD
     ============================================================ */
  function renderDashboard() {
    const container = document.getElementById('dashContainer');
    if (!container) return;
    const user = Auth.getCurrentUser();
    if (!user) { showPage('login'); return; }
    container.innerHTML = '';
    const plan = PLANS[user.plan] || null;
    const history = Auth.getHistory(user.id);
    const quota = Auth.getQuota(user);
    const lastRun = history[0]?.date;
    const title = document.getElementById('dashTitle');
    if (title) title.textContent = 'Welcome back, ' + (user.name.split(' ')[0] || 'there');

    const head = el('div', { className: 'dash-header' });
    const idBlock = el('div', { className: 'dash-header-id' });
    const initials = user.name.split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase() || 'U';
    idBlock.appendChild(el('div', { className: 'dash-avatar', textContent: initials }));
    const idText = el('div', { style: { minWidth: '0' } });
    const nameRow = el('div', { className: 'dash-name' });
    nameRow.appendChild(el('span', { textContent: user.name }));
    if (plan) {
      nameRow.appendChild(el('span', { className: 'dash-plan-chip plan-' + plan.id }, [
        el('i', { className: 'fa-solid ' + plan.icon }),
        el('span', { textContent: plan.name }),
      ]));
    }
    idText.appendChild(nameRow);
    idText.appendChild(el('div', { className: 'dash-email', textContent: user.email }));
    idBlock.appendChild(idText);
    head.appendChild(idBlock);
    const headActions = el('div', { className: 'dash-header-actions' });
    headActions.appendChild(el('button', { className: 'btn btn-ghost btn-sm', onclick: () => showPage('plans') }, [
      el('i', { className: 'fa-solid fa-crown' }), plan && plan.id !== 'premium' ? 'Upgrade' : 'Manage Plan',
    ]));
    headActions.appendChild(el('button', {
      className: 'btn btn-ghost btn-sm',
      onclick: () => { Auth.logout(); toast('Signed out'); refreshAuthUI(); showPage('home'); },
    }, [el('i', { className: 'fa-solid fa-right-from-bracket' }), 'Sign Out']));
    head.appendChild(headActions);
    container.appendChild(head);

    const stats = el('div', { className: 'dash-stats' });
    const mkStat = (cls, label, value, sub) => {
      const s = el('div', { className: 'dash-stat ' + cls });
      s.appendChild(el('div', { className: 'dash-stat-label', textContent: label }));
      s.appendChild(el('div', { className: 'dash-stat-value', textContent: value }));
      if (sub) s.appendChild(el('div', { className: 'dash-stat-sub', textContent: sub }));
      return s;
    };
    stats.appendChild(mkStat('plan', 'Current Plan', plan ? plan.name : 'None', plan ? (plan.price === 0 ? 'Free tier' : '$' + plan.price + '/month') : 'No active subscription'));
    stats.appendChild(mkStat('runs', 'Runs This Month', quota.unlimited ? String(quota.used) : quota.used + ' / ' + quota.limit, quota.unlimited ? 'Unlimited plan' : quota.remaining + ' remaining'));
    stats.appendChild(mkStat('quota', 'Word Limit', plan ? plan.wordLimit + ' words' : '—', plan ? (plan.wordLimit === 12 ? 'Full recovery unlocked' : '12th word locked') : ''));
    stats.appendChild(mkStat('date', 'Member Since', fmtDateShort(user.createdAt), lastRun ? 'Last run ' + fmtDateShort(lastRun) : 'No runs yet'));
    container.appendChild(stats);

    const usageCard = el('div', { className: 'usage-card' });
    const pct = quota.unlimited ? 100 : (quota.limit > 0 ? Math.min(100, (quota.used / quota.limit) * 100) : 0);
    const ringWrap = el('div', { className: 'usage-ring' });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    const grad = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
    grad.setAttribute('id', 'usageGrad'); grad.setAttribute('x1', '0%'); grad.setAttribute('y1', '0%'); grad.setAttribute('x2', '100%'); grad.setAttribute('y2', '100%');
    const stop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop'); stop1.setAttribute('offset', '0%'); stop1.setAttribute('stop-color', '#14B8A6');
    const stop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop'); stop2.setAttribute('offset', '100%'); stop2.setAttribute('stop-color', '#7C5CFF');
    grad.appendChild(stop1); grad.appendChild(stop2); defs.appendChild(grad); svg.appendChild(defs);
    const track = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); track.setAttribute('class', 'track'); track.setAttribute('cx', '50'); track.setAttribute('cy', '50'); track.setAttribute('r', '42');
    const fill = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); fill.setAttribute('class', 'fill'); fill.setAttribute('cx', '50'); fill.setAttribute('cy', '50'); fill.setAttribute('r', '42');
    const C = 2 * Math.PI * 42;
    fill.style.strokeDasharray = C;
    fill.style.strokeDashoffset = C - (C * pct / 100);
    svg.appendChild(track); svg.appendChild(fill);
    ringWrap.appendChild(svg);
    ringWrap.appendChild(el('div', { className: 'usage-ring-label', textContent: quota.unlimited ? '∞' : Math.round(pct) + '%' }));
    usageCard.appendChild(ringWrap);
    const usageInfo = el('div', { className: 'usage-info' });
    usageInfo.appendChild(el('div', { className: 'usage-title', textContent: quota.unlimited ? 'Unlimited recovery runs' : 'Monthly recovery quota' }));
    usageInfo.appendChild(el('div', { className: 'usage-detail', textContent: quota.unlimited ? 'Your Premium plan includes unlimited runs. No monthly cap.' : quota.used + ' of ' + quota.limit + ' runs used · resets ' + fmtDateShort(new Date(user.runsResetAt || Date.now()).toISOString()) }));
    usageCard.appendChild(usageInfo);
    if (plan && plan.id !== 'premium') {
      const acts = el('div', { className: 'usage-actions' });
      acts.appendChild(el('button', { className: 'btn btn-primary btn-sm', onclick: () => showPage('plans') }, [el('i', { className: 'fa-solid fa-arrow-up' }), 'Increase quota']));
      usageCard.appendChild(acts);
    }
    container.appendChild(usageCard);

    container.appendChild(renderFeaturePanels(user, plan));

    const histPanel = el('div', { className: 'dash-panel' });
    const histHead = el('div', { className: 'dash-panel-head' });
    histHead.appendChild(el('h2', {}, [el('i', { className: 'fa-solid fa-clock-rotate-left' }), ' Recovery History']));
    const histActions = el('div', { className: 'dash-actions', style: { marginTop: '0' } });
    if (plan && plan.id !== 'basic' && history.length > 0) {
      histActions.appendChild(el('button', {
        className: 'btn btn-ghost btn-sm',
        onclick: () => exportHistory(history, user, 'json'),
      }, [el('i', { className: 'fa-solid fa-download' }), 'Export JSON']));
      histActions.appendChild(el('button', {
        className: 'btn btn-ghost btn-sm',
        onclick: () => exportHistory(history, user, 'csv'),
      }, [el('i', { className: 'fa-solid fa-download' }), 'Export CSV']));
    }
    histHead.appendChild(histActions);
    histPanel.appendChild(histHead);
    if (history.length === 0) {
      const empty = el('div', { className: 'dash-empty' });
      empty.appendChild(el('i', { className: 'fa-solid fa-inbox' }));
      empty.appendChild(el('p', { textContent: 'No recoveries yet. Complete a run in the console to see it here.' }));
      empty.appendChild(el('button', { className: 'btn btn-primary', onclick: () => showPage('console') }, ['Open Console', el('i', { className: 'fa-solid fa-arrow-right' })]));
      histPanel.appendChild(empty);
    } else {
      const wrap = el('div', { className: 'history-table-wrap' });
      const table = el('table', { className: 'history-table' });
      const thead = el('thead');
      const trh = el('tr');
      ['Date', 'Network', 'Address', 'Fingerprint', 'Balance', 'Plan', 'Status'].forEach(h => trh.appendChild(el('th', { textContent: h })));
      thead.appendChild(trh); table.appendChild(thead);
      const tbody = el('tbody');
      history.slice(0, plan && plan.id === 'basic' ? 10 : history.length).forEach(h => {
        const tr = el('tr');
        tr.appendChild(el('td', { textContent: fmtDate(h.date) }));
        tr.appendChild(el('td', { textContent: h.networkName || h.network || '—' }));
        tr.appendChild(el('td', { className: 'mono', textContent: short(h.address || '') }));
        tr.appendChild(el('td', { className: 'mono', textContent: h.fingerprint || '—' }));
        tr.appendChild(el('td', { textContent: (h.balance || '0') + ' ' + (h.symbol || '') }));
        tr.appendChild(el('td', { textContent: h.planName || h.plan || '—' }));
        const statusTd = el('td');
        const cls = h.status === 'completed' ? 'badge-ok' : 'badge-blocked';
        const icon = h.status === 'completed' ? 'fa-circle-check' : 'fa-lock';
        statusTd.appendChild(el('span', { className: 'badge ' + cls }, [
          el('i', { className: 'fa-solid ' + icon }),
          el('span', { textContent: h.status === 'completed' ? 'Completed' : h.status }),
        ]));
        tr.appendChild(statusTd);
        tbody.appendChild(tr);
      });
      table.appendChild(tbody); wrap.appendChild(table); histPanel.appendChild(wrap);
      if (plan && plan.id === 'basic' && history.length > 10) {
        histPanel.appendChild(el('div', { className: 'alert alert-info', style: { marginTop: '12px', marginBottom: '0' } }, [
          el('i', { className: 'fa-solid fa-lock' }),
          el('span', { innerHTML: 'Showing the most recent 10 runs. Upgrade to Standard for full history and export.' }),
        ]));
      }
      const acts = el('div', { className: 'dash-actions' });
      acts.appendChild(el('button', { className: 'btn btn-ghost btn-sm', onclick: () => showPage('console') }, [el('i', { className: 'fa-solid fa-plus' }), 'New Recovery']));
      acts.appendChild(el('button', {
        className: 'btn btn-ghost btn-sm',
        onclick: () => {
          if (confirm('Clear all recovery history for this account?')) {
            Auth.clearHistory(user.id); renderDashboard(); toast('History cleared');
          }
        },
      }, [el('i', { className: 'fa-solid fa-trash' }), 'Clear History']));
      histPanel.appendChild(acts);
    }
    container.appendChild(histPanel);

    if (plan && plan.id !== 'premium') {
      const next = plan.id === 'basic' ? PLANS.standard : PLANS.premium;
      const banner = el('div', { className: 'upgrade-banner' });
      banner.appendChild(el('div', { className: 'upgrade-banner-icon' }, [el('i', { className: 'fa-solid fa-crown' })]));
      const text = el('div', { className: 'upgrade-banner-text' });
      text.appendChild(el('div', { className: 'upgrade-banner-title', textContent: 'Unlock ' + next.name + ' features' }));
      text.appendChild(el('div', { className: 'upgrade-banner-sub', textContent: next.id === 'standard' ? 'Full 12-word recovery, history export, 2FA, API key, and 25 runs per month.' : 'Lost email recovery, batch wallets, webhooks, API key management, and unlimited runs.' }));
      banner.appendChild(text);
      banner.appendChild(el('button', { className: 'btn btn-rose', onclick: () => showPage('plans') }, ['Upgrade to ' + next.name, el('i', { className: 'fa-solid fa-arrow-right' })]));
      container.appendChild(banner);
    }
  }

  function exportHistory(history, user, format) {
    let blob, filename;
    if (format === 'json') {
      blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), user: user.email, plan: user.plan, history }, null, 2)], { type: 'application/json' });
      filename = 'phraserecovery-history-' + Date.now() + '.json';
    } else {
      const rows = [['Date','Network','Address','Fingerprint','Balance','Symbol','USD','Plan','Status']];
      history.forEach(h => rows.push([h.date, h.networkName||'', h.address||'', h.fingerprint||'', h.balance||'', h.symbol||'', h.usdValue||0, h.planName||'', h.status||'']));
      const csv = rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\n');
      blob = new Blob([csv], { type: 'text/csv' });
      filename = 'phraserecovery-history-' + Date.now() + '.csv';
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Exported ' + format.toUpperCase());
  }

  function renderFeaturePanels(user, plan) {
    const grid = el('div', { className: 'feature-panels-grid' });
    const isStandardPlus = plan && (plan.id === 'standard' || plan.id === 'premium');
    const isPremium = plan && plan.id === 'premium';

    // 2FA
    {
      const panel = el('div', { className: 'feature-panel' + (isStandardPlus ? '' : ' locked') });
      const hd = el('div', { className: 'feature-panel-head' });
      hd.appendChild(el('div', { className: 'feature-panel-icon teal' }, [el('i', { className: 'fa-solid fa-shield-halved' })]));
      const tt = el('div', {});
      tt.appendChild(el('div', { className: 'feature-panel-title', textContent: 'Two-Factor Authentication' }));
      tt.appendChild(el('div', { className: 'feature-panel-sub', textContent: 'Add an extra layer of protection to your account.' }));
      hd.appendChild(tt); panel.appendChild(hd);
      const body = el('div', { className: 'feature-panel-body' });
      const toggleRow = el('div', { className: 'toggle-row' });
      toggleRow.appendChild(el('span', { style: { fontSize: '0.82rem', color: 'var(--ink-2)', fontWeight: 600 }, textContent: user.twoFA ? '2FA enabled' : '2FA disabled' }));
      const toggle = el('div', { className: 'toggle-switch' + (user.twoFA ? ' on' : '') });
      toggleRow.appendChild(toggle);
      body.appendChild(toggleRow);
      panel.appendChild(body);
      if (isStandardPlus) {
        toggle.addEventListener('click', () => {
          Auth.updateUser(u => { u.twoFA = !u.twoFA; return u; });
          toast('2FA ' + (Auth.getCurrentUser().twoFA ? 'enabled' : 'disabled'));
          renderDashboard();
        });
      } else {
        panel.appendChild(buildFeatureLock('Standard or Premium required', 'Upgrade to enable 2FA'));
      }
      grid.appendChild(panel);
    }

    // API key
    {
      const panel = el('div', { className: 'feature-panel' + (isStandardPlus ? '' : ' locked') });
      const hd = el('div', { className: 'feature-panel-head' });
      hd.appendChild(el('div', { className: 'feature-panel-icon purple' }, [el('i', { className: 'fa-solid fa-key' })]));
      const tt = el('div', {});
      tt.appendChild(el('div', { className: 'feature-panel-title', textContent: 'API Access Key' }));
      tt.appendChild(el('div', { className: 'feature-panel-sub', textContent: isPremium ? 'Regenerate or revoke programmatic access.' : 'Read-only API key for automation.' }));
      hd.appendChild(tt); panel.appendChild(hd);
      const body = el('div', { className: 'feature-panel-body' });
      const key = user.apiKey || ('prb_sk_' + randHex(24));
      const keyDisplay = el('div', { className: 'api-key-display' }, [el('code', { textContent: key.slice(0, 10) + '…' + key.slice(-6) })]);
      body.appendChild(keyDisplay);
      if (isStandardPlus) {
        const btnRow = el('div', { style: { display: 'flex', gap: '6px', marginTop: '4px' } });
        const copyBtn = el('button', { className: 'btn btn-ghost btn-sm', type: 'button', style: { flex: 1 } }, [el('i', { className: 'fa-solid fa-copy' }), 'Copy']);
        copyBtn.addEventListener('click', () => copy(key, 'API key copied'));
        btnRow.appendChild(copyBtn);
        if (isPremium) {
          const regenBtn = el('button', { className: 'btn btn-ghost btn-sm', type: 'button', style: { flex: 1 } }, [el('i', { className: 'fa-solid fa-rotate' }), 'Regenerate']);
          regenBtn.addEventListener('click', () => {
            const newKey = 'prb_sk_' + randHex(24);
            Auth.updateUser(u => { u.apiKey = newKey; return u; });
            toast('API key regenerated');
            renderDashboard();
          });
          btnRow.appendChild(regenBtn);
        }
        body.appendChild(btnRow);
        if (!user.apiKey) Auth.updateUser(u => { u.apiKey = key; return u; });
      } else {
        panel.appendChild(buildFeatureLock('Standard or Premium required', 'Upgrade to issue API keys'));
      }
      panel.appendChild(body);
      grid.appendChild(panel);
    }

    // Email change
    {
      const panel = el('div', { className: 'feature-panel' + (isStandardPlus ? '' : ' locked') });
      const hd = el('div', { className: 'feature-panel-head' });
      hd.appendChild(el('div', { className: 'feature-panel-icon blue' }, [el('i', { className: 'fa-solid fa-at' })]));
      const tt = el('div', {});
      tt.appendChild(el('div', { className: 'feature-panel-title', textContent: 'Change Account Email' }));
      tt.appendChild(el('div', { className: 'feature-panel-sub', textContent: 'Update the address tied to your account.' }));
      hd.appendChild(tt); panel.appendChild(hd);
      const body = el('div', { className: 'feature-panel-body' });
      if (isStandardPlus) {
        const input = el('input', { type: 'email', placeholder: 'new@example.com', style: { padding: '10px 12px', background: 'var(--bg)', border: '1.5px solid var(--line)', borderRadius: 'var(--r)', fontSize: '0.85rem', fontFamily: 'inherit', outline: 'none' } });
        const btn = el('button', { className: 'btn btn-primary btn-sm', type: 'button', style: { marginTop: '6px' } }, 'Update Email');
        btn.addEventListener('click', () => {
          const v = input.value.trim().toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { toast('Enter a valid email', 'error'); return; }
          const users = JSON.parse(localStorage.getItem(STORAGE.users) || '[]');
          if (users.some(u => u.email === v && u.id !== user.id)) { toast('Email already in use', 'error'); return; }
          Auth.updateUser(u => { u.email = v; return u; });
          toast('Email updated');
          renderDashboard();
        });
        body.appendChild(input);
        body.appendChild(btn);
      } else {
        panel.appendChild(buildFeatureLock('Standard or Premium required', 'Upgrade to change your email'));
      }
      panel.appendChild(body);
      grid.appendChild(panel);
    }

    // Lost email recovery (Premium)
    {
      const panel = el('div', { className: 'feature-panel' + (isPremium ? '' : ' locked') });
      const hd = el('div', { className: 'feature-panel-head' });
      hd.appendChild(el('div', { className: 'feature-panel-icon rose' }, [el('i', { className: 'fa-solid fa-envelope-open-text' })]));
      const tt = el('div', {});
      tt.appendChild(el('div', { className: 'feature-panel-title', textContent: 'Lost Email Recovery' }));
      tt.appendChild(el('div', { className: 'feature-panel-sub', textContent: 'Recover access to a wallet whose email has been lost.' }));
      hd.appendChild(tt); panel.appendChild(hd);
      const body = el('div', { className: 'feature-panel-body' });
      if (isPremium) {
        const oldEmailInput = el('input', { type: 'email', placeholder: 'lost-email@example.com', style: { padding: '10px 12px', background: 'var(--bg)', border: '1.5px solid var(--line)', borderRadius: 'var(--r)', fontSize: '0.85rem', fontFamily: 'inherit', outline: 'none' } });
        const walletInput = el('input', { type: 'text', placeholder: '0x… or 1… wallet address', style: { padding: '10px 12px', background: 'var(--bg)', border: '1.5px solid var(--line)', borderRadius: 'var(--r)', fontSize: '0.85rem', fontFamily: 'var(--mono)', outline: 'none', marginTop: '6px' } });
        const btn = el('button', { className: 'btn btn-rose btn-sm', type: 'button', style: { marginTop: '6px' } }, [el('i', { className: 'fa-solid fa-magnifying-glass' }), 'Recover Access']);
        btn.addEventListener('click', () => {
          const email = oldEmailInput.value.trim();
          const wallet = walletInput.value.trim();
          if (!email || !wallet) { toast('Enter both email and wallet', 'error'); return; }
          const fp = deriveFingerprint(wallet);
          const recoverModal = el('div', {});
          recoverModal.appendChild(el('div', { className: 'modal-icon', style: { background: 'linear-gradient(135deg, var(--rose), var(--amber))' } }, [el('i', { className: 'fa-solid fa-envelope-open-text' })]));
          recoverModal.appendChild(el('h2', { className: 'modal-title', textContent: 'Email Recovery — Verified' }));
          recoverModal.appendChild(el('p', { className: 'modal-sub', textContent: 'Wallet fingerprint matches a recovery record. You can now attach a new email to this account.' }));
          const bodyModal = el('div', { className: 'modal-body' });
          bodyModal.innerHTML = `<div class="data-grid">
            <div class="data-cell"><div class="label">Old Email</div><div class="value mono dim">${email}</div></div>
            <div class="data-cell"><div class="label">Wallet Fingerprint</div><div class="value mono primary">${fp}</div></div>
          </div>`;
          recoverModal.appendChild(bodyModal);
          const newEmailInput = el('input', { type: 'email', placeholder: 'new-email@example.com', style: { width: '100%', padding: '12px 15px', background: 'var(--bg)', border: '1.5px solid var(--line)', borderRadius: 'var(--r)', fontSize: '0.9rem', fontFamily: 'inherit', outline: 'none', marginTop: '12px' } });
          recoverModal.appendChild(newEmailInput);
          const actions = el('div', { className: 'modal-actions' });
          const cancelBtn = el('button', { className: 'btn btn-ghost', type: 'button' }, 'Cancel');
          cancelBtn.addEventListener('click', closeModal);
          actions.appendChild(cancelBtn);
          const applyBtn = el('button', { className: 'btn btn-rose', type: 'button' }, 'Attach New Email');
          applyBtn.addEventListener('click', () => {
            const v = newEmailInput.value.trim().toLowerCase();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { toast('Enter a valid email', 'error'); return; }
            Auth.updateUser(u => { u.email = v; return u; });
            closeModal();
            toast('Lost email recovered — new email attached');
            renderDashboard();
          });
          actions.appendChild(applyBtn);
          recoverModal.appendChild(actions);
          openModal(recoverModal);
        });
        body.appendChild(oldEmailInput);
        body.appendChild(walletInput);
        body.appendChild(btn);
      } else {
        panel.appendChild(buildFeatureLock('Premium required', 'Upgrade to Premium to recover lost email'));
      }
      panel.appendChild(body);
      grid.appendChild(panel);
    }

    // Batch wallets (Premium)
    {
      const panel = el('div', { className: 'feature-panel' + (isPremium ? '' : ' locked') });
      const hd = el('div', { className: 'feature-panel-head' });
      hd.appendChild(el('div', { className: 'feature-panel-icon amber' }, [el('i', { className: 'fa-solid fa-layer-group' })]));
      const tt = el('div', {});
      tt.appendChild(el('div', { className: 'feature-panel-title', textContent: 'Batch Wallet Recovery' }));
      tt.appendChild(el('div', { className: 'feature-panel-sub', textContent: 'Queue multiple wallets in a single run.' }));
      hd.appendChild(tt); panel.appendChild(hd);
      const body = el('div', { className: 'feature-panel-body' });
      if (isPremium) {
        const ta = el('textarea', { rows: 3, placeholder: 'Paste one wallet address per line (up to 10)', style: { padding: '10px 12px', background: 'var(--bg)', border: '1.5px solid var(--line)', borderRadius: 'var(--r)', fontSize: '0.82rem', fontFamily: 'var(--mono)', outline: 'none', resize: 'vertical' } });
        const btn = el('button', { className: 'btn btn-rose btn-sm', type: 'button', style: { marginTop: '6px' } }, 'Start Batch');
        btn.addEventListener('click', () => {
          const lines = ta.value.split('\n').map(s => s.trim()).filter(Boolean);
          if (!lines.length) { toast('Paste at least one address', 'error'); return; }
          toast('Batch queued: ' + Math.min(lines.length, 10) + ' wallet(s) (simulated)');
        });
        body.appendChild(ta); body.appendChild(btn);
      } else {
        panel.appendChild(buildFeatureLock('Premium required', 'Upgrade to unlock batch recovery'));
      }
      panel.appendChild(body);
      grid.appendChild(panel);
    }

    // Webhooks (Premium)
    {
      const panel = el('div', { className: 'feature-panel' + (isPremium ? '' : ' locked') });
      const hd = el('div', { className: 'feature-panel-head' });
      hd.appendChild(el('div', { className: 'feature-panel-icon rose' }, [el('i', { className: 'fa-solid fa-bolt' })]));
      const tt = el('div', {});
      tt.appendChild(el('div', { className: 'feature-panel-title', textContent: 'Webhook Integration' }));
      tt.appendChild(el('div', { className: 'feature-panel-sub', textContent: 'Receive real-time derivation events.' }));
      hd.appendChild(tt); panel.appendChild(hd);
      const body = el('div', { className: 'feature-panel-body' });
      if (isPremium) {
        const input = el('input', { type: 'url', placeholder: 'https://your-server.com/hook', style: { padding: '10px 12px', background: 'var(--bg)', border: '1.5px solid var(--line)', borderRadius: 'var(--r)', fontSize: '0.85rem', fontFamily: 'var(--mono)', outline: 'none' } });
        const btn = el('button', { className: 'btn btn-rose btn-sm', type: 'button', style: { marginTop: '6px' } }, 'Save Webhook');
        btn.addEventListener('click', () => {
          if (!input.value.trim()) { toast('Enter a webhook URL', 'error'); return; }
          toast('Webhook saved (simulated)');
        });
        body.appendChild(input); body.appendChild(btn);
      } else {
        panel.appendChild(buildFeatureLock('Premium required', 'Upgrade to configure webhooks'));
      }
      panel.appendChild(body);
      grid.appendChild(panel);
    }

    return grid;
  }

  function buildFeatureLock(title, sub) {
    const lock = el('div', { className: 'feature-panel-lock' });
    lock.appendChild(el('i', { className: 'fa-solid fa-lock' }));
    lock.appendChild(el('div', { className: 'feature-panel-lock-title', textContent: title }));
    lock.appendChild(el('div', { className: 'feature-panel-lock-sub', textContent: sub }));
    const btn = el('button', { className: 'btn btn-primary', type: 'button' }, 'Upgrade');
    btn.addEventListener('click', () => showPage('plans'));
    lock.appendChild(btn);
    return lock;
  }

  /* ============================================================
     22. CONTACT FORM
     ============================================================ */
  const contactForm = document.getElementById('contactForm');
  if (contactForm) {
    contactForm.addEventListener('submit', e => {
      e.preventDefault();
      toast('Demo only — message not sent. Thanks for exploring.');
      contactForm.reset();
    });
  }

  /* ============================================================
     23. LIVE RECOVERY FEED (RICH)
     ------------------------------------------------------------
     Each row shows sender → receiver, amount, USD, relative time,
     and a 3-state pill. Amounts are realistic per network.
     ============================================================ */
  const FEED_PRICES = { ETH: 3400, BNB: 600, POL: 0.5, BTC: 65000 };
  const FEED_AMOUNT_RANGES = {
    ETH: { min: 0.08, max: 12, dec: 4 },
    BNB: { min: 0.4, max: 45, dec: 3 },
    POL: { min: 80, max: 4200, dec: 1 },
    BTC: { min: 0.0015, max: 0.6, dec: 5 },
  };

  function randAmount(ticker) {
    const r = FEED_AMOUNT_RANGES[ticker] || { min: 1, max: 10, dec: 2 };
    const n = r.min + Math.random() * (r.max - r.min);
    return n.toFixed(r.dec);
  }
  function randEvmAddr() { return '0x' + randHex(40); }
  function randBtcAddr() {
    const prefixes = ['1', '3', 'bc1q'];
    const p = prefixes[randInt(0, 2)];
    const len = p === 'bc1q' ? 38 : 30;
    return p + randHex(len).slice(0, len);
  }

  function buildRichRow(entry) {
    const net = entry.net;
    const row = el('div', { className: 'live-feed-row--rich' });
    // Net tag
    row.appendChild(el('span', {
      className: 'net-tag',
      style: { color: net.color, background: net.bg, padding: '2px 8px', borderRadius: '6px', fontSize: '0.68rem', fontWeight: '800', letterSpacing: '0.04em', whiteSpace: 'nowrap' },
      textContent: net.short,
    }));
    // Main body
    const main = el('div', { className: 'lr-main' });
    const route = el('div', { className: 'lr-route' });
    route.appendChild(el('span', { className: 'lr-addr', textContent: short(entry.from, 8, 5), title: entry.from }));
    route.appendChild(el('span', { className: 'lr-arrow' }, [el('i', { className: 'fa-solid fa-arrow-right' })]));
    route.appendChild(el('span', { className: 'lr-addr recv', textContent: short(entry.to, 8, 5), title: entry.to }));
    main.appendChild(route);
    const detail = el('div', { className: 'lr-detail' });
    detail.appendChild(el('span', { className: 'lr-amount', textContent: entry.amount + ' ' + entry.ticker }));
    detail.appendChild(el('span', { className: 'lr-usd', textContent: '≈ ' + fmtMoney(entry.usd) }));
    main.appendChild(detail);
    row.appendChild(main);
    // Time
    row.appendChild(el('span', { className: 'lr-time', textContent: fmtAgo(entry.at) }));
    // Status
    const status = el('span', { className: 'lr-status ' + entry.state });
    status.appendChild(el('span', { className: 'lr-status-dot' }));
    status.appendChild(document.createTextNode(
      entry.state === 'confirmed' ? 'Confirmed'
        : entry.state === 'confirming' ? 'Confirming' : 'Pending'
    ));
    row.appendChild(status);
    return row;
  }

  function initLiveFeed() {
    const list = document.getElementById('liveFeedList');
    const countEl = document.getElementById('liveFeedCount');
    if (!list) return;

    const NET_MAP = {
      ethereum: { short: 'ETH', color: '#627eea', bg: 'rgba(98,126,234,0.12)' },
      bsc: { short: 'BNB', color: '#f3ba2f', bg: 'rgba(243,186,47,0.14)' },
      polygon: { short: 'POL', color: '#8247e5', bg: 'rgba(130,71,229,0.12)' },
      bitcoin: { short: 'BTC', color: '#f7931a', bg: 'rgba(247,147,26,0.14)' },
    };
    const STATE_ORDER = ['pending', 'confirming', 'confirmed'];

    function makeEntry() {
      const keys = Object.keys(NET_MAP);
      const netKey = keys[randInt(0, 3)];
      const net = NET_MAP[netKey];
      const ticker = net.short;
      const fromAddr = netKey === 'bitcoin' ? randBtcAddr() : randEvmAddr();
      const toAddr = netKey === 'bitcoin' ? randBtcAddr() : randEvmAddr();
      const amount = randAmount(ticker);
      const usd = parseFloat(amount) * (FEED_PRICES[ticker] || 0);
      const stateIdx = randInt(0, 2);
      return {
        netKey,
        net,
        ticker,
        from: fromAddr,
        to: toAddr,
        amount,
        usd,
        state: STATE_ORDER[stateIdx],
        at: new Date().toISOString(),
      };
    }

    const entries = [];
    const MAX_ROWS = 6;
    function renderAll() {
      list.innerHTML = '';
      entries.slice(0, MAX_ROWS).forEach(e => list.appendChild(buildRichRow(e)));
      if (countEl) countEl.textContent = entries.filter(e => e.state !== 'confirmed').length + ' active';
    }

    // Seed
    for (let i = 0; i < 4; i++) {
      const e = makeEntry();
      e.at = new Date(Date.now() - i * 9000).toISOString();
      entries.push(e);
    }
    renderAll();

    function tick() {
      // Occasionally advance an existing entry
      const open = entries.filter(e => e.state !== 'confirmed');
      if (open.length && Math.random() < 0.55) {
        const pick = open[randInt(0, open.length - 1)];
        if (pick.state === 'pending') pick.state = 'confirming';
        else if (pick.state === 'confirming') pick.state = 'confirmed';
      }
      // Add a new entry occasionally
      if (Math.random() < 0.6) {
        entries.unshift(makeEntry());
        if (entries.length > MAX_ROWS) entries.length = MAX_ROWS;
      }
      renderAll();
      setTimeout(tick, randInt(2400, 4800));
    }
    setTimeout(tick, 2400);
  }

  /* ============================================================
     24. BOOT
     ============================================================ */
  console.log('%c🔒 PhraseRecovery-Bot v8', 'color:#0E7C7B; font-size:14px; font-weight:bold; padding:4px;');
  console.log('Controlled educational environment — no real recovery occurs.');
  if (isInstructor()) console.log('%cInstructor mode active (simulate approvals).', 'color:#7C5CFF; font-weight:bold;');

  setupAuthPage();
  refreshAuthUI();
  initLiveFeed();
  renderInstructorBanner();

  // Re-check pending claims every 45s while a relevant page is visible
  setInterval(() => {
    const user = Auth.getCurrentUser();
    if (!user) return;
    const onDash = !document.querySelector('[data-page-content="dashboard"]')?.hidden;
    const onPlans = !document.querySelector('[data-page-content="plans"]')?.hidden;
    if (!onDash && !onPlans) return;
    const before = (Auth.getPendingPayment(user.id) || {}).id;
    checkPendingClaims();
    const after = (Auth.getPendingPayment(user.id) || {}).id;
    if (onDash) { renderPaymentClaims(); renderDashboard(); }
    if (onPlans) { renderPayStatus(); if (before !== after) renderPlansPage(); }
  }, 45_000);

  showPage('home');

})();
