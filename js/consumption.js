// =========================================================================
// STIMA DEL CONSUMO DELL'ABBONAMENTO (calibrata sui contatori d'uso reali)
// =========================================================================
// I provider NON pubblicano limiti numerici dei piani a prezzo fisso (Claude: finestre di 5 ore e
// tetto settimanale; ChatGPT/Gemini/Perplexity: "limiti più alti"). Quindi non esiste una
// conversione esatta "dollari API → % abbonamento".
//
// Metodo usato qui: l'utente registra misure reali. Ogni misura è:
//   - costo API-equivalente del lavoro svolto (token in/out × listino del modello)
//   - quanto è salito il contatore d'uso del provider (in punti %)
// Da N misure si ricava quanti USD API-equivalenti corrispondono a 1% di quel limite.
// Il consumo di un nuovo prompt = suo costo API-equivalente / USD per 1%.
// Con una sola misura l'incertezza è alta e viene dichiarata; con più misure si usa la mediana
// e l'intervallo osservato (min–max).

const CALIBRATION_BAND_SINGLE = 0.4; // ±40% di incertezza assunta con una sola misura

function getPlanWindows(group) {
  const plan = (typeof PLANS === 'object' && PLANS && PLANS[group]) || null;
  const w = plan && plan.limits && Array.isArray(plan.limits.windows) ? plan.limits.windows : null;
  return (w && w.length) ? w : [{ id: 'main', label: 'Limite principale' }];
}

function calibrationEntries(group, windowId) {
  const all = (state.calibration && state.calibration[group]) || [];
  return all.filter(e => e && e.window === windowId && Number.isFinite(e.usd) && e.usd > 0 && Number.isFinite(e.pct) && e.pct > 0);
}

function median(arr) {
  const a = arr.slice().sort((x, y) => x - y);
  const n = a.length;
  if (!n) return null;
  return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2;
}

// USD API-equivalenti che consumano l'1% del limite. null se non calibrato.
function usdPerPercent(group, windowId) {
  const entries = calibrationEntries(group, windowId);
  if (!entries.length) return null;
  const ratios = entries.map(e => e.usd / e.pct);
  const mid = median(ratios);
  let lo = Math.min(...ratios);
  let hi = Math.max(...ratios);
  if (entries.length === 1) { lo = mid * (1 - CALIBRATION_BAND_SINGLE); hi = mid * (1 + CALIBRATION_BAND_SINGLE); }
  return { mid, lo, hi, n: entries.length };
}

// Stima del consumo di un prompt (costo API-equivalente `usd`) su un limite del piano.
function estimateSubscriptionUsage(group, usd, windowId) {
  if (!Number.isFinite(usd) || usd < 0) return { status: 'invalid' };
  const k = usdPerPercent(group, windowId);
  if (!k) return { status: 'uncalibrated' };
  // costo più basso del range ⇒ meno % consumata
  const pct = usd / k.mid;
  return {
    status: 'calibrated',
    pct,
    pctLow: usd / k.hi,
    pctHigh: usd / k.lo,
    n: k.n,
    runsPer100: pct > 0 ? 100 / pct : null
  };
}

function fmtPct(p) {
  if (!Number.isFinite(p)) return 'N/D';
  if (p === 0) return '0%';
  if (p < 0.01) return '<0,01%';
  if (p < 1) return p.toFixed(2).replace('.', ',') + '%';
  if (p < 10) return p.toFixed(1).replace('.', ',') + '%';
  return Math.round(p) + '%';
}

// Registra una misura. Restituisce l'errore (stringa) oppure null se ok.
function addCalibrationEntry({ group, windowId, modelId, inTok, outTok, pctBefore, pctAfter, note }) {
  const model = MODELS.find(m => m.id === modelId);
  if (!group || !model) return 'Scegli piano e modello.';
  if (![inTok, outTok, pctBefore, pctAfter].every(Number.isFinite)) return 'Riempi tutti i campi con i numeri.';
  if (inTok < 0 || outTok < 0) return 'I token non possono essere negativi.';
  if (pctBefore < 0 || pctAfter > 100 || pctBefore > 100) return 'Le percentuali devono essere tra 0 e 100.';
  const delta = pctAfter - pctBefore;
  if (delta <= 0) return 'Il contatore «dopo» deve essere più alto di quello «prima».';
  if (inTok + outTok === 0) return 'Scrivi almeno qualche token.';
  const usd = computeCostUsd(model, inTok, outTok).cost;
  if (!(usd > 0)) return 'Con questi token il costo viene zero, controlla i numeri.';
  if (!state.calibration) state.calibration = {};
  if (!Array.isArray(state.calibration[group])) state.calibration[group] = [];
  state.calibration[group].unshift({
    window: windowId, modelId, inTok, outTok, usd, pct: delta,
    note: String(note || '').slice(0, 80), date: new Date().toISOString().slice(0, 10)
  });
  state.calibration[group] = state.calibration[group].slice(0, 50);
  return null;
}

function removeCalibrationEntry(group, index) {
  if (state.calibration && Array.isArray(state.calibration[group])) {
    state.calibration[group].splice(index, 1);
  }
}

// Etichetta dello stato dei dati del piano per l'interfaccia
function planStatusLabel(status) {
  if (status === 'verified') return { text: 'verificato', cls: 'ok' };
  if (status === 'partial') return { text: 'parziale', cls: 'warn' };
  return { text: 'non verificato', cls: 'warn' };
}
