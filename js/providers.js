// =========================================================================
// PROVIDER AI PER L'OTTIMIZZATORE (Gemini, Anthropic, OpenAI, OpenRouter, endpoint compatibile)
// =========================================================================
// Le chiavi restano nel localStorage del browser e vengono inviate SOLO al provider scelto,
// SOLO quando premi il pulsante di ottimizzazione. Nessun server intermedio.
// Le chiamate partono direttamente dal browser: se un provider non abilita CORS la richiesta
// fallisce e l'app lo segnala (vedi describeFetchError).

const API_SETTINGS_KEY = 'routerlab_api_settings';

const PROVIDERS = {
  gemini: {
    label: 'Google Gemini',
    defaultModel: 'gemini-3-flash-preview',
    models: ['gemini-3-flash-preview', 'gemini-helium', 'gemini-4-neon'],
    keyHint: 'Chiave Google AI Studio',
    keyOptional: true, // solo dentro Google AI Studio l'integrazione è gestita
    note: 'Il modello "preview" può sparire da un giorno all\'altro. Se succede, cambia il nome del modello qui sotto.'
  },
  anthropic: {
    label: 'Anthropic (Claude)',
    defaultModel: 'claude-sonnet-5-6',
    models: ['claude-haiku-5-5', 'claude-sonnet-5-6', 'claude-opus-5-6'],
    keyHint: 'Chiave Anthropic (sk-ant-…)',
    note: 'Si collega direttamente dal browser, nel modo ufficiale. Attenzione, chi usa questo browser può vedere la chiave.'
  },
  openai: {
    label: 'OpenAI',
    defaultModel: 'gpt-6-luna',
    models: ['gpt-6-luna', 'gpt-6.2-sol'],
    keyHint: 'Chiave OpenAI (sk-…)',
    note: 'Se il modello rifiuta la richiesta, provane un altro cambiando il nome.'
  },
  openrouter: {
    label: 'OpenRouter',
    defaultModel: '',
    modelHint: 'es. anthropic/claude-haiku-5.5',
    keyHint: 'Chiave OpenRouter (sk-or-…)',
    note: 'Scrivi tu il modello (nel formato vendor/nome). Con una chiave sola usi quelli di tante aziende.'
  },
  custom: {
    label: 'Altro servizio tipo OpenAI',
    defaultModel: '',
    modelHint: 'nome del modello sul tuo servizio',
    keyHint: 'Chiave del servizio',
    needsUrl: true,
    note: 'Per Mistral, Groq, DeepSeek, un programma sul tuo computer (Ollama, LM Studio) e simili. Serve un indirizzo https (o http://localhost) che accetti richieste dal browser (CORS).'
  }
};

function sanitizeApiSettings(raw) {
  const out = { provider: 'gemini', keys: {}, models: {}, customUrl: '' };
  if (!raw || typeof raw !== 'object') return out;
  if (typeof raw.provider === 'string' && PROVIDERS[raw.provider]) out.provider = raw.provider;
  Object.keys(PROVIDERS).forEach(p => {
    if (p !== 'gemini' && raw.keys && typeof raw.keys[p] === 'string') out.keys[p] = raw.keys[p].trim().slice(0, 400);
    if (raw.models && typeof raw.models[p] === 'string') out.models[p] = raw.models[p].trim().slice(0, 120);
  });
  if (typeof raw.customUrl === 'string') out.customUrl = raw.customUrl.trim().slice(0, 300);
  return out;
}

function loadApiSettings() {
  try {
    const s = sanitizeApiSettings(JSON.parse(localStorage.getItem(API_SETTINGS_KEY) || 'null'));
    state.apiProvider = s.provider;
    state.apiKeys = s.keys;
    state.apiModels = s.models;
    state.apiCustomUrl = s.customUrl;
  } catch (err) { /* impostazioni non leggibili: restano i default */ }
}

function saveApiSettings() {
  try {
    localStorage.setItem(API_SETTINGS_KEY, JSON.stringify({
      provider: state.apiProvider, keys: state.apiKeys, models: state.apiModels, customUrl: state.apiCustomUrl
    }));
    return true;
  } catch (err) { return false; }
}

function providerKey(p) {
  return (p === 'gemini' ? state.customApiKey : (state.apiKeys && state.apiKeys[p])) || '';
}
function providerModel(p) {
  return ((state.apiModels && state.apiModels[p]) || PROVIDERS[p].defaultModel || '').trim();
}
// L'integrazione senza chiave esiste solo quando la pagina gira dentro Google AI Studio
function isManagedGemini(host) {
  const h = host !== undefined ? host : ((window.location && window.location.hostname) || '');
  return /(^|\.)(aistudio\.google\.com|scf\.usercontent\.goog)$/.test(h);
}
function apiReady() {
  const p = state.apiProvider;
  return !!providerKey(p).trim() || (p === 'gemini' && isManagedGemini());
}
function providerLabel(p) { return (PROVIDERS[p] || PROVIDERS.gemini).label; }

// URL valido per l'endpoint personalizzato (https, oppure http solo su localhost)
function customChatUrl(base) {
  const b = String(base || '').trim().replace(/\/+$/, '');
  if (!/^https:\/\//i.test(b) && !/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(b)) return null;
  return /\/chat\/completions$/i.test(b) ? b : b + '/chat/completions';
}

function describeFetchError(err, provider) {
  if (err && err.name === 'AbortError') return null; // gestito dal chiamante (timeout)
  if (err instanceof TypeError) {
    return `Non riesco a contattare ${providerLabel(provider)}: connessione assente, oppure il servizio non accetta richieste dal browser (CORS). Prova un altro servizio o OpenRouter.`;
  }
  return err && err.message ? err.message : 'Qualcosa è andato storto con il servizio AI.';
}

function httpErrorMessage(status, provider, model) {
  if (status === 401 || status === 403) {
    return providerKey(provider) || provider !== 'gemini'
      ? `HTTP ${status} — chiave non valida o senza permessi per ${providerLabel(provider)}: controllala in Impostazioni API.`
      : 'HTTP ' + status + ' — chiave API mancante: fuori da Google AI Studio serve la tua chiave personale (Impostazioni API).';
  }
  if (status === 404) return `HTTP 404 — modello "${model}" non trovato su ${providerLabel(provider)}: cambia il nome del modello in Impostazioni API.`;
  if (status === 400) return `HTTP 400 — richiesta rifiutata da ${providerLabel(provider)} (spesso nome del modello errato o non supportato).`;
  if (status === 429) return `HTTP 429 — limite di richieste raggiunto su ${providerLabel(provider)}: riprova tra poco.`;
  if (status >= 500) return `HTTP ${status} — ${providerLabel(provider)} ha un problema o è sovraccarico: riprova tra poco.`;
  if (status === 402) return `HTTP 402 — credito esaurito su ${providerLabel(provider)}: controlla il tuo account.`;
  return `HTTP ${status} — controlla connessione, chiave e modello in Impostazioni API.`;
}

// Chiama il provider scelto e restituisce il testo della risposta (che deve essere JSON).
async function callProvider({ sysPrompt, userMsg, signal }) {
  const provider = state.apiProvider;
  const model = providerModel(provider);
  const key = providerKey(provider).trim();
  if (!model) throw new Error(`Indica il nome del modello per ${providerLabel(provider)} in Impostazioni API.`);
  if (provider !== 'gemini' && !key) throw new Error(`Inserisci la chiave API di ${providerLabel(provider)} in Impostazioni API.`);

  let res;
  try {
    if (provider === 'gemini') {
      const headers = { 'Content-Type': 'application/json' };
      if (key) headers['x-goog-api-key'] = key; // in header: non finisce in URL, log o cronologia
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', headers, signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sysPrompt }] },
          contents: [{ parts: [{ text: userMsg }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
        })
      });
    } else if (provider === 'anthropic') {
      res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', signal,
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({ model, max_tokens: 16000, system: sysPrompt, messages: [{ role: 'user', content: userMsg }] })
      });
    } else {
      const url = provider === 'openai' ? 'https://api.openai.com/v1/chat/completions'
        : provider === 'openrouter' ? 'https://openrouter.ai/api/v1/chat/completions'
        : customChatUrl(state.apiCustomUrl);
      if (!url) throw new Error('Indirizzo del servizio non valido, usa https:// (o http://localhost).');
      const body = { model, messages: [{ role: 'system', content: sysPrompt }, { role: 'user', content: userMsg }] };
      if (provider === 'openai') body.response_format = { type: 'json_object' };
      res = await fetch(url, {
        method: 'POST', signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify(body)
      });
    }
  } catch (err) {
    const msg = describeFetchError(err, provider);
    if (msg === null) throw err;
    throw new Error(msg);
  }

  if (!res.ok) throw new Error(httpErrorMessage(res.status, provider, model));
  let data;
  try { data = await res.json(); } catch (err) {
    if (err && err.name === 'AbortError') throw err;
    throw new Error(`Risposta non leggibile da ${providerLabel(provider)}: riprova${provider === 'custom' ? ' o controlla l\'URL in Impostazioni API' : ''}.`);
  }
  let text = '';
  if (provider === 'gemini') text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  else if (provider === 'anthropic') text = (Array.isArray(data?.content) ? data.content.filter(b => b && b.type === 'text').map(b => b.text).join('') : '');
  else text = data?.choices?.[0]?.message?.content || '';
  if (typeof text !== 'string' || !text.trim()) throw new Error(`Risposta vuota da ${providerLabel(provider)}.`);
  return text;
}

// ------------------------- Interfaccia delle impostazioni -------------------------
function fillApiModal() {
  const p = document.getElementById('api-provider').value;
  const def = PROVIDERS[p];
  document.getElementById('api-model-input').value = (state.apiModels && state.apiModels[p]) || '';
  document.getElementById('api-model-list').innerHTML = (def.models || []).map(m => `<option value="${escHtml(m)}"></option>`).join('');
  document.getElementById('api-model-input').placeholder = def.defaultModel || def.modelHint || 'nome del modello';
  document.getElementById('api-key-input').value = providerKey(p);
  document.getElementById('api-key-input').placeholder = def.keyHint;
  document.getElementById('api-url-wrap').classList.toggle('hidden', !def.needsUrl);
  document.getElementById('api-url-input').value = state.apiCustomUrl || '';
  document.getElementById('api-provider-note').textContent = def.note;
  document.getElementById('api-privacy-name').textContent = def.label;
}

function openApiModal() {
  const sel = document.getElementById('api-provider');
  if (!sel.options.length) {
    sel.innerHTML = Object.keys(PROVIDERS).map(k => `<option value="${k}">${escHtml(PROVIDERS[k].label)}</option>`).join('');
  }
  sel.value = state.apiProvider;
  fillApiModal();
  document.getElementById('api-modal').classList.remove('hidden');
  sel.focus();
}

function initApiModal() {
  const modal = document.getElementById('api-modal');
  const close = () => modal.classList.add('hidden');
  document.getElementById('open-api-modal-btn').addEventListener('click', openApiModal);
  document.getElementById('close-api-modal').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target.id === 'api-modal') close(); });
  document.getElementById('api-provider').addEventListener('change', fillApiModal);
  document.getElementById('api-key-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('save-api-key-btn').click(); }
  });

  document.getElementById('save-api-key-btn').addEventListener('click', () => {
    const p = document.getElementById('api-provider').value;
    const key = document.getElementById('api-key-input').value.trim();
    const model = document.getElementById('api-model-input').value.trim().slice(0, 120);
    if (PROVIDERS[p].needsUrl) {
      const url = document.getElementById('api-url-input').value.trim();
      if (!customChatUrl(url)) { showToast('URL non valido: usa https:// (o http://localhost).'); return; }
      state.apiCustomUrl = url.slice(0, 300);
    }
    if (!key && !(PROVIDERS[p].keyOptional && isManagedGemini())) { showToast('Inserisci la chiave API.'); return; }
    if (!PROVIDERS[p].defaultModel && !model) { showToast('Indica il nome del modello.'); return; }
    state.apiProvider = p;
    if (p === 'gemini') {
      state.customApiKey = key;
      try { key ? localStorage.setItem(STORAGE_API_KEY, key) : localStorage.removeItem(STORAGE_API_KEY); } catch (err) {}
    } else {
      state.apiKeys[p] = key.slice(0, 400);
    }
    if (model) state.apiModels[p] = model; else delete state.apiModels[p];
    const ok = saveApiSettings();
    state.needsKey = false;
    updateApiStatusUI();
    renderOutputBox();
    renderReview();
    close();
    showToast(ok ? `Impostazioni salvate. Userò ${providerLabel(p)}.` : 'Salvate solo finché non chiudi la pagina, perché il browser non le può tenere.');
  });

  document.getElementById('clear-api-key-btn').addEventListener('click', () => {
    const p = document.getElementById('api-provider').value;
    if (p === 'gemini') {
      state.customApiKey = '';
      try { localStorage.removeItem(STORAGE_API_KEY); } catch (err) {}
    } else {
      delete state.apiKeys[p];
    }
    saveApiSettings();
    fillApiModal();
    updateApiStatusUI();
    renderReview();
    showToast('Chiave rimossa.');
  });
}
