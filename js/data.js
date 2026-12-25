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
    note: 'Il migliore per matematica, scienza e problemi delicati. Su AA-Omniscience si inventa le cose il 64% delle volte a max (50% a medium), quindi controlla sempre i fatti.'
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
    note: 'Il migliore con immagini, video e audio, ed è quello che inventa meno di tutti (14%). Va benissimo per le ricerche lunghe.'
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
    note: 'Veloce (245 tok/s), costa il giusto, ha Elo 1753 e inventa poco (18%).'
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
    note: 'Ottimo per il prezzo ($1,14 a lavoro) nel codice e negli errori di tutti i giorni. Con la modalità veloce (Fast) costa il doppio.'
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
    note: 'Il più bravo di tutti su AA v5.1 (65). Da usare per app e progetti grossi in Claude Code e per le decisioni delicate. Consuma il piano più in fretta di Sonnet.'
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
    note: 'Quello di tutti i giorni, per codice, siti, automazioni, testi e documenti non troppo difficili, in chat o in Claude Code.'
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
    note: 'Il Sonnet di prima, che trovi su Perplexity. Bravo con contratti, PDF e testi (AA-Briefcase 1804).'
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
    note: 'Veloce (258 tok/s) e costa pochissimo ($0,10/$0,50). Perfetto per testi brevi, per tirare fuori dati in JSON e per fare da aiutante in Claude Code.'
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
    note: 'Su Perplexity c\'è solo con il ragionamento. Utile di riserva per testi lunghi e per ricontrollare.'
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
    note: 'Legge solo testo e su Perplexity c\'è solo con il ragionamento. Forte nel codice e nella sicurezza informatica.'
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
    note: 'Fatto per notizie del momento, mode dei social e attualità su X. Costa molto ($14,89 a lavoro).'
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
    note: 'Modello piccolo su Codex ($0,27 a lavoro). Ottimo per script veloci, JSON e prove automatiche. Se lavora da solo a più passaggi, non mettere il livello low.'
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
    note: 'Il più veloce di tutti (376 tok/s, 4,9 min a lavoro). Su Perplexity solo con il ragionamento, va bene per controlli veloci sulle immagini.'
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
    note: 'Un assistente personale su muse.ai, gratis con un limite settimanale che non dicono. Si collega a Facebook, Instagram, Threads e WhatsApp.'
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
  { q: 'Quale modello inventa meno di tutti (14% su AA-Omniscience)?', ans: 'Gemini 4 Neon', why: 'Gemini 4 Neon è primo con solo il 14% di risposte inventate, poi viene Gemini Helium (18%).' },
  { q: 'Devi risistemare il codice di un progetto grosso, con tanti file. Quale modello conviene?', ans: 'Claude Opus 5.6', why: 'Opus 5.6 ha il punteggio AA v5.1 più alto (65) e in Claude Code lavora proprio sui file.' },
  { q: 'Vuoi le notizie dell’ultima ora e cosa gira oggi sui social. Chi scegli su Perplexity?', ans: 'Grok 4.7', why: 'Grok 4.7 è fatto per le notizie del momento e i social, ma non dargli lavori lunghi ($14,89 a lavoro).' },
  { q: 'Ti serve al volo un piccolo script per un file JSON, spendendo il meno possibile. Chi scegli?', ans: 'GPT-6 Luna', why: 'GPT-6 Luna su Codex costa $0,10/$0,50 per 1M token (circa $0,27 a lavoro).' },
  { q: 'Quale modello di Anthropic è veloce (258 tok/s) e costa poco ($0,10/$0,50), adatto a testi brevi e a fare da aiutante?', ans: 'Claude Haiku 5.5', why: 'Haiku 5.5 va benissimo per le cose semplici e come aiutante veloce in Claude Code.' },
  { q: 'Vuoi un assistente gratis che ti dia una mano con Instagram, Threads e WhatsApp. Chi scegli?', ans: 'Muse Spark 1.3', why: 'Muse.ai è di Meta e anche nel piano gratis si collega a Facebook, Instagram, Threads e WhatsApp.' },
  { q: 'Quale modello di OpenAI è il più forte in scienza e matematica (61 AA v5.1)?', ans: 'GPT-6.3 Astra Max', why: 'GPT-6.3 Astra Max ha il punteggio più alto tra quelli di OpenAI (61), però controlla i fatti, perché a max ne inventa il 64%.' },
  { q: 'Quale modello scrive più veloce di tutti (376 tok/s) e va bene per controlli veloci sulle immagini?', ans: 'Nemotron 3.5 Super VL Ragionamento', why: 'Arriva a 376 tok/s e finisce i lavori leggeri in circa 4,9 minuti.' }
];
