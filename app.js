(function () {
'use strict';

/* ============================================================
   PAGES / ROUTER
   ============================================================ */
const PAGES = ['home', 'console', 'plans', 'technology', 'security', 'developers', 'contact', 'login', 'dashboard'];
const PROTECTED = ['dashboard'];
let wizardMounted = false;
let pendingRedirect = null;

function showPage(name) {
  if (!PAGES.includes(name)) name = 'home';
  // Logged-in users shouldn't sit on the login page
  if (name === 'login' && Auth.getCurrentUser()) name = 'dashboard';
  // Protect dashboard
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
    // Always re-render on entry so auth changes are picked up
    if (!wizardMounted) wizardMounted = true;
    else state.scanToken++;      // cancel any in-flight scan
    render();
  }
  if (name === 'dashboard') renderDashboard();
  if (name === 'plans') renderPlansPage();
  closeMenu();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.querySelectorAll('[data-page]').forEach(el => {
  el.addEventListener('click', function (e) {
    if (el.tagName === 'A' || el.tagName === 'BUTTON') e.preventDefault();
    showPage(el.dataset.page);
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
   AUTH MODULE (client-side sandbox only)
   ============================================================ */
const Auth = (function () {
  const KEY_USERS = 'prb_users_v1';
  const KEY_SESSION = 'prb_session_v1';
  const KEY_HISTORY = 'prb_history_v1_';
  const SALT = 'prb_sandbox_v1';

  function fnv1a(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }
  function hashPassword(pw) {
    const s = SALT + pw + SALT;
    let h1 = fnv1a(s).toString(16).padStart(8, '0');
    let h2 = fnv1a(s + h1).toString(16).padStart(8, '0');
    return h1 + h2;
  }
  function getUsers() {
    try { return JSON.parse(localStorage.getItem(KEY_USERS) || '[]'); } catch (e) { return []; }
  }
  function saveUsers(list) {
    try { localStorage.setItem(KEY_USERS, JSON.stringify(list)); } catch (e) {}
  }
  function getSession() {
    try { return JSON.parse(localStorage.getItem(KEY_SESSION) || 'null'); } catch (e) { return null; }
  }
  function saveSession(s) {
    try {
      if (s) localStorage.setItem(KEY_SESSION, JSON.stringify(s));
      else localStorage.removeItem(KEY_SESSION);
    } catch (e) {}
  }
  function getCurrentUser() {
    const s = getSession();
    if (!s || !s.userId) return null;
    return getUsers().find(u => u.id === s.userId) || null;
  }
  function signup(name, email, password) {
    const users = getUsers();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!name || !name.trim()) return { ok: false, error: 'Please enter your name.' };
    if (!normalizedEmail) return { ok: false, error: 'Please enter an email address.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return { ok: false, error: 'Please enter a valid email address.' };
    if (!password || password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' };
    if (users.some(u => u.email === normalizedEmail)) return { ok: false, error: 'An account with this email already exists.' };
    const user = {
      id: 'usr_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
      name: name.trim(),
      email: normalizedEmail,
      passHash: hashPassword(password),
      plan: null,
      planSince: null,
      createdAt: new Date().toISOString(),
    };
    users.push(user);
    saveUsers(users);
    saveSession({ userId: user.id, loggedInAt: new Date().toISOString() });
    return { ok: true, user };
  }
  function login(email, password) {
    const users = getUsers();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const user = users.find(u => u.email === normalizedEmail);
    if (!user) return { ok: false, error: 'No account found for that email.' };
    if (user.passHash !== hashPassword(password || '')) return { ok: false, error: 'Incorrect password.' };
    saveSession({ userId: user.id, loggedInAt: new Date().toISOString() });
    return { ok: true, user };
  }
  function logout() {
    saveSession(null);
  }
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
  function getHistory(userId) {
    try { return JSON.parse(localStorage.getItem(KEY_HISTORY + userId) || '[]'); } catch (e) { return []; }
  }
  function addHistory(userId, entry) {
    const list = getHistory(userId);
    list.unshift(entry);
    if (list.length > 100) list.length = 100;
    try { localStorage.setItem(KEY_HISTORY + userId, JSON.stringify(list)); } catch (e) {}
  }
  function clearHistory(userId) {
    try { localStorage.removeItem(KEY_HISTORY + userId); } catch (e) {}
  }
  return { signup, login, logout, getCurrentUser, updateUser, setPlan, getHistory, addHistory, clearHistory };
})();

/* ============================================================
   PLAN CATALOG
   ============================================================ */
const PLANS = [
  {
    id: 'basic', name: 'Basic', price: 35, period: 'month',
    tagline: 'For individual security researchers',
    icon: 'fa-user-shield',
    features: [
      '5 recovery runs per month',
      'Ethereum, BSC, Polygon, Bitcoin',
      'Standard derivation engine',
      'Checkpoint &amp; resume',
      'Email support',
    ],
    cta: 'Activate Basic',
  },
  {
    id: 'standard', name: 'Standard', price: 80, period: 'month',
    tagline: 'For active forensic teams',
    icon: 'fa-users-gear',
    featured: true,
    features: [
      '25 recovery runs per month',
      'All supported networks',
      'Priority derivation engine',
      'Live RPC gas oracle',
      'Full audit trail export',
      'Priority support',
    ],
    cta: 'Activate Standard',
  },
  {
    id: 'professional', name: 'Professional', price: 150, period: 'month',
    tagline: 'For enterprise security labs',
    icon: 'fa-building-shield',
    features: [
      'Unlimited recovery runs',
      'All networks + new chains',
      'GPU-accelerated engine',
      'API &amp; SDK access',
      'Webhook integration',
      'Dedicated engineer',
    ],
    cta: 'Activate Professional',
  },
];
const PLAN_LOOKUP = Object.fromEntries(PLANS.map(p => [p.id, p]));

/* ============================================================
   CONFIG
   ============================================================ */
const TOTAL_STEPS = 9;
const WORD_COUNT = 12;
const INTERRUPT_AT = 11;

const FRESH_DELAYS = [
  [8000, 16000], [8000, 16000],
  [14000, 24000], [14000, 24000], [14000, 24000],
  [14000, 24000], [14000, 24000], [14000, 24000],
  [14000, 24000], [14000, 24000], [14000, 24000],
];
const RESUME_DELAYS = [
  [1200, 2200], [1200, 2200],
  [1800, 2800], [1800, 2800], [1800, 2800],
  [1800, 2800], [1800, 2800], [1800, 2800],
  [1800, 2800], [1800, 2800], [1800, 2800],
];

const NETWORKS = {
  ethereum: { name: 'Ethereum', ticker: 'ETH', icon: 'fa-brands fa-ethereum', color: '#627eea', rpc: 'https://ethereum-rpc.publicnode.com', explorer: 'https://etherscan.io/address/', priceId: 'ethereum' },
  bsc:      { name: 'BNB Smart Chain', ticker: 'BNB', icon: 'fa-solid fa-cubes', color: '#f3ba2f', rpc: 'https://bsc-rpc.publicnode.com', explorer: 'https://bscscan.com/address/', priceId: 'binancecoin' },
  polygon:  { name: 'Polygon', ticker: 'POL', icon: 'fa-solid fa-hexagon-nodes', color: '#8247e5', rpc: 'https://polygon-bor-rpc.publicnode.com', explorer: 'https://polygonscan.com/address/', priceId: 'matic-network' },
  bitcoin:  { name: 'Bitcoin', ticker: 'BTC', icon: 'fa-brands fa-bitcoin', color: '#f7931a', rpc: null, explorer: 'https://mempool.space/address/', priceId: 'bitcoin' },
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
   STATE
   ============================================================ */
const state = {
  step: 0,
  network: null,
  watchAddress: '',
  destAddress: '',
  balance: null,
  usdValue: null,
  price: null,
  txCount: null,
  tokens: [],
  gasPrice: null,
  phrase: [],
  fingerprint: '',
  attempt: 1,
  scanToken: 0,
  completed: false,
};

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
function short(addr) { return !addr ? '' : (addr.length <= 16 ? addr : addr.slice(0, 8) + '…' + addr.slice(-6)); }
function fmtDuration(sec) { if (sec < 60) return sec + 's'; const m = Math.floor(sec / 60), s = sec % 60; return s ? `${m}m ${s}s` : `${m}m`; }
function fmtMoney(n) { return '$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
function fmtDate(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' · ' +
           d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  } catch (e) { return '—'; }
}

let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  clearTimeout(toastTimer);
  t.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i><span></span>';
  t.querySelector('span').textContent = msg;
  t.classList.add('show');
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}
function copy(text, message) {
  const successMsg = message || 'Copied to clipboard';
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => toast(successMsg)).catch(() => toast('Copy failed'));
    return;
  }
  const ta = document.createElement('textarea');
  ta.value = text; ta.style.position = 'fixed'; ta.style.top = '-1000px';
  document.body.appendChild(ta); ta.select();
  try { document.execCommand('copy'); toast(successMsg); }
  catch (e) { toast('Copy failed'); }
  ta.remove();
}

/* ============================================================
   RPC / DATA FETCHERS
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
   DERIVATION ENGINE
   ============================================================ */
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
function derivePhrase(address) {
  const seed = fnv1a(`wallet-phrase:v5:${address.toLowerCase()}`);
  const rand = mulberry32(seed);
  const out = [];
  const used = new Set();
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
   STEP NAVIGATION
   ============================================================ */
const STEP_TITLES = [
  'Network Selection',
  'Watch Address',
  'Ledger Scan',
  'Account Overview',
  'Destination',
  'Derivation Briefing',
  'Live Scanner',
  'Partial Recovery',
  'Plan Authorization',
];
function goTo(n) {
  // Block advancing past Network Selection without a session
  if (n > 0 && !Auth.getCurrentUser()) {
    pendingRedirect = 'console';
    toast('Please sign in to start a recovery');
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

/* ============================================================
   STEP 1 — NETWORK SELECTION
   ============================================================ */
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
      el('span', { innerHTML: '<strong>Sign in required to start.</strong> You can explore this console freely, but a recovery run must be started while signed in. Only signed-in users can progress past this step.' }),
    ]));
  }

  const grid = el('div', { className: 'net-grid' });
  Object.entries(NETWORKS).forEach(([key, net]) => {
    grid.appendChild(el('div', {
      className: 'net-card',
      onclick: () => {
        if (!Auth.getCurrentUser()) {
          pendingRedirect = 'console';
          toast('Sign in to start a recovery');
          showPage('login');
          return;
        }
        state.network = key;
        goTo(1);
      },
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

/* ============================================================
   STEP 2 — WATCH ADDRESS
   ============================================================ */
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
  const field = el('div', { className: 'field' }, [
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
  ]);
  card.appendChild(field);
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
      errEl.style.display = 'block';
      return false;
    }
    errEl.style.display = 'none';
    return true;
  };
  input.addEventListener('input', validate);
  const actions = el('div', { className: 'wactions' });
  actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(0) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
  actions.appendChild(el('button', {
    className: 'btn btn-primary grow',
    onclick: () => {
      if (!validate()) {
        if (!input.value.trim()) {
          errEl.textContent = 'Please enter an address to continue.';
          errEl.style.display = 'block';
        }
        return;
      }
      state.watchAddress = input.value.trim();
      state.phrase = [];
      state.fingerprint = '';
      state.completed = false;
      goTo(2);
    },
  }, ['Scan Address', el('i', { className: 'fa-solid fa-arrow-right' })]));
  card.appendChild(actions);
  app.appendChild(card);
  setTimeout(() => input.focus(), 100);
}

/* ============================================================
   STEP 3 — LEDGER SCAN
   ============================================================ */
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

/* ============================================================
   STEP 4 — ACCOUNT OVERVIEW
   ============================================================ */
function renderOverview(app) {
  const net = NETWORKS[state.network];
  const bal = state.balance;
  const usd = state.usdValue;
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
    const tokWrap = el('div');
    state.tokens.forEach(t => {
      tokWrap.appendChild(el('div', {
        style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 'var(--r)', marginBottom: '6px', fontSize: '0.85rem', gap: '10px' },
      }, [
        el('div', { style: { minWidth: '0' } }, [
          el('div', { style: { fontWeight: '700', color: 'var(--ink)' }, textContent: t.symbol }),
          el('div', { style: { fontSize: '0.72rem', color: 'var(--muted)' }, textContent: t.name }),
        ]),
        el('div', { style: { fontFamily: 'var(--mono)', fontWeight: '600', color: 'var(--teal)', whiteSpace: 'nowrap' }, textContent: t.balance }),
      ]));
    });
    card.appendChild(tokWrap);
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

/* ============================================================
   STEP 5 — DESTINATION
   ============================================================ */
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
  const hint = el('span', { className: 'field-hint', textContent: 'Make sure you control this address — transfers to a wrong address cannot be reversed.' });
  card.appendChild(el('div', { className: 'field' }, [el('label', { textContent: 'Receiving Address' }), input, hint, errEl]));
  const validate = () => {
    const v = input.value.trim();
    let ok = false;
    if (isBtc) ok = /^(1|3|bc1)[a-zA-HJ-NP-Z0-9]{25,62}$/.test(v);
    else ok = /^0x[a-fA-F0-9]{40}$/.test(v);
    if (!v) { errEl.style.display = 'none'; return false; }
    if (!ok) {
      errEl.textContent = isBtc ? 'Invalid Bitcoin address.' : 'Invalid — must be 42 characters starting with 0x.';
      errEl.style.display = 'block';
      return false;
    }
    if (v.toLowerCase() === state.watchAddress.toLowerCase()) {
      errEl.textContent = 'Destination cannot be the same as the watch-only address.';
      errEl.style.display = 'block';
      return false;
    }
    errEl.style.display = 'none';
    return true;
  };
  input.addEventListener('input', validate);
  const actions = el('div', { className: 'wactions' });
  actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(3) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
  actions.appendChild(el('button', {
    className: 'btn btn-primary grow',
    onclick: () => {
      if (!validate()) {
        if (!input.value.trim()) {
          errEl.textContent = 'Please enter a destination address.';
          errEl.style.display = 'block';
        }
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

/* ============================================================
   STEP 6 — DERIVATION BRIEFING
   ============================================================ */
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
    el('span', { innerHTML: '<strong>Session throughput:</strong> derivation is allocated dynamically across the live corpus shard pool. Each verified word is checkpointed against the wallet fingerprint, so interrupted sessions resume seamlessly without restarting from scratch.' }),
  ]));
  card.appendChild(el('div', { className: 'alert alert-info' }, [
    el('i', { className: 'fa-solid fa-link' }),
    el('span', { innerHTML: '<strong>Deterministic binding:</strong> every derived phrase is a fixed function of the wallet fingerprint. Re-scanning the same address in any session, on any device, always reproduces the identical word sequence — every run is fully audit-reproducible.' }),
  ]));
  const actions = el('div', { className: 'wactions' });
  actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(4) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
  actions.appendChild(el('button', {
    className: 'btn btn-primary grow',
    onclick: () => goTo(6),
  }, [el('i', { className: 'fa-solid fa-play' }), 'Begin Brute-Force Derivation']));
  card.appendChild(actions);
  app.appendChild(card);
}

/* ============================================================
   STEP 7 — LIVE SCANNER
   ============================================================ */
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
      statusEl.textContent = 'Brute-forcing word ' + (i + 1) + ' of ' + WORD_COUNT +
        ' · ' + remaining + 's remaining · corpus ' + (1.24 + Math.random() * 0.02).toFixed(3) + 'B entries';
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
    statusEl.textContent = 'Terminal shard (word 12) locked — plan activation required';
    fill.style.width = ((INTERRUPT_AT / WORD_COUNT) * 100) + '%';
    log('✓ ' + INTERRUPT_AT + '/' + WORD_COUNT + ' words verified and checkpointed', 'ok');
    log('⚠ Terminal shard held pending plan activation', 'warn');
    const elapsedSec = Math.round((performance.now() - scanStart) / 1000);
    statusEl.textContent = 'Checkpoint saved — ' + INTERRUPT_AT + '/' + WORD_COUNT + ' verified in ' + fmtDuration(elapsedSec);
    card.appendChild(el('div', { className: 'alert alert-info' }, [
      el('i', { className: 'fa-solid fa-lock' }),
      el('span', { innerHTML: '<strong>Terminal shard locked.</strong> ' + INTERRUPT_AT + ' of ' + WORD_COUNT + ' words verified and checkpointed to fingerprint <strong>' + state.fingerprint + '</strong>. The final word is released when your account has an active subscription plan.' }),
    ]));
    actions.innerHTML = '';
    actions.appendChild(el('button', {
      className: 'btn btn-primary grow',
      onclick: () => goTo(7),
    }, ['Proceed to Review', el('i', { className: 'fa-solid fa-arrow-right' })]));
  }
  run();
}

/* ============================================================
   STEP 8 — PARTIAL RECOVERY
   ============================================================ */
function renderPartial(app) {
  ensureDerivation();
  const card = el('div', { className: 'wcard step-enter' });
  card.appendChild(el('div', { className: 'wcard-head' }, [
    el('div', { className: 'wcard-icon', style: { color: '#B45309', background: 'rgba(255,176,32,0.12)' } }, [el('i', { className: 'fa-solid fa-key' })]),
    el('div', {}, [
      el('div', { className: 'wcard-title', textContent: 'Partial Recovery — 11 of 12 Words' }),
      el('div', { className: 'wcard-sub', textContent: 'Your verified checkpoint is shown below. The terminal word is held pending plan activation.' }),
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
  card.appendChild(el('div', { className: 'alert alert-warn' }, [
    el('i', { className: 'fa-solid fa-lock' }),
    el('span', { innerHTML: '<strong>Final word requires an active plan.</strong> The terminal shard is held pending a subscription. Choose a plan on the next step to release the 12th word and complete this recovery.' }),
  ]));
  const actions = el('div', { className: 'wactions' });
  actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(6) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
  actions.appendChild(el('button', { className: 'btn btn-primary grow', onclick: () => goTo(8) }, ['Continue to Plan', el('i', { className: 'fa-solid fa-arrow-right' })]));
  card.appendChild(actions);
  app.appendChild(card);
}

/* ============================================================
   STEP 9 — PLAN GATE (unlock terminal word)
   ============================================================ */
function renderPlanGate(app) {
  ensureDerivation();
  if (state.completed) { renderComplete(app); return; }
  const user = Auth.getCurrentUser();
  const card = el('div', { className: 'wcard step-enter' });
  card.appendChild(el('div', { className: 'wcard-head' }, [
    el('div', { className: 'wcard-icon', style: { color: 'var(--purple)', background: 'rgba(124,92,255,0.12)' } }, [el('i', { className: 'fa-solid fa-crown' })]),
    el('div', {}, [
      el('div', { className: 'wcard-title', textContent: 'Plan Authorization' }),
      el('div', { className: 'wcard-sub', textContent: 'The terminal word releases when your account has an active subscription. No third-party payment, no relay address.' }),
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

  // --- Not logged in ---
  if (!user) {
    card.appendChild(el('div', { className: 'alert alert-warn' }, [
      el('i', { className: 'fa-solid fa-user-lock' }),
      el('span', { innerHTML: '<strong>Sign in required.</strong> You can explore the derivation engine freely, but completing a recovery requires an active subscription plan. Sign in or create a free account to continue.' }),
    ]));
    const actions = el('div', { className: 'wactions' });
    actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(7) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
    actions.appendChild(el('button', {
      className: 'btn btn-primary grow',
      onclick: () => { pendingRedirect = 'console'; showPage('login'); },
    }, [el('i', { className: 'fa-solid fa-right-to-bracket' }), 'Sign In / Create Account']));
    card.appendChild(actions);
    app.appendChild(card);
    return;
  }

  // --- Logged in with active plan ---
  if (user.plan && PLAN_LOOKUP[user.plan]) {
    const plan = PLAN_LOOKUP[user.plan];
    card.appendChild(el('div', { className: 'plan-active-note' }, [
      el('i', { className: 'fa-solid fa-circle-check' }),
      el('span', { textContent: 'Active plan: ' + plan.name + ' ($' + plan.price + '/month)' }),
    ]));
    const actions = el('div', { className: 'wactions' });
    actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(7) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
    actions.appendChild(el('button', {
      className: 'btn btn-primary grow',
      onclick: () => finalizeRecovery(user),
    }, [el('i', { className: 'fa-solid fa-lock-open' }), 'Unlock Terminal Word & Complete']));
    card.appendChild(actions);
    app.appendChild(card);
    return;
  }

  // --- Logged in, no plan: show plan selector ---
  card.appendChild(el('div', { className: 'alert alert-info' }, [
    el('i', { className: 'fa-solid fa-circle-info' }),
    el('span', { innerHTML: '<strong>No active plan.</strong> Choose a subscription below to release the terminal word and complete this recovery. Activation is simulated in this sandbox.' }),
  ]));
  const planGrid = el('div', { className: 'plans-grid', style: { margin: '20px 0 0' } });
  PLANS.forEach(p => planGrid.appendChild(buildPlanCard(p, {
    onActivate: () => {
      Auth.setPlan(p.id);
      toast(p.name + ' plan activated');
      render();
    },
  })));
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
      planName: PLAN_LOOKUP[user.plan]?.name || user.plan,
      words: 12,
      status: 'completed',
    };
    Auth.addHistory(user.id, entry);
  }
  render();
}

function renderComplete(app) {
  ensureDerivation();
  const user = Auth.getCurrentUser();
  const plan = user && user.plan ? PLAN_LOOKUP[user.plan] : null;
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
    el('span', { innerHTML: plan ? ('Recovery completed on the <strong>' + plan.name + '</strong> plan. This run is saved to your dashboard.') : 'Recovery completed. This run is saved to your dashboard.' }),
  ]));
  const grid = el('div', { className: 'phrase-grid' });
  state.phrase.forEach((w, i) => {
    grid.appendChild(el('div', { className: 'phrase-word revealed' }, [
      el('div', { className: 'n', textContent: 'Word ' + (i + 1) }),
      el('div', { className: 'w', textContent: w }),
    ]));
  });
  card.appendChild(grid);

  const copyRow = el('div', { className: 'phrase-copy-row' });
  const copyBtn = el('button', { type: 'button', className: 'btn btn-primary btn-full' }, [el('i', { className: 'fa-solid fa-copy' }), ' Copy full phrase']);
  copyBtn.addEventListener('click', () => {
    copy(state.phrase.join(' '), 'Full phrase copied');
    const orig = copyBtn.innerHTML;
    copyBtn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
    copyBtn.disabled = true;
    setTimeout(() => { copyBtn.innerHTML = orig; copyBtn.disabled = false; }, 2000);
  });
  copyRow.appendChild(copyBtn);
  card.appendChild(copyRow);
  card.appendChild(el('div', { className: 'phrase-copy-hint', textContent: 'This phrase is fabricated client-side for educational purposes and cannot control any wallet.' }));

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
  actions.appendChild(el('button', {
    className: 'btn btn-ghost',
    onclick: () => { showPage('dashboard'); },
  }, [el('i', { className: 'fa-solid fa-gauge-high' }), 'View Dashboard']));
  actions.appendChild(el('button', {
    className: 'btn btn-primary grow',
    onclick: () => resetWizard(),
  }, [el('i', { className: 'fa-solid fa-rotate-right' }), 'Start New Recovery']));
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

/* ============================================================
   RENDER DISPATCH
   ============================================================ */
const RENDERERS = [
  renderNetwork,   // 0
  renderAddress,   // 1
  renderScan,      // 2
  renderOverview,  // 3
  renderDestination, // 4
  renderBriefing,  // 5
  renderScanner,   // 6
  renderPartial,   // 7
  renderPlanGate,  // 8
];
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
  const isCurrent = user && user.plan === plan.id;
  const card = el('div', {
    className: 'plan-card' + (plan.featured ? ' featured' : '') + (isCurrent ? ' current' : ''),
    'data-plan': plan.id,
  });
  if (plan.featured && !isCurrent) {
    card.appendChild(el('div', { className: 'plan-badge', textContent: 'Recommended' }));
  }
  if (isCurrent) {
    card.appendChild(el('div', { className: 'plan-badge current-badge', textContent: 'Current Plan' }));
  }
  card.appendChild(el('div', { className: 'plan-icon' }, [el('i', { className: 'fa-solid ' + plan.icon })]));
  card.appendChild(el('div', { className: 'plan-name', textContent: plan.name }));
  card.appendChild(el('div', { className: 'plan-tagline', textContent: plan.tagline }));
  card.appendChild(el('div', { className: 'plan-price' }, [
    el('span', { className: 'currency', textContent: '$' }),
    el('span', { className: 'amount', textContent: String(plan.price) }),
    el('span', { className: 'period', textContent: '/' + plan.period }),
  ]));
  const feat = el('ul', { className: 'plan-features' });
  plan.features.forEach(f => feat.appendChild(el('li', {}, [
    el('i', { className: 'fa-solid fa-check' }),
    el('span', { innerHTML: f }),
  ])));
  card.appendChild(feat);

  if (isCurrent) {
    card.appendChild(el('button', { className: 'btn btn-ghost', disabled: true }, [el('i', { className: 'fa-solid fa-circle-check' }), 'Current Plan']));
  } else {
    const btn = el('button', { className: 'btn ' + (plan.featured ? 'btn-primary' : 'btn-ghost'), type: 'button' }, plan.cta);
    btn.addEventListener('click', () => {
      if (!Auth.getCurrentUser()) {
        pendingRedirect = 'plans';
        showPage('login');
        return;
      }
      Auth.setPlan(plan.id);
      toast(plan.name + ' plan activated (simulated)');
      if (opts.onActivate) opts.onActivate();
      else {
        renderPlansPage();
        if (document.querySelector('[data-page-content="dashboard"]:not([hidden])')) renderDashboard();
      }
    });
    card.appendChild(btn);
  }
  return card;
}
function renderPlansPage() {
  const wrap = document.getElementById('plansGrid');
  if (!wrap) return;
  wrap.innerHTML = '';
  PLANS.forEach(p => wrap.appendChild(buildPlanCard(p)));
}

/* ============================================================
   DASHBOARD
   ============================================================ */
function renderDashboard() {
  const container = document.getElementById('dashContainer');
  if (!container) return;
  const user = Auth.getCurrentUser();
  if (!user) { showPage('login'); return; }
  container.innerHTML = '';

  const title = document.getElementById('dashTitle');
  if (title) title.textContent = 'Welcome back, ' + user.name.split(' ')[0];

  const plan = user.plan ? PLAN_LOOKUP[user.plan] : null;
  const history = Auth.getHistory(user.id);
  const completedCount = history.filter(h => h.status === 'completed').length;
  const lastRun = history[0]?.date;

  const head = el('div', { className: 'dash-header' });
  const idBlock = el('div', { className: 'dash-header-id' });
  const initials = user.name.split(' ').map(s => s[0]).join('').slice(0, 2).toUpperCase() || 'U';
  idBlock.appendChild(el('div', { className: 'dash-avatar', textContent: initials }));
  const idText = el('div', { style: { minWidth: '0' } });
  idText.appendChild(el('div', { className: 'dash-name', textContent: user.name }));
  idText.appendChild(el('div', { className: 'dash-email', textContent: user.email }));
  idBlock.appendChild(idText);
  head.appendChild(idBlock);
  const headActions = el('div', { className: 'dash-header-actions' });
  headActions.appendChild(el('button', {
    className: 'btn btn-ghost btn-sm',
    onclick: () => showPage('plans'),
  }, [el('i', { className: 'fa-solid fa-crown' }), plan ? 'Manage Plan' : 'Choose Plan']));
  headActions.appendChild(el('button', {
    className: 'btn btn-ghost btn-sm',
    onclick: () => {
      Auth.logout();
      toast('Signed out');
      refreshAuthUI();
      showPage('home');
    },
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
  stats.appendChild(mkStat('plan', 'Current Plan', plan ? plan.name : 'None', plan ? '$' + plan.price + '/month' : 'No active subscription'));
  stats.appendChild(mkStat('runs', 'Recovery Runs', String(completedCount), 'Completed derivations'));
  stats.appendChild(mkStat('date', 'Last Run', lastRun ? fmtDate(lastRun).split(' · ')[0] : '—', lastRun ? fmtDate(lastRun).split(' · ')[1] : 'No runs yet'));
  container.appendChild(stats);

  const panel = el('div', { className: 'dash-panel' });
  panel.appendChild(el('h2', {}, [el('i', { className: 'fa-solid fa-clock-rotate-left' }), ' Recovery History']));
  if (history.length === 0) {
    const empty = el('div', { className: 'dash-empty' });
    empty.appendChild(el('i', { className: 'fa-solid fa-inbox' }));
    empty.appendChild(el('p', { textContent: 'No recoveries yet. Complete a run in the console to see it here.' }));
    empty.appendChild(el('button', {
      className: 'btn btn-primary',
      onclick: () => showPage('console'),
    }, ['Open Console', el('i', { className: 'fa-solid fa-arrow-right' })]));
    panel.appendChild(empty);
  } else {
    const wrap = el('div', { className: 'history-table-wrap' });
    const table = el('table', { className: 'history-table' });
    const thead = el('thead');
    const trh = el('tr');
    ['Date', 'Network', 'Address', 'Fingerprint', 'Balance', 'Plan', 'Status'].forEach(h => {
      trh.appendChild(el('th', { textContent: h }));
    });
    thead.appendChild(trh);
    table.appendChild(thead);
    const tbody = el('tbody');
    history.forEach(h => {
      const tr = el('tr');
      tr.appendChild(el('td', { textContent: fmtDate(h.date) }));
      tr.appendChild(el('td', { textContent: h.networkName || h.network || '—' }));
      tr.appendChild(el('td', { className: 'mono', textContent: short(h.address || '') }));
      tr.appendChild(el('td', { className: 'mono', textContent: h.fingerprint || '—' }));
      tr.appendChild(el('td', { textContent: (h.balance || '0') + ' ' + (h.symbol || '') }));
      tr.appendChild(el('td', { textContent: h.planName || h.plan || '—' }));
      const statusTd = el('td');
      const cls = h.status === 'completed' ? 'badge-ok' : 'badge-locked';
      const icon = h.status === 'completed' ? 'fa-circle-check' : 'fa-lock';
      const label = h.status === 'completed' ? 'Completed' : h.status;
      statusTd.appendChild(el('span', { className: 'badge ' + cls }, [
        el('i', { className: 'fa-solid ' + icon }),
        el('span', { textContent: label }),
      ]));
      tr.appendChild(statusTd);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    panel.appendChild(wrap);
    const acts = el('div', { className: 'dash-actions' });
    acts.appendChild(el('button', {
      className: 'btn btn-ghost btn-sm',
      onclick: () => { showPage('console'); },
    }, [el('i', { className: 'fa-solid fa-plus' }), 'New Recovery']));
    acts.appendChild(el('button', {
      className: 'btn btn-ghost btn-sm',
      onclick: () => {
        if (confirm('Clear all recovery history for this account?')) {
          Auth.clearHistory(user.id);
          renderDashboard();
          toast('History cleared');
        }
      },
    }, [el('i', { className: 'fa-solid fa-trash' }), 'Clear History']));
    panel.appendChild(acts);
  }
  container.appendChild(panel);
}

/* ============================================================
   AUTH UI / HEADER STATE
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

function setupAuthPage() {
  const tabs = document.querySelectorAll('[data-auth-tab]');
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  tabs.forEach(tab => tab.addEventListener('click', () => {
    tabs.forEach(t => t.classList.toggle('active', t === tab));
    const mode = tab.dataset.authTab;
    if (loginForm) loginForm.hidden = mode !== 'login';
    if (signupForm) signupForm.hidden = mode !== 'signup';
  }));

  if (loginForm) loginForm.addEventListener('submit', e => {
    e.preventDefault();
    const errEl = document.getElementById('loginError');
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    const res = Auth.login(email, password);
    if (!res.ok) {
      errEl.textContent = res.error;
      errEl.style.display = 'block';
      return;
    }
    errEl.style.display = 'none';
    loginForm.reset();
    refreshAuthUI();
    toast('Signed in');
    const target = pendingRedirect || 'dashboard';
    pendingRedirect = null;
    showPage(target);
  });

  if (signupForm) signupForm.addEventListener('submit', e => {
    e.preventDefault();
    const errEl = document.getElementById('signupError');
    const name = document.getElementById('signupName').value;
    const email = document.getElementById('signupEmail').value;
    const password = document.getElementById('signupPassword').value;
    const confirm = document.getElementById('signupConfirm').value;
    const tos = document.getElementById('signupTos').checked;
    if (!tos) {
      errEl.textContent = 'Please acknowledge the sandbox notice to continue.';
      errEl.style.display = 'block';
      return;
    }
    if (password !== confirm) {
      errEl.textContent = 'Passwords do not match.';
      errEl.style.display = 'block';
      return;
    }
    const res = Auth.signup(name, email, password);
    if (!res.ok) {
      errEl.textContent = res.error;
      errEl.style.display = 'block';
      return;
    }
    errEl.style.display = 'none';
    signupForm.reset();
    refreshAuthUI();
    toast('Account created');
    const target = pendingRedirect || 'dashboard';
    pendingRedirect = null;
    showPage(target);
  });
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
   BOOT
   ============================================================ */
console.log('%c🔒 PhraseRecovery-Bot — Educational Simulation', 'color:#0E7C7B; font-size:14px; font-weight:bold; padding:4px;');
console.log('Live mainnet data is used for realism. No transactions are sent. The "recovered phrase" is deterministically derived client-side from a hash of the address — the same wallet always yields the same phrase. Built for cybersecurity education.');

setupAuthPage();
refreshAuthUI();

showPage('home');

})();
