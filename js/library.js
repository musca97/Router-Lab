// =========================================================================
// MODELLI PRONTI, PROFILI PERSONALI, DETTATURA, BOZZA
// =========================================================================
// I campi {{…}} diventano caselle da riempire sotto la richiesta.
const TEMPLATES = [
  { mode: 'app', name: 'App nuova', desc: 'Da un\'idea a una prima versione che funziona', text: 'Crea un\'app per {{a cosa serve}}.\nPer chi è: {{chi la usa}}.\nCosa deve fare, dalla più importante:\n1. {{funzione principale}}\n2. {{seconda funzione}}\nAspetto: semplice, leggibile, si capisce a colpo d\'occhio.\nParti da una prima versione piccola ma completa e provala prima di dirmi che è pronta.' },
  { mode: 'app', name: 'Sito vetrina', desc: 'Per un\'attività o un negozio', text: 'Crea un sito per {{nome e tipo di attività}} a {{città}}.\nObiettivo: chi lo visita deve {{telefonare, prenotare, comprare…}}.\nPagine: {{home, prodotti, contatti…}}.\nDeve funzionare bene sul telefono. Dove mancano testi o foto usa segnaposto evidenti, senza inventare dati.' },
  { mode: 'app', name: 'Correggi un problema', desc: 'Quando qualcosa non funziona', text: 'Nella mia app {{nome o cartella}} c\'è un problema.\nCosa succede adesso: {{cosa vedi}}.\nCosa dovrebbe succedere: {{cosa ti aspetti}}.\nQuando succede: {{passaggi per rifarlo}}.\nPrima trova la causa e spiegamela in parole semplici, poi fai la modifica più piccola che la risolve e verifica che il resto funzioni ancora.' },
  { mode: 'app', name: 'Controllo completo', desc: 'Cerca difetti in un\'app che esiste', text: 'Controlla la mia app {{nome o cartella}} e trova i difetti veri.\nProvala come farebbe un utente, su computer e telefono.\nPer ogni difetto dimmi: cosa succede, come rifarlo, quanto è grave.\nNon correggere ancora: prima dammi l\'elenco in ordine di gravità.' },
  { mode: 'immagine', name: 'Foto di prodotto', desc: 'Pulita, per negozio o social', text: 'Foto di prodotto di {{prodotto}}, {{materiale e colore}}.\nAmbiente: {{tavolo di legno, sfondo neutro…}}.\nInquadratura: frontale, leggermente dall\'alto, prodotto intero e a fuoco.\nLuce: naturale e morbida da sinistra.\nForma, colore e dettagli del prodotto devono restare fedeli.' },
  { mode: 'immagine', name: 'Locandina', desc: 'Eventi, offerte, avvisi', text: 'Locandina per {{evento o offerta}}.\nScritta principale: "{{titolo}}".\nAltre scritte: "{{data, luogo, contatti}}".\nColori: {{colori}}.\nTitolo leggibile da lontano, poche scritte, molto spazio libero.' },
  { mode: 'immagine', name: 'Logo', desc: 'Simbolo semplice e riconoscibile', text: 'Logo per {{nome}}, che si occupa di {{attività}}.\nCarattere: {{artigianale, moderno, elegante…}}.\nColori: {{colori}}.\nForma semplice, riconoscibile anche piccola, su sfondo bianco. Deve funzionare anche in bianco e nero.' },
  { mode: 'video', name: 'Spot di prodotto', desc: 'Breve, una scena sola', text: 'Spot per {{prodotto}}.\nAzione: {{cosa succede nella scena}}.\nAmbiente: {{dove}}.\nMovimento di camera: lento avvicinamento fino al dettaglio.\nLuce: calda, naturale.\nIl prodotto resta uguale dall\'inizio alla fine. Chiusura con il prodotto fermo e ben visibile.' },
  { mode: 'video', name: 'Reel con parlato', desc: 'Una persona parla in camera', text: 'Video di una persona che parla in camera di {{argomento}}.\nPersona: {{aspetto e abbigliamento}}.\nAmbiente: {{dove}}.\nDice, in italiano: "{{frase da dire}}".\nMovimento di camera: fissa, mezzo busto.\nLuce: naturale, morbida.' },
  { mode: 'video', name: 'Animare una foto', desc: 'Da immagine a video', text: 'Anima la foto che allego.\nAzione: {{cosa si deve muovere}}.\nMovimento di camera: {{fermo, lento avvicinamento…}}.\nNon cambiare volto, oggetti, colori e sfondo: si muove solo quello che ho indicato.', options: { partenza: 'Una mia foto' } },
  { mode: 'documento', name: 'Preventivo', desc: 'Con voci e totale', text: 'Prepara un preventivo di {{la tua attività}} per {{cliente}}.\nLavoro: {{descrizione del lavoro}}.\nVoci e prezzi: {{voci con importi}}.\nValidità: {{giorni}}.\nTabella con quantità, prezzo e totale. Controlla le somme. Se manca un dato, lascia uno spazio evidente.', options: { tipo: 'Preventivo' } },
  { mode: 'documento', name: 'Lettera formale', desc: 'Reclami, richieste, disdette', text: 'Scrivi una lettera formale a {{destinatario}}.\nMotivo: {{cosa è successo o cosa chiedi}}.\nDate e riferimenti: {{date, numeri di pratica}}.\nCosa chiedo: {{richiesta precisa}}.\nTono fermo ma educato. Non citare leggi se non sei sicuro: segnalamelo a parte.', options: { tipo: 'Lettera', tono: 'Formale' } },
  { mode: 'documento', name: 'Presentazione', desc: 'Slide con una idea ciascuna', text: 'Prepara una presentazione su {{argomento}} per {{pubblico}}.\nObiettivo: alla fine devono {{capire, decidere, comprare…}}.\nNumero di slide: {{numero}}.\nOgni slide: un titolo che dice il concetto e al massimo 3 punti brevi.', options: { tipo: 'Presentazione', file: 'PowerPoint' } },
  { mode: 'testo', name: 'Email a un cliente', desc: 'Chiara e cortese', text: 'Scrivi una mail a {{cliente}} per {{motivo}}.\nPunti da dire: {{punti}}.\nCosa voglio che faccia: {{azione}}.\nCorta, gentile, senza frasi fatte. Aggiungi l\'oggetto.', options: { tipo: 'Email' } },
  { mode: 'testo', name: 'Post social', desc: 'La prima frase ti fa fermare', text: 'Scrivi un post per {{Instagram, Facebook…}} su {{argomento}}.\nPer chi è: {{pubblico}}.\nObiettivo: {{vendere, far conoscere…}}.\nPrima frase che incuriosisce, testo breve, invito finale. Dammi 3 versioni diverse.', options: { tipo: 'Post social' } },
  { mode: 'testo', name: 'Descrizione prodotto', desc: 'Per negozio online', text: 'Scrivi la descrizione di {{prodotto}} per il negozio online.\nCaratteristiche vere: {{materiale, misure, lavorazione}}.\nPer chi è: {{cliente tipo}}.\nPrima il motivo per volerlo, poi le caratteristiche in elenco. Non aggiungere qualità che non ho indicato.', options: { tipo: 'Descrizione prodotto' } },
  { mode: 'canzone', name: 'Canzone per Suno', desc: 'Stile e testo separati', text: 'Scrivi una canzone su {{tema}}.\nDedicata a: {{persona o situazione}}.\nImmagini o frasi da usare: {{parole tue}}.\nDammi separati STILE e TESTO, con [Verse], [Chorus] e [Bridge]. Ritornello facile da ricordare.' },
  { mode: 'automazione', name: 'Avviso automatico', desc: 'Quando succede qualcosa, avvisami', text: 'Quando {{cosa succede}}, avvisami su {{Telegram, email…}}.\nNel messaggio voglio: {{informazioni}}.\nIn caso di errore: riprova una volta, poi avvisami.\nEvita i doppioni. Provala prima con dati finti.' },
  { mode: 'automazione', name: 'Riepilogo giornaliero', desc: 'Ogni giorno alla stessa ora', text: 'Ogni giorno alle {{ora}} prepara un riepilogo di {{email, vendite, notizie…}} e mandamelo su {{dove}}.\nMassimo {{numero}} punti, i più importanti per primi.\nSe non c\'è niente di nuovo, non inviare nulla.', options: { avvio: 'A orari fissi' } },
  { mode: 'auto', name: 'Capire una cosa', desc: 'Te la spiega al tuo livello', text: 'Spiegami {{argomento}} come se fossi {{principiante, studente…}}.\nMi serve per {{motivo}}.\nUsa un esempio concreto, poi fammi 3 domande per vedere se ho capito.' },
  { mode: 'auto', name: 'Scegliere tra opzioni', desc: 'Confronto e consiglio', text: 'Devo scegliere tra {{opzione A}} e {{opzione B}}.\nPer me conta soprattutto: {{criteri}}.\nBudget: {{budget}}.\nFai una tabella di confronto con fonti recenti, poi dimmi quale sceglieresti e in quale caso cambieresti idea.' }
];

const PROFILES_MAX = 12;

function sanitizeProfile(p) {
  if (!p || typeof p !== 'object' || typeof p.name !== 'string' || !p.name.trim()) return null;
  const mode = sanitizeMode(p.mode);
  return {
    id: String(p.id || Date.now() + Math.random()).slice(0, 40), name: p.name.trim().slice(0, 30), mode,
    modeOptions: sanitizeModeOptions(mode, p.modeOptions), style: sanitizeStyle(p.style),
    note: typeof p.note === 'string' ? p.note.trim().slice(0, 600) : ''
  };
}
function activeProfile() { return state.profiles.find(p => p.id === state.profileId) || null; }

function useProfile(id) {
  const p = state.profiles.find(x => x.id === id);
  if (!p) return;
  state.categoryOverride = null;
  state.promptStyle = sanitizeStyle(p.style);
  setMode(p.mode, p.modeOptions);
  state.profileId = p.id;
  afterSetupChange();
}

function afterSetupChange() {
  state.selectedModelId = null;
  state.geminiDecision = null;
  saveState();
  renderModeControls();
  renderStyleControls();
  renderDashboard();
  renderOutputBox();
}

function useTemplate(t) {
  const input = document.getElementById('prompt-input');
  if (input.value.trim() && !window.confirm('Quello che hai scritto adesso verrà sostituito. Vado avanti?')) return false;
  state.categoryOverride = null;
  setMode(t.mode, t.options || {});
  input.value = t.text;
  input.dispatchEvent(new Event('input'));
  closeLibrary();
  switchTab('dashboard');
  const first = document.querySelector('#input-fill input');
  if (first) first.focus(); else input.focus();
  return true;
}

// Le voci dell'archivio con campi {{…}} sono modelli dell'utente
function ownTemplates() {
  return state.archive.filter(a => /\{\{[^{}]+\}\}/.test(a.raw)).map(a => ({ mode: a.mode || 'auto', options: a.modeOptions, name: a.name || 'Senza nome', desc: 'Dal tuo archivio', text: a.raw, own: true }));
}

let libraryTab = 'templates';
let libraryMode = 'tutti';
let libraryFocusBack = null;
function openLibrary(tab) {
  libraryTab = tab || 'templates';
  libraryMode = state.mode === 'auto' ? 'tutti' : state.mode;
  libraryFocusBack = document.activeElement;
  document.getElementById('library-modal').classList.remove('hidden');
  renderLibrary();
  document.getElementById('close-library').focus();
}
function closeLibrary() {
  document.getElementById('library-modal').classList.add('hidden');
  if (libraryFocusBack && libraryFocusBack.focus) libraryFocusBack.focus();
}

function renderLibrary() {
  const chip = (attr, on, name) => `<button type="button" ${attr} aria-pressed="${on}" class="${on ? CHIP_ON : CHIP_OFF}">${escHtml(name)}</button>`;
  document.getElementById('library-tabs').innerHTML = chip('data-lib-tab="templates"', libraryTab === 'templates', 'Modelli pronti') + chip('data-lib-tab="profiles"', libraryTab === 'profiles', 'I miei profili');
  const body = document.getElementById('library-body');
  if (libraryTab === 'profiles') { renderProfilesTab(body); return; }
  const all = ownTemplates().concat(TEMPLATES);
  const list = all.filter(t => libraryMode === 'tutti' || t.mode === libraryMode);
  body.innerHTML = `
    <div class="flex flex-wrap gap-1.5">${chip('data-lib-mode="tutti"', libraryMode === 'tutti', 'Tutti')}${Object.entries(MODES).map(([k, m]) => chip(`data-lib-mode="${k}"`, libraryMode === k, k === 'auto' ? 'Altro' : m.name)).join('')}</div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${list.map(t => `
      <button type="button" data-template="${all.indexOf(t)}" class="text-left rounded-xl bg-[#f4f5fc] hover:bg-[#e3e6f8] border border-black/[0.07] p-3">
        <span class="block text-sm font-bold text-[#14151a]">${escHtml(t.name)}</span>
        <span class="block text-xs text-[#666a7c] mt-0.5">${escHtml(t.desc)}</span>
      </button>`).join('') || '<p class="text-xs text-[#666a7c]">Qui non ci sono ancora modelli.</p>'}</div>
    <p class="text-xs text-[#666a7c]">Vuoi un modello tuo? Scrivi nella richiesta un campo tra doppie graffe, per esempio {{cliente}}, e premi Salva: lo ritrovi qui.</p>`;
  body.querySelectorAll('[data-template]').forEach(b => b.addEventListener('click', () => useTemplate(all[Number(b.dataset.template)])));
}

function renderProfilesTab(body) {
  body.innerHTML = `
    <p class="text-xs text-[#3d4050]">Un profilo si ricorda il tipo di lavoro, le scelte e le impostazioni del prompt, e le cose che l'AI deve sapere sempre. Lo riprendi con un tocco.</p>
    <div class="space-y-2">${state.profiles.map(p => `
      <div class="rounded-xl bg-[#f4f5fc] border border-black/[0.07] p-3 flex flex-wrap items-center justify-between gap-2">
        <div class="min-w-0"><div class="text-sm font-bold text-[#14151a]">${escHtml(p.name)}</div>
        <div class="text-xs text-[#666a7c]">${escHtml([MODES[p.mode].name].concat(Object.values(p.modeOptions), STYLE_OPTIONS.freedom.values[p.style.freedom].name, styleSummary(p.style) || []).join(' · '))}</div>
        ${p.note ? `<div class="text-xs text-[#3d4050] mt-1">${escHtml(p.note)}</div>` : ''}</div>
        <div class="flex gap-2"><button type="button" data-profile-use="${escHtml(p.id)}" class="px-3 py-1.5 rounded-lg bg-[#14151a] text-white text-xs font-semibold">Usa</button>
        <button type="button" data-profile-del="${escHtml(p.id)}" class="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs text-rose-600">Elimina</button></div>
      </div>`).join('') || '<p class="text-xs text-[#666a7c]">Non hai ancora profili.</p>'}</div>
    <div class="rounded-xl border border-black/[0.07] p-3 space-y-2">
      <div class="text-xs font-bold text-[#14151a]">Salva le impostazioni di adesso</div>
      <p class="text-xs text-[#666a7c]">${escHtml([MODES[state.mode].name].concat(Object.values(state.modeOptions), STYLE_OPTIONS.freedom.values[state.promptStyle.freedom].name, styleSummary(state.promptStyle) || []).join(' · '))}</p>
      <label class="block text-xs text-[#2a2c36]">Nome<input id="profile-name" type="text" maxlength="30" placeholder="Es. Spot ceramica" class="mt-1 w-full rounded-lg bg-white border border-black/[0.07] px-3 py-2 text-sm text-[#14151a]" /></label>
      <label class="block text-xs text-[#2a2c36]">Da ricordare sempre (facoltativo)<textarea id="profile-note" rows="3" maxlength="600" placeholder="Es. Vendo ceramiche fatte a mano. Tono caldo, mai aggressivo." class="mt-1 w-full rounded-lg bg-white border border-black/[0.07] px-3 py-2 text-sm text-[#14151a]"></textarea></label>
      <button type="button" id="profile-save" class="px-3 py-2 rounded-lg bg-[#14151a] text-white text-xs font-semibold">Salva profilo</button>
    </div>`;
  body.querySelectorAll('[data-profile-use]').forEach(b => b.addEventListener('click', () => { useProfile(b.dataset.profileUse); closeLibrary(); showToast('Profilo attivo.'); }));
  body.querySelectorAll('[data-profile-del]').forEach(b => b.addEventListener('click', () => {
    const p = state.profiles.find(x => x.id === b.dataset.profileDel);
    if (!p || !window.confirm(`Eliminare il profilo «${p.name}»?`)) return;
    state.profiles = state.profiles.filter(x => x !== p);
    if (state.profileId === p.id) state.profileId = '';
    afterSetupChange();
    renderLibrary();
  }));
  document.getElementById('profile-save').addEventListener('click', () => {
    const p = sanitizeProfile({ name: document.getElementById('profile-name').value, note: document.getElementById('profile-note').value, mode: state.mode, modeOptions: state.modeOptions, style: state.promptStyle });
    if (!p) { showToast('Dai un nome al profilo.'); return; }
    const same = state.profiles.find(x => x.name.toLowerCase() === p.name.toLowerCase());
    if (same && !window.confirm(`Esiste già «${same.name}». Sostituirlo?`)) return;
    if (!same && state.profiles.length >= PROFILES_MAX) { showToast(`Hai già ${PROFILES_MAX} profili: eliminane uno.`); return; }
    if (same) p.id = same.id;
    state.profiles = state.profiles.filter(x => x !== same).concat(p);
    state.profileId = p.id;
    afterSetupChange();
    renderLibrary();
    showToast('Profilo salvato.');
  });
}

function initLibrary() {
  document.getElementById('open-library-btn').addEventListener('click', () => openLibrary('templates'));
  document.getElementById('open-profiles-btn').addEventListener('click', () => openLibrary('profiles'));
  document.getElementById('close-library').addEventListener('click', closeLibrary);
  document.getElementById('library-modal').addEventListener('click', e => {
    if (e.target.id === 'library-modal') { closeLibrary(); return; }
    const tab = e.target.closest('[data-lib-tab]');
    const mode = e.target.closest('[data-lib-mode]');
    if (tab) { libraryTab = tab.dataset.libTab; renderLibrary(); }
    if (mode) { libraryMode = mode.dataset.libMode; renderLibrary(); }
    // le pillole vengono ridisegnate: il fuoco resta su quella scelta
    if (tab || mode) document.querySelector(tab ? `[data-lib-tab="${libraryTab}"]` : `[data-lib-mode="${libraryMode}"]`).focus();
  });
}

// ---------- Dettatura (la voce è elaborata dal browser: in Chrome da Google) ----------
let dictation = null;
function initDictation() {
  const btn = document.getElementById('dictate-btn');
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) return; // il pulsante resta nascosto dove non è disponibile
  btn.classList.remove('hidden');
  const label = on => { btn.textContent = on ? '● Ferma' : 'Detta'; btn.setAttribute('aria-pressed', String(on)); };
  btn.addEventListener('click', () => {
    if (dictation) { dictation.stop(); return; }
    const input = document.getElementById('prompt-input');
    const rec = new Rec();
    rec.lang = 'it-IT';
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (!e.results[i].isFinal) continue;
        const said = e.results[i][0].transcript.trim();
        if (said) input.value = (input.value.replace(/\s+$/, '') + ' ' + said).trim();
      }
      input.dispatchEvent(new Event('input'));
    };
    rec.onerror = e => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') showToast('Per dettare devi dare il permesso di usare il microfono.');
      else if (e.error !== 'no-speech' && e.error !== 'aborted') showToast('Dettatura non riuscita: riprova.');
    };
    rec.onend = () => { dictation = null; label(false); };
    try { rec.start(); dictation = rec; label(true); } catch (err) { dictation = null; label(false); showToast('Dettatura non disponibile.'); }
  });
}

// ---------- Bozza: chiudendo o ricaricando non si perde il lavoro ----------
const DRAFT_KEY = 'routerlab_draft';
function saveDraft() {
  try {
    const raw = document.getElementById('prompt-input').value;
    if (!raw.trim()) { localStorage.removeItem(DRAFT_KEY); return; }
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      raw, mode: state.mode, modeOptions: state.modeOptions, profileId: state.profileId, optimizedFor: state.optimizedFor,
      optimizedStyle: state.optimizedStyle, questions: state.questions, verifyChecklist: state.verifyChecklist,
      versions: state.versions, versionIndex: state.versionIndex, categoryOverride: state.categoryOverride
    }));
  } catch (err) { /* memoria piena: la bozza è solo una comodità */ }
}

function sanitizeDraft(d) {
  if (!d || typeof d !== 'object' || typeof d.raw !== 'string' || !d.raw.trim()) return null;
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  const list = v => (Array.isArray(v) ? v : []).filter(x => typeof x === 'string').map(x => x.slice(0, 400)).slice(0, 40);
  const versions = (Array.isArray(d.versions) ? d.versions : []).filter(v => v && typeof v.text === 'string' && v.text.trim()).slice(-VERSIONS_MAX)
    .map(v => ({ text: v.text.slice(0, 20000), label: str(v.label, 40), notes: list(v.notes), ai: v.ai === true }));
  const mode = sanitizeMode(d.mode);
  const o = d.categoryOverride;
  const categoryOverride = o && CATEGORIES.includes(o.category) && typeof o.prompt === 'string'
    ? { category: o.category, prompt: o.prompt.slice(0, 20000), by: o.by === 'ai' ? 'ai' : 'user' } : null;
  return {
    categoryOverride, raw: d.raw.slice(0, 20000), mode, modeOptions: sanitizeModeOptions(mode, d.modeOptions), profileId: str(d.profileId, 40),
    optimizedFor: str(d.optimizedFor, 20000), optimizedStyle: str(d.optimizedStyle, 2000), questions: list(d.questions).slice(0, 5),
    verifyChecklist: list(d.verifyChecklist), versions,
    versionIndex: Math.min(Math.max(0, Number.isInteger(d.versionIndex) ? d.versionIndex : 0), Math.max(0, versions.length - 1))
  };
}

function restoreDraft() {
  let d = null;
  try { d = sanitizeDraft(JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null')); } catch (err) { return; }
  if (!d) return;
  document.getElementById('prompt-input').value = d.raw;
  state.mode = d.mode;
  state.modeOptions = d.modeOptions;
  state.categoryOverride = d.categoryOverride;
  state.profileId = state.profiles.some(p => p.id === d.profileId) ? d.profileId : '';
  if (d.versions.length) {
    Object.assign(state, { versions: d.versions, versionIndex: d.versionIndex, optimizedFor: d.optimizedFor, optimizedStyle: d.optimizedStyle, questions: d.questions, verifyChecklist: d.verifyChecklist });
    state.optimizedText = d.versions[d.versionIndex].text;
    state.diffNotes = d.versions[d.versionIndex].notes;
  }
}
