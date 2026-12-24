// Aggiorna data/prices.json (prezzi API per 1M token) dal database pubblico LiteLLM.
// Uso: node scripts/update-prices.mjs [--dry]
// Non richiede dipendenze. Esce con codice 0 anche se alcune chiavi mancano (le segnala).
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_URL = 'https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json';
const DRY = process.argv.includes('--dry');

const per1M = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 1e6 * 1e6) / 1e6 : null);

function extract(entry) {
  const input = per1M(entry.input_cost_per_token);
  const output = per1M(entry.output_cost_per_token);
  if (input === null || output === null) return null;
  const cache = per1M(entry.cache_read_input_token_cost);
  // Scaglioni "oltre N token" (solo tariffe standard, no batch/priority/flex)
  const tiers = new Map();
  for (const key of Object.keys(entry)) {
    const m = key.match(/^(input|output)_cost_per_token_above_(\d+)k_tokens$/)
      || key.match(/^(cache_read_input)_token_cost_above_(\d+)k_tokens$/);
    if (!m) continue;
    const above = Number(m[2]) * 1000;
    const t = tiers.get(above) || { aboveTokens: above };
    const field = m[1] === 'cache_read_input' ? 'cache' : m[1];
    t[field] = per1M(entry[key]);
    tiers.set(above, t);
  }
  const tierList = [...tiers.values()]
    .filter((t) => t.input !== null && t.input !== undefined && t.output !== null && t.output !== undefined)
    .sort((a, b) => a.aboveTokens - b.aboveTokens);
  return {
    input, cache, output,
    tiers: tierList,
    contextTokens: Number.isFinite(entry.max_input_tokens) ? entry.max_input_tokens : null,
  };
}

const sources = JSON.parse(await readFile(path.join(ROOT, 'data/price-sources.json'), 'utf8'));
const prevPath = path.join(ROOT, 'data/prices.json');
let prev = null;
try { prev = JSON.parse(await readFile(prevPath, 'utf8')); } catch { /* prima esecuzione */ }

const ctrl = new AbortController();
const timer = setTimeout(() => ctrl.abort(), 60000);
let db;
try {
  const res = await fetch(SOURCE_URL, { signal: ctrl.signal });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  db = await res.json();
} catch (err) {
  console.error('Impossibile scaricare il listino sorgente:', err.message, '- nessuna modifica.');
  process.exit(0);
} finally { clearTimeout(timer); }

const models = {};
const missing = [];
for (const [id, keys] of Object.entries(sources)) {
  if (id.startsWith('_')) continue;
  const key = keys.find((k) => db[k] && extract(db[k]));
  if (!key) { missing.push(id); if (prev?.models?.[id]) models[id] = prev.models[id]; continue; }
  models[id] = { sourceKey: key, ...extract(db[key]) };
}

const today = new Date().toISOString().slice(0, 10);
const same = prev && JSON.stringify(prev.models) === JSON.stringify(models);
const out = {
  schemaVersion: 1,
  updatedAt: same ? prev.updatedAt : today,
  checkedAt: today,
  source: { name: 'LiteLLM model_prices_and_context_window.json', url: SOURCE_URL, kind: 'listino API pubblico aggregato (non ufficiale del produttore)' },
  models,
};

const changes = [];
for (const [id, m] of Object.entries(models)) {
  const p = prev?.models?.[id];
  if (!p) { changes.push(`+ ${id}`); continue; }
  for (const f of ['input', 'cache', 'output']) if (p[f] !== m[f]) changes.push(`${id}.${f}: ${p[f]} -> ${m[f]}`);
  if (JSON.stringify(p.tiers) !== JSON.stringify(m.tiers)) changes.push(`${id}.tiers modificati`);
}
console.log(`Modelli aggiornati: ${Object.keys(models).length}; senza fonte: ${missing.join(', ') || 'nessuno'}`);
console.log(changes.length ? 'Variazioni:\n  ' + changes.join('\n  ') : 'Nessuna variazione di prezzo.');
if (DRY) process.exit(0);
// Nessuna variazione: non riscrivere il file (evita un commit al giorno inutile)
if (same) { console.log('File invariato.'); process.exit(0); }
await writeFile(prevPath, JSON.stringify(out, null, 2) + '\n');
console.log('Scritto data/prices.json');
