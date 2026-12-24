// =========================================================================
// MODALITÀ: l'utente dice subito che cosa vuole creare, senza che l'app debba indovinarlo
// =========================================================================
const MODES = {
  auto: { name: 'Automatico', placeholder: 'Scrivi o incolla qui la tua richiesta: capisco io che lavoro è.\n\nEs. Scrivi una mail a un cliente' },
  app: {
    name: 'App', category: 'Architettura & Repo', placeholder: 'Che app o sito vuoi?\n\nEs. Un\'app per segnare le spese di casa',
    options: {
      lavoro: { label: 'Lavoro', values: ['Nuova', 'Esiste già'] },
      dispositivo: { label: 'Dove si usa', values: ['Telefono e computer', 'Solo telefono', 'Solo computer'] },
      dati: { label: 'Dati salvati', values: ['Sul dispositivo', 'Online con account', 'Nessuno'] },
      grafica: { label: 'Grafica', values: ['Moderna e pulita', 'Colorata', 'Elegante', 'Come quella attuale'] }
    }
  },
  immagine: {
    name: 'Immagine', category: 'Creazione immagini & video', placeholder: 'Che immagine vuoi?\n\nEs. Un vaso di ceramica blu su un tavolo di legno',
    options: {
      formato: { label: 'Formato', values: ['Quadrato 1:1', 'Verticale 4:5', 'Storia 9:16', 'Orizzontale 16:9'] },
      stile: { label: 'Stile', values: ['Fotorealistico', 'Foto di prodotto', 'Illustrazione', '3D', 'Minimal'] },
      scritte: { label: 'Scritte', values: ['Senza scritte', 'Con una scritta'] },
      strumento: { label: 'La creo con', values: ['Gemini', 'ChatGPT', 'Higgsfield', 'Picsart'] }
    }
  },
  video: {
    name: 'Video', category: 'Creazione immagini & video', placeholder: 'Che video vuoi?\n\nEs. Uno spot per un vaso di ceramica fatto a mano',
    options: {
      formato: { label: 'Formato', values: ['Verticale 9:16', 'Orizzontale 16:9', 'Quadrato 1:1'] },
      durata: { label: 'Durata', values: ['5 secondi', '10 secondi', '15 secondi', '30 secondi'] },
      stile: { label: 'Stile', values: ['Realistico', 'Pubblicitario', 'Cinematografico', 'Animazione'] },
      audio: { label: 'Audio', values: ['Senza audio', 'Musica', 'Voce', 'Suoni naturali'] },
      partenza: { label: 'Parto da', values: ['Solo testo', 'Una mia foto'] },
      strumento: { label: 'Lo creo con', values: ['Google Flow', 'Higgsfield', 'Muse.ai'] }
    }
  },
  documento: {
    name: 'Documento', category: 'Documenti & PDF', kind: 'creadoc', placeholder: 'Che documento ti serve?\n\nEs. Un preventivo per imbiancare un appartamento',
    options: {
      tipo: { label: 'Tipo', values: ['Relazione', 'Preventivo', 'Lettera', 'Contratto', 'Guida', 'Presentazione', 'Tabella'] },
      file: { label: 'File', values: ['Word', 'PDF', 'PowerPoint', 'Excel', 'Solo testo'] },
      lunghezza: { label: 'Lunghezza del documento', values: ['1 pagina', '2-5 pagine', 'Oltre 5 pagine'] },
      tono: { label: 'Tono', values: ['Formale', 'Semplice', 'Tecnico'] }
    }
  },
  testo: {
    name: 'Testo', category: 'Scrittura & Strategia', placeholder: 'Che testo ti serve?\n\nEs. Una mail a un cliente per un ritardo di consegna',
    options: {
      tipo: { label: 'Tipo', values: ['Email', 'Messaggio', 'Post social', 'Descrizione prodotto', 'Articolo', 'Storia'] },
      tono: { label: 'Tono', values: ['Professionale', 'Amichevole', 'Diretto', 'Emozionante', 'Ironico'] },
      lunghezza: { label: 'Lunghezza del testo', values: ['Poche righe', 'Media', 'Lunga'] }
    }
  },
  canzone: {
    name: 'Canzone', category: 'Scrittura & Strategia', placeholder: 'Di cosa parla la canzone?\n\nEs. Il mare d\'inverno',
    options: {
      genere: { label: 'Genere', values: ['Pop', 'Cantautorale', 'Rap', 'Rock', 'Elettronica', 'Folk'] },
      umore: { label: 'Umore', values: ['Malinconica', 'Allegra', 'Energica', 'Romantica', 'Rilassante'] },
      voce: { label: 'Voce', values: ['Maschile', 'Femminile', 'Duetto', 'Strumentale'] }
    }
  },
  automazione: {
    name: 'Automazione', category: 'Automazioni', placeholder: 'Che cosa deve succedere da solo?\n\nEs. Quando arriva una mail di un cliente, avvisami su Telegram',
    options: {
      strumento: { label: 'Con', values: ['n8n', 'Google Apps Script', 'Da scegliere'] },
      avvio: { label: 'Parte', values: ['Quando succede qualcosa', 'A orari fissi', 'Quando premo un tasto'] },
      conferma: { label: 'Prima di inviare', values: ['Chiedi conferma', 'Fai tutto da solo'] }
    }
  }
};
function modeKind(m) { return MODES[m].kind || m; }

function sanitizeMode(m) { return Object.prototype.hasOwnProperty.call(MODES, m) ? m : 'auto'; }

function sanitizeModeOptions(mode, opts) {
  const defs = MODES[sanitizeMode(mode)].options || {};
  const out = {};
  Object.keys(defs).forEach(k => { if (opts && defs[k].values.includes(opts[k])) out[k] = opts[k]; });
  return out;
}

// Scelte della modalità attiva, da passare all'AI. Ciò che non è scelto non viene dichiarato.
function modeExtras() {
  const defs = MODES[state.mode].options || {};
  const chosen = sanitizeModeOptions(state.mode, state.modeOptions);
  const out = Object.keys(chosen).map(k => ({ label: defs[k].label, val: chosen[k] }));
  const profile = activeProfile();
  if (profile && profile.note) out.push({ label: 'Da ricordare', val: profile.note });
  if (state.mode !== 'auto') out.unshift({ label: 'Da creare', val: MODES[state.mode].name.toLowerCase() });
  return out;
}

// Impronta delle impostazioni: se cambia, il prompt già generato non è più aggiornato
function settingsKey() {
  return JSON.stringify([sanitizeStyle(state.promptStyle), state.mode, sanitizeModeOptions(state.mode, state.modeOptions), (activeProfile() || {}).note || '']);
}

function setMode(mode, options) {
  state.mode = sanitizeMode(mode);
  state.modeOptions = sanitizeModeOptions(state.mode, options);
  state.profileId = '';
  renderModeControls();
}

function renderModeControls() {
  const chip = (attrs, on, name) => `<button type="button" ${attrs} aria-pressed="${on}" class="${on ? CHIP_ON : CHIP_OFF}">${escHtml(name)}</button>`;
  document.getElementById('mode-chips').innerHTML = Object.entries(MODES)
    .map(([k, m]) => chip(`data-mode="${k}"`, state.mode === k && !state.profileId, m.name)).join('') +
    state.profiles.map(p => chip(`data-profile="${escHtml(p.id)}"`, state.profileId === p.id, '★ ' + p.name)).join('');
  document.getElementById('prompt-input').placeholder = MODES[state.mode].placeholder;
  const box = document.getElementById('mode-options');
  const defs = MODES[state.mode].options;
  box.classList.toggle('hidden', !defs);
  box.innerHTML = !defs ? '' : `<div class="mode-grid">${Object.entries(defs).map(([k, d]) => `
    <label class="block text-xs font-semibold text-[#3d4050]">${d.label}
      <select data-mode-key="${k}" class="mt-1 w-full rounded-lg bg-white border border-black/[0.07] px-2.5 py-2 text-xs font-medium ${state.modeOptions[k] ? 'text-[#14151a]' : 'text-[#666a7c]'}">
        <option value="" class="bg-white">Libero</option>
        ${d.values.map(v => `<option value="${escHtml(v)}" class="bg-white" ${state.modeOptions[k] === v ? 'selected' : ''}>${escHtml(v)}</option>`).join('')}
      </select></label>`).join('')}</div>`;
}

function initModeControls() {
  const refresh = selector => {
    state.selectedModelId = null;
    state.geminiDecision = null;
    renderDashboard();
    renderOutputBox();
    const el = document.querySelector(selector);
    if (el) el.focus();
  };
  document.getElementById('mode-chips').addEventListener('click', e => {
    const p = e.target.closest('[data-profile]');
    if (p) { useProfile(p.dataset.profile); return; }
    const b = e.target.closest('[data-mode]');
    if (!b || (b.dataset.mode === state.mode && !state.profileId)) return;
    const mode = b.dataset.mode;
    state.categoryOverride = null;
    setMode(mode, {});
    refresh(`[data-mode="${mode}"]`);
  });
  document.getElementById('mode-options').addEventListener('change', e => {
    const k = e.target.dataset.modeKey;
    if (!k) return;
    const next = { ...state.modeOptions };
    if (e.target.value) next[k] = e.target.value; else delete next[k];
    state.modeOptions = next;
    renderModeControls();
    renderDashboard();
    renderOutputBox();
    document.querySelector(`[data-mode-key="${k}"]`).focus();
  });
  renderModeControls();
}
