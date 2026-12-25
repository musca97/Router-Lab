// =========================================================================
// 2. STATO APPLICAZIONE
// =========================================================================
const STORAGE_KEY = 'routerlab_state_v2';
// Colori degli indicatori (JS): versione leggibile su chiaro e su scuro
const DARK_COLORS = { '#0b8a5c': '#10d990', '#b7791f': '#ffca28', '#e8491d': '#ff5a26', '#0284c7': '#38bdf8', '#7c3aed': '#8b5cf6' };
function isDarkTheme() {
  return !!(typeof document !== 'undefined' && document.documentElement && document.documentElement.classList && document.documentElement.classList.contains('dark'));
}
function themed(color) { return isDarkTheme() && DARK_COLORS[color] ? DARK_COLORS[color] : color; }

const ARCHIVE_MAX = 500; // oltre questo numero l'app avvisa, non cancella in silenzio

const STORAGE_API_KEY = 'routerlab_gemini_api_key';

const state = {
  priority: 'balanced',
  allowError: false,
  largeCtx: false,
  multiAgentMode: 'auto',
  excludedSubs: new Set(),
  selectedModelId: null,
  evalSource: 'original',
  outputTab: 'optimized',
  optimizedText: '',
  optimizedFor: '',
  diffNotes: [],
  verifyChecklist: [],
  questions: [],
  answers: {},
  answered: [],
  promptStyle: { freedom: 'migliora', rules: 'auto', length: 'auto', format: 'auto', language: 'auto', include: ['domande'] },
  optimizedStyle: '',
  versions: [], // { text, label, notes, ai }
  versionIndex: 0,
  editingOutput: false,
  retryAction: null,
  mode: 'auto', // auto | app | immagine | video
  modeOptions: {},
  profiles: [], // impostazioni salvate dall'utente
  profileId: '',
  categoryOverride: null, // { category, prompt, by: 'user' | 'ai' }
  selectedFor: '',
  needsKey: false,
  showAllModels: false,
  costOpen: false,
  geminiDecision: null,
  apiLoading: false,
  apiError: '',
  customApiKey: '',
  apiProvider: 'gemini',
  apiKeys: {},
  apiModels: {},
  apiCustomUrl: '',
  platformFilter: 'all',
  reasoningOnly: false,
  sortKey: 'intelligence',
  sortDir: 'desc',
  chartMetric: 'output',
  fcIndex: 0,
  fcOrder: MODELS.map((_, i) => i),
  quizScore: 0,
  quizStreak: 0,
  quizAnswered: false,
  quizCurrent: null,
  archive: [],
  calibration: {},
  priceInfoOpen: false,
  clearArchiveArmed: false
};

// =========================================================================
// 3. HELPERS
// =========================================================================
function escHtml(str) {
  return String(str === 0 ? '0' : (str || ''))
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtUSD(val, dec = 2) {
  if (val === null || val === undefined || typeof val === 'string' || !Number.isFinite(Number(val))) return 'N/D';
  const n = Number(val);
  // Importi piccoli: più decimali, mai "$0,000"
  let d = dec;
  if (dec === 2 && n > 0) d = n < 0.001 ? 5 : (n < 0.08 ? 3 : 2);
  return '$' + n.toFixed(d).replace('.', ',');
}

function estimateTokens(text) {
  const t = (text || '').trim();
  if (!t) return 0;
  return Math.max(1, Math.round(t.length / 3.8));
}

// Un avviso lungo resta di più: il tempo di leggerlo
function toastDuration(msg) {
  return Math.min(8000, Math.max(2400, String(msg || '').length * 65));
}

function showToast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('opacity-0', 'translate-y-2', 'pointer-events-none');
  clearTimeout(el._timer);
  el._timer = setTimeout(() => {
    el.classList.add('opacity-0', 'translate-y-2', 'pointer-events-none');
  }, toastDuration(msg));
}

function copyTextFallback(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (err) {
    return false;
  }
}

// Salva lo stato. Restituisce true se la scrittura è riuscita (quota piena o storage bloccato → false).
function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      schemaVersion: 3,
      excludedSubs: Array.from(state.excludedSubs),
      promptStyle: state.promptStyle,
      profiles: state.profiles,
      archive: state.archive,
      calibration: state.calibration,
      quizScore: state.quizScore,
      quizStreak: state.quizStreak
    }));
    return true;
  } catch (err) {
    return false;
  }
}

// Accetta solo voci d'archivio ben formate (un localStorage manomesso non deve rompere l'app)
function sanitizeArchiveEntry(a) {
  if (!a || typeof a !== 'object') return null;
  const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
  const raw = str(a.raw, 20000);
  if (!raw) return null;
  const list = v => (Array.isArray(v) ? v : []).filter(x => typeof x === 'string').map(x => x.slice(0, 400)).slice(0, 40);
  return {
    id: str(String(a.id == null ? '' : a.id), 40) || String(Date.now() + Math.random()),
    raw,
    fav: a.fav === true,
    name: str(a.name, 60),
    optimized: str(a.optimized, 20000),
    model: str(a.model, 120),
    date: str(a.date, 40),
    category: str(a.category, 60),
    diffNotes: list(a.diffNotes),
    verifyChecklist: list(a.verifyChecklist),
    questions: list(a.questions).slice(0, 5),
    categoryBy: ['user', 'ai'].includes(a.categoryBy) ? a.categoryBy : '',
    mode: sanitizeMode(a.mode),
    modeOptions: sanitizeModeOptions(a.mode, a.modeOptions),
    geminiDecision: sanitizeDecision(a.geminiDecision)
  };
}

// Decisione dell'AI salvata: valida solo se i modelli esistono ancora nel catalogo
function sanitizeDecision(d) {
  if (!d || typeof d !== 'object') return null;
  const known = id => typeof id === 'string' && MODELS.some(m => m.id === id);
  if (!known(d.primaryModelId)) return null;
  const str = v => (typeof v === 'string' ? v.slice(0, 500) : '');
  return {
    primaryModelId: d.primaryModelId,
    rankedModelIds: (Array.isArray(d.rankedModelIds) ? d.rankedModelIds : []).filter(known).slice(0, 6),
    effort: ['low', 'medium', 'high', 'max'].includes(d.effort) ? d.effort : '',
    executionEnv: str(d.executionEnv),
    useMultiAgent: d.useMultiAgent === true,
    routingReason: str(d.routingReason),
    multiAgentReason: str(d.multiAgentReason)
  };
}

function sanitizeCalibration(c) {
  const out = {};
  if (!c || typeof c !== 'object') return out;
  Object.keys(c).forEach(group => {
    if (!Array.isArray(c[group])) return;
    out[group] = c[group].filter(e => e && typeof e === 'object' &&
      Number.isFinite(e.usd) && e.usd > 0 && Number.isFinite(e.pct) && e.pct > 0 &&
      typeof e.window === 'string').slice(0, 50).map(e => ({
      window: e.window.slice(0, 20), modelId: typeof e.modelId === 'string' ? e.modelId.slice(0, 60) : '',
      inTok: Number.isFinite(e.inTok) ? e.inTok : 0, outTok: Number.isFinite(e.outTok) ? e.outTok : 0,
      usd: e.usd, pct: e.pct, note: typeof e.note === 'string' ? e.note.slice(0, 80) : '',
      date: typeof e.date === 'string' ? e.date.slice(0, 10) : ''
    }));
  });
  return out;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (Array.isArray(d.excludedSubs)) state.excludedSubs = new Set(d.excludedSubs);
      if (Array.isArray(d.archive)) state.archive = d.archive.map(sanitizeArchiveEntry).filter(Boolean);
      state.promptStyle = sanitizeStyle(d.promptStyle);
      state.profiles = (Array.isArray(d.profiles) ? d.profiles : []).map(sanitizeProfile).filter(Boolean).slice(0, PROFILES_MAX);
      state.calibration = sanitizeCalibration(d.calibration);
      if (typeof d.quizScore === 'number') state.quizScore = d.quizScore;
      if (typeof d.quizStreak === 'number') state.quizStreak = d.quizStreak;
    }
    state.customApiKey = localStorage.getItem(STORAGE_API_KEY) || '';
  } catch (err) { /* ignore storage errors */ }
  if (typeof loadApiSettings === 'function') loadApiSettings();
}

function updateApiStatusUI() {
  const dot = document.getElementById('api-status-dot');
  const mini = document.getElementById('api-mode-mini');
  const txt = document.getElementById('api-mode-text');
  const lbl = document.getElementById('api-btn-label');
  const p = state.apiProvider || 'gemini';
  const name = (typeof providerLabel === 'function') ? providerLabel(p) : 'Google Gemini';
  const model = (typeof providerModel === 'function') ? providerModel(p) : '';
  const hasKey = !!((typeof providerKey === 'function') ? providerKey(p) : state.customApiKey).trim();
  const managed = p === 'gemini' && !hasKey && isManagedGemini();
  if (dot) dot.className = managed ? 'w-2 h-2 rounded-full bg-[#10d990]' : (hasKey ? 'w-2 h-2 rounded-full bg-[#ffca28]' : 'w-2 h-2 rounded-full bg-rose-400');
  if (lbl) lbl.textContent = 'API: ' + name;
  if (mini) {
    mini.textContent = managed ? 'API gestita' : (hasKey ? 'Chiave personale' : 'Senza chiave');
    mini.className = managed || hasKey ? 'font-mono text-[#0b8a5c]' : 'font-mono text-[#d9480f]';
  }
  if (txt) {
    txt.textContent = name + (model ? ' · ' + model : '') + ' — ' +
      (managed ? "integrazione gestita dall'ambiente Google" : (hasKey ? 'chiave personale (localStorage)' : 'chiave mancante'));
  }
}
