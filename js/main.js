// =========================================================================
function init() {
  loadState();
  updateApiStatusUI();

  // Navigazione tab
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Sincronizza checkbox esclusioni da localStorage
  document.querySelectorAll('.exclude-sub-chk').forEach(chk => {
    chk.checked = state.excludedSubs.has(chk.value);
    chk.addEventListener('change', () => {
      if (chk.checked) state.excludedSubs.add(chk.value);
      else state.excludedSubs.delete(chk.value);
      state.geminiDecision = null;
      state.selectedModelId = null;
      saveState();
      renderDashboard();
    });
  });

  // Priorità
  document.querySelectorAll('.priority-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.priority = btn.dataset.priority;
      state.geminiDecision = null;
      state.selectedModelId = null;
      document.querySelectorAll('.priority-btn').forEach(b => {
        b.className = b === btn
          ? 'priority-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-[#14151a] text-white transition-all'
          : 'priority-btn px-3 py-1.5 rounded-full text-xs font-medium bg-[#f0f1fa] text-[#666a7c] hover:text-[#14151a] border border-black/[0.07] transition-all';
      });
      renderDashboard();
    });
  });

  document.getElementById('allow-error-chk').addEventListener('change', e => { state.allowError = e.target.checked; state.geminiDecision = null; state.selectedModelId = null; renderDashboard(); });
  document.getElementById('large-ctx-chk').addEventListener('change', e => { state.largeCtx = e.target.checked; state.geminiDecision = null; state.selectedModelId = null; renderDashboard(); });
  document.getElementById('multi-agent-select').addEventListener('change', e => { state.multiAgentMode = e.target.value; renderDashboard(); });

  restoreDraft();
  initStyleControls();
  initModeControls();
  initRefine();
  initRequestCheck();
  initLibrary();
  initDictation();
  initGuide();
  initReview();
  initArchiveTools();

  document.getElementById('prompt-input').addEventListener('input', e => {
    const now = e.target.value;
    state.geminiDecision = null;
    // Un prompt nuovo riparte da zero; un ritocco conserva le scelte fatte
    if (state.selectedModelId && !isSamePrompt(state.selectedFor, now)) state.selectedModelId = null;
    if (state.categoryOverride && !isSamePrompt(state.categoryOverride.prompt, now)) state.categoryOverride = null;
    if (state.optimizedText && !isSamePrompt(state.optimizedFor, now)) resetOptimization();
    state.needsKey = false;
    renderDashboard();
    renderOutputBox();
  });
  // Pulisci si può annullare finché non si scrive altro
  let cleared = null;
  const clearBtn = document.getElementById('clear-prompt-btn');
  const setCleared = snap => { cleared = snap; clearBtn.textContent = snap ? 'Annulla pulizia' : 'Pulisci'; };
  document.getElementById('prompt-input').addEventListener('input', () => { if (cleared) setCleared(null); });
  clearBtn.addEventListener('click', () => {
    const input = document.getElementById('prompt-input');
    if (cleared) {
      input.value = cleared.raw;
      Object.assign(state, cleared.fields);
      setCleared(null);
    } else {
      if (!input.value.trim()) return;
      const keep = ['optimizedText', 'optimizedFor', 'diffNotes', 'verifyChecklist', 'questions', 'answers', 'answered', 'optimizedStyle', 'versions', 'versionIndex', 'geminiDecision', 'categoryOverride', 'selectedModelId', 'selectedFor'];
      setCleared({ raw: input.value, fields: Object.fromEntries(keep.map(k => [k, state[k]])) });
      input.value = '';
      resetOptimization();
      state.geminiDecision = null;
      state.categoryOverride = null;
      state.selectedModelId = null;
    }
    state.needsKey = false;
    state.apiError = '';
    renderDashboard();
    renderOutputBox();
  });

  document.getElementById('btn-optimize-api').addEventListener('click', optimizeWithGemini);

  document.querySelectorAll('.out-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.outputTab = btn.dataset.outTab;
      syncOutputTabsUI();
      renderOutputBox();
    });
  });

  document.getElementById('copy-output-btn').addEventListener('click', () => {
    const txt = currentPromptText();
    if (!txt) { showToast('Niente da copiare.'); return; }
    showToast(copyTextFallback(txt) ? 'Copiato negli appunti!' : 'Copia non riuscita.');
  });

  document.getElementById('category-select').addEventListener('change', e => {
    const raw = document.getElementById('prompt-input').value;
    state.categoryOverride = e.target.value ? { category: e.target.value, prompt: raw, by: 'user' } : null;
    state.selectedModelId = null;
    state.geminiDecision = null;
    renderDashboard();
  });
  document.getElementById('toggle-controls-btn').addEventListener('click', e => {
    const hidden = document.getElementById('controls-panel').classList.toggle('collapsed');
    e.currentTarget.setAttribute('aria-expanded', String(!hidden));
  });
  document.getElementById('toggle-gauge-btn').addEventListener('click', e => {
    const hidden = document.getElementById('gauge-card').classList.toggle('collapsed');
    e.currentTarget.setAttribute('aria-expanded', String(!hidden));
  });

  document.getElementById('eval-source-orig').addEventListener('click', () => switchEvalSource('original'));
  document.getElementById('eval-source-opt').addEventListener('click', () => switchEvalSource('optimized'));
  document.getElementById('quick-eval-toggle-btn').addEventListener('click', () => {
    switchEvalSource(state.evalSource === 'optimized' ? 'original' : 'optimized');
  });

  // Salva in Archivio
  document.getElementById('save-archive-btn').addEventListener('click', () => {
    const raw = document.getElementById('prompt-input').value.trim();
    if (!raw) { showToast('Scrivi prima un prompt.'); return; }
    const optimized = (state.optimizedText && state.optimizedFor === raw) ? state.optimizedText : '';
    openArchiveModal({ mode: 'save', raw, optimized });
  });
  initArchiveModal();
  window.__saveArchiveEntry = (raw, name) => {
    if (state.archive.length >= ARCHIVE_MAX) {
      showToast(`Archivio pieno (${ARCHIVE_MAX} prompt): elimina qualche voce prima di salvare.`);
      return;
    }
    const { top6, category, request } = rankTop6(raw);
    const aiPick = state.geminiDecision && top6.find(x => x.model.id === state.geminiDecision.primaryModelId);
    const own = !!state.optimizedText && state.optimizedFor === raw;
    const sel = (!state.selectedModelId && aiPick) || top6.find(x => x.model.id === state.selectedModelId) || top6[0];
    state.archive.unshift({
      id: String(Date.now()),
      name,
      category,
      raw,
      mode: state.mode,
      modeOptions: { ...state.modeOptions },
      categoryBy: state.mode === 'auto' ? (request.overriddenBy || '') : '',
      optimized: own ? state.optimizedText : '',
      diffNotes: own ? state.diffNotes : [],
      verifyChecklist: own ? state.verifyChecklist : [],
      questions: own ? state.questions : [],
      geminiDecision: own ? state.geminiDecision : null,
      model: sel ? sel.model.name : '—',
      date: new Date().toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    });
    const saved = saveState();
    renderArchive();
    showToast(saved ? 'Salvato in Archivio: «' + name + '»' : 'Attenzione: salvataggio non riuscito (memoria del browser piena o bloccata). L\'archivio vale solo per questa sessione.');
  };

  // Listino
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.platformFilter = btn.dataset.platform;
      document.querySelectorAll('.filter-btn').forEach(b => {
        b.className = b === btn
          ? 'filter-btn px-3 py-1.5 rounded-full text-xs font-semibold bg-[#14151a] text-white transition-all'
          : 'filter-btn px-3 py-1.5 rounded-full text-xs font-medium bg-[#f0f1fa] text-[#666a7c] border border-black/[0.07] hover:text-[#14151a] transition-all';
      });
      renderPricing();
    });
  });

  document.getElementById('reasoning-only-toggle').addEventListener('change', e => {
    state.reasoningOnly = e.target.checked;
    renderPricing();
  });

  document.querySelectorAll('.sort-th').forEach(th => {
    th.addEventListener('click', () => {
      const k = th.dataset.sort;
      if (state.sortKey === k) state.sortDir = state.sortDir === 'desc' ? 'asc' : 'desc';
      else { state.sortKey = k; state.sortDir = (k === 'intelligence') ? 'desc' : 'asc'; }
      renderPricing();
    });
  });

  document.querySelectorAll('.metric-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.chartMetric = btn.dataset.metric;
      document.querySelectorAll('.metric-btn').forEach(b => {
        b.className = b === btn
          ? 'metric-btn px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#14151a] text-white'
          : 'metric-btn px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#f0f1fa] text-[#666a7c] hover:text-[#14151a]';
      });
      renderPricing();
    });
  });

  ['calc-model', 'calc-runs', 'calc-cache', 'calc-in', 'calc-out'].forEach(id => {
    document.getElementById(id).addEventListener('input', renderCostCalculator);
  });

  // Flashcard
  document.getElementById('flashcard-wrapper').addEventListener('click', () => {
    document.getElementById('flashcard-inner').classList.toggle('rotate-y-180');
  });
  document.getElementById('fc-prev').addEventListener('click', () => {
    state.fcIndex = (state.fcIndex - 1 + state.fcOrder.length) % state.fcOrder.length;
    renderFlashcard();
  });
  document.getElementById('fc-next').addEventListener('click', () => {
    state.fcIndex = (state.fcIndex + 1) % state.fcOrder.length;
    renderFlashcard();
  });
  document.getElementById('fc-shuffle').addEventListener('click', () => {
    state.fcOrder.sort(() => Math.random() - 0.5);
    state.fcIndex = 0;
    renderFlashcard();
  });

  // Quiz
  document.getElementById('quiz-next-btn').addEventListener('click', generateQuizQuestion);
  document.getElementById('quiz-reset-btn').addEventListener('click', () => {
    state.quizScore = 0;
    state.quizStreak = 0;
    saveState();
    updateQuizHeader();
  });

  // Archivio
  document.getElementById('archive-search').addEventListener('input', renderArchive);
  document.getElementById('export-json-btn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(buildBackup(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'routerlab-copia.json';
    a.click();
    URL.revokeObjectURL(url);
  });
  document.getElementById('clear-archive-btn').addEventListener('click', (e) => {
    if (!state.clearArchiveArmed) {
      state.clearArchiveArmed = true;
      e.target.textContent = 'Conferma svuota';
      setTimeout(() => { state.clearArchiveArmed = false; e.target.textContent = 'Svuota'; }, 3000);
      return;
    }
    state.archive = [];
    state.clearArchiveArmed = false;
    e.target.textContent = 'Svuota';
    saveState();
    renderArchive();
    showToast('Archivio svuotato.');
  });

  // Modali
  document.getElementById('close-spec-modal').addEventListener('click', () => document.getElementById('spec-modal').classList.add('hidden'));
  document.getElementById('spec-modal').addEventListener('click', e => { if (e.target.id === 'spec-modal') e.target.classList.add('hidden'); });

  initApiModal();
  initThemeToggle();

  // Scorciatoie tastiera flashcard
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !(e.target && e.target.tagName === 'SELECT')) {
      ['spec-modal', 'api-modal', 'calib-modal', 'archive-modal', 'library-modal'].forEach(id => document.getElementById(id).classList.add('hidden'));
    }
    if (document.getElementById('tab-study').classList.contains('hidden')) return;
    // Non intercettare tastiera mentre l'utente scrive o usa un pulsante/campo
    const tag = (e.target && e.target.tagName) || '';
    if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(tag) || (e.target && e.target.isContentEditable)) return;
    if (e.key === 'ArrowRight') { state.fcIndex = (state.fcIndex + 1) % state.fcOrder.length; renderFlashcard(); }
    if (e.key === 'ArrowLeft') { state.fcIndex = (state.fcIndex - 1 + state.fcOrder.length) % state.fcOrder.length; renderFlashcard(); }
    if (e.key === ' ') { e.preventDefault(); document.getElementById('flashcard-inner').classList.toggle('rotate-y-180'); }
  });

  initCalibrationModal();

  // Render iniziali (con i dati incorporati); poi si ricarica da data/*.json
  loadExternalData().then(res => {
    state.selectedModelId = null;
    renderDashboard();
    renderPricing();
    renderCostCalculator();
    renderPricingMeta();
    if (!res.plans || !res.prices) {
      showToast('Listino/piani esterni non caricati: uso i dati incorporati.');
    }
  });
  renderPricingMeta();
  renderDashboard();
  renderOutputBox();
  renderPricing();
  renderCostCalculator();
  renderFlashcard();
  updateQuizHeader();
  generateQuizQuestion();
  renderArchive();
}

window.addEventListener('DOMContentLoaded', init);

function resetOptimization() {
  state.optimizedText = '';
  state.optimizedFor = '';
  state.diffNotes = [];
  state.verifyChecklist = [];
  state.questions = [];
  state.answers = {};
  state.answered = [];
  state.optimizedStyle = '';
  state.versions = [];
  state.versionIndex = 0;
  state.editingOutput = false;
  state.evalSource = 'original';
}

// Tema chiaro/scuro: scelta salvata; in assenza si segue la preferenza del sistema
function applyTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) {
    btn.setAttribute('aria-pressed', String(dark));
    btn.setAttribute('aria-label', dark ? 'Passa al tema chiaro' : 'Passa al tema scuro');
    document.getElementById('theme-icon-moon').classList.toggle('hidden', dark);
    document.getElementById('theme-icon-sun').classList.toggle('hidden', !dark);
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0b0c0e' : '#e9ecff');
}

function initThemeToggle() {
  applyTheme(document.documentElement.classList.contains('dark'));
  document.getElementById('theme-toggle-btn').addEventListener('click', () => {
    const dark = !document.documentElement.classList.contains('dark');
    applyTheme(dark);
    try { localStorage.setItem('routerlab_theme', dark ? 'dark' : 'light'); } catch (e) {}
    renderDashboard();
  });
  // Se l'utente non ha scelto, segue i cambi di preferenza del sistema
  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
      let saved = null;
      try { saved = localStorage.getItem('routerlab_theme'); } catch (err) {}
      if (!saved) { applyTheme(e.matches); renderDashboard(); }
    });
  }
}
