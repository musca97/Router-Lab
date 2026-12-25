// =========================================================================
// ARCHIVIO: preferiti, filtri per tipo, copia di sicurezza e ripristino
// =========================================================================
const BACKUP_MAX_BYTES = 20 * 1024 * 1024;
let archiveFilter = 'tutti';

// Tipo di una voce: la modalità scelta oppure quello che si capisce dal testo
function archiveKind(a) {
  if (a.mode && a.mode !== 'auto') return a.mode;
  const byCategory = { 'Architettura & Repo': 'app', 'Coding & Terminale': 'app', 'Automazioni': 'automazione', 'Scrittura & Strategia': 'testo' };
  return byCategory[a.category] || 'altro';
}
function archiveMatches(a, filter, q) {
  if (filter === 'preferiti' && !a.fav) return false;
  if (filter !== 'tutti' && filter !== 'preferiti' && archiveKind(a) !== filter) return false;
  return !q || [a.raw, a.name, a.model, a.optimized].some(v => (v || '').toLowerCase().includes(q));
}

function renderArchiveFilters() {
  const box = document.getElementById('archive-filters');
  const kinds = Object.keys(MODES).filter(k => k !== 'auto').concat('altro').filter(k => state.archive.some(a => archiveKind(a) === k));
  const list = ['tutti'].concat(state.archive.some(a => a.fav) ? 'preferiti' : [], kinds.length > 1 ? kinds : []);
  if (!list.includes(archiveFilter)) archiveFilter = 'tutti';
  const name = k => ({ tutti: 'Tutti', preferiti: '★ Preferiti', altro: 'Altro' }[k] || MODES[k].name);
  box.innerHTML = list.length < 2 ? '' : list.map(k => `<button type="button" data-arc-filter="${k}" aria-pressed="${k === archiveFilter}" class="${k === archiveFilter ? CHIP_ON : CHIP_OFF}">${name(k)}</button>`).join('');
}

function toggleFavourite(i) {
  const item = state.archive[i];
  if (!item) return;
  item.fav = !item.fav;
  saveState();
  renderArchive();
  const b = document.querySelector(`[data-fav-arc="${i}"]`);
  if (b) b.focus();
}

// ---------- Copia di sicurezza ----------
function buildBackup() {
  return { app: 'routerlab', version: 2, archive: state.archive, profiles: state.profiles, guide: { done: guideDone, at: guideIndex } };
}

// Unisce senza toccare quello che c'è: salta i doppioni e si ferma al limite. Accetta anche i vecchi file (solo elenco).
function mergeBackup(data) {
  const source = Array.isArray(data) ? { archive: data } : data;
  if (!source || typeof source !== 'object' || !Array.isArray(source.archive)) return null;
  const key = a => a.raw + '\u0000' + a.optimized;
  const seen = new Set(state.archive.map(key));
  const ids = new Set(state.archive.map(a => a.id));
  const fresh = [];
  let skipped = 0;
  source.archive.forEach((entry, i) => {
    const a = sanitizeArchiveEntry(entry);
    if (!a || seen.has(key(a)) || state.archive.length + fresh.length >= ARCHIVE_MAX) { skipped++; return; }
    if (ids.has(a.id)) a.id = `${Date.now()}-${i}`;
    seen.add(key(a));
    ids.add(a.id);
    fresh.push(a);
  });
  const names = new Set(state.profiles.map(p => p.name.toLowerCase()));
  const profiles = (Array.isArray(source.profiles) ? source.profiles : []).map(sanitizeProfile)
    .filter(p => p && !names.has(p.name.toLowerCase()) && names.add(p.name.toLowerCase())).slice(0, PROFILES_MAX - state.profiles.length);
  const pids = new Set(state.profiles.map(p => p.id));
  profiles.forEach((p, i) => { if (pids.has(p.id)) p.id = `${Date.now()}-p${i}`; pids.add(p.id); });
  state.archive = state.archive.concat(fresh);
  state.profiles = state.profiles.concat(profiles);
  const g = sanitizeGuide(source.guide);
  guideDone = guideDone.concat(g.done.filter(id => !guideDone.includes(id)));
  return { added: fresh.length, skipped, profiles: profiles.length };
}

async function importBackup(file) {
  if (!file) return;
  if (file.size > BACKUP_MAX_BYTES) { showToast('È un file troppo grande, non può essere una copia di RouterLab.'); return; }
  let data;
  try { data = JSON.parse(await file.text()); } catch (err) { showToast('Non riesco a leggere il file. Scegli quello creato con «Salva copia».'); return; }
  const before = { archive: state.archive, profiles: state.profiles, done: guideDone };
  const res = mergeBackup(data);
  if (!res) { showToast('Questo file non è una copia di RouterLab.'); return; }
  if (!saveState()) {
    state.archive = before.archive;
    state.profiles = before.profiles;
    guideDone = before.done;
    showToast('Memoria del browser piena: non ho ripristinato niente.');
    return;
  }
  saveGuide();
  renderArchive();
  renderModeControls();
  renderGuide();
  showToast(`Ripristinati ${res.added} prompt${res.profiles ? ` e ${res.profiles} ${res.profiles === 1 ? 'profilo' : 'profili'}` : ''}${res.skipped ? `. Saltati perché c\'erano già o erano rovinati: ${res.skipped}` : ''}.`);
}

function initArchiveTools() {
  document.getElementById('archive-filters').addEventListener('click', e => {
    const b = e.target.closest('[data-arc-filter]');
    if (!b) return;
    archiveFilter = b.dataset.arcFilter;
    renderArchive();
    const now = document.querySelector(`[data-arc-filter="${archiveFilter}"]`);
    if (now) now.focus();
  });
  const file = document.getElementById('import-json-input');
  document.getElementById('import-json-btn').addEventListener('click', () => file.click());
  file.addEventListener('change', () => { importBackup(file.files[0]); file.value = ''; });
}
