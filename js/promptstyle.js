// =========================================================================
// COME DEVE USCIRE IL PROMPT: impostazioni scelte dall'utente
// =========================================================================
const STYLE_OPTIONS = {
  freedom: {
    label: 'Quanto posso cambiare',
    values: {
      fedele: { name: 'Fedele', hint: 'Resta quello che hai scritto: più chiaro e ordinato, senza richieste nuove.' },
      migliora: { name: 'Migliora', hint: 'Stessa richiesta, completata con quello che serve per farla bene.' },
      arricchisci: { name: 'Arricchisci', hint: 'Aggiunge anche idee sue, tenute separate così puoi toglierle.' }
    }
  },
  rules: {
    label: 'Quante regole',
    values: { auto: { name: 'Auto' }, 0: { name: 'Nessuna' }, 3: { name: '3' }, 5: { name: '5' }, 7: { name: '7' }, 10: { name: '10' } }
  },
  length: {
    label: 'Lunghezza',
    values: { auto: { name: 'Auto' }, breve: { name: 'Breve' }, media: { name: 'Media' }, dettagliata: { name: 'Dettagliata' } }
  },
  format: {
    label: 'Forma',
    values: { auto: { name: 'Auto' }, testo: { name: 'Testo unico' }, sezioni: { name: 'A sezioni' } }
  },
  language: {
    label: 'Lingua',
    values: { auto: { name: 'Come il mio testo' }, it: { name: 'Italiano' }, en: { name: 'Inglese' } }
  }
};
const STYLE_INCLUDE = {
  domande: 'Fammi domande se manca qualcosa',
  passi: 'Passi in ordine',
  esempio: 'Un esempio',
  evitare: 'Cosa evitare',
  verifica: 'Come controllare il risultato'
};
const STYLE_DEFAULT = { freedom: 'migliora', rules: 'auto', length: 'auto', format: 'auto', language: 'auto', include: ['domande'] };

// Accetta solo valori conosciuti (dati salvati vecchi o alterati tornano al valore iniziale)
function sanitizeStyle(s) {
  const src = s && typeof s === 'object' ? s : {};
  const out = {};
  Object.keys(STYLE_OPTIONS).forEach(k => {
    const v = String(src[k]);
    out[k] = Object.prototype.hasOwnProperty.call(STYLE_OPTIONS[k].values, v) ? v : STYLE_DEFAULT[k];
  });
  out.include = Array.isArray(src.include)
    ? Object.keys(STYLE_INCLUDE).filter(k => src.include.includes(k)) : STYLE_DEFAULT.include.slice();
  return out;
}

function isDefaultStyle(style) { return JSON.stringify(sanitizeStyle(style)) === JSON.stringify(STYLE_DEFAULT); }

// Traduce le impostazioni in istruzioni per l'AI. Le scelte dell'utente vincono sulla guida per tipo di lavoro.
function styleInstructions(style) {
  const s = sanitizeStyle(style);
  const out = [];
  out.push({
    fedele: 'FEDELE: conserva contenuto, intenzione e parole dell\'utente. Correggi, chiarisci e riordina soltanto. Non aggiungere richieste, funzioni o vincoli nuovi: se noti una mancanza, segnalala fuori dal prompt.',
    migliora: 'MIGLIORA: resta coerente con ciò che l\'utente ha scritto e completa solo ciò che serve per eseguire bene quella richiesta. Non cambiare obiettivo.',
    arricchisci: 'ARRICCHISCI: conserva tutto ciò che l\'utente ha chiesto e aggiungi idee utili e pertinenti in una parte finale intitolata "Aggiunte proposte", così può toglierle.'
  }[s.freedom]);
  if (s.rules === '0') out.push('REGOLE: non inserire un elenco di regole nel prompt.');
  else if (s.rules !== 'auto') out.push(`REGOLE: il prompt deve contenere una sezione intitolata "${s.language === 'en' ? 'Rules' : 'Regole'}" con ESATTAMENTE ${s.rules} regole numerate da 1 a ${s.rules}, una per riga. Devono essere specifiche per questa richiesta, diverse tra loro e verificabili; prima quelle ricavate dal testo dell'utente, poi regole di metodo. Contale prima di rispondere.`);
  if (s.length !== 'auto') out.push('LUNGHEZZA: ' + {
    breve: 'al massimo 80 parole, elenco delle regole escluso.',
    media: 'circa 120-250 parole.',
    dettagliata: 'circa 300-600 parole, con dettagli concreti e senza riempitivi.'
  }[s.length]);
  if (s.format !== 'auto') out.push('FORMA: ' + (s.format === 'testo'
    ? 'un testo unico e scorrevole, senza titoli' + (['0', 'auto'].includes(s.rules) ? ' né elenchi.' : ' (unica eccezione: la sezione delle regole).')
    : 'sezioni con titolo breve, solo quelle utili.'));
  if (s.language !== 'auto') out.push(`LINGUA: scrivi il prompt in ${s.language === 'it' ? 'italiano' : 'inglese'}. Nomi, codice e testi da riportare tra virgolette restano come sono.`);
  const inc = s.include;
  if (inc.includes('passi')) out.push('Includi i passi da seguire, in ordine.');
  if (inc.includes('esempio')) out.push('Includi un esempio breve del risultato voluto, indicandolo come esempio e senza dati inventati presentati come veri.');
  if (inc.includes('evitare')) out.push('Includi una parte "Da evitare" con gli errori tipici di questo lavoro.');
  if (inc.includes('verifica')) out.push('Includi come controllare che il risultato sia giusto.');
  return out;
}

// Conta le regole numerate della sezione "Regole": null se la sezione non c'è
function countPromptRules(text) {
  const lines = String(text || '').split(/\r?\n/);
  const start = lines.findIndex(l => /^[\s#*_>-]*(?:regole|rules)\b[^.]{0,40}$/i.test(l));
  if (start < 0) return null;
  let n = 0;
  for (const l of lines.slice(start + 1)) {
    if (/^[\s*_>-]*\d{1,2}[.)]/.test(l)) n++;
    else if (n && /^\s*(?:#|\*\*|[A-ZÀ-Ù][^.]{0,50}:\s*$)/.test(l)) break;
  }
  return n;
}

// Avviso se l'AI non ha rispettato il numero di regole richiesto
function rulesWarning(text, style) {
  const want = sanitizeStyle(style).rules;
  if (want === 'auto') return '';
  const got = countPromptRules(text) || 0;
  return got === Number(want) ? '' : `Avevi chiesto ${want === '0' ? 'nessuna regola' : want + ' regole'}, nel prompt ne ho contate ${got}: premi di nuovo “Migliora il prompt”.`;
}

function styleSummary(style) {
  const s = sanitizeStyle(style);
  const bits = [];
  if (s.rules !== 'auto') bits.push(s.rules === '0' ? 'nessuna regola' : s.rules + ' regole');
  ['length', 'format', 'language'].forEach(k => { if (s[k] !== 'auto') bits.push(STYLE_OPTIONS[k].values[s[k]].name.toLowerCase()); });
  const extra = s.include.filter(k => k !== 'domande').length;
  if (extra) bits.push(extra === 1 ? '1 aggiunta' : extra + ' aggiunte');
  if (!s.include.includes('domande')) bits.push('senza domande');
  return bits.join(' · ');
}

const CHIP_ON = 'px-3 py-1.5 rounded-full text-xs font-semibold bg-[#14151a] text-white transition-all';
const CHIP_OFF = 'px-3 py-1.5 rounded-full text-xs font-medium bg-[#f0f1fa] text-[#666a7c] hover:text-[#14151a] border border-black/[0.07] transition-all';

function styleChips(key) {
  return Object.entries(STYLE_OPTIONS[key].values)
    // le chiavi numeriche vengono elencate per prime da JavaScript: "Auto" va rimesso in testa
    .sort((a, b) => (b[0] === 'auto') - (a[0] === 'auto'))
    .map(([v, o]) => `<button type="button" data-style-key="${key}" data-style-value="${v}" aria-pressed="${state.promptStyle[key] === v}" class="${state.promptStyle[key] === v ? CHIP_ON : CHIP_OFF}">${o.name}</button>`).join('');
}

function renderStyleControls() {
  const s = state.promptStyle;
  document.getElementById('style-freedom').innerHTML = styleChips('freedom');
  document.getElementById('style-hint').textContent = STYLE_OPTIONS.freedom.values[s.freedom].hint;
  document.getElementById('style-summary').textContent = styleSummary(s);
  document.getElementById('style-options').innerHTML = ['rules', 'length', 'format', 'language'].map(k => `
    <div role="group" aria-label="${STYLE_OPTIONS[k].label}">
      <div class="text-xs font-semibold text-[#3d4050] mb-1.5">${STYLE_OPTIONS[k].label}</div>
      <div class="flex flex-wrap gap-1.5">${styleChips(k)}</div>
    </div>`).join('') + `
    <div role="group" aria-label="Aggiungi al prompt">
      <div class="text-xs font-semibold text-[#3d4050] mb-1.5">Aggiungi al prompt</div>
      <div class="flex flex-wrap gap-x-4 gap-y-2">${Object.entries(STYLE_INCLUDE).map(([k, name]) => `
        <label class="inline-flex items-center gap-2 cursor-pointer text-xs text-[#2a2c36]"><input type="checkbox" data-style-include="${k}" ${s.include.includes(k) ? 'checked' : ''} class="accent-[#0b8a5c] w-4 h-4" />${name}</label>`).join('')}</div>
    </div>
    ${isDefaultStyle(s) ? '' : '<button type="button" data-style-reset class="text-xs font-semibold text-[#0b8a5c] hover:underline">Torna alle impostazioni iniziali</button>'}`;
}

function changeStyle(next, focusSelector) {
  state.promptStyle = sanitizeStyle(next);
  saveState();
  renderStyleControls();
  renderOutputBox();
  // I controlli vengono ridisegnati: il focus della tastiera resta dove era
  const el = focusSelector && document.querySelector(focusSelector);
  if (el) el.focus();
}

function initStyleControls() {
  const root = document.getElementById('style-box');
  root.addEventListener('click', e => {
    const chip = e.target.closest('[data-style-key]');
    if (chip) {
      const { styleKey: k, styleValue: v } = chip.dataset;
      changeStyle({ ...state.promptStyle, [k]: v }, `[data-style-key="${k}"][data-style-value="${v}"]`);
    } else if (e.target.closest('[data-style-reset]')) changeStyle(STYLE_DEFAULT, '#toggle-style-btn');
  });
  root.addEventListener('change', e => {
    const k = e.target.dataset.styleInclude;
    if (!k) return;
    const inc = state.promptStyle.include.filter(x => x !== k).concat(e.target.checked ? [k] : []);
    changeStyle({ ...state.promptStyle, include: inc }, `[data-style-include="${k}"]`);
  });
  document.getElementById('toggle-style-btn').addEventListener('click', e => {
    const hidden = document.getElementById('style-panel').classList.toggle('collapsed');
    e.currentTarget.setAttribute('aria-expanded', String(!hidden));
  });
  renderStyleControls();
}
