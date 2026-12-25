
function syncOutputTabsUI() {
  document.querySelectorAll('.out-tab-btn').forEach(b => {
    b.className = b.dataset.outTab === state.outputTab
      ? 'out-tab-btn px-2.5 py-1 rounded-full bg-[#14151a] text-white font-semibold transition-all'
      : 'out-tab-btn px-2.5 py-1 rounded-full text-[#666a7c] hover:text-[#14151a] transition-all';
  });
  markChoice('.out-tab-btn', b => b.dataset.outTab === state.outputTab);
}

// Segna per i lettori di schermo il pulsante scelto in un gruppo
function markChoice(selector, isOn, attr = 'aria-pressed') {
  document.querySelectorAll(selector).forEach(b => {
    if (attr === 'aria-pressed') b.setAttribute(attr, String(!!isOn(b)));
    else if (isOn(b)) b.setAttribute(attr, 'page');
    else b.removeAttribute(attr);
  });
}

function switchEvalSource(src) {
  if (src === 'optimized' && !state.optimizedText.trim()) {
    showToast('Prima premi “Migliora il prompt”.');
    return;
  }
  state.evalSource = src;
  state.selectedModelId = null;
  renderDashboard();
}

// =========================================================================
// 7. LISTINO, GRAFICO & SIMULATORE COSTI
// =========================================================================
function getFilteredSortedModels() {
  const list = MODELS.filter(m => {
    if (state.platformFilter !== 'all' && !m.platformGroups.includes(state.platformFilter)) return false;
    if (state.reasoningOnly && !m.reasoningOnly) return false;
    return true;
  });
  list.sort((a, b) => {
    const va = a[state.sortKey];
    const vb = b[state.sortKey];
    const an = va === null || va === undefined;
    const bn = vb === null || vb === undefined;
    if (an && bn) return 0;
    if (an) return 1;
    if (bn) return -1;
    return state.sortDir === 'asc' ? va - vb : vb - va;
  });
  return list;
}

function renderPricing() {
  const items = getFilteredSortedModels();
  const tbody = document.getElementById('pricing-table-body');
  tbody.innerHTML = items.map(m => `
    <tr class="hover:bg-black/[0.03] transition-colors">
      <td class="py-3 px-4">
        <button type="button" data-spec="${m.id}" class="font-bold text-[#14151a] hover:text-[#0b8a5c] text-left">${escHtml(m.name)}</button>
        <div class="flex flex-wrap gap-1 mt-1">
          ${m.platforms.map(p => `<span class="text-[10px] px-1.5 py-0.5 rounded bg-black/[0.05] text-[#3d4050]">${escHtml(p)}</span>`).join('')}
          ${m.reasoningOnly ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-[#ffca28]/15 text-[#a86b00]">Solo Rag.</span>` : ''}
        </div>
      </td>
      <td class="py-3 px-3 text-right font-mono text-[#14151a] font-semibold">${m.intelligence !== null ? m.intelligence : `<span class="text-[#80849a] text-xs">${m.intelLabel}</span>`}</td>
      <td class="py-3 px-3 text-right font-mono text-[#2a2c36]">${fmtUSD(m.input)}</td>
      <td class="py-3 px-3 text-right font-mono text-[#0b8a5c]">${fmtUSD(m.cache)}</td>
      <td class="py-3 px-3 text-right font-mono text-[#a86b00] font-semibold">${fmtUSD(m.output)}</td>
      <td class="py-3 px-3 text-right font-mono text-[#d9480f]" title="Costo medio di un lavoro lungo fatto in autonomia (Artificial Analysis)">${m.costPerTask !== null ? fmtUSD(m.costPerTask) : '—'}</td>
      <td class="py-3 px-3 text-right font-mono ${m.hallucinationPct !== null && m.hallucinationPct <= 20 ? 'text-[#0b8a5c]' : 'text-[#3d4050]'}">${m.hallucinationPct !== null ? m.hallucinationPct + '%' : '—'}</td>
      <td class="py-3 px-4 text-xs text-[#666a7c] hidden lg:table-cell max-w-xs">${escHtml(m.note)}</td>
    </tr>
  `).join('');

  if (!items.length) tbody.innerHTML = '<tr><td colspan="8" class="py-6 px-4 text-sm text-[#666a7c]">Qui non c\'è nessun modello. Scegli «Tutti» o togli «Solo Ragionamento».</td></tr>';

  tbody.querySelectorAll('[data-spec]').forEach(btn => {
    btn.addEventListener('click', () => openSpecModal(btn.dataset.spec));
  });

  document.querySelectorAll('.sort-th').forEach(th => {
    const sp = th.querySelector('.sort-indicator');
    th.setAttribute('aria-sort', th.dataset.sort !== state.sortKey ? 'none' : state.sortDir === 'asc' ? 'ascending' : 'descending');
    if (th.dataset.sort === state.sortKey) {
      sp.textContent = state.sortDir === 'asc' ? '↑' : '↓';
      sp.className = 'sort-indicator text-[#0b8a5c]';
    } else {
      sp.textContent = '↕';
      sp.className = 'sort-indicator text-[#9a9eb0]';
    }
  });

  // Grafico
  const chartData = items.filter(m => m[state.chartMetric] !== null).sort((a, b) => b[state.chartMetric] - a[state.chartMetric]);
  const maxV = Math.max(...chartData.map(m => m[state.chartMetric]), 1);
  const barColors = {
    output: 'from-[#34d399] to-[#a7f3d0]',
    costPerTask: 'from-[#6ee7b7] to-[#34d399]',
    intelligence: 'from-[#10d990] to-[#38bdf8]',
    hallucinationPct: 'from-[#8b5cf6] to-[#34d399]'
  };
  document.getElementById('chart-container').innerHTML = chartData.map(m => {
    const v = m[state.chartMetric];
    const pct = Math.max(4, (v / maxV) * 100);
    const lbl = state.chartMetric === 'intelligence' ? `${v} pt` : (state.chartMetric === 'hallucinationPct' ? `${v}%` : fmtUSD(v));
    return `
      <div class="space-y-1">
        <div class="flex justify-between text-xs">
          <span class="text-[#2a2c36] font-medium">${escHtml(m.name)}</span>
          <span class="font-mono text-[#3d4050]">${lbl}</span>
        </div>
        <div class="w-full h-2.5 rounded-full bg-[#f4f5fc] overflow-hidden border border-black/[0.07]">
          <div class="bar-fill h-full rounded-full bg-gradient-to-r ${barColors[state.chartMetric]}" style="width:${pct}%"></div>
        </div>
      </div>`;
  }).join('');
}

function renderCostCalculator() {
  const sel = document.getElementById('calc-model');
  if (!sel.options.length) {
    sel.innerHTML = MODELS.map(m => `<option value="${m.id}" class="bg-white">${escHtml(m.name)}</option>`).join('');
  }
  const m = MODELS.find(x => x.id === sel.value) || MODELS[0];
  const runs = Math.max(1, Number(document.getElementById('calc-runs').value) || 1);
  const cachePct = Math.min(100, Math.max(0, Number(document.getElementById('calc-cache').value) || 0)) / 100;
  const inTok = Math.max(1, Number(document.getElementById('calc-in').value) || 1000);
  const outTok = Math.max(1, Number(document.getElementById('calc-out').value) || 1000);
  const one = computeCostUsd(m, inTok, outTok, cachePct);
  const perPrompt = one.cost;
  const total = perPrompt * runs;
  const mult = one.price.tier ? Math.round((one.price.input / (m.input || 1)) * 100) / 100 : 1;

  document.getElementById('calc-result').innerHTML = `
    <div>
      <div class="text-[11px] text-[#666a7c]">Al mese con l'API (stima, non è l'abbonamento)</div>
      <div class="text-[10px] text-[#80849a]">${fmtUSD(perPrompt, 4)} / prompt ${one.price.tier ? '(listino alto ×' + mult + ' oltre ' + Math.round(one.price.tier / 1000) + 'K token)' : ''}</div>
    </div>
    <div class="font-mono text-2xl font-extrabold text-[#0b8a5c]">${fmtUSD(total)}</div>
  `;
}

// =========================================================================
// 8. FLASHCARD, QUIZ & ARCHIVIO
// =========================================================================
function renderFlashcard() {
  const m = MODELS[state.fcOrder[state.fcIndex]];
  document.getElementById('flashcard-counter').textContent = `${state.fcIndex + 1} / ${state.fcOrder.length}`;
  document.getElementById('fc-name').textContent = m.name;
  document.getElementById('fc-badge').classList.toggle('hidden', !m.reasoningOnly);
  document.getElementById('fc-platforms').innerHTML = m.platforms.map(p => `<span class="text-[11px] px-2 py-0.5 rounded-full bg-black/[0.05] text-[#2a2c36]">${escHtml(p)}</span>`).join('');
  document.getElementById('fc-back-name').textContent = m.name;
  document.getElementById('fc-back-intel').textContent = `v5.1: ${m.intelligence !== null ? m.intelligence : m.intelLabel}`;
  document.getElementById('fc-back-input').textContent = fmtUSD(m.input);
  document.getElementById('fc-back-output').textContent = fmtUSD(m.output);
  document.getElementById('fc-back-halluc').textContent = m.hallucinationPct !== null ? `${m.hallucinationPct}%` : 'N/D';
  document.getElementById('fc-back-task').textContent = m.costPerTask !== null ? fmtUSD(m.costPerTask) : 'N/D';
  document.getElementById('fc-back-note').textContent = m.note;
  document.getElementById('flashcard-inner').classList.remove('rotate-y-180');
}

function updateQuizHeader() {
  document.getElementById('quiz-score').textContent = `${state.quizScore} pt`;
  document.getElementById('quiz-streak').textContent = `🔥 ${state.quizStreak}`;
}

function generateQuizQuestion() {
  state.quizAnswered = false;
  const fb = document.getElementById('quiz-feedback');
  fb.classList.add('hidden');
  const isPrice = Math.random() > 0.5;
  let question, correct, options, explanation, badge;

  if (isPrice) {
    badge = 'Prezzi in dollari';
    const target = MODELS[Math.floor(Math.random() * MODELS.length)];
    const field = Math.random() > 0.4 ? 'output' : 'input';
    question = `Con ${target.name}, quanto costa 1M di token ${field === 'output' ? 'in uscita' : 'in ingresso'}?`;
    correct = fmtUSD(target[field]);
    const pool = [...new Set(MODELS.map(x => fmtUSD(x[field])))].filter(v => v !== correct).sort(() => Math.random() - 0.5);
    options = [correct, ...pool.slice(0, 3)].sort(() => Math.random() - 0.5);
    explanation = `${target.name}: ingresso ${fmtUSD(target.input)}, cache ${fmtUSD(target.cache)}, uscita ${fmtUSD(target.output)}.`;
  } else {
    badge = 'Quale scegli';
    const s = QUIZ_SCENARIOS[Math.floor(Math.random() * QUIZ_SCENARIOS.length)];
    question = s.q;
    correct = s.ans;
    const pool = MODELS.map(x => x.name).filter(n => n !== correct).sort(() => Math.random() - 0.5);
    options = [correct, ...pool.slice(0, 3)].sort(() => Math.random() - 0.5);
    explanation = s.why;
  }

  state.quizCurrent = { correct, explanation };
  document.getElementById('quiz-type-badge').textContent = badge;
  document.getElementById('quiz-question').textContent = question;
  const box = document.getElementById('quiz-options');
  box.innerHTML = options.map(o => `<button type="button" class="quiz-opt w-full text-left px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#eef0fb] border border-black/[0.07] text-xs sm:text-sm text-[#2a2c36]" data-opt="${escHtml(o)}">${escHtml(o)}</button>`).join('');
  box.querySelectorAll('.quiz-opt').forEach(b => b.addEventListener('click', () => handleQuizAnswer(b)));
}

function handleQuizAnswer(btn) {
  if (state.quizAnswered) return;
  state.quizAnswered = true;
  const ok = btn.dataset.opt === state.quizCurrent.correct;
  document.querySelectorAll('.quiz-opt').forEach(b => {
    b.disabled = true;
    if (b.dataset.opt === state.quizCurrent.correct) b.className = 'quiz-opt w-full text-left px-3.5 py-2.5 rounded-xl bg-[#10d990]/20 border border-[#10d990]/50 text-xs sm:text-sm text-[#0b8a5c] font-semibold';
    else if (b === btn && !ok) b.className = 'quiz-opt w-full text-left px-3.5 py-2.5 rounded-xl bg-rose-500/20 border border-rose-500/50 text-xs sm:text-sm text-rose-600';
    else b.classList.add('opacity-50');
  });
  if (ok) { state.quizScore += 10; state.quizStreak += 1; } else { state.quizStreak = 0; }
  const fb = document.getElementById('quiz-feedback');
  fb.className = `rounded-xl p-3 text-xs border ${ok ? 'bg-[#10d990]/10 border-[#10d990]/35 text-[#047857]' : 'bg-rose-500/10 border-rose-500/35 text-rose-700'}`;
  fb.innerHTML = `<strong>${ok ? 'Esatto!' : 'Risposta: ' + escHtml(state.quizCurrent.correct) + '.'}</strong> ${escHtml(state.quizCurrent.explanation)}`;
  fb.classList.remove('hidden');
  document.getElementById('quiz-next-btn').focus({ preventScroll: true }); // le risposte sono ora disattivate
  updateQuizHeader();
  saveState();
}

function renderArchive() {
  const q = (document.getElementById('archive-search').value || '').toLowerCase();
  const box = document.getElementById('archive-list');
  renderArchiveFilters();
  const items = state.archive
    .map((entry, realIdx) => ({ entry, realIdx }))
    .filter(({ entry: a }) => archiveMatches(a, archiveFilter, q));
  if (!items.length) {
    box.innerHTML = `<div class="text-xs text-[#80849a] italic py-6 text-center">${state.archive.length ? 'Non ho trovato niente con questa ricerca.' : 'Qui non c\'è ancora niente. Per tenerne uno premi «Salva» sotto la richiesta.'}</div>`;
    return;
  }
  const block = (label, text, idx, kind) => `
    <div class="rounded-lg bg-white border border-black/[0.06] p-2.5">
      <div class="flex items-center justify-between gap-2 mb-1">
        <span class="text-[10px] uppercase tracking-wider font-semibold text-[#666a7c]">${label}</span>
        <button type="button" data-copy-arc="${idx}" data-copy-kind="${kind}" class="text-[10.5px] font-semibold text-[#0b8a5c] hover:underline">Copia</button>
      </div>
      <div class="text-xs text-[#2a2c36] whitespace-pre-wrap max-h-28 overflow-y-auto leading-relaxed">${escHtml(text)}</div>
    </div>`;
  box.innerHTML = items.map(({ entry: a, realIdx }) => `
    <div class="arc-item rounded-xl bg-[#f4f5fc] border border-black/[0.07] p-3.5 space-y-2.5">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="text-sm font-bold text-[#14151a] truncate" title="Nome del prompt">${escHtml(a.name || suggestArchiveName(a.raw).name)}</div>
          <div class="flex flex-wrap items-center gap-2 text-[11px] mt-0.5">
            <span class="font-bold text-[#0b8a5c]">${escHtml(a.model || '—')}</span>
            <span class="text-[#80849a] font-mono">${escHtml(a.date || '')}</span>
            ${a.optimized ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-[#8b5cf6]/20 text-[#6d3fd6]">migliorato</span>' : ''}
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-fav-arc="${realIdx}" aria-pressed="${!!a.fav}" aria-label="Preferito" title="Preferito" class="px-2.5 py-1 rounded-lg bg-black/[0.05] hover:bg-black/[0.08] text-xs ${a.fav ? 'text-[#a86b00]' : 'text-[#666a7c]'}">${a.fav ? '★' : '☆'}</button>
          <button type="button" data-load-arc="${realIdx}" aria-label="Riapri il prompt" class="px-3 py-1 rounded-lg bg-black/[0.05] hover:bg-black/[0.08] text-xs text-[#14151a]">Riapri</button>
          <button type="button" data-ren-arc="${realIdx}" class="px-3 py-1 rounded-lg bg-black/[0.05] hover:bg-black/[0.08] text-xs text-[#14151a]">Rinomina</button>
          <button type="button" data-del-arc="${realIdx}" class="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs text-rose-600">Elimina</button>
        </div>
      </div>
      <div class="grid grid-cols-1 ${a.optimized ? 'md:grid-cols-2' : ''} gap-2.5">
        ${block('Prompt originale', a.raw, realIdx, 'raw')}
        ${a.optimized ? block('Prompt migliorato dall\'AI', a.optimized, realIdx, 'optimized') : ''}
      </div>
    </div>
  `).join('');
  box.querySelectorAll('[data-fav-arc]').forEach(btn => btn.addEventListener('click', () => toggleFavourite(Number(btn.dataset.favArc))));
  box.querySelectorAll('[data-copy-arc]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.archive[Number(btn.dataset.copyArc)];
      const txt = item && (btn.dataset.copyKind === 'optimized' ? item.optimized : item.raw);
      if (txt) showToast(copyTextFallback(txt) ? 'Copiato negli appunti!' : 'Copia non riuscita.');
    });
  });
  box.querySelectorAll('[data-load-arc]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.archive[Number(btn.dataset.loadArc)];
      if (!item) return;
      const cur = document.getElementById('prompt-input').value.trim();
      if (cur && cur !== (item.raw || '').trim() && !window.confirm('Quello che hai scritto adesso verrà sostituito. Vado avanti?')) return;
      document.getElementById('prompt-input').value = item.raw || '';
      state.optimizedText = item.optimized || '';
      state.optimizedFor = item.optimized ? (item.raw || '').trim() : '';
      state.diffNotes = item.diffNotes || [];
      state.verifyChecklist = item.verifyChecklist || [];
      state.questions = item.questions || [];
      state.answers = {};
      state.answered = [];
      state.optimizedStyle = '';
      state.versions = item.optimized ? [{ text: item.optimized, label: 'Dall\'archivio', notes: item.diffNotes || [], ai: false }] : [];
      state.versionIndex = 0;
      state.editingOutput = false;
      state.geminiDecision = item.geminiDecision || null;
      state.categoryOverride = item.categoryBy ? { category: item.category, prompt: item.raw, by: item.categoryBy } : null;
      setMode(item.mode, item.modeOptions);
      state.evalSource = 'original';
      state.selectedModelId = null;
      state.needsKey = false;
      state.apiError = '';
      forgetCleared();
      switchTab('dashboard');
      renderDashboard();
      renderOutputBox();
      renderReview();
      window.scrollTo(0, 0);
      showToast('Prompt riaperto.');
    });
  });
  box.querySelectorAll('[data-ren-arc]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.archive[Number(btn.dataset.renArc)];
      if (item) openArchiveModal({ mode: 'rename', index: Number(btn.dataset.renArc), raw: item.raw, name: item.name });
    });
  });
  box.querySelectorAll('[data-del-arc]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!window.confirm('Elimino questo prompt dall\'archivio? Poi non si può tornare indietro.')) return;
      state.archive.splice(Number(btn.dataset.delArc), 1);
      saveState();
      renderArchive();
      const next = box.querySelector(`[data-del-arc="${btn.dataset.delArc}"]`) || box.querySelector('[data-del-arc]');
      if (next) next.focus({ preventScroll: true });
      showToast('Prompt eliminato dall\'archivio.');
    });
  });
}

function openSpecModal(id) {
  const m = MODELS.find(x => x.id === id);
  if (!m) return;
  document.getElementById('spec-vendor').textContent = m.vendor;
  document.getElementById('spec-name').textContent = m.name;
  document.getElementById('spec-body').innerHTML = `
    <div class="flex flex-wrap gap-1.5">
      ${m.platforms.map(p => `<span class="px-2 py-0.5 rounded-full bg-black/[0.07] text-[#14151a] text-[11px]">${escHtml(p)}</span>`).join('')}
      ${m.reasoningOnly ? `<span class="px-2 py-0.5 rounded-full bg-[#ffca28]/20 text-[#a86b00] text-[11px]">Solo Ragionamento</span>` : ''}
    </div>
    <div class="grid grid-cols-3 gap-2 font-mono">
      <div class="rounded-xl bg-[#f4f5fc] p-2.5 border border-black/[0.07]"><div class="text-[10px] text-[#666a7c]">Input</div><div class="font-bold text-[#14151a]">${fmtUSD(m.input)}</div></div>
      <div class="rounded-xl bg-[#f4f5fc] p-2.5 border border-black/[0.07]"><div class="text-[10px] text-[#666a7c]">Cache</div><div class="font-bold text-[#0b8a5c]">${fmtUSD(m.cache)}</div></div>
      <div class="rounded-xl bg-[#f4f5fc] p-2.5 border border-black/[0.07]"><div class="text-[10px] text-[#666a7c]">Output</div><div class="font-bold text-[#a86b00]">${fmtUSD(m.output)}</div></div>
    </div>
    <div class="grid grid-cols-2 gap-2 font-mono text-[11px]">
      <div class="rounded-xl bg-[#f4f5fc] p-2.5 border border-black/[0.07]">AA v5.1: <strong class="text-[#14151a]">${m.intelligence !== null ? m.intelligence : m.intelLabel}</strong></div>
      <div class="rounded-xl bg-[#f4f5fc] p-2.5 border border-black/[0.07]">Risposte inventate: <strong class="text-[#a86b00]">${m.hallucinationPct !== null ? m.hallucinationPct + '%' : 'N/D'}</strong></div>
      <div class="rounded-xl bg-[#f4f5fc] p-2.5 border border-black/[0.07]">Briefcase Elo: <strong class="text-[#14151a]">${m.briefcaseElo || 'N/D'}</strong></div>
      <div class="rounded-xl bg-[#f4f5fc] p-2.5 border border-black/[0.07]">Contesto: <strong class="text-[#14151a]">${escHtml(m.context)}</strong></div>
    </div>
    <p class="text-[#3d4050] leading-relaxed">${escHtml(m.note)}</p>
  `;
  document.getElementById('spec-modal').classList.remove('hidden');
}

/* Il tasto Indietro del telefono torna alla schermata prima invece di uscire. leggi() fotografa la schermata, rimetti(foto) la ridisegna; restituisce la funzione da chiamare prima di cambiare schermata. */
function tornaIndietro(leggi, rimetti) {
  const pila = [], base = (history.state && history.state.passo) || 0;
  addEventListener('popstate', e => { const n = ((e.state && e.state.passo) || 0) - base; if (n >= pila.length) return; const v = pila[Math.max(0, n)]; pila.length = Math.max(0, n); rimetti(v || null); });
  return () => { pila.push(leggi()); try { history.pushState({ passo: base + pila.length }, ''); } catch { pila.pop(); } };
}
let _segnaScheda = null;
const schedaOra = () => ((document.querySelector('.tab-panel:not(.hidden)') || {}).id || 'tab-dashboard').slice(4);
function switchTab(name) {
  if (!_segnaScheda) _segnaScheda = tornaIndietro(schedaOra, v => mostraScheda(v || 'dashboard'));
  if (schedaOra() !== name) _segnaScheda();
  mostraScheda(name);
}
function mostraScheda(name) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.add('hidden'));
  document.getElementById(`tab-${name}`).classList.remove('hidden');
  document.querySelectorAll('.tab-btn').forEach(b => {
    b.className = b.dataset.tab === name
      ? 'tab-btn px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-all whitespace-nowrap bg-[#14151a] text-white shadow-sm'
      : 'tab-btn px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all whitespace-nowrap text-[#666a7c] hover:text-[#14151a]';
  });
  markChoice('.tab-btn', b => b.dataset.tab === name, 'aria-current');
}

// =========================================================================
// 9. INIT


// =========================================================================
// 10. PROVENIENZA LISTINO E PIANI + CALIBRAZIONE CONSUMO
// =========================================================================
function renderPricingMeta() {
  const box = document.getElementById('pricing-meta');
  if (!box) return;
  const src = PRICE_META.source || {};
  const priceLine = PRICE_META.loaded
    ? `<span class="text-[#0b8a5c] font-semibold">Listino API aggiornato al ${escHtml(PRICE_META.updatedAt || '?')}</span> <span class="text-[#666a7c]">(controllato da solo ogni giorno · fonte: ${escHtml(src.name || 'non indicata')})</span>`
    : `<span class="text-[#a86b00] font-semibold">Uso i prezzi salvati nell'app</span> <span class="text-[#666a7c]">(non ho caricato data/prices.json, quindi potrebbero essere vecchi)</span>`;
  const planRows = Object.keys(PLANS || {}).map(g => {
    const p = PLANS[g];
    const price = planStatusLabel(p.priceStatus);
    const mod = planStatusLabel(p.modelsStatus);
    const color = st => st.cls === 'ok' ? 'text-[#0b8a5c]' : 'text-[#a86b00]';
    return `<tr class="border-t border-black/[0.07]">
      <td class="py-1.5 pr-3 font-semibold text-[#14151a] whitespace-nowrap">${escHtml(p.label)}</td>
      <td class="py-1.5 pr-3 font-mono text-[#2a2c36] whitespace-nowrap">${fmtUSD(p.priceUsd)}/mese <span class="${color(price)} text-[10px]">${price.text}</span></td>
      <td class="py-1.5 pr-3 whitespace-nowrap"><span class="${color(mod)} text-[11px]">elenco modelli ${mod.text}</span></td>
      <td class="py-1.5 text-[#666a7c] text-[11px]">${escHtml((p.limits && p.limits.summary) || '')}</td>
    </tr>`;
  }).join('');
  box.innerHTML = `
    <div class="text-xs">${priceLine}</div>
    <p class="text-[11px] text-[#80849a]">I prezzi API vengono ricontrollati ogni giorno in automatico (con GitHub) e si aggiornano da soli. Prezzi, modelli e limiti dei piani invece sono scritti a mano. Dove c'è "non verificato" vuol dire che non ho controllato una fonte ufficiale.</p>
    <div class="overflow-x-auto"><table class="w-full text-xs">${planRows}</table></div>`;
}

let calibGroup = null;

function openCalibrationModal(group) {
  if (!PLANS || !PLANS[group]) { showToast('Piano non disponibile.'); return; }
  calibGroup = group;
  document.getElementById('calib-plan').textContent = PLANS[group].label + ' · ' + (PLANS[group].limits && PLANS[group].limits.summary ? PLANS[group].limits.summary : '');
  document.getElementById('calib-window').innerHTML = getPlanWindows(group).map(w => `<option value="${escHtml(w.id)}">${escHtml(w.label)}</option>`).join('');
  const accessible = MODELS.filter(m => m.platformGroups.includes(group));
  const list = accessible.length ? accessible : MODELS;
  document.getElementById('calib-model').innerHTML = list.map(m => `<option value="${escHtml(m.id)}">${escHtml(m.name)}</option>`).join('');
  const sel = list.find(m => m.id === state.selectedModelId);
  if (sel) document.getElementById('calib-model').value = sel.id;
  document.getElementById('calib-error').classList.add('hidden');
  renderCalibrationList();
  document.getElementById('calib-modal').classList.remove('hidden');
  document.getElementById('calib-in').focus();
}

function renderCalibrationList() {
  const g = calibGroup;
  if (!g) return;
  const all = (state.calibration && state.calibration[g]) || [];
  const windows = getPlanWindows(g);
  const sum = windows.map(w => {
    const k = usdPerPercent(g, w.id);
    if (!k) return `<div><span class="text-[#666a7c]">${escHtml(w.label)}:</span> <span class="text-[#80849a]">nessuna misura</span></div>`;
    return `<div><span class="text-[#666a7c]">${escHtml(w.label)}:</span> <span class="font-mono text-[#14151a]">1% ≈ ${fmtUSD(k.mid, 4)} di costo API</span> <span class="text-[#80849a]">(${fmtUSD(k.lo, 4)}–${fmtUSD(k.hi, 4)} · ${k.n} ${k.n === 1 ? 'misura, può sbagliare di ±40%' : 'misure'})</span></div>`;
  }).join('');
  document.getElementById('calib-summary').innerHTML = sum;
  const box = document.getElementById('calib-list');
  if (!all.length) { box.innerHTML = '<div class="text-[#80849a] italic">Non hai ancora fatto misure.</div>'; return; }
  box.innerHTML = all.map((e, i) => {
    const m = MODELS.find(x => x.id === e.modelId);
    const w = windows.find(x => x.id === e.window);
    return `<div class="flex items-center justify-between gap-2 rounded-lg bg-[#f4f5fc] border border-black/[0.07] px-3 py-2">
      <div class="min-w-0 text-[#3d4050]"><span class="font-semibold text-[#14151a]">${escHtml(m ? m.name : e.modelId)}</span> · ${escHtml(w ? w.label : e.window)} · ${Number(e.inTok).toLocaleString('it-IT')}/${Number(e.outTok).toLocaleString('it-IT')} tok → <span class="font-mono text-[#a86b00]">+${escHtml(String(Math.round(e.pct * 100) / 100).replace('.', ','))}%</span> <span class="text-[#80849a]">(API ${fmtUSD(e.usd, 4)}${e.note ? ' · ' + escHtml(e.note) : ''})</span></div>
      <button type="button" data-del-calib="${i}" aria-label="Elimina misura" class="shrink-0 px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-600">✕</button>
    </div>`;
  }).join('');
  box.querySelectorAll('[data-del-calib]').forEach(b => b.addEventListener('click', () => {
    removeCalibrationEntry(g, Number(b.dataset.delCalib));
    saveState();
    renderCalibrationList();
    renderDashboard();
  }));
}

function initCalibrationModal() {
  const modal = document.getElementById('calib-modal');
  const close = () => modal.classList.add('hidden');
  document.getElementById('close-calib-modal').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target.id === 'calib-modal') close(); });
  // il pulsante nel riquadro del consumo viene ricreato a ogni render: delegazione sul documento
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-open-calibration]');
    if (b) openCalibrationModal(b.dataset.openCalibration);
  });
  document.getElementById('calib-use-current').addEventListener('click', () => {
    const raw = document.getElementById('prompt-input').value.trim();
    if (!raw) { showToast('Prima scrivi un prompt nella scheda Consiglio.'); return; }
    const m = MODELS.find(x => x.id === document.getElementById('calib-model').value);
    if (!m) return;
    const { category } = rankTop6(raw);
    const eff = computeEffort(m, raw, category);
    const est = estimatePromptCost(m, raw, eff, category);
    document.getElementById('calib-in').value = est.inTok;
    document.getElementById('calib-out').value = est.outTok;
    showToast('Ho messo i numeri stimati. Se conosci quelli veri, scrivili tu.');
  });
  document.getElementById('calib-form').addEventListener('submit', e => {
    e.preventDefault();
    const num = id => { const v = document.getElementById(id).value; return v === '' ? NaN : Number(v); };
    const err = addCalibrationEntry({
      group: calibGroup,
      windowId: document.getElementById('calib-window').value,
      modelId: document.getElementById('calib-model').value,
      inTok: num('calib-in'), outTok: num('calib-out'),
      pctBefore: num('calib-before'), pctAfter: num('calib-after'),
      note: document.getElementById('calib-note').value
    });
    const errEl = document.getElementById('calib-error');
    if (err) { errEl.textContent = err; errEl.classList.remove('hidden'); return; }
    errEl.classList.add('hidden');
    const ok = saveState();
    ['calib-in', 'calib-out', 'calib-before', 'calib-after', 'calib-note'].forEach(id => { document.getElementById(id).value = ''; });
    renderCalibrationList();
    renderDashboard();
    showToast(ok ? 'Misura salvata.' : 'Non sono riuscito a salvarla, resta solo finché non chiudi la pagina.');
  });
}

// =========================================================================
// NOME DEI PROMPT IN ARCHIVIO (proposto da natura e contenuto, modificabile)
// =========================================================================
function archiveNature(category) {
  const c = category || '';
  if (/Social|Uso generale/.test(c)) return c.startsWith('Social') ? 'Creativo' : 'Generale';
  if (/Creazione/.test(c)) return 'Multimediale';
  if (/Coding|Architettura|Dati|Automazioni/.test(c)) return 'Tecnico';
  if (/Scienza|Documenti|Ricerca|News/.test(c)) return 'Analitico';
  if (/Immagini|Video/.test(c)) return 'Multimediale';
  return 'Generale';
}

function suggestArchiveName(raw) {
  const text = String(raw || '').replace(/\s+/g, ' ').trim();
  let nature = 'Generale';
  try { nature = archiveNature(detectCategory(text)); } catch (e) {}
  // Se il prompt è di scrittura (email, articolo, lettera...) è più creativo che generale
  if (nature === 'Generale' && /\b(scrivi|articolo|lettera|email|racconto|post|slogan|poesia|storia)\b/i.test(text)) nature = 'Creativo';
  const stop = new Set(['per','favore','puoi','potresti','vorrei','fammi','fai','mi','un','una','uno','il','lo','la','le','i','gli','di','del','della','dei','che','e','a','da','in','con','su','questo','questa']);
  const words = text.replace(/[^\p{L}\p{N}\s'-]/gu, ' ').split(' ').filter(Boolean);
  const core = words.filter((w, i) => i > 0 || !stop.has(w.toLowerCase()));
  const picked = [];
  for (const w of core) { if (stop.has(w.toLowerCase()) && picked.length === 0) continue; picked.push(w); if (picked.length >= 6) break; }
  let summary = picked.join(' ');
  if (summary) summary = summary.charAt(0).toUpperCase() + summary.slice(1);
  const name = (nature + (summary ? ' · ' + summary : '')).slice(0, 60);
  return { name, nature };
}

let archiveModalCtx = null;

function openArchiveModal(ctx) {
  archiveModalCtx = ctx;
  const sug = suggestArchiveName(ctx.raw);
  document.getElementById('archive-modal-title').textContent = ctx.mode === 'rename' ? 'Rinomina prompt' : 'Salva in Archivio';
  document.getElementById('archive-name-input').value = ctx.name || sug.name;
  document.getElementById('archive-nature').textContent = '(tipo: ' + sug.nature.toLowerCase() + ')';
  document.getElementById('archive-preview').textContent = ctx.raw;
  const optWrap = document.getElementById('archive-opt-wrap');
  const opt = ctx.mode === 'save' ? ctx.optimized : '';
  optWrap.classList.toggle('hidden', !opt);
  document.getElementById('archive-opt-preview').textContent = opt || '';
  document.getElementById('archive-error').classList.add('hidden');
  document.getElementById('archive-modal').classList.remove('hidden');
  const inp = document.getElementById('archive-name-input');
  inp.focus(); inp.select();
}

function initArchiveModal() {
  const modal = document.getElementById('archive-modal');
  const close = () => { modal.classList.add('hidden'); archiveModalCtx = null; };
  document.getElementById('close-archive-modal').addEventListener('click', close);
  document.getElementById('archive-cancel-btn').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target.id === 'archive-modal') close(); });
  document.getElementById('archive-name-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('archive-confirm-btn').click(); }
  });
  document.getElementById('archive-confirm-btn').addEventListener('click', () => {
    const ctx = archiveModalCtx;
    if (!ctx) return;
    const name = document.getElementById('archive-name-input').value.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!name) { const er = document.getElementById('archive-error'); er.textContent = 'Scrivi un nome.'; er.classList.remove('hidden'); return; }
    if (ctx.mode === 'rename') {
      const item = state.archive[ctx.index];
      if (item) { item.name = name; saveState(); renderArchive(); showToast('Prompt rinominato.'); }
    } else {
      window.__saveArchiveEntry(ctx.raw, name);
    }
    close();
  });
}
