// =========================================================================
// 1. CATALOGO MODELLI (14 attivi, Claude Fable escluso, dic 2026)
// =========================================================================
// Prezzi abbonamento in USD/mese. Valori di riserva: all'avvio vengono sostituiti
// da data/plans.json (vedi applyPlans). Non sono "costi per prompt".
const SUB_PRICES_USD = {
  'Perplexity': 20.00,
  'ChatGPT / Codex': 8.00,
  'Claude': 20.00,
  'Gemini Plus': 4.99,
  'Muse.ai': 0.00
};

// Metadati dei piani (riserva; la fonte è data/plans.json)
let PLANS = {};
// Metadati del listino prezzi caricato (data/prices.json)
let PRICE_META = { loaded: false, updatedAt: null, checkedAt: null, source: null };

const MODELS = [
  {
    id: 'gpt-6.3-astra-max',
    name: 'GPT-6.3 Astra Max',
    vendor: 'OpenAI',
    platforms: [],
    platformGroups: [],
    reasoningOnly: true,
    intelligence: 61,
    briefcaseElo: 1710,
    input: 8.00, cache: 0.40, output: 40.00,
    costPerTask: 8.06,
    hallucinationPct: 64,
    speedTokS: 88, timePerTask: 11.2,
    context: '1M (rincaro >272K)', surchargeAt: 272000,
    textOnly: false,
    note: 'Vertice assoluto per matematica, scienza e problemi critici. Su AA-Omniscience ha 64% allucinazione a max (50% a medium): verifica sempre i fatti.'
  },
  {
    id: 'gemini-4-neon',
    name: 'Gemini 4 Neon',
    vendor: 'Google DeepMind',
    platforms: ['Gemini Plus', 'Perplexity'],
    platformGroups: ['Gemini Plus', 'Perplexity'],
    reasoningOnly: false,
    intelligence: 59,
    briefcaseElo: 1742,
    input: 3.00, cache: 0.15, output: 15.00,
    costPerTask: 7.52,
    hallucinationPct: 14,
    speedTokS: 142, timePerTask: 8.4,
    context: '1M flat', surchargeAt: null,
    textOnly: false,
    note: 'Miglior multimodale (immagini, video, audio) e tasso di allucinazione più basso del lotto (14%). Ideale per ricerca approfondita.'
  },
  {
    id: 'gemini-helium',
    name: 'Gemini Helium',
    vendor: 'Google DeepMind',
    platforms: ['Gemini Plus', 'Perplexity'],
    platformGroups: ['Gemini Plus', 'Perplexity'],
    reasoningOnly: false,
    intelligence: 55,
    briefcaseElo: 1753,
    input: 1.50, cache: 0.075, output: 7.50,
    costPerTask: 3.80,
    hallucinationPct: 18,
    speedTokS: 245, timePerTask: 5.2,
    context: '1M flat', surchargeAt: null,
    textOnly: false,
    note: 'Equilibrio eccellente tra velocità (245 tok/s), costo, Elo (1753) e affidabilità fattuale (18% allucinazioni).'
  },
  {
    id: 'gpt-6.2-sol',
    name: 'GPT-6.2 Sol',
    vendor: 'OpenAI',
    platforms: ['Perplexity'],
    platformGroups: ['Perplexity'],
    reasoningOnly: false,
    intelligence: 54,
    briefcaseElo: 1690,
    input: 2.00, cache: 0.10, output: 10.00,
    costPerTask: 1.14,
    hallucinationPct: 55,
    speedTokS: 120, timePerTask: 4.5,
    context: '1M (rincaro >272K)', surchargeAt: 272000,
    textOnly: false,
    note: 'Campione qualità/prezzo per task ($1,14/task) su coding e debug quotidiano. Fast mode raddoppia.'
  },
  {
    id: 'claude-opus-5.6',
    name: 'Claude Opus 5.6',
    vendor: 'Anthropic',
    platforms: ['Claude Chat', 'Claude Code'],
    platformGroups: ['Claude'],
    reasoningOnly: false,
    intelligence: 65,
    briefcaseElo: 1758,
    input: 4.00, cache: 0.20, output: 20.00,
    costPerTask: null,
    hallucinationPct: 31,
    speedTokS: null, timePerTask: null,
    context: '1M flat', surchargeAt: null,
    textOnly: false,
    note: 'Il più capace del catalogo su AA v5.1 (65). Per app e progetti complessi in Claude Code e per decisioni delicate. Consuma il piano più in fretta di Sonnet.'
  },
  {
    id: 'claude-sonnet-5.6',
    name: 'Claude Sonnet 5.6',
    vendor: 'Anthropic',
    platforms: ['Claude Chat', 'Claude Code'],
    platformGroups: ['Claude'],
    reasoningOnly: false,
    intelligence: 59,
    briefcaseElo: null,
    input: 2.00, cache: 0.10, output: 10.00,
    costPerTask: null,
    hallucinationPct: 35,
    speedTokS: null, timePerTask: null,
    context: '1M flat', surchargeAt: null,
    textOnly: false,
    note: 'Il cavallo da lavoro: codice, siti, automazioni, testi e documenti di media difficoltà, in chat o in Claude Code.'
  },
  {
    id: 'claude-sonnet-5.5',
    name: 'Claude Sonnet 5.5',
    vendor: 'Anthropic',
    platforms: ['Perplexity'],
    platformGroups: ['Perplexity'],
    reasoningOnly: false,
    intelligence: 52,
    briefcaseElo: 1804,
    input: 2.00, cache: 0.10, output: 10.00,
    costPerTask: 12.25,
    hallucinationPct: 26,
    speedTokS: 92, timePerTask: 38.0,
    context: '1M flat', surchargeAt: null,
    textOnly: false,
    note: 'Versione precedente di Sonnet, disponibile su Perplexity. Forte su contratti, PDF e scrittura (AA-Briefcase 1804).'
  },
  {
    id: 'claude-haiku-5.5',
    name: 'Claude Haiku 5.5',
    vendor: 'Anthropic',
    platforms: ['Claude Chat', 'Claude Code'],
    platformGroups: ['Claude'],
    reasoningOnly: false,
    intelligence: 38,
    briefcaseElo: 1490,
    input: 0.10, cache: 0.01, output: 0.50,
    costPerTask: 0.35,
    hallucinationPct: 39,
    speedTokS: 258, timePerTask: 2.1,
    context: '1M flat', surchargeAt: null,
    textOnly: false,
    note: 'Veloce (258 tok/s) ed economicissimo ($0,10/$0,50). Perfetto per testi brevi, estrazioni JSON e come sub-agente in Claude Code.'
  },
  {
    id: 'kimi-k3-rag',
    name: 'Kimi K3 Ragionamento',
    vendor: 'Moonshot AI',
    platforms: ['Perplexity'],
    platformGroups: ['Perplexity'],
    reasoningOnly: true,
    intelligence: null,
    intelLabel: 'N/D v5.1',
    briefcaseElo: null,
    input: 3.00, cache: 0.30, output: 15.00,
    costPerTask: null,
    hallucinationPct: null,
    speedTokS: 75, timePerTask: null,
    context: '1M flat', surchargeAt: null,
    textOnly: false,
    note: 'Solo modalità ragionamento su Perplexity. Buon backup per testi lunghi e verifiche incrociate.'
  },
  {
    id: 'glm-5.3-rag',
    name: 'GLM-5.3 Ragionamento',
    vendor: 'Z.ai',
    platforms: ['Perplexity'],
    platformGroups: ['Perplexity'],
    reasoningOnly: true,
    intelligence: null,
    intelLabel: 'N/D (32 v5.0)',
    briefcaseElo: null,
    input: 1.40, cache: 0.26, output: 4.40,
    costPerTask: null,
    hallucinationPct: null,
    speedTokS: 80, timePerTask: null,
    context: '1M flat', surchargeAt: null,
    textOnly: true,
    note: 'Solo testo e solo modalità ragionamento su Perplexity. Forte su coding puro e cybersecurity.'
  },
  {
    id: 'grok-4.7',
    name: 'Grok 4.7',
    vendor: 'xAI',
    platforms: ['Perplexity'],
    platformGroups: ['Perplexity'],
    reasoningOnly: false,
    intelligence: 34,
    briefcaseElo: 1410,
    input: 2.00, cache: 0.50, output: 6.00,
    costPerTask: 14.89,
    hallucinationPct: 48,
    speedTokS: 96, timePerTask: 23.0,
    context: '500K (2× ≥200K)', surchargeAt: 200000,
    textOnly: false,
    note: 'Specializzato per news in tempo reale, trend social e attualità su X. Costo/task molto alto ($14,89).'
  },
  {
    id: 'gpt-6-luna',
    name: 'GPT-6 Luna',
    vendor: 'OpenAI',
    platforms: ['ChatGPT Chat', 'Codex'],
    platformGroups: ['ChatGPT / Codex'],
    reasoningOnly: false,
    intelligence: 24,
    briefcaseElo: 1320,
    input: 0.10, cache: 0.01, output: 0.50,
    costPerTask: 0.27,
    hallucinationPct: 68,
    speedTokS: 210, timePerTask: 1.8,
    context: '272K std', surchargeAt: 272000,
    textOnly: false,
    note: 'Micro-modello su Codex ($0,27/task). Ottimo per script rapidi, JSON e test automatici; evitare effort low in flussi agentici.'
  },
  {
    id: 'nemotron-3.5-super-vl',
    name: 'Nemotron 3.5 Super VL Ragionamento',
    vendor: 'NVIDIA',
    platforms: ['Perplexity'],
    platformGroups: ['Perplexity'],
    reasoningOnly: true,
    intelligence: 13,
    briefcaseElo: null,
    input: 0.15, cache: 0.02, output: 0.50,
    costPerTask: 0.87,
    hallucinationPct: 62,
    speedTokS: 376, timePerTask: 4.9,
    context: '1M flat', surchargeAt: null,
    textOnly: false,
    note: 'Il più veloce in assoluto (376 tok/s, 4,9 min/task). Solo Ragionamento su Perplexity, ottimo per controlli visivi leggeri.'
  },
  {
    id: 'muse-spark-1.3',
    name: 'Muse Spark 1.3',
    vendor: 'Meta',
    platforms: ['Muse.ai'],
    platformGroups: ['Muse.ai'],
    reasoningOnly: false,
    intelligence: 44,
    briefcaseElo: null,
    input: 1.25, cache: 0.15, output: 4.25,
    costPerTask: 1.85,
    hallucinationPct: null,
    speedTokS: 165, timePerTask: 3.4,
    context: '1M flat', surchargeAt: null,
    textOnly: false,
    note: 'Agente personale su muse.ai (piano gratuito con limite settimanale non pubblicato). Integrato con Facebook, Instagram, Threads e WhatsApp.'
  }
];

// =========================================================================
// 1b. DATI ESTERNI: piani (manuale) e listino prezzi (aggiornato da GitHub Action)
// =========================================================================
function isNum(v) { return typeof v === 'number' && Number.isFinite(v) && v >= 0; }

// Calcola a quali abbonamenti/piattaforme ciascun modello è accessibile
function applyPlans(doc) {
  if (!doc || typeof doc !== 'object' || !doc.plans || typeof doc.plans !== 'object') return false;
  PLANS = doc.plans;
  MODELS.forEach(m => { m.platforms = []; m.platformGroups = []; m.accessStatus = {}; });
  Object.entries(doc.plans).forEach(([group, plan]) => {
    if (!plan || typeof plan !== 'object') return;
    if (isNum(plan.priceUsd)) SUB_PRICES_USD[group] = plan.priceUsd;
    const access = plan.models && typeof plan.models === 'object' ? plan.models : {};
    MODELS.forEach(m => {
      const plats = access[m.id];
      if (!Array.isArray(plats) || !plats.length) return;
      m.platformGroups.push(group);
      plats.forEach(p => { if (typeof p === 'string' && !m.platforms.includes(p)) m.platforms.push(p); });
      m.accessStatus[group] = plan.modelsStatus || 'unverified';
    });
  });
  return true;
}

// Applica prezzi e scaglioni dal listino (solo valori numerici validi)
function applyPrices(doc) {
  if (!doc || typeof doc !== 'object' || !doc.models) return false;
  MODELS.forEach(m => {
    const p = doc.models[m.id];
    if (!p || !isNum(p.input) || !isNum(p.output)) return;
    m.input = p.input;
    m.output = p.output;
    if (isNum(p.cache)) m.cache = p.cache;
    m.tiers = Array.isArray(p.tiers)
      ? p.tiers.filter(t => t && isNum(t.aboveTokens) && isNum(t.input) && isNum(t.output))
        .sort((a, b) => a.aboveTokens - b.aboveTokens)
      : [];
    m.priceSource = p.sourceKey || null;
    if (isNum(p.contextTokens) && p.contextTokens > 0) {
      m.contextTokens = p.contextTokens;
      const base = p.contextTokens >= 900000 ? '1M' : Math.round(p.contextTokens / 1000) + 'K';
      m.context = m.tiers.length ? base + ' (rincaro >' + Math.round(m.tiers[0].aboveTokens / 1000) + 'K)' : base + ' flat';
    }
  });
  PRICE_META = {
    loaded: true,
    updatedAt: doc.updatedAt || null,
    checkedAt: doc.checkedAt || null,
    source: doc.source || null
  };
  return true;
}

// Prezzo effettivo (USD / 1M token) per una richiesta con inTok token in ingresso.
// Gli scaglioni "oltre N token" si applicano all'intera richiesta (come da listino dei produttori).
function priceFor(model, inTok) {
  let p = { input: model.input, cache: model.cache, output: model.output, tier: null };
  if (Array.isArray(model.tiers) && model.tiers.length) {
    model.tiers.forEach(t => {
      if (inTok > t.aboveTokens) {
        p = { input: t.input, cache: isNum(t.cache) ? t.cache : model.cache, output: t.output, tier: t.aboveTokens };
      }
    });
  } else if (model.surchargeAt !== null && model.surchargeAt !== undefined && inTok >= model.surchargeAt) {
    // Riserva senza scaglioni: ipotesi di rincaro ×2 (non documentata per ogni modello)
    p = { input: model.input * 2, cache: model.cache, output: model.output * 2, tier: model.surchargeAt, assumed: true };
  }
  return p;
}

async function loadExternalData() {
  const fetchJson = async (url) => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(url + '?v=' + Date.now(), { cache: 'no-store', signal: ctrl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally { clearTimeout(t); }
  };
  const result = { plans: false, prices: false };
  try { result.plans = applyPlans(await fetchJson('data/plans.json')); } catch (e) { /* offline o file:// → riserva */ }
  try { result.prices = applyPrices(await fetchJson('data/prices.json')); } catch (e) { /* idem */ }
  return result;
}

const QUIZ_SCENARIOS = [
  { q: 'Quale modello ha il tasso di allucinazione più basso (14% su AA-Omniscience)?', ans: 'Gemini 4 Neon', why: 'Gemini 4 Neon guida la classifica affidabilità con solo il 14%, seguito da Gemini Helium (18%).' },
  { q: 'Devi fare un refactoring multi-file complesso in un repo. Dove e con chi conviene farlo?', ans: 'Claude Opus 5.6', why: 'Opus 5.6 ha il punteggio AA v5.1 più alto (65) e in Claude Code lavora direttamente sui file.' },
  { q: 'Cerchi le news dell’ultima ora e i trend social di oggi. Chi scegli su Perplexity?', ans: 'Grok 4.7', why: 'Grok 4.7 è ottimizzato per l’attualità in tempo reale e i social, ma evita task lunghi ($14,89/task).' },
  { q: 'Ti serve uno script JSON rapido al costo più basso possibile. Chi scegli?', ans: 'GPT-6 Luna', why: 'GPT-6 Luna su Codex costa $0,10/$0,50 per 1M token (~$0,27/task).' },
  { q: 'Quale modello Anthropic è rapido (258 tok/s) ed economico ($0,10/$0,50) per testi brevi e sub-agenti?', ans: 'Claude Haiku 5.5', why: 'Haiku 5.5 è ideale come esecutore veloce in Claude Code e per compiti diretti.' },
  { q: 'Devi gestire un flusso social su Instagram/Threads/WhatsApp con agente gratuito. Chi scegli?', ans: 'Muse Spark 1.3', why: 'Muse.ai di Meta include integrazione nativa con Facebook, Instagram, Threads e WhatsApp nel piano Free.' },
  { q: 'Quale modello OpenAI è il più forte su scienza e dimostrazioni matematiche (61 AA v5.1)?', ans: 'GPT-6.3 Astra Max', why: 'GPT-6.3 Astra Max ha lo score OpenAI più alto (61), ma ricorda di verificare i fatti (64% alluc. a max).' },
  { q: 'Quale modello è il più veloce per token/s (376 tok/s) nei controlli visivi leggeri?', ans: 'Nemotron 3.5 Super VL Ragionamento', why: 'Arriva a 376 tok/s e chiude i task leggeri in ~4,9 min.' }
];
