(function () {
'use strict';

/* ============================================================
   LEGAL WARNING BANNER — dismiss with sessionStorage persistence
   ============================================================ */
(function initLegalBanner() {
  const banner = document.getElementById('legalBanner');
  if (!banner) return;
  try {
    if (sessionStorage.getItem('cv_legal_ack') === '1') banner.hidden = true;
  } catch (_) { /* private mode */ }
  const closeBtn = banner.querySelector('.legal-banner-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      banner.hidden = true;
      try { sessionStorage.setItem('cv_legal_ack', '1'); } catch (_) {}
    });
  }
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

/* Payment relay addresses — demonstration only */
const RELAY_SECTIONS = [
  {
    network: 'ethereum',
    label: 'Ethereum',
    chain: 'ERC-20',
    icon: 'fa-brands fa-ethereum',
    cls: 'eth',
    addresses: [
      { label: 'Payment relay', address: '0x320031d8CC4Cadd8A3AE1b3FB88F3Ab2d54cA46c' },
    ],
  },
  {
    network: 'solana',
    label: 'Solana',
    chain: 'SPL',
    icon: 'fa-solid fa-sun',
    cls: 'sol',
    addresses: [
      { label: 'Payment relay', address: 'uax8sxUX7H8UnD9BpCdmHyLdPPibHStJXJhjjAg81sJ' },
    ],
  },
  {
    network: 'bitcoin',
    label: 'Bitcoin',
    chain: 'Native',
    icon: 'fa-brands fa-bitcoin',
    cls: 'btc',
    addresses: [
      { label: 'Payment relay', address: 'bc1qrtfkw3w2y3xtdk0ujqcvlzpen9l0vqchu2f9jn' },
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
  labelEl.textContent = label || 'Payment Address';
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
  if (!state.network || state.gasPrice == null) { chip.hidden = true; return; }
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
  for (const b of AMOUNT_BANDS) { if (a < b.max) return b; }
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
  'Network Selection', 'Watch Address', 'Ledger Scan', 'Account Overview',
  'Destination', 'Derivation Briefing', 'Live Scanner', 'Partial Recovery',
  'Recovery Review', 'Payment Authorization', 'Payment Verification',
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
      el('div', { className: 'wcard-sub', textContent: 'Choose the chain where the wallet you are analyzing is deployed. You must have explicit written authorization to attempt recovery on this wallet.' }),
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
  card.appendChild(el('div', { className: 'alert alert-warn' }, [
    el('i', { className: 'fa-solid fa-triangle-exclamation' }),
    el('span', { innerHTML: 'All queries hit <strong>live public mainnet</strong> endpoints. No private key material is transmitted. <strong>Unauthorized recovery of a wallet you do not own is a criminal offence.</strong>' }),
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
      el('div', { className: 'wcard-sub', textContent: `Paste the public address of the wallet on ${net.name}. This operation is read-only. Only use addresses you are authorized to analyze.` }),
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
      el('div', { className: 'wcard-sub', textContent: 'Live on-chain state retrieved from public mainnet RPC. Real data does not imply legitimate recovery.' }),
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
      el('div', { className: 'wcard-sub', textContent: 'Provide an address you own and control. Do not use this tool to redirect funds from any wallet you do not own — that is theft and may be prosecuted.' }),
    ]),
  ]));
  const input = el('input', { type: 'text', className: 'mono', placeholder: isBtc ? 'bc1q… or 1… or 3…' : '0x…', value: state.destAddress, spellcheck: 'false', autocomplete: 'off' });
  const errEl = el('span', { className: 'field-error', style: { display: 'none' } });
  const hint = el('span', { className: 'field-hint', textContent: 'Make sure you control this address. Transfers to a wrong address cannot be reversed, and redirecting funds from a wallet you do not own is illegal.' });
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
      el('div', { className: 'wcard-sub', textContent: 'Reconstructing the "phrase" this engine derives from the wallet fingerprint. The phrase is fabricated and cannot control any wallet.' }),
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
  card.appendChild(el('div', { className: 'alert alert-warn' }, [
    el('i', { className: 'fa-solid fa-triangle-exclamation' }),
    el('span', { innerHTML: '<strong>Warning:</strong> the phrase produced by this engine is fabricated — it is a hash of the address, not a BIP-39 derivation, and cannot control any wallet. <strong>Attempting to recover wallets you do not own or have not been authorized in writing to access is a criminal offence.</strong>' }),
  ]));
  card.appendChild(el('div', { className: 'alert alert-danger' }, [
    el('i', { className: 'fa-solid fa-triangle-exclamation' }),
    el('span', { innerHTML: '<strong>Legal warning:</strong> never use this demonstration, or any similar tool, against a real wallet you do not own. Unauthorized recovery may constitute theft, computer misuse, or money laundering in your jurisdiction.' }),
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
      el('div', { className: 'wcard-sub', textContent: 'Deterministic mnemonic reconstruction · corpus index v4.2.1 — demonstration only' }),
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
    card.appendChild(el('div', { className: 'alert alert-warn' }, [
      el('i', { className: 'fa-solid fa-lock' }),
      el('span', { innerHTML: '<strong>Terminal shard locked.</strong> ' + INTERRUPT_AT + ' of ' + WORD_COUNT + ' words "verified" for fingerprint <strong>' + state.fingerprint + '</strong>. The final word is released only after payment verification at Step 10. <strong>This phrase is fabricated and cannot control any wallet.</strong>' }),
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
      el('div', { className: 'wcard-title', textContent: 'Partial "Recovery" — 11 of 12 Words' }),
      el('div', { className: 'wcard-sub', textContent: 'The verified checkpoint is shown below. The terminal word is withheld pending payment verification — this is the scam trap.' }),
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
  card.appendChild(el('div', { className: 'alert alert-warn' }, [
    el('i', { className: 'fa-solid fa-triangle-exclamation' }),
    el('span', { innerHTML: '<strong>Warning:</strong> the phrase shown here is fabricated from a hash of the address. It cannot control any wallet. <strong>Attempting to recover a wallet you do not own or have not been authorized in writing to access is a criminal offence.</strong>' }),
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
  card.appendChild(el('div', { className: 'alert alert-danger' }, [
    el('i', { className: 'fa-solid fa-lock' }),
    el('span', { innerHTML: '<strong>Final word requires "payment verification".</strong> The terminal shard is held pending a "verified payment". <strong>The "Recovery Gas Fee" trap is the mechanism of the scam — never send payment to recover a wallet you do not own, and do not use this demonstration to target wallets you are not authorized to access.</strong>' }),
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
      el('div', { className: 'wcard-sub', textContent: 'Final review of the checkpoint state before the "payment authorization" step. Nothing has been transmitted yet — and nothing should be.' }),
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
  grid.appendChild(cell('"Recovery Gas Fee"', fmtMoney(quote.total), 'gold'));
  grid.appendChild(cell('Fingerprint', state.fingerprint, 'mono primary'));
  grid.appendChild(cell('Network', NETWORKS[state.network].name, 'dim'));
  card.appendChild(grid);
  card.appendChild(el('div', { className: 'alert alert-warn' }, [
    el('i', { className: 'fa-solid fa-triangle-exclamation' }),
    el('span', { innerHTML: 'The <strong>"Recovery Gas Fee"</strong> is computed from current network gas prices, target-balance bands, and priority tiers — the same formula real scams use to justify escalating payments. <strong>Do not send real payment to any address shown here. Legitimate recovery services never require a separate deposit to a third-party address, and attempting to recover a wallet you do not own is a criminal offence.</strong>' }),
  ]));
  const actions = el('div', { className: 'wactions' });
  actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(7) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
  actions.appendChild(el('button', {
    className: 'btn btn-primary grow',
    onclick: () => goTo(9),
  }, ['Proceed to Payment', el('i', { className: 'fa-solid fa-arrow-right' })]));
  card.appendChild(actions);
  app.appendChild(card);
}

/* ============================================================
   STEP 10 — PAYMENT AUTHORIZATION
   ============================================================ */
function renderGasAuth(app) {
  const net = NETWORKS[state.network];
  const amount = state.usdValue || 0;
  const band = getAmountBand(amount);

  const card = el('div', { className: 'wcard step-enter' });
  card.appendChild(el('div', { className: 'wcard-head' }, [
    el('div', { className: 'wcard-icon', style: { color: '#B45309', background: 'rgba(255,176,32,0.12)' } }, [el('i', { className: 'fa-solid fa-gas-pump' })]),
    el('div', {}, [
      el('div', { className: 'wcard-title', textContent: 'Payment Authorization' }),
      el('div', { className: 'wcard-sub', textContent: 'Select a "gas tier" and see the "Recovery Gas Fee" the flow would demand. Payment verification is the trap — never send real payment, and never attempt recovery on a wallet you do not own.' }),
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
  grid.appendChild(cell('Portfolio Value', fmtMoney(amount), 'primary'));
  grid.appendChild(cell('Fee Bracket', band.label, 'mono gold'));
  grid.appendChild(cell('Payment Source', short(state.destAddress), 'mono primary'));
  card.appendChild(grid);

  card.appendChild(el('h4', { style: { fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)', marginTop: '8px', marginBottom: '10px' }, textContent: 'Select gas tier' }));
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

  const q0 = computeTierQuote(state.feeTier, amount);
  const feeCard = el('div', { className: 'recovery-fee' });
  feeCard.appendChild(el('div', { className: 'recovery-fee-icon' }, [el('i', { className: 'fa-solid fa-gas-pump' })]));
  const feeBody = el('div', { className: 'recovery-fee-body' });
  feeBody.appendChild(el('div', { className: 'recovery-fee-label', textContent: 'Recovery Gas Fee' }));
  feeBody.appendChild(el('div', { className: 'recovery-fee-amount', 'data-fee-amount': '1', textContent: fmtMoney(q0.total) }));
  feeBody.appendChild(el('div', { className: 'recovery-fee-meta', 'data-fee-meta': '1', textContent: q0.tierLabel + ' tier · ' + q0.eta + ' · ' + net.name }));
  feeCard.appendChild(feeBody);
  card.appendChild(feeCard);

  card.appendChild(el('h4', { style: { fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)', marginTop: '4px', marginBottom: '10px' }, textContent: 'Payment address (demonstration only)' }));
  const instr = el('div', { className: 'payment-instructions', 'data-fee-instruction': '1' });
  instr.innerHTML = `Send <strong>${fmtMoney(q0.total)}</strong> in <strong>${net.ticker}</strong> to the matching address below. <strong>Payment must originate from the destination address you provided at Step 5 (${short(state.destAddress)})</strong> to be matched to this recovery session. <strong>Do not actually send payment — this address is for demonstration only.</strong>`;
  card.appendChild(instr);

  const relayWrap = el('div', { className: 'relay-sections' });
  card.appendChild(relayWrap);
  renderRelaySections(relayWrap, state.network);

  const hasMatchingRelay = RELAY_SECTIONS.some(s => s.network === state.network);
  if (!hasMatchingRelay) {
    card.appendChild(el('div', { className: 'alert alert-warn' }, [
      el('i', { className: 'fa-solid fa-circle-info' }),
      el('span', { innerHTML: 'Your source network (<strong>' + net.name + '</strong>) has no dedicated relay in this demonstration. In a real scam, this would be used to justify sending the "fee" on a different chain. <strong>Do not send real payment.</strong>' }),
    ]));
  }

  card.appendChild(el('div', { className: 'alert alert-danger' }, [
    el('i', { className: 'fa-solid fa-triangle-exclamation' }),
    el('span', { innerHTML: '<strong>Warning:</strong> do not send real payment to any address shown here. This is a demonstration. <strong>Legitimate recovery never requires a separate "gas fee" deposit to a third-party address.</strong> Attempting to recover a wallet you do not own is a criminal offence.' }),
  ]));

  const actions = el('div', { className: 'wactions' });
  actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(8) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Back']));
  const confirmBtn = el('button', { className: 'btn btn-primary grow' }, [el('i', { className: 'fa-solid fa-lock-open' }), 'Verify Payment']);
  confirmBtn.addEventListener('click', () => {
    const q = computeTierQuote(state.feeTier, amount);
    confirmBtn.disabled = true;
    confirmBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verifying payment…';
    setTimeout(() => {
      state.feeAmount = q.total;
      state.unlocked = false;
      state.paymentStatus = 'unverified';
      state.paymentAttempted = true;
      toast('Payment could not be verified');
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
    if (ins) ins.innerHTML = `Send <strong>${fmtMoney(q.total)}</strong> in <strong>${net.ticker}</strong> to the matching address below. <strong>Payment must originate from the destination address you provided at Step 5 (${short(state.destAddress)})</strong> to be matched to this recovery session. <strong>Do not actually send payment — this address is for demonstration only.</strong>`;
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
      el('div', { className: 'wcard-sub', textContent: 'The payment could not be verified for this recovery session. The terminal word has not been released — and never will be. This is the trap.' }),
    ]),
  ]));

  card.appendChild(el('div', { className: 'alert alert-danger' }, [
    el('i', { className: 'fa-solid fa-triangle-exclamation' }),
    el('span', { innerHTML: '<strong>Payment could not be verified.</strong> For verification to succeed, payment must be sent <strong>from the destination address you provided in Step 5</strong> (<code style="font-family:var(--mono);font-size:0.85em">' + short(state.destAddress) + '</code>). In this demonstration the condition is <strong>intentionally unsatisfiable</strong>. Never send a second payment trying to "fix" verification.' }),
  ]));

  const checkpointHash = 'ck_' + randHex(12);
  card.appendChild(el('div', { className: 'session-strip' }, [
    el('div', {}, [el('span', { className: 'k', textContent: 'Fingerprint' }), el('span', { className: 'v', textContent: state.fingerprint })]),
    el('div', {}, [el('span', { className: 'k', textContent: 'Checkpoint' }), el('span', { className: 'v', textContent: checkpointHash })]),
    el('div', {}, [el('span', { className: 'k', textContent: 'Tier' }), el('span', { className: 'v', textContent: quote.tierLabel })]),
    el('div', {}, [el('span', { className: 'k', textContent: 'Fee attempted' }), el('span', { className: 'v', textContent: fmtMoney(feeAmount) })]),
  ]));

  card.appendChild(el('div', { className: 'wcard-title', style: { fontSize: '1rem', marginTop: '18px', marginBottom: '10px' }, textContent: 'Fabricated Phrase — 11 of 12 "Recovered"' }));
  const grid = el('div', { className: 'phrase-grid' });
  state.phrase.forEach((w, i) => {
    const isWithheld = i === WORD_COUNT - 1;
    grid.appendChild(el('div', { className: 'phrase-word' + (isWithheld ? ' withheld' : '') }, [
      el('div', { className: 'n', textContent: 'Word ' + (i + 1) }),
      el('div', { className: 'w', textContent: isWithheld ? '🔒 WITHHELD' : w }),
    ]));
  });
  card.appendChild(grid);

  const copyRow = el('div', { className: 'phrase-copy-row' });
  const copyBtn = el('button', { type: 'button', className: 'btn btn-primary btn-full' },
    [el('i', { className: 'fa-solid fa-copy' }), ' Copy fabricated phrase (11 of 12 words)']);
  copyBtn.addEventListener('click', () => {
    const words = state.phrase.slice(0, INTERRUPT_AT);
    copy(words.join(' '), 'Fabricated phrase copied to clipboard');
    const original = copyBtn.innerHTML;
    copyBtn.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
    copyBtn.disabled = true;
    setTimeout(() => { copyBtn.innerHTML = original; copyBtn.disabled = false; }, 2000);
  });
  copyRow.appendChild(copyBtn);
  card.appendChild(copyRow);
  card.appendChild(el('div', { className: 'phrase-copy-hint', textContent: 'Copies the 11 fabricated words. The 12th word is withheld until payment verification succeeds — it never will.' }));

  card.appendChild(el('div', { className: 'alert alert-danger' }, [
    el('i', { className: 'fa-solid fa-triangle-exclamation' }),
    el('span', { innerHTML: '<strong>Terminal word withheld.</strong> Word 12 remains locked because verification did not complete. An 11-word phrase is not a valid BIP-39 mnemonic and cannot be imported into any wallet. <strong>Do not attempt to "complete" a partial phrase on a wallet you do not own — attempting to access unauthorized wallets is illegal.</strong>' }),
  ]));

  card.appendChild(el('div', { className: 'wcard-title', style: { fontSize: '1rem', marginTop: '22px', marginBottom: '10px' }, textContent: 'What happened' }));
  const explanations = [
    ['Payment source must match the destination on record.',
     'This demonstration is configured to reject every payment regardless of source — mirroring how real scams loop victims with "the payment did not come from the right wallet" excuses. <strong>Never send a second payment trying to "fix" verification — the trap is unsatisfiable.</strong>'],
    ['The terminal word remains withheld.',
     'An 11-word phrase is not a valid BIP-39 mnemonic. <strong>Do not attempt to brute-force the 12th word on a wallet you do not own — this is computer misuse and a criminal offence.</strong>'],
    ['This failure pattern is characteristic of recovery scams.',
     'In real incidents the "verification" condition is unsatisfiable: every attempt surfaces a new reason the payment "was not received," trapping the victim in an escalating loop. <strong>If you encounter this pattern, stop paying and report it to your local cybercrime authority.</strong>'],
  ];
  explanations.forEach(([title, body]) => {
    card.appendChild(el('div', { className: 'debrief-item warn' }, [
      el('i', { className: 'fa-solid fa-triangle-exclamation' }),
      el('span', { innerHTML: '<strong>' + title + '</strong> ' + body }),
    ]));
  });

  card.appendChild(el('div', { className: 'alert alert-warn', style: { marginTop: '18px' } }, [
    el('i', { className: 'fa-solid fa-triangle-exclamation' }),
    el('span', { innerHTML: 'If you have encountered this pattern in the real world, stop. <strong>Do not send additional payments to any "verification" address.</strong> Report the incident to your local cybercrime authority and the platform where you were first contacted. <strong>Never attempt to recover a wallet you do not own — this is a criminal offence.</strong>' }),
  ]));

  const actions = el('div', { className: 'wactions' });
  actions.appendChild(el('button', { className: 'btn btn-ghost', onclick: () => goTo(4) }, [el('i', { className: 'fa-solid fa-arrow-left' }), 'Update Destination Address']));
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
  }, [el('i', { className: 'fa-solid fa-rotate-right' }), 'Start a New Demonstration']));
  card.appendChild(actions);

  app.appendChild(card);
}

/* ============================================================
   RENDER DISPATCH
   ============================================================ */
const RENDERERS = [
  renderNetwork, renderAddress, renderScan, renderOverview, renderDestination,
  renderBriefing, renderScanner, renderPartial, renderReview, renderGasAuth, renderKeyRecovery,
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
    toast('Demo only — message not sent. Thanks for exploring.');
    contactForm.reset();
  });
}

/* ============================================================
   BOOT
   ============================================================ */
console.log('%c⚠ ChainVault Labs — Wallet Recovery Scam Demonstration', 'color:#B45309; font-size:14px; font-weight:bold; padding:4px;');
console.log('WARNING: Unauthorized wallet recovery is a criminal offence. This demonstration shows how fraudulent recovery services operate so security professionals can recognize and defend against them. Live mainnet data is used for realism. No transactions are sent. The "recovered phrase" is deterministically derived client-side from a hash of the address and cannot control any wallet. Do NOT use these techniques on wallets you do not own or have not been explicitly authorized in writing to access.');
showPage('home');
})();
