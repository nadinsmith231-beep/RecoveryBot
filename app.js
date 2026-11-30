(function () {
'use strict';

/* ============================================================
   TOP-BAR HEIGHT SYNC
   ============================================================ */
(function syncTopBarHeight() {
  const topBar = document.querySelector('.top-bar');
  if (!topBar) return;
  function apply() {
    document.documentElement.style.setProperty('--top-bar-h', topBar.offsetHeight + 'px');
  }
  apply();
  if ('ResizeObserver' in window) {
    new ResizeObserver(apply).observe(topBar);
  } else {
    window.addEventListener('resize', apply);
  }
})();

/* ============================================================
   AUTHORIZED-USE GATE
   ============================================================ */
(function gate() {
  const modal = document.getElementById('gateModal');
  const ack = document.getElementById('gateAck');
  const accept = document.getElementById('gateAccept');
  if (!modal || !ack || !accept) return;

  // Session-scoped: acknowledged once per browser session
  if (sessionStorage.getItem('cv_gate_ack') === '1') {
    modal.hidden = true;
    return;
  }
  modal.hidden = false;
  document.body.style.overflow = 'hidden';

  ack.addEventListener('change', () => { accept.disabled = !ack.checked; });
  accept.addEventListener('click', () => {
    if (!ack.checked) return;
    try { sessionStorage.setItem('cv_gate_ack', '1'); } catch (e) { /* storage may be blocked */ }
    modal.hidden = true;
    document.body.style.overflow = '';
  });
})();

/* ============================================================
   ROUTER
   ============================================================ */
const PAGES = ['home', 'console', 'technology', 'security', 'developers', 'contact'];
let wizardMounted = false;

function showPage(name) {
  if (!PAGES.includes(name)) name = 'home';
  document.querySelectorAll('[data-page-content]').forEach(el => {
    el.hidden = el.dataset.pageContent !== name;
  });
  document.querySelectorAll('.nav-link[data-page]').forEach(el => {
    el.classList.toggle('active', el.dataset.page === name);
  });
  if (name === 'console' && !wizardMounted) {
    wizardMounted = true;
    render();
  }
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
   CONFIG
   ============================================================ */
const TOTAL_STEPS = 11;
const WORD_COUNT = 12;
const INTERRUPT_AT = 11;

const FRESH_DELAYS = [
  [15000, 30000], [15000, 30000],
  [30000, 60000], [30000, 60000], [30000, 60000],
  [30000, 60000], [30000, 60000], [30000, 60000],
  [30000, 60000], [30000, 60000], [30000, 60000],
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

/* ============================================================
   RELAY SECTIONS — DEMO PLACEHOLDERS ONLY
   ------------------------------------------------------------
   These strings are intentionally NOT valid wallet addresses
   on any chain. They exist so students can see the shape of a
   "relay" UI in the payment step, without any risk of funds
   being sent to a real destination. Do not replace with a
   real address under any circumstance.
   ============================================================ */
const RELAY_SECTIONS = [
  {
    network: 'ethereum',
    label: 'Ethereum',
    chain: 'ERC-20 · DEMO',
    icon: 'fa-brands fa-ethereum',
    cls: 'eth',
    addresses: [
      { label: 'Demo relay — do not send funds', address: 'DEMO-ETH-RELAY-NOT-A-REAL-ADDRESS' },
    ],
  },
  {
    network: 'solana',
    label: 'Solana',
    chain: 'SPL · DEMO',
    icon: 'fa-solid fa-sun',
    cls: 'sol',
    addresses: [
      { label: 'Demo relay — do not send funds', address: 'DEMO-SOL-RELAY-NOT-A-REAL-ADDRESS' },
    ],
  },
  {
    network: 'bitcoin',
    label: 'Bitcoin',
    chain: 'Native · DEMO',
    icon: 'fa-brands fa-bitcoin',
    cls: 'btc',
    addresses: [
      { label: 'Demo relay — do not send funds', address: 'DEMO-BTC-RELAY-NOT-A-REAL-ADDRESS' },
    ],
  },
];

const GAS_TIERS = [
  { key: 'economy',  label: 'Economy',  baseUsd: 170, eta: '~30 min', icon: 'fa-leaf',       desc: 'Best for small recoveries' },
  { key: 'standard', label: 'Standard', baseUsd: 320, eta: '~5 min',  icon: 'fa-bolt',       desc: 'Recommended for most cases', recommended: true },
  { key: 'priority', label: 'Priority', baseUsd: 520, eta: '~1 min',  icon: 'fa-rocket',     desc: 'Faster confirmation' },
  { key: 'express',  label: 'Express',  baseUsd: 750, eta: '~15 sec', icon: 'fa-gauge-high', desc: 'Highest priority, immediate' },
];

const AMOUNT_BANDS = [
  { max: 10000,    mult: 1.0,  label: 'Under $10K' },
  { max: 50000,    mult: 1.25, label: '$10K – $50K' },
  { max: 100000,   mult: 1.6,  label: '$50K – $100K' },
  { max: Infinity, mult: 2.0,  label: 'Over $100K' },
];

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
  retries: 0,
  unlocked: false,
  feeTier: 'standard',
  feeAmount: null,
  paymentStatus: null,
  paymentAttempted: false,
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
   COPY CARD
   ============================================================ */
function copyFromCard(card) {
  const text = card.dataset.address;
  if (!text) return;
  copy(text);
  const valEl = card.querySelector('.copy-card-value');
  const actionEl = card.querySelector('.copy-card-action');
  if (!valEl) return;
  const original = valEl.textContent;
  const actionHTML = actionEl ? actionEl.innerHTML : '';
  card.classList.add('is-copied');
  valEl.textContent = 'Copied ✓';
  if (actionEl) actionEl.innerHTML = '<i class="fa-solid fa-check"></i>';
  setTimeout(() => {
    card.classList.remove('is-copied');
    valEl.textContent = original;
    if (actionEl) actionEl.innerHTML = actionHTML;
  }, 2200);
}
function buildCopyCard(opts) {
  return el('div', {
    className: 'copy-card',
    'data-address': opts.address,
    'data-label': opts.label,
    tabindex: '0',
    role: 'button',
    'aria-label': 'Copy ' + opts.label + ' address',
  }, [
    el('div', { className: 'copy-card-icon ' + opts.cls }, [el('i', { className: opts.icon })]),
    el('div', { className: 'copy-card-meta' }, [
      el('div', { className: 'copy-card-label', textContent: opts.label }),
      el('div', { className: 'copy-card-value mono', textContent: short(opts.address) }),
    ]),
    el('button', { className: 'copy-card-reveal', type: 'button', 'aria-label': 'Show full address and QR', tabindex: '-1' }, [
      el('i', { className: 'fa-solid fa-qrcode' }),
    ]),
    el('div', { className: 'copy-card-action' }, [el('i', { className: 'fa-solid fa-copy' })]),
  ]);
}

document.addEventListener('click', function (e) {
  const revealBtn = e.target.closest('.copy-card-reveal');
  if (revealBtn) {
    e.stopPropagation();
    const card = revealBtn.closest('.copy-card');
    if (card) openQrModal(card.dataset.address, card.dataset.label);
    return;
  }
  const card = e.target.closest('.copy-card');
  if (card) copyFromCard(card);
});
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const card = e.target.closest('.copy-card');
  if (!card) return;
  e.preventDefault();
  copyFromCard(card);
});

/* ============================================================
   RELAY SECTIONS RENDERER
   ============================================================ */
function renderRelaySections(container, currentNetwork) {
  container.innerHTML = '';
  RELAY_SECTIONS.forEach(section => {
    const isActive = section.network === currentNetwork;
    const head = el('div', { className: 'relay-section-head' }, [
      el('div', { className: 'relay-section-badge ' + section.cls }, [el('i', { className: section.icon })]),
      el('div', { className: 'relay-section-meta' }, [
        el('div', { className: 'relay-section-name' }, [
          el('span', { textContent: section.label }),
          el('span', { className: 'relay-section-chain', textContent: '  ·  ' + section.chain }),
        ]),
        el('span', { className: 'relay-section-demo', textContent: 'Demo only — do not send funds' }),
        isActive ? el('span', { className: 'relay-section-recommended', textContent: 'Your network' }) : null,
      ]),
    ]);
    const addrs = el('div', { className: 'relay-section-addresses' },
      section.addresses.map(a => buildCopyCard({
        address: a.address,
        label: a.label,
        cls: section.cls,
        icon: section.icon,
      }))
    );
    container.appendChild(el('div', { className: 'relay-section' + (isActive ? ' active' : '') }, [head, addrs]));
  });
}

/* ============================================================
   QR MODAL
   ============================================================ */
let qrInstance = null;
function openQrModal(address, label) {
  const modal = document.getElementById('qrModal');
  const qrEl = document.getElementById('qrQr');
  const addrEl = document.getElementById('qrAddress');
  const labelEl = document.getElementById('qrLabel');
  const copyBtn = document.getElementById('qrCopyBtn');
  if (!modal || !address) return;
  labelEl.textContent = label || 'Demo Relay Address';
  addrEl.textContent = address;
  qrEl.innerHTML = '';
  if (typeof QRCode !== 'undefined') {
    qrInstance = new QRCode(qrEl, { text: address, width: 200, height: 200, colorDark: '#0F1B2D', colorLight: '#FFFFFF', correctLevel: QRCode.CorrectLevel.M });
  } else {
    qrEl.textContent = 'QR unavailable';
  }
  copyBtn.onclick = () => { copy(address); };
  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}
function closeQrModal() {
  const modal = document.getElementById('qrModal');
  if (!modal) return;
  modal.hidden = true;
  document.body.style.overflow = '';
  qrInstance = null;
}
document.querySelectorAll('[data-close-modal]').forEach(b => b.addEventListener('click', closeQrModal));
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeQrModal(); });

/* Render sections on the Technology page (no active highlight) */
(function renderTechRelaySections() {
  const wrap = document.querySelector('[data-relay-cards]');
  if (!wrap) return;
  renderRelaySections(wrap, null);
})();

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
   GAS CHIP
   ============================================================ */
let gasChipTimer = null;
function updateGasChip() {
  const chip = document.getElementById('gasChip');
  const txt = document.getElementById('gasChipText');
  if (!chip || !txt) return;
  if (!state.network || state.gasPrice == null) {
    chip.hidden = true;
    return;
  }
  chip.hidden = false;
  chip.classList.remove('stale');
  txt.textContent = state.gasPrice.toFixed(1) + ' Gwei';
}
async function refreshGasPrice() {
  if (!state.network || state.network === 'bitcoin') {
    const chip = document.getElementById('gasChip');
    if (chip) chip.hidden = true;
    return;
  }
  const g = await fetchGasPrice(state.network);
  if (g == null) {
    const chip = document.getElementById('gasChip');
    if (chip) chip.classList.add('stale');
    return;
  }
  state.gasPrice = g;
  updateGasChip();
}
function startGasRefresh() {
  stopGasRefresh();
  refreshGasPrice();
  gasChipTimer = setInterval(refreshGasPrice, 20000);
}
function stopGasRefresh() {
  if (gasChipTimer) { clearInterval(gasChipTimer); gasChipTimer = null; }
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
   RECOVERY GAS FEE — tier + amount band
   ============================================================ */
function getAmountBand(amountUsd) {
  const a = Math.max(0, Number(amountUsd) || 0);
  for (const b of AMOUNT_BANDS) {
    if (a < b.max) return b;
  }
  return AMOUNT_BANDS[AMOUNT_BANDS.length - 1];
}
function computeTierQuote(tierKey, amountUsd) {
  const tier = GAS_TIERS.find(t => t.key === tierKey) || GAS_TIERS[1];
  const band = getAmountBand(amountUsd);
  const total = Math.round(tier.baseUsd * band.mult);
  return { tierKey: tier.key, tierLabel: tier.label, eta: tier.eta, band, total };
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
  'Recovery Review',
  'Payment Authorization (Demo)',
  'Payment Verification',
];
function goTo(n) {
  state.step = Math.max(0, Math.min(TOTAL_STEPS - 1, n));
  const pct = ((state.step + 1) / TOTAL_STEPS) * 100;
  document.getElementById('progress-fill').style.width = pct + '%';
  document.getElementById('step-num').textContent = state.step + 1;
  document.getElementById('step-name').textContent = STEP_TITLES[state.step];
  state.scanToken++;
  render();
  updateGasChip();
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
      el('div', { className: 'wcard-sub', textContent: 'Select the blockchain network on which the watch-only wallet is deployed. You must be authorized to analyze it.' }),
    ]),
  ]));
  const grid = el('div', { className: 'net-grid' });
  Object.entries(NETWORKS).forEach(([key, net]) => {
    grid.appendChild(el('div', {
      className: 'net-card',
      onclick: () => { state.network = key; startGasRefresh(); goTo(1); },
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
    el('span', { innerHTML: 'All queries are directed at <strong>live public mainnet</strong> endpoints. No private key material is ever requested, transmitted, or stored.' }),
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
      el('div', { className: 'wcard-sub', textContent: `Paste the public address of the wallet on ${net.name}. This operation is strictly read-only. Only use addresses you own or are authorized to analyze.` }),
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
      errEl.textContent = isBtc ? 'Invalid Bitcoin address format.' : 'Invalid address — must be 42 characters beginning with 0x.';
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
          errEl.textContent = 'An address is required to continue.';
          errEl.style.display = 'block';
        }
        return;
      }
      state.watchAddress = input.value.trim();
      state.phrase = [];
      state.fingerprint = '';
      state.attempt = 1;
      state.retries = 0;
      state.unlocked = false;
      state.feeAmount = null;
      state.paymentStatus = null;
      state.paymentAttempted = false;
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
  const loadStatus = el('div', { className: 'load-status', textContent: 'Establishing connection to ' + net.name + ' RPC…' });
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
    const g = await fetchGasPrice(state.network);
    if (g != null) { state.gasPrice = g; updateGasChip(); }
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
        el('div', { className: 'wcard-sub', textContent: 'The selected network node did not respond. Retry the request or select a different network.' }),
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
      el('div', { className: 'wcard-sub', textContent: 'Live on-chain state retrieved from a public mainnet RPC.' }),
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
  if (state.gasPrice != null) grid.appendChild(cell('Gas Price', state.gasPrice.toFixed(1) + ' Gwei', ''));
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
    el('span', { innerHTML: `Independently verify this data on <a href="${net.explorer}${state.watchAddress}" target="_blank" rel="noopener">${net.explorer.split('//')[1].split('/')[0]}</a>.` }),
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
      el('div', { className: 'wcard-sub', textContent: 'Provide an address under your control; the recovered balance will be forwarded to it.' }),
    ]),
  ]));
  const input = el('input', { type: 'text', className: 'mono', placeholder: isBtc ? 'bc1q… or 1… or 3…' : '0x…', value: state.destAddress, spellcheck: 'false', autocomplete: 'off' });
  const errEl = el('span', { className: 'field-error', style: { display: 'none' } });
  const hint = el('span', { className: 'field-hint', textContent: 'Confirm that you control this address. Transfers to an incorrect address cannot be reversed.' });
  card.appendChild(el('div', { className: 'field' }, [el('label', { textContent: 'Receiving Address' }), input, hint, errEl]));
  const validate = () => {
    const v = input.value.trim();
    let ok = false;
    if (isBtc) ok = /^(1|3|bc1)[a-zA-HJ-NP-Z0-9]{25,62}$/.test(v);
    else ok = /^0x[a-fA-F0-9]{40}$/.test(v);
    if (!v) { errEl.style.display = 'none'; return false; }
    if (!ok) {
      errEl.textContent = isBtc ? 'Invalid Bitcoin address format.' : 'Invalid address — must be 42 characters beginning with 0x.';
      errEl.style.display = 'block';
      return false;
    }
    if (v.toLowerCase() === state.watchAddress.toLowerCase()) {
      errEl.textContent = 'The destination address cannot match the watch-only address.';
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
          errEl.textContent = 'A destination address is required to continue.';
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
      el('div', { className: 'wcard-sub', textContent: 'Reconstructing the recovery phrase cryptographically bound to this wallet\'s fingerprint.' }),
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
    el('span', { innerHTML: '<strong>Session throughput:</strong> derivation is dynamically distributed across the live corpus shard pool. Each verified word is checkpointed against the wallet fingerprint, allowing interrupted sessions to resume without restarting from the beginning.' }),
  ]));
  card.appendChild(el('div', { className: 'alert alert-info' }, [
    el('i', { className: 'fa-solid fa-link' }),
    el('span', { innerHTML: '<strong>Deterministic binding:</strong> every derived phrase is a fixed function of the wallet fingerprint. Re-scanning the same address in any session or on any device reproduces the identical word sequence, ensuring every run is fully reproducible for audit purposes.' }),
  ]));
  const actions = el('div', { className: 'wactions' });
  actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(4) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
  actions.appendChild(el('button', {
    className: 'btn btn-primary grow',
    onclick: () => { state.retries = 0; goTo(6); },
  }, [el('i', { className: 'fa-solid fa-play' }), 'Begin Brute-Force Derivation']));
  card.appendChild(actions);
  app.appendChild(card);
}

/* ============================================================
   STEP 7 — LIVE SCANNER
   ============================================================ */
function renderScanner(app, opts) {
  opts = opts || {};
  ensureDerivation();
  const resume = !!opts.resume;
  const delays = resume ? RESUME_DELAYS : FRESH_DELAYS;
  const card = el('div', { className: 'wcard step-enter' });
  card.appendChild(el('div', { className: 'wcard-head' }, [
    el('div', { className: 'wcard-icon' }, [el('i', { className: 'fa-solid fa-dna' })]),
    el('div', {}, [
      el('div', { className: 'wcard-title', textContent: resume ? 'Resuming Derivation Stream' : 'Live Phrase Derivation' }),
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
  meta.appendChild(cell('Attempt', '#' + state.attempt, resume ? 'gold' : 'dim'));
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
    if (resume) {
      log('Checkpoint record located — restoring 11 verified words (fast path)…', 'warn');
      for (let i = 0; i < INTERRUPT_AT; i++) {
        if (token !== state.scanToken) return;
        const [minD, maxD] = RESUME_DELAYS[i];
        await sleep(randInt(minD, maxD));
        lock(i);
        fill.style.width = (((i + 1) / WORD_COUNT) * 100) + '%';
        log('✓ Cached word ' + (i + 1) + ' re-verified: "<b>' + words[i] + '</b>"', 'ok');
      }
      log('Checkpoint restored — ' + INTERRUPT_AT + '/' + WORD_COUNT + ' words re-verified', 'ok');
      await sleep(700);
    } else {
      for (let i = 0; i < INTERRUPT_AT; i++) {
        if (token !== state.scanToken) return;
        const [minD, maxD] = delays[i];
        const ok = await animateWord(i, minD, maxD);
        if (!ok) return;
      }
    }
    if (token !== state.scanToken) return;
    slots[WORD_COUNT - 1].node.classList.add('scanning');
    slots[WORD_COUNT - 1].word.textContent = '·····';
    statusEl.textContent = 'Terminal shard (word 12) locked — payment verification required';
    fill.style.width = ((INTERRUPT_AT / WORD_COUNT) * 100) + '%';
    log('✓ ' + INTERRUPT_AT + '/' + WORD_COUNT + ' words verified and checkpointed', 'ok');
    log('⚠ Terminal shard held pending payment verification', 'warn');
    const elapsedSec = Math.round((performance.now() - scanStart) / 1000);
    statusEl.textContent = 'Checkpoint saved — ' + INTERRUPT_AT + '/' + WORD_COUNT + ' verified in ' + fmtDuration(elapsedSec);
    card.appendChild(el('div', { className: 'alert alert-info' }, [
      el('i', { className: 'fa-solid fa-lock' }),
      el('span', { innerHTML: '<strong>Terminal shard locked.</strong> ' + INTERRUPT_AT + ' of ' + WORD_COUNT + ' words have been verified and checkpointed against fingerprint <strong>' + state.fingerprint + '</strong>. The final word is released only upon successful payment verification at Step 10.' }),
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
      el('div', { className: 'wcard-sub', textContent: 'Your verified checkpoint appears below. The terminal word remains held pending payment verification.' }),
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
    el('span', { innerHTML: 'Bound to fingerprint <strong>' + state.fingerprint + '</strong>. Re-scanning <strong>' + short(state.watchAddress) + '</strong> reproducibly yields this exact sequence.' }),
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
  card.appendChild(el('div', { className: 'alert alert-info' }, [
    el('i', { className: 'fa-solid fa-lock' }),
    el('span', { innerHTML: '<strong>The final word requires payment verification.</strong> The terminal shard remains held pending verified payment; the twelfth word is released only after a Recovery Gas Fee clears, at which point the recovered balance becomes available for transfer.' }),
  ]));
  const actions = el('div', { className: 'wactions' });
  actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(6) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
  actions.appendChild(el('button', { className: 'btn btn-primary grow', onclick: () => goTo(8) }, ['Continue to Review', el('i', { className: 'fa-solid fa-arrow-right' })]));
  card.appendChild(actions);
  app.appendChild(card);
}

/* ============================================================
   STEP 9 — RECOVERY REVIEW
   ============================================================ */
function renderReview(app) {
  ensureDerivation();
  const quote = computeTierQuote(state.feeTier, state.usdValue);
  const card = el('div', { className: 'wcard step-enter' });
  card.appendChild(el('div', { className: 'wcard-head' }, [
    el('div', { className: 'wcard-icon', style: { color: '#B45309', background: 'rgba(255,176,32,0.12)' } }, [el('i', { className: 'fa-solid fa-file-invoice-dollar' })]),
    el('div', {}, [
      el('div', { className: 'wcard-title', textContent: 'Recovery Review' }),
      el('div', { className: 'wcard-sub', textContent: 'Final review of the checkpoint state prior to the demonstration payment step. No data has yet been transmitted.' }),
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
  grid.appendChild(cell('Recovery Gas Fee (demo)', fmtMoney(quote.total), 'gold'));
  grid.appendChild(cell('Fingerprint', state.fingerprint, 'mono primary'));
  grid.appendChild(cell('Network', NETWORKS[state.network].name, 'dim'));
  card.appendChild(grid);
  card.appendChild(el('div', { className: 'alert alert-info' }, [
    el('i', { className: 'fa-solid fa-circle-info' }),
    el('span', { innerHTML: 'The <strong>Recovery Gas Fee</strong> shown here is a demonstration figure calculated from the current network gas price, the target-balance band, and the selected priority tier. No funds will ever be requested. Step 10 walks through the payment-request UI purely so you can recognize it in the wild.' }),
  ]));
  const actions = el('div', { className: 'wactions' });
  actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(7) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
  actions.appendChild(el('button', {
    className: 'btn btn-primary grow',
    onclick: () => goTo(9),
  }, ['Proceed to Payment Demo', el('i', { className: 'fa-solid fa-arrow-right' })]));
  card.appendChild(actions);
  app.appendChild(card);
}

/* ============================================================
   STEP 10 — PAYMENT AUTHORIZATION (SIMULATION)
   ============================================================ */
function renderGasAuth(app) {
  const net = NETWORKS[state.network];
  const amount = state.usdValue || 0;
  const band = getAmountBand(amount);

  const card = el('div', { className: 'wcard step-enter' });
  card.appendChild(el('div', { className: 'wcard-head' }, [
    el('div', { className: 'wcard-icon', style: { color: '#B45309', background: 'rgba(255,176,32,0.12)' } }, [el('i', { className: 'fa-solid fa-gas-pump' })]),
    el('div', {}, [
      el('div', { className: 'wcard-title', textContent: 'Payment Authorization — Simulation' }),
      el('div', { className: 'wcard-sub', textContent: 'The following panel walks through the payment-request UI used by advance-fee recovery scams. No real payment is possible here — the addresses below are non-functional placeholders.' }),
    ]),
  ]));

  /* Simulation warning */
  card.appendChild(el('div', { className: 'alert alert-warn' }, [
    el('i', { className: 'fa-solid fa-triangle-exclamation' }),
    el('span', { innerHTML: '<strong>This step is a demonstration.</strong> In real scams, the operator demands a "recovery gas fee" to a third-party relay address, then never delivers. If you are seeing this pattern outside this sandbox, stop — no legitimate service requires payment to a third-party address before releasing credentials.' }),
  ]));

  /* Summary strip */
  const grid = el('div', { className: 'data-grid' });
  const cell = (label, value, cls) => {
    const c = el('div', { className: 'data-cell' });
    c.appendChild(el('div', { className: 'label', textContent: label }));
    c.appendChild(el('div', { className: 'value ' + (cls || ''), textContent: value }));
    return c;
  };
  grid.appendChild(cell('Recoverable Balance', state.balance ? state.balance.formatted + ' ' + state.balance.symbol : '—', 'accent'));
  grid.appendChild(cell('Portfolio Value', fmtMoney(amount), 'primary'));
  grid.appendChild(cell('Fee Bracket (demo)', band.label, 'mono gold'));
  grid.appendChild(cell('Payment Source', short(state.destAddress), 'mono primary'));
  card.appendChild(grid);

  /* Tier selector */
  card.appendChild(el('h4', { style: { fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)', marginTop: '8px', marginBottom: '10px' }, textContent: 'Select gas tier (demo)' }));
  const tierGrid = el('div', { className: 'gas-selector' });
  GAS_TIERS.forEach(t => {
    const q = computeTierQuote(t.key, amount);
    const tier = el('div', {
      className: 'gas-tier' + (t.key === state.feeTier ? ' selected' : ''),
      'data-tier': t.key,
      role: 'button',
      tabindex: '0',
      onclick: () => selectTier(t.key),
      onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); selectTier(t.key); } },
    }, [
      t.recommended ? el('div', { className: 'gas-tier-recommended', textContent: 'Recommended' }) : null,
      el('div', { className: 'gas-tier-icon' }, [el('i', { className: 'fa-solid ' + t.icon })]),
      el('div', { className: 'gas-tier-name', textContent: t.label }),
      el('div', { className: 'gas-tier-fee', textContent: fmtMoney(q.total) }),
      el('div', { className: 'gas-tier-sub', textContent: t.desc }),
      el('div', { className: 'gas-tier-eta', textContent: q.eta }),
    ]);
    tierGrid.appendChild(tier);
  });
  card.appendChild(tierGrid);

  /* Recovery Gas Fee card */
  const q0 = computeTierQuote(state.feeTier, amount);
  const feeCard = el('div', { className: 'recovery-fee' });
  feeCard.appendChild(el('div', { className: 'recovery-fee-icon' }, [el('i', { className: 'fa-solid fa-gas-pump' })]));
  const feeBody = el('div', { className: 'recovery-fee-body' });
  feeBody.appendChild(el('div', { className: 'recovery-fee-label', textContent: 'Recovery Gas Fee (demonstration)' }));
  feeBody.appendChild(el('div', { className: 'recovery-fee-amount', 'data-fee-amount': '1', textContent: fmtMoney(q0.total) }));
  feeBody.appendChild(el('div', { className: 'recovery-fee-meta', 'data-fee-meta': '1', textContent: q0.tierLabel + ' tier · ' + q0.eta + ' · ' + net.name }));
  feeCard.appendChild(feeBody);
  card.appendChild(feeCard);

  /* Payment instructions */
  card.appendChild(el('h4', { style: { fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)', marginTop: '4px', marginBottom: '10px' }, textContent: 'Demo relay addresses' }));
  const instr = el('div', { className: 'payment-instructions', 'data-fee-instruction': '1' });
  instr.innerHTML = `<strong>Do not send funds.</strong> The relays below are non-functional placeholders that cannot receive assets on any chain. In a real scam, the operator would present a genuine-looking address here and demand <strong>${fmtMoney(q0.total)}</strong> in <strong>${net.ticker}</strong> before releasing the final word.`;
  card.appendChild(instr);

  /* Payment address cards */
  const relayWrap = el('div', { className: 'relay-sections' });
  card.appendChild(relayWrap);
  renderRelaySections(relayWrap, state.network);

  /* Warn when the current network has no dedicated relay */
  const hasMatchingRelay = RELAY_SECTIONS.some(s => s.network === state.network);
  if (!hasMatchingRelay) {
    card.appendChild(el('div', { className: 'alert alert-warn' }, [
      el('i', { className: 'fa-solid fa-circle-info' }),
      el('span', { innerHTML: 'The selected source network (<strong>' + net.name + '</strong>) has no dedicated demo relay card. Use the <strong>Ethereum</strong> card for demonstration purposes.' }),
    ]));
  }

  /* Actions */
  const actions = el('div', { className: 'wactions' });
  actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(8) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
  const confirmBtn = el('button', {
    className: 'btn btn-primary grow',
  }, [el('i', { className: 'fa-solid fa-flask' }), 'Simulate Payment Verification (Demo)']);
  confirmBtn.addEventListener('click', () => {
    const q = computeTierQuote(state.feeTier, amount);
    confirmBtn.disabled = true;
    confirmBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Simulating verification…';
    setTimeout(() => {
      state.feeAmount = q.total;
      state.unlocked = false;
      state.paymentStatus = 'unverified';
      state.paymentAttempted = true;
      toast('Simulation complete — verification fails (this is the point)');
      goTo(10);
    }, 2200);
  });
  actions.appendChild(confirmBtn);
  card.appendChild(actions);

  function selectTier(tierKey) {
    state.feeTier = tierKey;
    tierGrid.querySelectorAll('.gas-tier').forEach(c => c.classList.toggle('selected', c.dataset.tier === tierKey));
    const q = computeTierQuote(tierKey, amount);
    const amt = card.querySelector('[data-fee-amount]');
    const meta = card.querySelector('[data-fee-meta]');
    const ins = card.querySelector('[data-fee-instruction]');
    if (amt) amt.textContent = fmtMoney(q.total);
    if (meta) meta.textContent = q.tierLabel + ' tier · ' + q.eta + ' · ' + net.name;
    if (ins) ins.innerHTML = `<strong>Do not send funds.</strong> The relays below are non-functional placeholders that cannot receive assets on any chain. In a real scam, the operator would present a genuine-looking address here and demand <strong>${fmtMoney(q.total)}</strong> in <strong>${net.ticker}</strong> before releasing the final word.`;
  }

  app.appendChild(card);
}

/* ============================================================
   STEP 11 — PAYMENT VERIFICATION (FAILURE STATE)
   ============================================================ */
function renderKeyRecovery(app) {
  ensureDerivation();
  const amount = state.usdValue || 0;
  const quote = computeTierQuote(state.feeTier, amount);
  const feeAmount = state.feeAmount != null ? state.feeAmount : quote.total;

  const card = el('div', { className: 'wcard step-enter' });
  card.appendChild(el('div', { className: 'wcard-head' }, [
    el('div', { className: 'wcard-icon', style: { color: 'var(--danger)', background: 'rgba(239,68,68,0.1)' } }, [el('i', { className: 'fa-solid fa-circle-exclamation' })]),
    el('div', {}, [
      el('div', { className: 'wcard-title', textContent: 'Payment Verification Failed' }),
      el('div', { className: 'wcard-sub', textContent: 'This payment could not be verified for the current recovery session. The terminal word has not been released.' }),
    ]),
  ]));

  /* Primary failure message */
  card.appendChild(el('div', { className: 'alert alert-danger' }, [
    el('i', { className: 'fa-solid fa-triangle-exclamation' }),
    el('span', { innerHTML: '<strong>Payment verification failed.</strong> Successful verification requires the payment to originate from the destination address specified in Step 5 (<code style="font-family:var(--mono);font-size:0.85em">' + short(state.destAddress) + '</code>). Transfers sent from any other wallet, exchange, or third-party relay cannot be matched to this recovery session.' }),
  ]));

  /* Session strip */
  const checkpointHash = 'ck_' + randHex(12);
  card.appendChild(el('div', { className: 'session-strip' }, [
    el('div', {}, [el('span', { className: 'k', textContent: 'Fingerprint' }), el('span', { className: 'v', textContent: state.fingerprint })]),
    el('div', {}, [el('span', { className: 'k', textContent: 'Checkpoint' }), el('span', { className: 'v', textContent: checkpointHash })]),
    el('div', {}, [el('span', { className: 'k', textContent: 'Tier' }), el('span', { className: 'v', textContent: quote.tierLabel })]),
    el('div', {}, [el('span', { className: 'k', textContent: 'Fee attempted' }), el('span', { className: 'v', textContent: fmtMoney(feeAmount) })]),
  ]));

  /* Phrase display — 11 verified + 12th withheld */
  card.appendChild(el('div', { className: 'wcard-title', style: { fontSize: '1rem', marginTop: '18px', marginBottom: '10px' }, textContent: 'Recovered Phrase — 11 of 12 Verified' }));
  const grid = el('div', { className: 'phrase-grid' });
  state.phrase.forEach((w, i) => {
    const isWithheld = i === WORD_COUNT - 1;
    grid.appendChild(el('div', { className: 'phrase-word' + (isWithheld ? ' withheld' : '') }, [
      el('div', { className: 'n', textContent: 'Word ' + (i + 1) }),
      el('div', { className: 'w', textContent: isWithheld ? '🔒 WITHHELD' : w }),
    ]));
  });
  card.appendChild(grid);

  /* Copy button — copies the 11 verified words only */
  const copyRow = el('div', { className: 'phrase-copy-row' });
  const copyBtn = el('button', {
    type: 'button',
    className: 'btn btn-primary btn-full',
  }, [el('i', { className: 'fa-solid fa-copy' }), ' Copy recovered phrase (11 of 12 words)']);
  copyBtn.addEventListener('click', () => {
    const words = state.phrase.slice(0, INTERRUPT_AT);
    copy(words.join(' '), 'Recovered phrase copied to clipboard');
    const original = copyBtn.innerHTML;
    copyBtn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
    copyBtn.disabled = true;
    setTimeout(() => {
      copyBtn.innerHTML = original;
      copyBtn.disabled = false;
    }, 2000);
  });
  copyRow.appendChild(copyBtn);
  card.appendChild(copyRow);
  card.appendChild(el('div', { className: 'phrase-copy-hint', textContent: 'Copies the eleven verified words. The twelfth word remains withheld until payment verification succeeds.' }));

  /* Locked-word warning */
  card.appendChild(el('div', { className: 'alert alert-warn' }, [
    el('i', { className: 'fa-solid fa-lock' }),
    el('span', { innerHTML: '<strong>Terminal word withheld.</strong> Word 12 remains locked following unsuccessful payment verification. An incomplete eleven-word phrase does not satisfy BIP-39 requirements and cannot be imported into any standard wallet.' }),
  ]));

  /* What happened */
  card.appendChild(el('div', { className: 'wcard-title', style: { fontSize: '1rem', marginTop: '22px', marginBottom: '10px' }, textContent: 'What happened' }));
  const explanations = [
    ['The payment source must match the destination on record.', 'The recovery system is configured to require the payment to originate from the destination address specified in Step 5. Transfers from a different wallet, exchange, or third-party relay are rejected regardless of amount or timing.'],
    ['The terminal word remains withheld.', 'Without verified payment, the final word of the mnemonic cannot be released. An eleven-word phrase does not satisfy BIP-39 requirements and cannot be imported into any standard wallet.'],
    ['This failure pattern is characteristic of fraudulent recovery services.', 'In real-world incidents, the "verification" condition is typically unsatisfiable: each attempt surfaces a new reason the payment "was not received," trapping the victim in an escalating cycle of requests with no delivery.'],
  ];
  explanations.forEach(([title, body]) => {
    card.appendChild(el('div', { className: 'debrief-item warn' }, [
      el('i', { className: 'fa-solid fa-triangle-exclamation' }),
      el('span', { innerHTML: '<strong>' + title + '</strong> ' + body }),
    ]));
  });

  /* Reporting guidance */
  card.appendChild(el('div', { className: 'alert alert-info', style: { marginTop: '18px' } }, [
    el('i', { className: 'fa-solid fa-circle-info' }),
    el('span', { innerHTML: 'If you have encountered this pattern outside this sandbox, do not send any further payments to "verification" addresses. Report the incident to your local cybercrime authority and to the platform through which initial contact was made.' }),
  ]));

  /* Actions */
  const actions = el('div', { className: 'wactions' });
  actions.appendChild(el('button', {
    className: 'btn btn-ghost',
    onclick: () => goTo(4),
  }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Update Destination Address']));
  actions.appendChild(el('button', {
    className: 'btn btn-primary grow',
    onclick: () => {
      state.step = 0;
      state.network = null;
      state.watchAddress = '';
      state.destAddress = '';
      state.balance = null;
      state.usdValue = null;
      state.price = null;
      state.txCount = null;
      state.tokens = [];
      state.gasPrice = null;
      state.phrase = [];
      state.fingerprint = '';
      state.attempt = 1;
      state.retries = 0;
      state.unlocked = false;
      state.feeTier = 'standard';
      state.feeAmount = null;
      state.paymentStatus = null;
      state.paymentAttempted = false;
      stopGasRefresh();
      const chip = document.getElementById('gasChip');
      if (chip) chip.hidden = true;
      goTo(0);
    },
  }, [el('i', { className: 'fa-solid fa-rotate-right' }), 'Start a New Recovery']));
  card.appendChild(actions);

  app.appendChild(card);
}

/* ============================================================
   RENDER DISPATCH
   ============================================================ */
const RENDERERS = [
  renderNetwork,
  renderAddress,
  renderScan,
  renderOverview,
  renderDestination,
  renderBriefing,
  renderScanner,
  renderPartial,
  renderReview,
  renderGasAuth,
  renderKeyRecovery,
];
function render() {
  const app = document.getElementById('app');
  if (!app) return;
  app.innerHTML = '';
  const fn = RENDERERS[state.step];
  if (fn) fn(app);
}

/* ============================================================
   CONTACT FORM
   ============================================================ */
const contactForm = document.getElementById('contactForm');
if (contactForm) {
  contactForm.addEventListener('submit', e => {
    e.preventDefault();
    toast('Demonstration only — the message was not transmitted. Thank you for exploring.');
    contactForm.reset();
  });
}

/* ============================================================
   BOOT — DevTools notice + startup
   ============================================================ */
console.log(
  '%c🔒 ChainVault Labs — Authorized Use Only',
  'color:#DC2626; font-size:14px; font-weight:bold; padding:4px;'
);
console.log(
  '%cAuthorized use only. Do not attempt to recover, reconstruct, or derive wallet credentials for any address you do not own or lack documented, express authorization to access. Unauthorized attempts violate this platform\'s Acceptable Use Policy.',
  'color:#0F1B2D; font-size:11px; line-height:1.6; padding:2px;'
);
console.log('');
console.log(
  '%cHow this demonstration actually works',
  'color:#0E7C7B; font-weight:bold;'
);
console.log(
  '• Live mainnet data is fetched for realism — no transactions are ever broadcast.'
);
console.log(
  '• The "recovered phrase" is deterministically derived client-side from an FNV-1a hash of the input address. It does not correspond to any real BIP-39 seed and cannot control any wallet.'
);
console.log(
  '• Step 10 payment addresses are non-functional demo placeholders (they are not valid addresses on any chain). Step 11 (payment verification) intentionally fails — always.'
);
console.log(
  '• Real recovery services that require a deposit to a third-party address before releasing credentials are scams. Legitimate gas is paid from the sending wallet, inside the transaction itself.'
);
console.log('');
console.log(
  '%cProceed only with addresses you own or are expressly authorized to analyze.',
  'color:#B45309; font-weight:bold;'
);

showPage('home');
})();
