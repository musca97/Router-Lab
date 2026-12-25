// =========================================================================
// 5. RENDER DASHBOARD
// =========================================================================
// Etichetta del punteggio di un modello: rango se ordinato da Gemini, altrimenti punteggio euristico locale
function scoreText(item) {
  return item.geminiRank ? 'Scelta AI n. ' + item.geminiRank : fitLabel(item.affinity);
}

// Riquadro "Consumo abbonamento": stima calibrata oppure invito a calibrare. Mai una conversione inventata.
function consumptionHtml(subGroup, est) {
  const plan = PLANS && PLANS[subGroup];
  if (!plan) return '';
  const windows = getPlanWindows(subGroup);
  const rows = windows.map(w => {
    const u = estimateSubscriptionUsage(subGroup, est.cost, w.id);
    if (u.status === 'calibrated') {
      const range = u.n > 1 || true ? `<span class="text-[#80849a] font-normal"> (${fmtPct(u.pctLow)}–${fmtPct(u.pctHigh)}, ${u.n} ${u.n === 1 ? 'misura' : 'misure'})</span>` : '';
      const runs = u.runsPer100 ? ` · ~${Math.max(1, Math.round(u.runsPer100)).toLocaleString('it-IT')} prompt così arrivi al 100%` : '';
      return `<div class="flex items-center justify-between gap-2 text-[11px]">
        <span class="text-[#666a7c]">${escHtml(w.label)}</span>
        <span class="font-mono font-bold text-[#a86b00]">${fmtPct(u.pct)}${range}<span class="text-[#80849a] font-normal">${runs}</span></span>
      </div>`;
    }
    return `<div class="flex items-center justify-between gap-2 text-[11px]">
      <span class="text-[#666a7c]">${escHtml(w.label)}</span>
      <span class="text-[#80849a]">non ancora misurato</span>
    </div>`;
  }).join('');
  const anyCal = windows.some(w => usdPerPercent(subGroup, w.id));
  const st = planStatusLabel(plan.priceStatus);
  return `
    <div class="space-y-1.5 pt-2.5 border-t border-black/[0.07]">
      <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span class="font-semibold text-[#2a2c36]">Consumo su ${escHtml(plan.label)} <span class="text-[#80849a] font-normal">(${fmtUSD(plan.priceUsd)}/mese · ${st.text})</span></span>
        <button type="button" data-open-calibration="${escHtml(subGroup)}" class="text-[10.5px] font-semibold text-[#0b8a5c] hover:underline">${anyCal ? 'Gestisci le misure' : 'Misuralo con i tuoi contatori'}</button>
      </div>
      ${rows}
      <p class="text-[10.5px] text-[#80849a] leading-snug">${anyCal
        ? 'Stima fatta sulle tue misure. Non è un numero ufficiale.'
        : escHtml(plan.limits && plan.limits.summary ? plan.limits.summary : 'Limiti non pubblicati.') + ' Finché non fai una misura non posso dirti quanta percentuale consumi.'}</p>
    </div>`;
}

const EFFORT_IT = { low: 'Basso', medium: 'Medio', high: 'Alto', max: 'Massimo' };
function idxOf(list, id) { return list.findIndex(x => x.model.id === id); }

// Testo da portare via: la versione migliorata se è quella di questa richiesta, altrimenti l'originale
function currentPromptText() {
  const raw = document.getElementById('prompt-input').value.trim();
  return state.optimizedText && state.optimizedFor === raw ? state.optimizedText : raw;
}

// Dove portare il prompt con un tocco
function launchTarget(platform, envName) {
  if (envName === 'Claude Code') return { label: 'Copia per Claude Code', url: '', toast: 'Copiato: incollalo in Claude Code, nella cartella del progetto.' };
  if (envName.startsWith('Codex')) return { label: 'Copia per Codex', url: '', toast: 'Copiato: incollalo in Codex.' };
  const site = {
    'Claude': ['Claude', 'https://claude.ai/new'], 'Gemini Plus': ['Gemini', 'https://gemini.google.com/app'],
    'ChatGPT / Codex': ['ChatGPT', 'https://chatgpt.com/'], 'Perplexity': ['Perplexity', 'https://www.perplexity.ai/'],
    'Muse.ai': ['Muse.ai', 'https://muse.ai/']
  }[getSubscriptionGroupForPlatform(platform)];
  return { label: `Copia e apri ${site[0]}`, url: site[1], toast: `Copiato: incollalo in ${site[0]}.` };
}

// Testo mostrato nel riquadro "Prompt migliorato" (quello che "Copia" e "Condividi" portano via)
function shownPromptText() {
  return state.optimizedText.trim() ? state.optimizedText : currentPromptText();
}

// La richiesta è stata ritoccata dopo il miglioramento: va detto, altrimenti si usa il testo vecchio senza saperlo
function isStaleOptimization(raw) {
  return !!state.optimizedText.trim() && !!state.optimizedFor && state.optimizedFor !== String(raw || '').trim();
}

// Riga che riassume le opzioni attive, visibile anche con il pannello chiuso
function renderOptionsSummary() {
  const bits = [{ balanced: 'Bilanciato', savings: 'Risparmio', quality: 'Massima qualità', speed: 'Velocità' }[state.priority]];
  if (state.allowError) bits.push('basta una bozza');
  if (state.largeCtx) bits.push('documenti lunghissimi');
  if (state.excludedSubs.size) bits.push('esclusi: ' + Array.from(state.excludedSubs).join(', '));
  document.getElementById('options-summary').textContent = '· ' + bits.join(' · ');
}

// Riquadro vuoto: dice cosa manca e offre il primo passo
function renderEmptyState(noPrompt) {
  const box = document.getElementById('empty-state');
  box.classList.toggle('invito', !!noPrompt);
  box.innerHTML = `${noPrompt ? '<img src="assets/manifesto.svg" alt="" width="600" height="400">' : ''}<div class="space-y-2"><p>${noPrompt
    ? 'Tu scrivi cosa ti serve. Io ti dico quale AI usare e ti preparo la richiesta.'
    : 'Hai escluso tutti gli abbonamenti: riattivane almeno uno nelle opzioni.'}</p>
    <button type="button" id="empty-action" class="px-3 py-2 text-xs font-semibold text-[#0b8a5c] hover:underline">${noPrompt ? 'Non sai da dove partire? Guarda i modelli pronti' : 'Apri le opzioni'}</button></div>`;
  document.getElementById('empty-action').addEventListener('click', () => {
    if (noPrompt) { openLibrary('templates'); return; }
    const toggle = document.getElementById('toggle-controls-btn');
    if (toggle.getAttribute('aria-expanded') !== 'true') toggle.click();
    toggle.scrollIntoView({ block: 'start' });
    toggle.focus({ preventScroll: true });
  });
}

function renderDashboard() {
  const rawPrompt = document.getElementById('prompt-input').value;
  const rawTokens = estimateTokens(rawPrompt);
  document.getElementById('token-badge').textContent = `${rawTokens.toLocaleString('it-IT')} token`;

  const hasOpt = !!state.optimizedText.trim();
  if (state.evalSource === 'optimized' && !hasOpt) state.evalSource = 'original';

  const lenBadge = document.getElementById('output-length-badge');
  const quickEvalBtn = document.getElementById('quick-eval-toggle-btn');
  if (hasOpt) {
    const optTokens = estimateTokens(state.optimizedText);
    const diff = optTokens - rawTokens;
    lenBadge.textContent = `${rawTokens} → ${optTokens} token (${diff >= 0 ? '+' : ''}${diff})`;
    lenBadge.classList.remove('hidden');
    quickEvalBtn.textContent = state.evalSource === 'optimized' ? 'Torna all\'originale' : 'Guarda il migliorato';
    quickEvalBtn.classList.remove('hidden');
  } else {
    lenBadge.classList.add('hidden');
    quickEvalBtn.classList.add('hidden');
  }

  const origBtn = document.getElementById('eval-source-orig');
  const optBtn = document.getElementById('eval-source-opt');
  origBtn.className = state.evalSource === 'original'
    ? 'px-2.5 py-1 rounded-full bg-[#14151a] text-white font-semibold transition-all'
    : 'px-2.5 py-1 rounded-full text-[#666a7c] hover:text-[#14151a] transition-all';
  origBtn.setAttribute('aria-pressed', String(state.evalSource === 'original'));
  optBtn.setAttribute('aria-pressed', String(state.evalSource === 'optimized'));
  optBtn.className = state.evalSource === 'optimized'
    ? 'px-2.5 py-1 rounded-full bg-[#14151a] text-white font-semibold transition-all'
    : (hasOpt ? 'px-2.5 py-1 rounded-full text-[#3d4050] hover:text-[#14151a] transition-all' : 'px-2.5 py-1 rounded-full text-[#9a9eb0] cursor-not-allowed transition-all');

  // Casella vuota o nessun abbonamento: niente consiglio, e niente resti di quello precedente
  const noPrompt = !rawPrompt.trim();
  renderInputFields();
  renderRequestCheck();
  const origRes = rankTop6(rawPrompt);
  renderUnderstanding(origRes, noPrompt);
  const empty = noPrompt || !origRes.top6.length;
  document.getElementById('results-area').classList.toggle('hidden', empty);
  document.getElementById('review-area').classList.toggle('hidden', empty);
  document.getElementById('empty-state').classList.toggle('hidden', !empty);
  document.getElementById('hero-model-card').classList.toggle('hidden', empty);
  document.getElementById('output-card').classList.toggle('hidden', empty);
  renderOptionsSummary();
  if (empty) {
    renderEmptyState(noPrompt);
    document.getElementById('output-meta').textContent = '';
    ['hero-model-card', 'top6-unified-list', 'multi-agent-card'].forEach(id => { document.getElementById(id).innerHTML = ''; });
    return;
  }
  // La versione ottimizzata è lo stesso lavoro: stessa categoria, così le parole aggiunte non spostano il modello
  const optRes = hasOpt ? rankAs(state.optimizedText, origRes.category) : null;
  const activeRes = (state.evalSource === 'optimized' && optRes) ? optRes : origRes;
  const promptText = (state.evalSource === 'optimized' && optRes) ? state.optimizedText : rawPrompt;
  let { category, complexity, top6, totalAvailable } = activeRes;

  // Se Gemini ha restituito una classifica ragionata, usala al posto dell'ordinamento locale
  const hasGeminiRanking = !!(state.geminiDecision && Array.isArray(state.geminiDecision.rankedModelIds) && state.geminiDecision.rankedModelIds.length);
  if (hasGeminiRanking) {
    const allAvailable = accessibleModels()
      .map(mod => {
        const localMatch = activeRes.top6.find(x => x.model.id === mod.id);
        return {
          model: mod,
          platform: getActivePlatformForModel(mod),
          affinity: localMatch ? localMatch.affinity : 55
        };
      });
    const ordered = [];
    state.geminiDecision.rankedModelIds.forEach((id, idx) => {
      const found = allAvailable.find(x => x.model.id === id);
      if (found && !ordered.some(o => o.model.id === id)) {
        found.geminiRank = ordered.length + 1; // posizione assegnata da Gemini (non una misura)
        ordered.push(found);
      }
    });
    if (ordered.length) top6 = ordered.slice(0, 6);
  }

  const evalBadge = document.getElementById('eval-source-badge');
  evalBadge.textContent = hasGeminiRanking
    ? 'In ordine secondo l\'AI (è un parere, non un test)'
    : (state.evalSource === 'optimized' && optRes ? 'Sul prompt migliorato' : 'Sul prompt originale');
  evalBadge.className = hasGeminiRanking
    ? 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#8b5cf6]/20 text-[#6d3fd6] border border-[#8b5cf6]/35'
    : (state.evalSource === 'optimized' && optRes
      ? 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#14151a]/5 text-[#c2410c] border border-[#14151a]/30'
      : 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#10d990]/15 text-[#0b8a5c] border border-[#10d990]/30');
  document.getElementById('available-count-pill').textContent = `${top6.length}/${totalAvailable}`;

  // Aggiorna pillole Complessità e Categoria
  const compPill = document.getElementById('complexity-pill');
  compPill.textContent = complexity.label;
  compPill.className = complexity.level === 'complesso'
    ? 'text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#14151a]/5 text-[#c2410c] border border-[#14151a]/30'
    : (complexity.level === 'medio'
      ? 'text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#ffca28]/15 text-[#a86b00] border border-[#ffca28]/30'
      : 'text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#38bdf8]/15 text-[#0369a1] border border-[#38bdf8]/30');
  document.getElementById('category-pill').textContent = categoryLabel(category);
  document.getElementById('category-pill').title = 'Se è sbagliata, cambiala sotto la casella del prompt';

  // Popola il riepilogo del prompt originale e il confronto con l'ottimizzato
  const origSummaryEl = document.getElementById('eval-original-summary');
  const compareNoteEl = document.getElementById('eval-compare-note');
  if (origRes.top6.length) {
    const top3Text = origRes.top6.slice(0, 3)
      .map((x, i) => `<span class="font-semibold text-[#14151a]">${i + 1}° ${escHtml(x.model.name)}</span> <span class="font-mono text-[#0b8a5c]">${scoreText(x)}</span>`)
      .join('<span class="text-[#9a9eb0] mx-1.5">•</span>');
    origSummaryEl.innerHTML = `
      <div class="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span class="text-[#666a7c]">Con il prompt originale:</span>
        ${top3Text}
      </div>
      ${state.evalSource === 'optimized'
        ? `<button type="button" id="summary-back-orig-btn" class="text-[10.5px] font-semibold text-[#0b8a5c] hover:underline shrink-0">Torna all'originale</button>`
        : ''}`;
    const backBtn = document.getElementById('summary-back-orig-btn');
    if (backBtn) backBtn.addEventListener('click', () => switchEvalSource('original'));
  } else {
    origSummaryEl.textContent = 'Con le scelte di adesso non resta nessun modello.';
  }

  if (optRes && origRes.top6.length && optRes.top6.length) {
    const o1 = origRes.top6[0].model;
    const p1 = optRes.top6[0].model;
    compareNoteEl.classList.remove('hidden');
    compareNoteEl.innerHTML = o1.id === p1.id
      ? `<strong>Originale e migliorato</strong> a confronto: il primo modello resta <strong class="text-[#14151a]">${escHtml(o1.name)}</strong>.`
      : `<strong>Originale e migliorato</strong> a confronto: il primo modello passa da <strong class="text-[#2a2c36]">${escHtml(o1.name)}</strong> a <strong class="text-[#a86b00]">${escHtml(p1.name)}</strong>.`;
  } else {
    compareNoteEl.classList.add('hidden');
    compareNoteEl.innerHTML = '';
  }

  const heroEl = document.getElementById('hero-model-card');
  const listEl = document.getElementById('top6-unified-list');
  const maEl = document.getElementById('multi-agent-card');

  if (!top6.length) {
    heroEl.innerHTML = `<div class="text-sm text-rose-600">Hai escluso tutti gli abbonamenti. Riattivane almeno uno nelle opzioni.</div>`;
    listEl.innerHTML = '';
    maEl.classList.add('hidden');
    return;
  }

  const activeItem = top6.find(x => x.model.id === state.selectedModelId) || top6[0];
  const m = activeItem.model;
  const effort = computeEffort(m, promptText, category);
  const gd = (state.geminiDecision && state.geminiDecision.primaryModelId === m.id) ? state.geminiDecision : null;
  let geminiNotes = [];
  if (gd && EFFORT_META[gd.effort]) {
    let lvl = gd.effort;
    // Controllo di proporzione: un task semplice non supera "medium", qualunque cosa risponda l'AI
    if (complexity.isSimple && (lvl === 'high' || lvl === 'max')) {
      geminiNotes.push(`L'AI proponeva il livello "${lvl}", ma il lavoro è semplice e l'ho abbassato a "medium".`);
      lvl = 'medium';
    }
    effort.level = lvl;
    effort.color = themed(EFFORT_META[lvl].color);
    effort.pct = EFFORT_META[lvl].pct;
    effort.angle = effortAngle(effort.pct);
    effort.advice = `Livello di ragionamento scelto dall'AI: ${lvl}. ${gd.routingReason || ''}`.trim();
  }
  const est = estimatePromptCost(m, promptText, effort, category);
  const envRec = recommendExecutionEnv(promptText, category, m);
  if (gd && typeof gd.executionEnv === 'string' && gd.executionEnv) {
    // L'ambiente proposto dall'AI vale solo se è eseguibile con il modello e l'abbonamento scelti
    const wants = gd.executionEnv;
    const okClaude = m.vendor === 'Anthropic' && m.platforms.includes('Claude Code') && !state.excludedSubs.has('Claude');
    const okCodex = m.platforms.includes('Codex') && !state.excludedSubs.has('ChatGPT / Codex');
    if (wants === 'Claude Code' && okClaude) { envRec.name = 'Claude Code'; envRec.color = themed('#e8491d'); if (gd.routingReason) envRec.why = gd.routingReason; }
    else if (wants.includes('Codex') && okCodex) { envRec.name = 'Codex (GPT-6 Luna)'; envRec.color = themed('#0b8a5c'); if (gd.routingReason) envRec.why = gd.routingReason; }
    else if (wants === 'Chat normale') { envRec.name = 'Chat normale'; envRec.color = themed('#0284c7'); if (gd.routingReason) envRec.why = gd.routingReason; }
    else geminiNotes.push(`L'AI proponeva "${wants}", ma con ${m.name} e i tuoi abbonamenti non si può, quindi non ne tengo conto.`);
  }
  const subGroup = getSubscriptionGroupForPlatform(activeItem.platform);
  const accessSt = (m.accessStatus && m.accessStatus[subGroup]) || 'unverified';

  document.getElementById('output-meta').textContent = '';

  document.getElementById('eval-original-summary').classList.add('hidden');
  document.getElementById('quick-eval-toggle-btn').classList.add('hidden');
  document.getElementById('eval-source-badge').classList.toggle('hidden', !hasOpt);
  document.getElementById('eval-source-orig').parentElement.classList.toggle('hidden', !hasOpt);
  // LA RISPOSTA: modello, dove, effort, perché, cosa fare adesso
  const launch = launchTarget(activeItem.platform, envRec.name);
  const plan = PLANS && PLANS[subGroup];
  heroEl.innerHTML = `
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <div class="text-xs font-semibold text-[#0b8a5c]">${idxOf(top6, m.id) === 0 ? 'Usa questo' : 'Hai scelto'} · ${escHtml(scoreText(activeItem))}</div>
        <h2 class="answer-model font-extrabold text-[#14151a] tracking-tight mt-1">${escHtml(m.name)}</h2>
      </div>
      <button type="button" id="hero-spec-btn" class="px-3 py-1.5 rounded-xl bg-[#f0f1fa] hover:bg-[#e3e6f8] border border-black/[0.07] text-xs font-medium text-[#2a2c36] transition-colors shrink-0">Scheda</button>
    </div>

    <dl class="answer-facts">
      <div class="rounded-xl bg-[#f4f5fc] border border-black/[0.07] p-3"><dt class="text-xs text-[#666a7c]">Dove</dt><dd class="font-bold text-sm mt-0.5" style="color:${envRec.color}">${escHtml(envRec.name)}</dd></div>
      <div class="rounded-xl bg-[#f4f5fc] border border-black/[0.07] p-3"><dt class="text-xs text-[#666a7c]">Ragionamento</dt><dd class="font-bold text-sm mt-0.5" style="color:${effort.color}">${EFFORT_IT[effort.level]} <span class="font-normal text-[#666a7c]">(${effort.level})</span></dd></div>
      <div class="rounded-xl bg-[#f4f5fc] border border-black/[0.07] p-3"><dt class="text-xs text-[#666a7c]">Abbonamento</dt><dd class="font-bold text-sm mt-0.5 text-[#14151a]">${escHtml(plan ? plan.label : subGroup)}</dd></div>
    </dl>

    ${gd && gd.routingReason ? '' : `<p class="text-sm text-[#3d4050] leading-relaxed">${escHtml(envRec.why)}</p>`}
    ${complexity.delicate ? `<p class="text-sm text-[#a86b00] leading-relaxed">Riguarda salute, soldi o legge: prendi la risposta come un'indicazione e chiedi conferma a un professionista.</p>` : ''}

    <div>
      <button type="button" id="hero-launch-btn" class="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#14151a] hover:bg-[#2b2d38] text-sm font-semibold text-white transition-all">${escHtml(launch.label)}</button>
      ${accessSt !== 'verified' ? `<p class="text-xs text-[#a86b00] mt-2">Controlla che ${escHtml(m.name)} compaia nel tuo piano: ${accessSt === 'partial' ? 'l\'ho controllato solo in parte' : 'non ho una conferma ufficiale'}.</p>` : ''}
    </div>
    ${gd ? `
      <div class="rounded-xl px-3.5 py-2.5 bg-[#8b5cf6]/10 border border-[#8b5cf6]/35 text-xs space-y-1">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-bold text-[#6d3fd6]">Perché, secondo l'AI</span>
          <span class="font-mono text-[10.5px] px-2 py-0.5 rounded-full bg-[#8b5cf6]/20 text-[#6d3fd6]">
            Più agenti: ${gd.useMultiAgent ? 'sì' : 'no'}
          </span>
        </div>
        ${gd.routingReason ? `<p class="text-[11px] text-[#2a2c36] leading-relaxed">${escHtml(gd.routingReason)}</p>` : ''}
        ${gd.multiAgentReason ? `<p class="text-[11px] text-[#666a7c] leading-relaxed"><strong class="text-[#3d4050]">Agenti:</strong> ${escHtml(gd.multiAgentReason)}</p>` : ''}
      </div>
    ` : ''}

    <details class="cost-details">
    <summary class="cursor-pointer text-xs font-semibold text-[#3d4050]">Costi e consumo dell'abbonamento</summary>
    <div class="space-y-3 pt-3">
    <!-- Prezzi API per 1M token & Costo/task -->
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
      <div class="rounded-xl bg-[#f4f5fc] border border-black/[0.07] p-3">
        <div class="text-[10px] uppercase text-[#666a7c]">Ingresso / 1M</div>
        <div class="font-mono text-base font-bold text-[#14151a]">${fmtUSD(m.input)}</div>
      </div>
      <div class="rounded-xl bg-[#f4f5fc] border border-black/[0.07] p-3">
        <div class="text-[10px] uppercase text-[#666a7c]">Cache / 1M</div>
        <div class="font-mono text-base font-bold text-[#0b8a5c]">${fmtUSD(m.cache)}</div>
      </div>
      <div class="rounded-xl bg-[#f4f5fc] border border-black/[0.07] p-3">
        <div class="text-[10px] uppercase text-[#666a7c]">Uscita / 1M</div>
        <div class="font-mono text-base font-bold text-[#a86b00]">${fmtUSD(m.output)}</div>
      </div>
      <div class="rounded-xl bg-[#f4f5fc] border border-black/[0.07] p-3">
        <div class="text-[10px] uppercase text-[#666a7c]" title="Quanto costa in media un lavoro lungo fatto in autonomia, misurato da Artificial Analysis. Non è il costo di un tuo prompt.">Costo nei test AA</div>
        <div class="font-mono text-base font-bold text-[#d9480f]">${m.costPerTask !== null ? fmtUSD(m.costPerTask) : 'N/D'}</div>
      </div>
    </div>

    <!-- Costo API teorico + consumo abbonamento calibrato -->
    <div class="rounded-xl bg-[#f4f5fc] border border-black/[0.07] p-3.5 space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div>
          <span class="text-[#666a7c]">Quanto costerebbe con l'API (stima):</span>
          <span class="font-mono font-semibold text-[#14151a] ml-1">${est.inTok.toLocaleString('it-IT')} in / ~${est.outTok.toLocaleString('it-IT')} out</span>
          ${est.surcharge > 1 ? `<span class="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-600 font-semibold" title="Oltre ${Math.round((est.tier || 0) / 1000)}K token in ingresso il prezzo sale${est.assumedSurcharge ? ' (ho supposto il doppio, nel listino non c\'è)' : ''}">listino alto ×${est.surcharge}</span>` : ''}
        </div>
        <div class="font-mono font-bold text-[#0b8a5c]">≈ ${fmtUSD(est.cost, 4)} <span class="text-[#80849a] font-normal text-[11px]">(${fmtUSD(est.low, 4)}–${fmtUSD(est.high, 4)})</span></div>
      </div>
      <p class="text-[10.5px] text-[#80849a] leading-snug">È quello che pagheresti a consumo, con l'API. Con un abbonamento a prezzo fisso <strong class="text-[#3d4050]">non paghi questo</strong>. La cifra balla perché non si sa prima quanto ragionerà il modello.</p>
      ${consumptionHtml(subGroup, est)}
      ${PRICE_META.loaded ? `<p class="text-[10px] text-[#9a9eb0]">Listino API: aggiornato il ${escHtml(PRICE_META.updatedAt || '?')} · ${escHtml(PRICE_META.source && PRICE_META.source.name ? PRICE_META.source.name : 'fonte non indicata')}</p>` : `<p class="text-[10px] text-[#a86b00]">Non sono riuscito a caricare i prezzi nuovi (data/prices.json), quindi uso quelli salvati nell'app. Potrebbero essere vecchi.</p>`}
      ${geminiNotes.length ? `<p class="text-[10.5px] text-[#a86b00] leading-snug">${geminiNotes.map(escHtml).join('<br>')}</p>` : ''}
    </div>
    </div></details>
  `;
  const det = heroEl.querySelector('.cost-details');
  det.open = !!state.costOpen;
  det.addEventListener('toggle', () => { state.costOpen = det.open; });
  document.getElementById('hero-spec-btn').addEventListener('click', () => openSpecModal(m.id));
  document.getElementById('hero-launch-btn').addEventListener('click', () => {
    const ok = copyTextFallback(currentPromptText());
    if (launch.url) window.open(launch.url, '_blank', 'noopener,noreferrer');
    showToast(ok ? launch.toast : 'Copia non riuscita: seleziona il testo e copialo a mano.');
  });

  // GAUGE
  document.getElementById('gauge-label-badge').textContent = EFFORT_IT[effort.level];
  document.getElementById('gauge-label-badge').style.color = effort.color;
  document.getElementById('gauge-label-badge').style.backgroundColor = `${effort.color}26`;
  document.getElementById('gauge-needle').setAttribute('transform', `rotate(${effort.angle.toFixed(1)} 120 112)`);
  document.getElementById('gauge-score-num').textContent = String(effort.pct);
  document.getElementById('gauge-score-bar').style.width = `${effort.pct}%`;
  document.getElementById('gauge-score-bar').style.backgroundColor = effort.color;

  document.getElementById('gauge-factors').innerHTML = `
    <div class="text-[10px] uppercase tracking-wider text-[#80849a] font-semibold pb-1 border-b border-black/[0.07]">Cosa ha pesato</div>
    ${effort.factors.map(f => `
      <div class="flex items-center justify-between gap-2">
        <span class="text-[#3d4050] truncate">${escHtml(f.label)}</span>
        <span class="font-mono font-semibold shrink-0 ${f.delta > 0 ? 'text-[#a86b00]' : (f.delta < 0 ? 'text-[#0b8a5c]' : 'text-[#80849a]')}">${f.delta > 0 ? `+${f.delta}` : f.delta}</span>
      </div>
    `).join('')}
  `;

  document.getElementById('gauge-counters').innerHTML = `
    <div class="bg-[#f4f5fc] border border-black/[0.07] rounded-xl px-2.5 py-2">
      <div class="text-[9.5px] text-[#666a7c] uppercase">Difficoltà</div>
      <div class="font-mono font-bold text-[#14151a]">${escHtml(complexity.label)}</div>
    </div>
    <div class="bg-[#f4f5fc] border border-black/[0.07] rounded-xl px-2.5 py-2">
      <div class="text-[9.5px] text-[#666a7c] uppercase">Risposte inventate</div>
      <div class="font-mono font-bold ${m.hallucinationPct === null ? 'text-[#666a7c]' : (m.hallucinationPct <= 20 ? 'text-[#0b8a5c]' : (m.hallucinationPct >= 50 ? 'text-[#d9480f]' : 'text-[#a86b00]'))}">${m.hallucinationPct !== null ? m.hallucinationPct + '%' : 'N/D'}</div>
    </div>
    <div class="bg-[#f4f5fc] border border-black/[0.07] rounded-xl px-2.5 py-2">
      <div class="text-[9.5px] text-[#666a7c] uppercase">Token stimati</div>
      <div class="font-mono font-bold text-[#14151a]">${est.inTok.toLocaleString('it-IT')}/~${est.outTok.toLocaleString('it-IT')}</div>
    </div>
    <div class="bg-[#f4f5fc] border border-black/[0.07] rounded-xl px-2.5 py-2">
      <div class="text-[9.5px] text-[#666a7c] uppercase">Velocità / tempo</div>
      <div class="font-mono font-bold text-[#0284c7]">${m.speedTokS ? m.speedTokS + ' t/s' : 'N/D'}${m.timePerTask ? ' · ' + m.timePerTask + 'm' : ''}</div>
    </div>
  `;
  document.getElementById('gauge-caption').textContent = effort.advice;

  // LISTA UNIFICATA TOP 6 (con Effort individuale per OGNI modello dal 1° al 6°!)
  const shown = state.showAllModels ? top6 : top6.slice(0, 3);
  listEl.innerHTML = shown.map((item, idx) => {
    const lm = item.model;
    const isSel = lm.id === m.id;
    const lEffort = computeEffort(lm, promptText, category);
    if (state.geminiDecision && state.geminiDecision.primaryModelId === lm.id && EFFORT_META[state.geminiDecision.effort]) {
      let lvl = state.geminiDecision.effort;
      if (complexity.isSimple && (lvl === 'high' || lvl === 'max')) lvl = 'medium';
      lEffort.level = lvl;
      lEffort.color = themed(EFFORT_META[lvl].color);
    }
    return `
      <div data-select-model="${lm.id}" class="cursor-pointer rounded-xl p-3 border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isSel ? 'bg-[#14151a]/5 border-[#14151a]/30' : 'bg-[#f4f5fc] border-black/[0.07] hover:border-black/10'}">
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <span class="font-mono text-xs font-extrabold w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${idx === 0 ? 'bg-[#14151a] text-white' : 'bg-black/[0.05] text-[#3d4050]'}">${idx + 1}°</span>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" data-pick-model="${lm.id}" aria-pressed="${isSel}" class="font-bold text-sm text-[#14151a] truncate text-left">${escHtml(lm.name)}</button>
              <span class="text-[10.5px] px-2 py-0.5 rounded-full bg-black/[0.05] text-[#3d4050]">${escHtml(item.platform.replace(' Chat', ''))}</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full" style="color:${lEffort.color}; background:${lEffort.color}22">ragionamento ${EFFORT_IT[lEffort.level].toLowerCase()}</span>
              ${lm.reasoningOnly ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-[#ffca28]/15 text-[#a86b00]">Solo Rag.</span>` : ''}
            </div>
            <div class="text-xs text-[#666a7c] mt-1">${escHtml(lm.note.split('. ')[0].replace(/\.$/, ''))}.</div>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0 self-end sm:self-center">
          <div class="w-24 text-right">
            <div class="text-xs font-bold text-[#0b8a5c]" title="${item.geminiRank ? 'L\'ordine lo ha deciso l\'AI' : 'Giudizio fatto con regole e test, non è una misura precisa'}">${scoreText(item)}</div>
            <div class="w-full h-1.5 rounded-full bg-black/[0.05] overflow-hidden mt-0.5">
              <div class="h-full rounded-full bg-gradient-to-r from-[#34d399] to-[#10d990]" style="width:${item.affinity}%"></div>
            </div>
          </div>
          <button type="button" data-inspect-list="${lm.id}" class="w-7 h-7 rounded-full bg-black/[0.05] hover:bg-black/[0.08] text-xs font-serif italic text-[#2a2c36] flex items-center justify-center shrink-0" title="Scheda tecnica" aria-label="Scheda tecnica di ${escHtml(lm.name)}">i</button>
        </div>
      </div>
    `;
  }).join('') + (top6.length > 3 ? `<button type="button" id="show-all-models" class="text-xs font-semibold text-[#0b8a5c] hover:underline px-1">${state.showAllModels ? 'Mostra solo i primi 3' : 'Mostra tutti e ' + top6.length}</button>` : '');
  const moreBtn = document.getElementById('show-all-models');
  if (moreBtn) moreBtn.addEventListener('click', () => {
    state.showAllModels = !state.showAllModels;
    renderDashboard();
    const again = document.getElementById('show-all-models');
    if (again) again.focus({ preventScroll: true });
  });

  listEl.querySelectorAll('[data-select-model]').forEach(row => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('[data-inspect-list]')) return;
      state.selectedModelId = row.dataset.selectModel;
      state.selectedFor = document.getElementById('prompt-input').value;
      const fromKeyboard = !!e.target.closest('[data-pick-model]');
      renderDashboard();
      const again = fromKeyboard && listEl.querySelector(`[data-pick-model="${row.dataset.selectModel}"]`);
      if (again) again.focus({ preventScroll: true });
    });
  });
  listEl.querySelectorAll('[data-inspect-list]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openSpecModal(btn.dataset.inspectList);
    });
  });

  // MULTI-AGENTE (solo ecosistemi supportati, zero avvisi per Gemini Plus / Perplexity)
  const ma = evaluateMultiAgent(promptText, category, m, activeItem.platform);
  if (ma) {
    maEl.classList.remove('hidden');
    maEl.innerHTML = `
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm font-bold text-[#14151a]">Più agenti insieme · ${escHtml(ma.group)}</h3>
          <p class="text-[11px] text-[#666a7c]">${escHtml(ma.reason)} Ognuno lavora su file o parti diverse, così non si pestano i piedi.</p>
        </div>
        <span class="font-mono text-xs px-2.5 py-1 rounded-full bg-[#8b5cf6]/20 text-[#6d3fd6] border border-[#8b5cf6]/35">
          Con l'API ≈ ${fmtUSD(ma.totalUsd, 3)}, con un agente solo ${fmtUSD(ma.singleUsd, 3)}
        </span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        ${ma.agents.map(a => {
          return `
            <div class="rounded-xl bg-[#f4f5fc] border border-black/[0.07] p-3 flex items-center justify-between gap-2">
              <div>
                <div class="text-[11px] font-semibold text-[#0b8a5c]">${escHtml(a.role)}</div>
                <div class="text-sm font-bold text-[#14151a]">${escHtml(a.model)} <span class="text-[11px] font-normal text-[#666a7c]">(${escHtml(a.platform)})</span></div>
              </div>
              <div class="text-right font-mono text-[11px] shrink-0">
                <div class="text-[#a86b00] uppercase font-bold">${escHtml(EFFORT_IT[a.effort] || a.effort)}</div>
                <div class="text-[#666a7c]">API ≈ ${fmtUSD(a.estUsd, 3)}</div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else {
    maEl.classList.add('hidden');
    maEl.innerHTML = '';
  }
}

// Classifica un testo mantenendo una categoria già decisa
function rankAs(text, category) {
  const prev = state.categoryOverride;
  state.categoryOverride = { category, prompt: text, by: prev ? prev.by : 'ai' };
  try { return rankTop6(text); } finally { state.categoryOverride = prev; }
}

// "Ho capito che è...": l'utente vede come è stata letta la richiesta e può correggerla
function renderUnderstanding(res, noPrompt) {
  const box = document.getElementById('understanding');
  // con una modalità scelta non c'è niente da indovinare
  box.classList.toggle('hidden', noPrompt || state.mode !== 'auto');
  if (noPrompt || state.mode !== 'auto') return;
  const req = res.request;
  const low = req.confidence === 'bassa';
  const first = [req.category].concat(req.alternatives.filter(c => c !== req.category));
  const rest = CATEGORIES.filter(c => !first.includes(c));
  const sel = document.getElementById('category-select');
  sel.innerHTML = first.concat(rest).map(c => `<option value="${escHtml(c)}" class="bg-white">${escHtml(categoryLabel(c))}</option>`).join('');
  sel.value = req.category;
  document.getElementById('understanding-label').textContent = low ? 'Non sono sicuro, che lavoro è?' : 'Ho capito:';
  document.getElementById('understanding-note').textContent = req.overriddenBy === 'user' ? 'scelto da te'
    : req.overriddenBy === 'ai' ? 'corretto dall\'AI' : (low ? '' : 'se è sbagliato, cambialo');
  box.classList.toggle('needs-answer', low);
}

// Senza chiave o dopo un errore: le istruzioni da incollare in una chat
function copyForChat() {
  const raw = document.getElementById('prompt-input').value.trim();
  const ok = raw && copyTextFallback(buildChatInstructions(raw, collectExtras().map(x => `- ${x.label}: ${x.val}`).join('\n')));
  showToast(ok ? 'Copiato: incollalo nella tua chat.' : 'Copia non riuscita.');
}

function renderOutputBox() {
  const box = document.getElementById('output-box');
  renderOutputTools();
  saveDraft();
  if (state.apiLoading) {
    box.innerHTML = `<div role="status" class="h-full flex items-center justify-center text-sm text-[#a86b00] animate-pulse">L'AI sta riscrivendo il prompt, può volerci fino a un minuto.</div>`;
    return;
  }
  if (state.apiError) {
    box.innerHTML = `
      <div role="alert" class="rounded-xl bg-[#14151a]/5 border border-[#14151a]/30 p-4 space-y-2 text-xs text-[#c2410c]">
        <div class="font-bold text-[#d9480f]">Non ha funzionato</div>
        <p>${escHtml(state.apiError)}</p>
        <div class="flex flex-wrap gap-2 pt-1">
          <button type="button" id="retry-api-btn" class="px-3 py-1.5 rounded-lg bg-[#14151a] text-white font-semibold">Riprova</button>
          <button type="button" id="open-api-err-btn" class="px-3 py-1.5 rounded-lg bg-black/[0.07] text-[#14151a]">Impostazioni API</button>
          ${state.optimizedText ? '<button type="button" id="dismiss-api-err-btn" class="px-3 py-1.5 rounded-lg bg-black/[0.07] text-[#14151a]">Torna al prompt</button>' : ''}
          <button type="button" id="err-copy-chat-btn" class="px-3 py-1.5 rounded-lg bg-black/[0.07] text-[#14151a]">Copia per la chat</button>
        </div>
      </div>`;
    document.getElementById('err-copy-chat-btn').addEventListener('click', copyForChat);
    const rb = document.getElementById('retry-api-btn');
    if (rb) rb.addEventListener('click', () => (state.retryAction || optimizeWithGemini)());
    const db = document.getElementById('dismiss-api-err-btn');
    if (db) db.addEventListener('click', () => { state.apiError = ''; renderOutputBox(); });
    const ob = document.getElementById('open-api-err-btn');
    if (ob) ob.addEventListener('click', openApiModal);
    return;
  }

  if (state.needsKey) {
    box.innerHTML = `
      <div class="space-y-3 text-xs text-[#2a2c36]">
        <p class="font-bold text-sm text-[#14151a]">Per migliorarlo qui serve una chiave API</p>
        <p>Se non ce l'hai, va bene la chat che usi già. Copio la tua richiesta con le istruzioni giuste e tu la incolli in Claude, Gemini o ChatGPT.</p>
        <div class="flex flex-wrap gap-2">
          <button type="button" id="copy-chat-btn" class="px-3 py-2 rounded-lg bg-[#14151a] text-white font-semibold">Copia per la chat</button>
          <button type="button" id="open-api-key-btn" class="px-3 py-2 rounded-lg bg-black/[0.07] text-[#14151a]">Inserisci chiave</button>
        </div>
      </div>`;
    document.getElementById('copy-chat-btn').addEventListener('click', copyForChat);
    document.getElementById('open-api-key-btn').addEventListener('click', openApiModal);
    return;
  }

  if (state.editingOutput && state.outputTab === 'optimized') { renderOutputEditor(box); return; }

  if (state.outputTab === 'optimized') {
    if (!state.optimizedText.trim()) {
      box.innerHTML = `<span class="text-[#80849a]">Premi <strong class="text-[#3d4050]">Migliora il prompt</strong> e qui trovi una versione più completa, adatta a quello che devi fare.</span>`;
    } else {
      const styleChanged = state.optimizedStyle && state.optimizedStyle !== settingsKey();
      const lastAi = !state.versions.length || (state.versions[state.versionIndex] || {}).ai;
      const warn = !styleChanged && state.optimizedStyle && lastAi ? rulesWarning(state.optimizedText, state.promptStyle) : '';
      const stale = isStaleOptimization(document.getElementById('prompt-input').value)
        ? '<p class="mb-3 text-xs font-semibold text-[#a86b00]">Hai cambiato la richiesta: questo prompt è di prima. Premi di nuovo “Migliora il prompt”.</p>' : '';
      box.innerHTML = stale + (warn ? `<p class="mb-3 text-xs font-semibold text-[#a86b00]">${escHtml(warn)}</p>` : '') + (styleChanged ? '<p class="mb-3 text-xs font-semibold text-[#a86b00]">Hai cambiato le impostazioni: premi di nuovo “Migliora il prompt” per applicarle.</p>' : '') + `<div class="whitespace-pre-wrap">${escHtml(state.optimizedText)}</div>`;
    }
  } else if (state.outputTab === 'diff') {
    if (!state.optimizedText.trim()) {
      box.innerHTML = `<span class="text-[#80849a]">Qui vedrai cosa cambia, dopo «Migliora il prompt».</span>`;
    } else {
      box.innerHTML = (state.diffNotes.length ? `<ul class="space-y-1 list-disc pl-4 text-xs text-[#2a2c36] mb-3">${state.diffNotes.map(n => `<li>${escHtml(n)}</li>`).join('')}</ul>` : '') + diffHtml();
    }
  } else {
    if (!state.verifyChecklist.length) {
      box.innerHTML = `<span class="text-[#80849a]">Qui compariranno le cose da controllare nella risposta, dopo «Migliora il prompt».</span>`;
    } else {
      box.innerHTML = `<ul class="space-y-2 text-xs text-[#2a2c36]">${state.verifyChecklist.map(c => `<li class="flex items-start gap-2"><span class="text-[#0b8a5c]">✓</span><span>${escHtml(c)}</span></li>`).join('')}</ul>`;
    }
  }
}

// Domande dell'AI: si risponde qui e si rigenera il prompt completo
function questionsHtml() {
  if (!state.questions.length) return '';
  return `<div class="rounded-xl bg-[#8b5cf6]/10 border border-[#8b5cf6]/35 p-3 space-y-2">
    <div class="text-xs font-bold text-[#6d3fd6]">Rispondi per completare il prompt</div>
    ${state.questions.map((q, i) => `<label class="block text-xs text-[#2a2c36]">${escHtml(q)}
      <input type="text" data-answer="${i}" value="${escHtml(state.answers[i] || '')}" class="mt-1 w-full rounded-lg bg-white border border-black/[0.07] px-3 py-2 text-sm text-[#14151a]" /></label>`).join('')}
    <button type="button" data-regenerate class="px-3 py-2 rounded-lg bg-[#14151a] text-white text-xs font-semibold">Rifallo con le risposte</button>
  </div>`;
}

function bindQuestions(box) {
  box.querySelectorAll('[data-answer]').forEach(inp => inp.addEventListener('input', () => { state.answers[inp.dataset.answer] = inp.value; }));
  const btn = box.querySelector('[data-regenerate]');
  if (btn) btn.addEventListener('click', () => {
    if (!answeredQuestions(document.getElementById('prompt-input').value.trim()).length) { showToast('Scrivi almeno una risposta.'); return; }
    optimizeWithGemini();
  });
}

// =========================================================================
// 6. OTTIMIZZAZIONE SOLO VIA GEMINI API (NESSUN LLM LOCALE)
// =========================================================================
