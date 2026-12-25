// =========================================================================
// 4. LOGICA ROUTING, EFFORT, COSTI & AMBIENTE DI ESECUZIONE
// =========================================================================
function getActivePlatformForModel(m) {
  const avail = m.platformGroups.filter(g => !state.excludedSubs.has(g));
  if (!avail.length) return m.platforms[0] || null;
  // La piattaforma indica l'abbonamento (Claude); l'ambiente (Chat / Claude Code) lo decide recommendExecutionEnv.
  if (avail.includes('Claude') && m.platforms.includes('Claude Chat')) return 'Claude Chat';
  if (avail.includes('Gemini Plus') && m.platforms.includes('Gemini Plus')) return 'Gemini Plus';
  if (avail.includes('ChatGPT / Codex')) {
    if (m.platforms.includes('Codex')) return 'Codex';
    if (m.platforms.includes('ChatGPT Chat')) return 'ChatGPT Chat';
  }
  if (avail.includes('Muse.ai') && m.platforms.includes('Muse.ai')) return 'Muse.ai';
  return 'Perplexity';
}

function getSubscriptionGroupForPlatform(platform) {
  if (platform === 'Claude Code' || platform === 'Claude Chat') return 'Claude';
  if (platform === 'Codex' || platform === 'ChatGPT Chat') return 'ChatGPT / Codex';
  if (platform === 'Gemini Plus') return 'Gemini Plus';
  if (platform === 'Muse.ai') return 'Muse.ai';
  return 'Perplexity';
}

// Corrispondenza a parola intera. Un termine che termina con "*" è un prefisso
// ("notizi*" trova "notizie"); un termine con spazi è una frase (confini di parola ai lati).
const _wordRe = new Map();
function matchWord(text, term) {
  const clean = (term || '').trim().toLowerCase();
  if (!clean) return false;
  let re = _wordRe.get(clean);
  if (!re) {
    const prefix = clean.endsWith('*');
    const body = (prefix ? clean.slice(0, -1) : clean).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const tail = prefix ? '' : '(?![a-zàèéìòù0-9])';
    re = new RegExp(`(?:^|[^a-zàèéìòù0-9])${body}${tail}`, 'i');
    _wordRe.set(clean, re);
  }
  return re.test(text);
}

// true se almeno uno dei termini compare nel testo (a parola intera / prefisso / frase)
function hasAnyTerm(text, terms) {
  return terms.some(w => matchWord(text, w));
}

// Riconoscimento della richiesta e complessità: vedi js/intent.js

// Livelli di effort: un'unica tabella per soglie, colori e posizione dell'ago
const EFFORT_META = {
  low:    { label: 'Low',    pct: 25, color: '#0b8a5c' },
  medium: { label: 'Medium', pct: 52, color: '#b7791f' },
  high:   { label: 'High',   pct: 76, color: '#e8491d' },
  max:    { label: 'Max',    pct: 94, color: '#7c3aed' }
};
function effortLevelForScore(score) {
  if (score >= 90) return 'max';
  if (score >= 66) return 'high';
  if (score >= 36) return 'medium';
  return 'low';
}
function effortAngle(pct) { return -82 + (Math.max(0, Math.min(100, pct)) / 100) * 164; }

function computeEffort(model, promptText, category) {
  const tokens = estimateTokens(promptText);
  const task = assessTaskComplexity(promptText, category);
  const base = task.isSimple ? 28 : 46;
  const factors = [{ label: `Punto di partenza (${task.label})`, delta: base }];
  let score = base;
  const add = (label, delta) => { score += delta; factors.push({ label, delta }); };

  if (tokens > 550) add(`Prompt lungo (${tokens} token)`, +22);
  else if (tokens > 160) add(`Prompt medio (${tokens} token)`, +10);
  if (state.largeCtx) add('Documenti lunghissimi (oltre 200K token)', +14);

  if (!state.allowError) add(task.isSimple ? 'Non deve sbagliare (richiesta breve)' : 'Non deve sbagliare', task.isSimple ? 6 : 15);
  else add('Basta una bozza', -22);

  if (state.priority === 'quality') add(task.isSimple ? 'Priorità qualità (non cambia niente, è semplice)' : 'Priorità: massima qualità', task.isSimple ? 0 : +18);
  else if (state.priority === 'savings') add('Priorità: Risparmio', -18);
  else if (state.priority === 'speed') add('Priorità: Velocità', -20);

  if (task.delicate) add('Salute, soldi o legge: serve prudenza', +14);
  if (['Scienza & Ragionamento', 'Architettura & Repo', 'Documenti & PDF', 'Automazioni'].includes(category)) add(`Tipo: ${categoryLabel(category)}`, +12);
  else if (['Dati & JSON', 'News & Tempo Reale'].includes(category)) add(`Tipo: ${categoryLabel(category)}`, -8);

  if (model.reasoningOnly && score < 62) add('Questo modello ragiona sempre (minimo 62)', 62 - score);
  // Un task semplice non supera mai "medium"
  if (task.isSimple && score > 64) add('Tetto per i lavori semplici', 64 - score);
  // "max" solo per task complessi: un task medio si ferma a "high"
  if (task.level === 'medio' && score > 88) add('Tetto per i lavori medi', 88 - score);
  if (score > 98) add('Limite massimo', 98 - score);
  if (score < 8) add('Limite minimo', 8 - score);

  const level = effortLevelForScore(score);
  const color = themed(EFFORT_META[level].color);
  let advice = 'Così ragiona quanto serve senza sprecare token.';
  if (level === 'max') advice = 'Lavoro delicato o difficile. Fallo ragionare al massimo e controlla i fatti importanti.';
  else if (level === 'high') advice = 'Meglio farlo ragionare di più, così salta meno passaggi e sbaglia meno.';
  else if (level === 'low') {
    advice = model.id === 'gpt-6-luna'
      ? 'Se GPT-6 Luna deve lavorare da solo a più passaggi, non mettere “low” ma almeno “medium”.'
      : 'È una cosa semplice, con il livello basso fai prima e spendi meno.';
  }
  return { level, pct: score, color, angle: effortAngle(score), factors, advice };
}

// Costo API teorico (USD) per token in ingresso/uscita, con scaglioni di prezzo e cache opzionale.
// cachedFrac: quota 0..1 dei token in ingresso letti dalla cache.
function computeCostUsd(model, inTok, outTok, cachedFrac = 0) {
  const p = priceFor(model, inTok);
  const frac = Math.max(0, Math.min(1, Number.isFinite(cachedFrac) ? cachedFrac : 0));
  const cachePrice = Number.isFinite(p.cache) ? p.cache : p.input;
  const inCost = (inTok * (1 - frac) / 1e6) * p.input + (inTok * frac / 1e6) * cachePrice;
  return { cost: inCost + (outTok / 1e6) * p.output, price: p };
}

// Stima del costo API di UN prompt. Intervallo basso/alto perché i token di ragionamento
// nascosti non sono noti in anticipo. NON è il consumo dell'abbonamento (vedi js/consumption.js).
function estimatePromptCost(model, promptText, effort, category) {
  const baseIn = Math.max(120, estimateTokens(promptText));
  const inTok = state.largeCtx ? Math.max(210000, baseIn + 200000) : baseIn;
  const mult = effort.level === 'max' ? 2.4 : (effort.level === 'high' ? 1.6 : (effort.level === 'medium' ? 1.0 : 0.6));
  const catOut = ['Architettura & Repo', 'Automazioni', 'Documenti & PDF', 'Scienza & Ragionamento'].includes(category) ? 2600 : 1100;
  const outTok = Math.round(catOut * mult);

  const mid = computeCostUsd(model, inTok, outTok);
  const low = computeCostUsd(model, inTok, Math.round(outTok * 0.5)).cost;
  const high = computeCostUsd(model, inTok, Math.round(outTok * 2)).cost;
  const surcharge = mid.price.tier ? Math.round((mid.price.input / (model.input || 1)) * 100) / 100 : 1;
  return { inTok, outTok, cost: mid.cost, low, high, surcharge, tier: mid.price.tier, assumedSurcharge: !!mid.price.assumed };
}

// Il lavoro tocca file che esistono sul computer dell'utente (non un pezzo di codice incollato)?
function needsProjectFiles(promptText, category) {
  if (category === 'Architettura & Repo') return true;
  return touchesOwnSoftware(normalizeText(promptText), category);
}

function recommendExecutionEnv(promptText, category, primaryModel) {
  // Un ambiente agentico esiste solo per i modelli del suo produttore E se l'abbonamento non è escluso
  const canClaudeCode = !!primaryModel && primaryModel.vendor === 'Anthropic' &&
    primaryModel.platforms.includes('Claude Code') && !state.excludedSubs.has('Claude');
  const canCodex = !!primaryModel && primaryModel.platforms.includes('Codex') && !state.excludedSubs.has('ChatGPT / Codex');
  const claudeCode = why => ({ name: 'Claude Code', color: themed('#e8491d'), why });
  const codex = why => ({ name: 'Codex (GPT-6 Luna)', color: themed('#0b8a5c'), why });
  const files = needsProjectFiles(promptText, category);

  if (files && canClaudeCode) return claudeCode('Ci sono file da creare o cambiare, e Claude Code lavora proprio nella cartella del progetto e prova il risultato.');
  if (category === 'Automazioni' && canClaudeCode) return claudeCode('Claude Code può creare il workflow, collegarsi a n8n e provarlo.');
  if ((files || category === 'Dati & JSON') && canCodex) return codex('Per script e dati da sistemare Codex lavora sui file spendendo pochissimo.');
  if (category === 'Creazione immagini & video') {
    const kind = promptKind(normalizeText(promptText), category);
    return {
      name: 'Chat + generatore ' + (kind === 'video' ? 'video' : 'immagini'),
      color: themed('#7c3aed'),
      why: `${primaryModel.name} scrive il prompt; il file lo crea ` + (state.mode === kind && (state.modeOptions || {}).strumento ? state.modeOptions.strumento + '.' : 'un generatore ' +
        (kind === 'video' ? '(Google Flow, Higgsfield o simili).' : '(Gemini, ChatGPT, Higgsfield, Picsart o simili).'))
    };
  }
  if (state.mode === 'documento') {
    const file = (state.modeOptions || {}).file;
    return { name: 'Chat normale', color: themed('#0284c7'), why: file && file !== 'Solo testo'
      ? `Chiedi a ${primaryModel.name} di creare il file ${file}. Se nella tua app non può farlo, copia il testo e salvalo tu.`
      : `${primaryModel.name} scrive il documento in chat.` };
  }
  const web = ['Ricerca Web', 'News & Tempo Reale'].includes(category);
  return {
    name: web ? 'Chat con ricerca web' : 'Chat normale',
    color: themed('#0284c7'),
    why: files ? `${primaryModel.name} qui non può cambiare i file, quindi il codice lo copi tu.`
      : web ? 'Servono notizie fresche, quindi accendi la ricerca sul web e controlla le fonti.'
      : `Per domande, testi e ragionamenti basta ${primaryModel.name} in chat.`
  };
}

// Bonus per categoria (vale per la famiglia del modello): [task semplice, medio, complesso]
const FIT = {
  'Architettura & Repo':        { opus: [30, 34, 52], sonnet: [44, 46, 40], haiku: [0, 0, -18], sol: [8, 8, 8], luna: [0, 0, -10], glm: [4, 4, 4] },
  'Automazioni':                { opus: [22, 28, 44], sonnet: [40, 42, 36], haiku: [4, 0, -14], sol: [10, 10, 10], luna: [6, 2, -8] },
  'Coding & Debug':             { opus: [0, 24, 42], sonnet: [18, 36, 34], haiku: [36, 8, -14], sol: [22, 24, 20], luna: [28, 6, -12], glm: [0, 8, 8] },
  'Dati & JSON':                { opus: [0, 8, 26], sonnet: [8, 20, 24], haiku: [32, 22, -8], sol: [12, 16, 18], luna: [32, 20, -8], helium: [12, 14, 12] },
  'Scrittura & Strategia':      { opus: [2, 22, 34], sonnet: [12, 34, 32], haiku: [32, 8, -14], neon: [0, 8, 10], helium: [16, 14, 8], sol: [8, 10, 8] },
  'Documenti & PDF':            { opus: [10, 20, 34], sonnet: [22, 34, 32], haiku: [18, 4, -14], neon: [6, 8, 12], helium: [22, 20, 8], kimi: [4, 8, 8] },
  'Creazione immagini & video': { helium: [38, 38, 32], neon: [24, 28, 32], sonnet: [16, 20, 20], opus: [4, 8, 16], luna: [8, 4, 0], muse: [10, 10, 6] },
  'Immagini & Vision':          { helium: [32, 30, 20], neon: [20, 28, 32], sonnet: [10, 14, 18], opus: [4, 8, 18], nemotron: [6, 4, 0] },
  'Video & Audio Nativo':       { helium: [34, 32, 22], neon: [24, 32, 36], muse: [6, 6, 4], sonnet: [-20, -20, -20], opus: [-24, -24, -24] },
  'Ricerca Web':                { helium: [36, 36, 28], neon: [18, 22, 34], sol: [14, 14, 14], grok: [10, 10, 8], sonnet: [10, 14, 18], opus: [0, 4, 16] },
  'News & Tempo Reale':         { grok: [46, 46, 40], helium: [22, 22, 20], neon: [12, 14, 18], sol: [8, 8, 8] },
  'Social & Deleghe':           { muse: [38, 36, 24], helium: [16, 16, 12], sonnet: [14, 26, 28], haiku: [16, 4, -8], opus: [0, 8, 16] },
  'Scienza & Ragionamento':     { astra: [10, 26, 32], neon: [8, 24, 28], opus: [6, 22, 32], sol: [12, 16, 14], sonnet: [12, 20, 16], helium: [18, 14, 4] },
  'Uso generale':               { haiku: [30, 6, -12], helium: [22, 24, 10], luna: [12, 0, -14], sonnet: [2, 22, 26], opus: [-10, 6, 26], neon: [-8, 4, 16], astra: [-14, 0, 10] }
};
const FAMILY = {
  'gpt-6.3-astra-max': 'astra', 'gemini-4-neon': 'neon', 'gemini-helium': 'helium', 'gpt-6.2-sol': 'sol',
  'claude-opus-5.6': 'opus', 'claude-sonnet-5.6': 'sonnet', 'claude-sonnet-5.5': 'sonnet', 'claude-haiku-5.5': 'haiku',
  'kimi-k3-rag': 'kimi', 'glm-5.3-rag': 'glm', 'grok-4.7': 'grok', 'gpt-6-luna': 'luna',
  'nemotron-3.5-super-vl': 'nemotron', 'muse-spark-1.3': 'muse'
};
const BIG = ['opus', 'neon', 'astra'];
const SMALL = ['haiku', 'luna', 'nemotron'];

function accessibleModels() {
  const list = MODELS.filter(m => m.platformGroups.some(g => !state.excludedSubs.has(g)));
  // Sonnet 5.5 (Perplexity) è un doppione inferiore quando c'è già Sonnet 5.6
  const hasNew = list.some(m => m.id === 'claude-sonnet-5.6');
  return hasNew ? list.filter(m => m.id !== 'claude-sonnet-5.5') : list;
}

function rankTop6(promptText) {
  const req = resolveRequest(promptText);
  const category = req.category;
  const task = assessTaskComplexity(promptText, category);
  const available = accessibleModels();
  const lv = task.isSimple ? 0 : (task.level === 'medio' ? 1 : 2);
  const files = needsProjectFiles(promptText, category);
  const factual = task.delicate || ['Ricerca Web', 'Documenti & PDF', 'Scienza & Ragionamento', 'News & Tempo Reale'].includes(category) ||
    (category === 'Uso generale' && lv > 0);

  const scored = available.map(m => {
    const fam = FAMILY[m.id];
    const fit = (FIT[category] && FIT[category][fam]) || [0, 0, 0];
    const intel = m.intelligence !== null ? m.intelligence : 40;
    let s = 46 + fit[lv] + (intel - 40) * [0.15, 0.4, 0.7][lv];

    // Solo Claude Code e Codex possono scrivere nei file del progetto
    if (files && !m.platforms.includes('Claude Code') && !m.platforms.includes('Codex')) s -= 22;
    if (m.textOnly && ['Immagini & Vision', 'Video & Audio Nativo'].includes(category)) s -= 48;

    // Salute, soldi, legge: mai un modello piccolo, anche se la domanda è di una riga
    if (task.delicate) {
      if (SMALL.includes(fam)) s -= 40;
      if (fam === 'opus') s += 14;
      if (fam === 'sonnet') s += 14;
    }

    if (state.priority === 'savings') {
      if (m.output <= 0.6) s += [18, 14, 4][lv];
      if (m.output >= 15) s -= 14;
      if (m.output >= 30) s -= 10;
    } else if (state.priority === 'quality') {
      if (BIG.includes(fam)) s += [2, 14, 16][lv];
      if (fam === 'sonnet') s += [12, 8, 4][lv];
      if (SMALL.includes(fam)) s -= [14, 24, 24][lv];
    } else if (state.priority === 'speed') {
      if (m.speedTokS >= 240) s += [16, 14, 8][lv];
      else if (m.speedTokS >= 160) s += 8;
      if (fam === 'opus' || (m.timePerTask && m.timePerTask >= 20)) s -= 10;
    }

    // Il tasso di allucinazione conta per le risposte fattuali, non per codice o testi creativi
    if (!state.allowError && factual && m.hallucinationPct !== null) {
      if (m.hallucinationPct <= 20) s += 8;
      else if (m.hallucinationPct >= 60) s -= 14;
    }
    if (state.largeCtx) {
      // Penalizza chi cambia scaglione di prezzo già a ~210K token; premia i contesti da ~1M
      if (priceFor(m, 210000).tier !== null) s -= 16;
      else if ((m.contextTokens || 0) >= 900000 || m.context.includes('1M')) s += 10;
    }
    // 'raw' serve all'ordinamento; 'affinity' (20-99) all'etichetta di idoneità
    return { model: m, affinity: Math.max(20, Math.min(99, Math.round(s))), raw: s, platform: getActivePlatformForModel(m) };
  });

  const cost = mod => Number.isFinite(mod.output) ? mod.output : 999;
  scored.sort((a, b) => Math.round(b.raw * 2) !== Math.round(a.raw * 2) ? b.raw - a.raw : cost(a.model) - cost(b.model));
  return { category, request: req, complexity: task, top6: scored.slice(0, 6), totalAvailable: available.length };
}

// Idoneità in parole: il punteggio interno nasce da regole, mostrarlo come percentuale sembrerebbe una misura
function fitLabel(affinity) {
  if (affinity >= 85) return 'Molto adatto';
  if (affinity >= 70) return 'Adatto';
  if (affinity >= 55) return 'Accettabile';
  return 'Poco adatto';
}

// Sub-agenti solo nello stesso abbonamento, solo dove l'abbonamento dà accesso a DUE modelli
// (orchestratore + esecutore) e solo per task parallelizzabili: gli agenti lavorano su parti
// indipendenti (file/moduli diversi) per evitare conflitti di modifica.
function evaluateMultiAgent(promptText, category, primaryModel, primaryPlatform) {
  if (state.multiAgentMode === 'off') return null;
  const group = getSubscriptionGroupForPlatform(primaryPlatform);
  if (group === 'Gemini Plus' || group === 'Perplexity') return null;

  const tokens = estimateTokens(promptText);
  const task = assessTaskComplexity(promptText, category);
  const geminiOverrides = state.geminiDecision && state.geminiDecision.primaryModelId === primaryModel.id;
  let reason = '';
  if (state.multiAgentMode === 'auto' && geminiOverrides && typeof state.geminiDecision.useMultiAgent === 'boolean') {
    if (!state.geminiDecision.useMultiAgent) return null;
    reason = state.geminiDecision.multiAgentReason || 'Lo suggerisce Gemini.';
  } else if (state.multiAgentMode === 'auto') {
    const parallelizable = (category === 'Architettura & Repo' && task.level === 'complesso') ||
      (task.level === 'complesso' && tokens > 120) || state.largeCtx;
    if (!parallelizable) return null;
    reason = category === 'Architettura & Repo'
      ? 'Ci sono tanti file, quindi un agente divide il lavoro e un altro si occupa di una parte dei file.'
      : 'È un lavoro lungo e difficile, conviene dividerlo in parti che non dipendono l\'una dall\'altra.';
  } else {
    reason = 'Hai scelto tu di usare più agenti.';
  }

  const subPrice = SUB_PRICES_USD[group] || 0;
  const agents = [];
  const addAgent = (role, modelId, platform, effortLevel, share) => {
    const mod = MODELS.find(x => x.id === modelId);
    // Il modello deve essere accessibile con questo abbonamento (non solo "esistere" nel catalogo)
    if (!mod || !mod.platformGroups.includes(group)) return;
    const est = estimatePromptCost(mod, promptText, { level: effortLevel }, category);
    agents.push({ role, model: mod.name, platform, effort: effortLevel, estUsd: est.cost * share });
  };

  if (group === 'Claude') {
    addAgent('Dirige e ricontrolla', 'claude-opus-5.6', 'Claude Code', 'high', 1);
    addAgent('Aiutante: modifica e prova', 'claude-sonnet-5.6', 'Claude Code', 'medium', 0.6);
  } else if (group === 'ChatGPT / Codex') {
    addAgent('Fa il piano', 'gpt-6.2-sol', 'ChatGPT Chat', 'high', 1);
    addAgent('Aiutante: script e prove', 'gpt-6-luna', 'Codex', 'medium', 0.6);
  }

  // Un solo agente non è "multi-agente"
  if (agents.length < 2) return null;
  const totalUsd = agents.reduce((acc, a) => acc + a.estUsd, 0);
  const singleUsd = estimatePromptCost(primaryModel, promptText, computeEffort(primaryModel, promptText, category), category).cost;
  return { group, subPrice, totalUsd, singleUsd, reason, agents };
}
