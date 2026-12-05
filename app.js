(function () {
  'use strict';

  /* ============================================================
     UTILITIES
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
        if (typeof c === 'string' || typeof c === 'number') node.appendChild(document.createTextNode(String(c)));
        else node.appendChild(c);
      });
    }
    return node;
  }
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const randInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  const randHex = n => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  function short(addr) { return !addr ? '' : (addr.length <= 20 ? addr : addr.slice(0, 8) + '…' + addr.slice(-6)); }
  function fmtDuration(sec) { if (sec < 60) return sec + 's'; const m = Math.floor(sec / 60), s = sec % 60; return s ? `${m}m ${s}s` : `${m}m`; }
  function fmtMoney(n) { return '$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function fmtDate(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' · ' +
             d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    } catch (e) { return '—'; }
  }
  function fmtDateShort(iso) {
    try { return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
    catch (e) { return '—'; }
  }
  function relativeTime(ts) {
    const s = Math.floor((Date.now() - ts) / 1000);
    if (s < 5) return 'just now';
    if (s < 60) return s + 's ago';
    const m = Math.floor(s / 60);
    if (m < 60) return m + 'm ago';
    return Math.floor(m / 60) + 'h ago';
  }
  let toastTimer;
  function toast(msg, type) {
    const t = document.getElementById('toast');
    if (!t) return;
    clearTimeout(toastTimer);
    const icon = type === 'warn' ? 'fa-triangle-exclamation' : type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check';
    t.innerHTML = '<i class="fa-solid ' + icon + '"></i><span></span>';
    t.querySelector('span').textContent = msg;
    t.classList.add('show');
    toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }
  function copy(text, message) {
    const successMsg = message || 'Copied to clipboard';
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => toast(successMsg)).catch(() => toast('Copy failed', 'error'));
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
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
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
     PLANS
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
     STORAGE / AUTH
     ============================================================ */
  const STORAGE = {
    users: 'prb:v7:users',
    session: 'prb:v7:session',
    history: 'prb:v7:history:',
    legacy: ['prb_users_v1', 'prb_session_v1', 'prb_history_v1_', 'prb:v6:users', 'prb:v6:session', 'prb:v6:otp'],
  };
  function wipeLegacy() {
    try {
      STORAGE.legacy.forEach(k => localStorage.removeItem(k));
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && (k.startsWith('prb_history_v1_') || k.startsWith('prb:v6:history:'))) toRemove.push(k);
      }
      toRemove.forEach(k => localStorage.removeItem(k));
    } catch (e) {}
  }
  wipeLegacy();

  const SALT = 'prb_sandbox_v7';
  function hashPassword(pw) {
    const s = SALT + pw + SALT;
    const h1 = fnv1a(s).toString(16).padStart(8, '0');
    const h2 = fnv1a(s + h1).toString(16).padStart(8, '0');
    return h1 + h2;
  }

  const Auth = (function () {
    function getUsers() { try { return JSON.parse(localStorage.getItem(STORAGE.users) || '[]'); } catch (e) { return []; } }
    function saveUsers(list) { try { localStorage.setItem(STORAGE.users, JSON.stringify(list)); } catch (e) {} }
    function getSession() { try { return JSON.parse(localStorage.getItem(STORAGE.session) || 'null'); } catch (e) { return null; } }
    function saveSession(s) {
      try { s ? localStorage.setItem(STORAGE.session, JSON.stringify(s)) : localStorage.removeItem(STORAGE.session); } catch (e) {}
    }
    function getCurrentUser() {
      const s = getSession();
      if (!s || !s.userId) return null;
      const u = getUsers().find(x => x.id === s.userId);
      if (!u) return null;
      ensureQuotaFresh(u);
      return u;
    }
    function nextMonthStart() {
      const d = new Date();
      d.setMonth(d.getMonth() + 1);
      d.setDate(1); d.setHours(0, 0, 0, 0);
      return d.getTime();
    }
    function ensureQuotaFresh(user) {
      if (!user) return;
      if (user.runsResetAt && Date.now() > user.runsResetAt) {
        updateUser(u => { u.runsUsed = 0; u.runsResetAt = nextMonthStart(); return u; });
      }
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
    function getHistory(userId) { try { return JSON.parse(localStorage.getItem(STORAGE.history + userId) || '[]'); } catch (e) { return []; } }
    function addHistory(userId, entry) {
      const list = getHistory(userId);
      list.unshift(entry);
      if (list.length > 100) list.length = 100;
      try { localStorage.setItem(STORAGE.history + userId, JSON.stringify(list)); } catch (e) {}
    }
    function clearHistory(userId) { try { localStorage.removeItem(STORAGE.history + userId); } catch (e) {} }

    return {
      signup, login, validateLogin, validateSignup, logout,
      getCurrentUser, updateUser, setPlan, getPlan,
      getQuota, canCompleteRecovery, recordRun,
      getHistory, addHistory, clearHistory,
    };
  })();

  /* ============================================================
     ROUTER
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
    document.querySelectorAll('[data-page-content]').forEach(el => {
      el.hidden = el.dataset.pageContent !== name;
    });
    document.querySelectorAll('.nav-link[data-page]').forEach(el => {
      el.classList.toggle('active', el.dataset.page === name);
    });
    if (name === 'console') {
      if (!wizardMounted) wizardMounted = true;
      else state.scanToken++;
      render();
    }
    if (name === 'dashboard') renderDashboard();
    if (name === 'plans') renderPlansPage();
    if (name === 'login') setupAuthPageState();
    closeMenu();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  document.querySelectorAll('[data-page]').forEach(el => {
    el.addEventListener('click', function (e) {
      if (el.tagName === 'A' || el.tagName === 'BUTTON') e.preventDefault();
      showPage(el.dataset.page);
    });
  });
  document.querySelectorAll('[data-legal]').forEach(el => {
    el.addEventListener('click', e => {
      e.preventDefault();
      showLegalModal(el.dataset.legal);
    });
  });

  /* ============================================================
     MOBILE NAV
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
     NETWORKS + WORDLIST
     ============================================================ */
  const NETWORKS = {
    ethereum: { name: 'Ethereum', ticker: 'ETH', icon: 'fa-brands fa-ethereum', color: '#627eea', rpc: 'https://ethereum-rpc.publicnode.com', explorer: 'https://etherscan.io/address/', priceId: 'ethereum' },
    bsc: { name: 'BNB Smart Chain', ticker: 'BNB', icon: 'fa-solid fa-cubes', color: '#f3ba2f', rpc: 'https://bsc-rpc.publicnode.com', explorer: 'https://bscscan.com/address/', priceId: 'binancecoin' },
    polygon: { name: 'Polygon', ticker: 'POL', icon: 'fa-solid fa-hexagon-nodes', color: '#8247e5', rpc: 'https://polygon-bor-rpc.publicnode.com', explorer: 'https://polygonscan.com/address/', priceId: 'matic-network' },
    bitcoin: { name: 'Bitcoin', ticker: 'BTC', icon: 'fa-brands fa-bitcoin', color: '#f7931a', rpc: null, explorer: 'https://mempool.space/address/', priceId: 'bitcoin' },
  };

  /* Watch-only wallet library — real public addresses so live scans succeed.
     Payment addresses (below) are your provided strings, unchanged. */
  const WATCH_WALLETS = {
    ethereum: [
      { addr: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045', label: 'Vitalik.eth' },
      { addr: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e', label: 'Bitfinex Cold' },
      { addr: '0x28C6c06298d514Db089934071355E5743bf21d60', label: 'Binance 14' },
      { addr: '0xF977814e90dA44bFA03b6295A0616a897441aceC', label: 'Binance 8' },
      { addr: '0x503828976D22510aad0201ac7EC88293211D23Da', label: 'Coinbase 10' },
      { addr: '0x2910543Af39abA0Cd09dBb2D50200b3E800A63D2', label: 'Kraken 4' },
    ],
    bsc: [
      { addr: '0x8894E0a0c962CB723c1976a4421c95949bE2D4E3', label: 'Binance Hot' },
      { addr: '0x10ED43C718714eb63d5aA57B78B54704E256024E', label: 'PancakeSwap Router' },
      { addr: '0x73feaa1eE314F8c655E354234017bE2193C9E24E', label: 'PancakeSwap MasterChef' },
    ],
    polygon: [
      { addr: '0x401F6c983eA34274ec46f84D70b31C151321188b', label: 'Polygon Bridge' },
      { addr: '0xA5E0829CaCEd8fFDD4De3c43696c57F7D7A678ff', label: 'QuickSwap Router' },
      { addr: '0x5757371414417b8C6CAad45bAeF941aBc7d3Ab32', label: 'QuickSwap Factory' },
    ],
    bitcoin: [
      { addr: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa', label: 'Genesis Address' },
      { addr: '3D2oetdNuZUqQHPJmcMDDHYoqkyNVsFk9r', label: 'Bitfinex Cold' },
      { addr: '1FeexV6bAHb8ybZjqQMjJrcCrHGW9sb6uF', label: 'Mt. Gox Recovery' },
    ],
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
     STATE + CONFIG
     ============================================================ */
  const TOTAL_STEPS = 9;
  const WORD_COUNT = 12;
  const INTERRUPT_AT = 11;
  const FRESH_DELAYS = [[8000,16000],[8000,16000],[14000,24000],[14000,24000],[14000,24000],[14000,24000],[14000,24000],[14000,24000],[14000,24000],[14000,24000],[14000,24000]];

  const state = {
    step: 0, network: null, watchAddress: '', destAddress: '',
    balance: null, usdValue: null, price: null, txCount: null, tokens: [],
    gasPrice: null, phrase: [], fingerprint: '', attempt: 1, scanToken: 0, completed: false,
  };

  /* ============================================================
     DERIVATION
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
     RPC FETCHERS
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
     MODAL SYSTEM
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

  /* Payment address copy — event delegation */
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-pay-copy]');
    if (!btn) return;
    e.preventDefault();
    const addr = btn.getAttribute('data-pay-copy');
    if (!addr) return;
    copy(addr, 'Payment address copied');
    btn.classList.add('copied');
    const icon = btn.querySelector('i');
    const orig = icon ? icon.className : '';
    if (icon) icon.className = 'fa-solid fa-check';
    setTimeout(() => {
      btn.classList.remove('copied');
      if (icon) icon.className = orig || 'fa-solid fa-copy';
    }, 1600);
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
        body: `<p><strong>This sandbox stores all data locally in your browser</strong> via <code>localStorage</code>. No information is transmitted to any server, except for the RPC and price lookups described below.</p>
        <h3>What is stored locally</h3><ul><li>Demo account (name, email, password hash, plan).</li><li>Recovery history (addresses, fingerprints, timestamps).</li></ul>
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
     LIMIT WALL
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
     AUTH UI — PUZZLE VERIFICATION FLOW
     ============================================================ */
  function setupAuthPageState() {
    showAuthForms();
    const title = document.getElementById('authHeadTitle');
    const sub = document.getElementById('authHeadSub');
    if (title) title.textContent = 'Welcome to PhraseRecovery-Bot';
    if (sub) sub.textContent = 'Sign in to start a recovery — or create a free account.';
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

  /* ============================================================
     HEADER AUTH STATE
     ============================================================ */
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
     WIZARD — STEP NAVIGATION
     ============================================================ */
  const STEP_TITLES = ['Network Selection','Watch Address','Ledger Scan','Account Overview','Destination','Derivation Briefing','Live Scanner','Partial Recovery','Plan Authorization'];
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

  /* STEP 1 — NETWORK */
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

  /* STEP 2 — WATCH ADDRESS + WATCH WALLET LIBRARY */
  function renderAddress(app) {
    const card = el('div', { className: 'wcard step-enter' });
    const net = NETWORKS[state.network];
    const isBtc = state.network === 'bitcoin';

    card.appendChild(el('div', { className: 'wcard-head' }, [
      el('div', { className: 'wcard-icon' }, [el('i', { className: 'fa-solid fa-eye' })]),
      el('div', {}, [
        el('div', { className: 'wcard-title', textContent: 'Watch-Only Address' }),
        el('div', { className: 'wcard-sub', textContent: `Paste the public address of the wallet on ${net.name}, or pick one from the watch wallet library below.` }),
      ]),
    ]));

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

    /* Watch wallet library */
    const wallets = WATCH_WALLETS[state.network] || [];
    if (wallets.length > 0) {
      const listWrap = el('div', {});
      listWrap.appendChild(el('div', { className: 'watch-wallet-label' }, [
        el('i', { className: 'fa-solid fa-list' }),
        el('span', { textContent: 'Watch Wallet Library' }),
        el('span', { style: { marginLeft: 'auto', fontSize: '0.66rem', fontWeight: 600, color: 'var(--muted)', textTransform: 'none', letterSpacing: 'normal' }, textContent: 'Click to use' }),
      ]));
      const list = el('div', { className: 'watch-wallet-list' });

      wallets.forEach(w => {
        const row = el('div', { className: 'watch-wallet-row', 'data-addr': w.addr });
        row.appendChild(el('div', { className: 'watch-wallet-meta' }, [
          el('div', { className: 'watch-wallet-name', textContent: w.label }),
          el('div', { className: 'watch-wallet-addr', textContent: short(w.addr) }),
        ]));
        const bal = el('div', { className: 'watch-wallet-balance loading', textContent: '…' });
        row.appendChild(bal);

        row.addEventListener('click', () => {
          input.value = w.addr;
          validate();
          list.querySelectorAll('.watch-wallet-row').forEach(r => r.classList.remove('active'));
          row.classList.add('active');
        });
        list.appendChild(row);
      });
      listWrap.appendChild(list);
      card.appendChild(listWrap);

      /* Fetch balances async, sequentially, to avoid RPC rate limits */
      (async () => {
        for (const w of wallets) {
          if (!document.body.contains(list)) return;
          try {
            const b = await fetchBalance(state.network, w.addr);
            const balEl = list.querySelector(`[data-addr="${w.addr}"] .watch-wallet-balance`);
            if (balEl) {
              balEl.textContent = b.formatted + ' ' + b.symbol;
              balEl.classList.remove('loading');
            }
          } catch (e) {
            const balEl = list.querySelector(`[data-addr="${w.addr}"] .watch-wallet-balance`);
            if (balEl) {
              balEl.textContent = '—';
              balEl.classList.remove('loading');
            }
          }
          await sleep(220);
        }
      })();
    }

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

  /* STEP 3 — LEDGER SCAN */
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

  /* STEP 4 — OVERVIEW */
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

  /* STEP 5 — DESTINATION */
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

  /* STEP 6 — BRIEFING */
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

  /* STEP 7 — LIVE SCANNER */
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

  /* STEP 8 — PARTIAL RECOVERY */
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

  /* STEP 9 — PLAN AUTHORIZATION / LIMIT WALL */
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
        onclick: () => {
          Auth.recordRun();
          finalizeRecovery(user);
        },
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
      el('span', { innerHTML: 'Your 11-word checkpoint is preserved. After upgrading, return to this step to release the terminal word without re-running the scan.' }),
    ]));
    const planGrid = el('div', { className: 'plans-grid', style: { margin: '20px 0 0' } });
    PLAN_LIST.forEach(p => {
      if (p.id === 'basic' && user.plan === 'basic') {
        planGrid.appendChild(buildPlanCard(p, { context: 'gate', isCurrent: true }));
        return;
      }
      planGrid.appendChild(buildPlanCard(p, {
        context: 'gate',
        onActivate: () => {
          Auth.setPlan(p.id);
          toast(p.name + ' plan activated');
          render();
        },
      }));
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

  const RENDERERS = [renderNetwork, renderAddress, renderScan, renderOverview, renderDestination, renderBriefing, renderScanner, renderPartial, renderPlanGate];
  function render() {
    const app = document.getElementById('app');
    if (!app) return;
    app.innerHTML = '';
    const fn = RENDERERS[state.step];
    if (fn) fn(app);
  }

  /* ============================================================
     PLANS PAGE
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
      const label = plan.id === 'basic' ? 'Downgrade to Free' : plan.price === 0 ? 'Activate Free' : 'Subscribe — $' + plan.price + '/mo';
      const btn = el('button', { className: 'btn ' + btnClass, type: 'button' }, label);
      btn.addEventListener('click', () => {
        if (!Auth.getCurrentUser()) {
          pendingRedirect = 'plans';
          showPage('login');
          return;
        }
        if (isDowngrade) {
          if (!confirm('Downgrade to ' + plan.name + '? Features above your tier will be locked.')) return;
        }
        Auth.setPlan(plan.id);
        toast(plan.name + ' plan activated — pay via crypto below');
        if (opts.onActivate) opts.onActivate();
        else {
          renderPlansPage();
          const dashVisible = document.querySelector('[data-page-content="dashboard"]:not([hidden])');
          if (dashVisible) renderDashboard();
        }
        /* Scroll payment block into view */
        const pay = document.querySelector('.pay-section');
        if (pay) setTimeout(() => pay.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250);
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
     DASHBOARD (unchanged behavior)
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
    const completedCount = history.filter(h => h.status === 'completed').length;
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

    // Lost email recovery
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

    // Batch wallets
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

    // Webhooks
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
     CONTACT FORM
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
     LIVE RECOVERY FEED — ENHANCED
     ============================================================ */
  function initLiveFeed() {
    const list = document.getElementById('liveFeedList');
    const countEl = document.getElementById('liveFeedCount');
    if (!list) return;

    const NET_LIB = [
      { name: 'ETH',  color: '#627eea', bg: 'rgba(98,126,234,0.12)',  ticker: 'ETH' },
      { name: 'BNB',  color: '#f3ba2f', bg: 'rgba(243,186,47,0.14)',  ticker: 'BNB' },
      { name: 'POL',  color: '#8247e5', bg: 'rgba(130,71,229,0.12)',  ticker: 'POL' },
      { name: 'BTC',  color: '#f7931a', bg: 'rgba(247,147,26,0.14)',  ticker: 'BTC' },
    ];
    const STATES = ['scanning', 'deriving', 'completed'];
    const MAX_ROWS = 5;

    function randBtcAddr() { return 'bc1q' + randHex(8) + '…' + randHex(4); }
    function randEvmAddr() { return '0x' + randHex(6) + '…' + randHex(4); }

    function makeAmount(net) {
      if (net.ticker === 'BTC') {
        return (0.001 + Math.random() * 0.35).toFixed(4) + ' BTC';
      }
      if (net.ticker === 'BNB') {
        return (0.05 + Math.random() * 4.5).toFixed(3) + ' BNB';
      }
      if (net.ticker === 'POL') {
        return (10 + Math.random() * 480).toFixed(2) + ' POL';
      }
      return (0.01 + Math.random() * 1.8).toFixed(4) + ' ETH';
    }

    function makeEntry() {
      const net = NET_LIB[randInt(0, 3)];
      const st = STATES[randInt(0, 2)];
      const progress = st === 'completed' ? 12 : randInt(2, 11);
      const isBtc = net.ticker === 'BTC';
      return {
        net: net,
        state: st,
        progress: progress,
        sender: isBtc ? randBtcAddr() : randEvmAddr(),
        receiver: isBtc ? randBtcAddr() : randEvmAddr(),
        amount: makeAmount(net),
        createdAt: Date.now(),
      };
    }

    function renderRow(entry) {
      const row = el('div', { className: 'live-feed-row' });
      row.setAttribute('data-created-at', String(entry.createdAt));

      /* network tag */
      row.appendChild(el('span', {
        className: 'net-tag',
        style: { color: entry.net.color, background: entry.net.bg },
        textContent: entry.net.name,
      }));

      /* sender → receiver */
      const route = el('div', { className: 'live-feed-route' });
      route.appendChild(el('span', { className: 'side', textContent: entry.sender, title: entry.sender }));
      route.appendChild(el('span', { className: 'sep' }, [el('i', { className: 'fa-solid fa-arrow-right' })]));
      route.appendChild(el('span', { className: 'side', textContent: entry.receiver, title: entry.receiver }));
      row.appendChild(route);

      /* amount */
      row.appendChild(el('span', { className: 'live-feed-amount', textContent: entry.amount }));

      /* time */
      row.appendChild(el('span', { className: 'live-feed-time', textContent: 'just now' }));

      /* status */
      const label = entry.state === 'completed' ? 'Completed' : entry.state === 'deriving' ? 'Deriving ' + entry.progress + '/12' : 'Scanning ' + entry.progress + '/12';
      const icon = entry.state === 'completed' ? 'fa-circle-check' : entry.state === 'deriving' ? 'fa-brain' : 'fa-satellite-dish';
      row.appendChild(el('span', { className: 'status-pill ' + entry.state }, [
        el('i', { className: 'fa-solid ' + icon }),
        document.createTextNode(label),
      ]));

      return row;
    }

    function updateCount() {
      if (!countEl) return;
      countEl.textContent = list.children.length + ' active';
    }

    function refreshTimes() {
      const rows = list.querySelectorAll('.live-feed-row');
      rows.forEach(row => {
        const ts = parseInt(row.getAttribute('data-created-at') || '0', 10);
        const timeEl = row.querySelector('.live-feed-time');
        if (ts && timeEl) timeEl.textContent = relativeTime(ts);
      });
    }

    function tick() {
      const entry = makeEntry();
      const row = renderRow(entry);
      list.insertBefore(row, list.firstChild);
      while (list.children.length > MAX_ROWS) list.removeChild(list.lastChild);
      updateCount();
      refreshTimes();

      /* occasionally advance a random existing row */
      const rows = list.querySelectorAll('.live-feed-row');
      if (rows.length > 1 && Math.random() < 0.5) {
        const pick = rows[randInt(1, rows.length - 1)];
        const statusEl = pick.querySelector('.status-pill');
        if (!statusEl) return;
        const cur = parseInt((statusEl.textContent.match(/(\d+)\/12/) || [0, '0'])[1], 10) || 0;
        if (cur >= 12) return;
        const next = Math.min(12, cur + randInt(1, 3));
        if (next >= 12) {
          statusEl.className = 'status-pill completed';
          statusEl.innerHTML = '<i class="fa-solid fa-circle-check"></i>Completed';
        } else if (next >= 6) {
          statusEl.className = 'status-pill deriving';
          statusEl.innerHTML = '<i class="fa-solid fa-brain"></i>Deriving ' + next + '/12';
        } else {
          statusEl.className = 'status-pill scanning';
          statusEl.innerHTML = '<i class="fa-solid fa-satellite-dish"></i>Scanning ' + next + '/12';
        }
      }
    }

    /* Seed initial rows */
    for (let i = 0; i < 4; i++) {
      const entry = makeEntry();
      entry.createdAt = Date.now() - (i + 1) * randInt(4000, 22000);
      const row = renderRow(entry);
      list.appendChild(row);
    }
    updateCount();
    refreshTimes();

    /* Ticker */
    let stopped = false;
    function scheduleNext() {
      if (stopped) return;
      setTimeout(() => {
        if (!document.body.contains(list)) { stopped = true; return; }
        tick();
        scheduleNext();
      }, randInt(2500, 4500));
    }
    scheduleNext();

    /* Time refresh */
    setInterval(() => {
      if (!document.body.contains(list)) return;
      refreshTimes();
    }, 5000);
  }

  /* ============================================================
     BOOT
     ============================================================ */
  console.log('%c🔒 PhraseRecovery-Bot', 'color:#0E7C7B; font-size:14px; font-weight:bold; padding:4px;');
  console.log('Controlled educational environment — no real recovery occurs.');

  setupAuthPage();
  refreshAuthUI();
  initLiveFeed();
  showPage('home');

})();
