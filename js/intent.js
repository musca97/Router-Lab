// =========================================================================
// 3b. COMPRENSIONE DELLA RICHIESTA
// =========================================================================
// Non cerca una parola isolata: combina AZIONE (creare, correggere, cercare...) + OGGETTO (app, sito,
// immagine, email...) e tiene conto di chi usa parole ambigue in altro senso ("programma di allenamento").
// Se più letture sono plausibili, la fiducia è "bassa" e l'interfaccia chiede conferma.
const CATEGORIES = [
  'Uso generale', 'Scrittura & Strategia', 'Ricerca Web', 'News & Tempo Reale', 'Creazione immagini & video',
  'Architettura & Repo', 'Coding & Debug', 'Automazioni', 'Dati & JSON', 'Documenti & PDF', 'Immagini & Vision',
  'Video & Audio Nativo', 'Scienza & Ragionamento', 'Social & Deleghe'
];

// minuscole, senza accenti, apostrofi uniformi, sinonimi
function normalizeText(text) {
  return String(text || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘`]/g, "'")
    .replace(/\be-?mails?\b|\bmails?\b/g, 'email')
    .replace(/\bapplicazion[ei]\b|\bapplicativ[oi]\b/g, 'app');
}

const RX = (() => {
  const w = s => new RegExp('(?:^|[^a-z0-9])(?:' + s + ')(?![a-z0-9])');
  // azione seguita dall'oggetto entro poche parole (stessa frase)
  const act = (verbs, objs, gap = 6) => new RegExp('(?:^|[^a-z0-9])(?:' + verbs + ")(?![a-z0-9])(?:[ '\"]+[^ .;:!?\\n]+){0," + gap + "}?[ '\"]+(?:" + objs + ')(?![a-z0-9])');
  const BUILD = "crea(?:re|mi|ndo)?|fa(?:re|mmi|cciamo)|fai|voglio|vorrei|mi serve|serve|ho bisogno di|realizza(?:re|mi)?|sviluppa(?:re|mi)?|costrui(?:sci|re|scimi)|progetta(?:re|mi)?|programma(?:re|mi)|scrivi(?:mi)?|scrivere|genera(?:re|mi)?|prepara(?:mi|re)?|build|create|make|develop";
  const MODIFY = "modifica(?:re)?|miglior(?:a|are)|rifa(?:i|re)|sistema(?:re)?|aggiungi|aggiungere|aggiorna(?:re)?|ridisegna(?:re)?|ristruttura(?:re)?|continua(?:re)?|completa(?:re)?|correggi|correggere|ripara(?:re)?|trasforma(?:re)?|improve|update|fix";
  const SOFT = "app|web ?app|webapp|sito|siti|sito web|website|pagina web|landing(?: page)?|e-?commerce|gestionale|software|programma|programmino|videogioco|gioco|game|dashboard|estensione|plugin|bot|chatbot|portale|piattaforma|backend|frontend|api rest";
  const VISUAL = "immagin[ei]|foto|fotografia|logo|loghi|locandin[ae]|volantin[oi]|poster|manifesto|banner|illustrazion[ei]|disegn[oi]|copertin[ae]|thumbnail|miniatur[ae]|icon[ae]|mockup|avatar|image|picture|biglietto da visita";
  const MOVIE = "video|videoclip|spot|reel|reels|clip|animazion[ei]|cortometraggio|corto|trailer|short";
  return { w, act, BUILD, MODIFY, SOFT, VISUAL, MOVIE };
})();

const RULES = (() => {
  const { w, act, BUILD, MODIFY, SOFT, VISUAL, MOVIE } = RX;
  return {
    notSoftware: w("programma (?:di |d')?(?:allenamento|studio|dieta|dimagrimento|alimentare|viaggio|lavoro|tv|televisivo|settimanale|giornaliero|mensile|vacanza|evento|festa|palestra|fitness|elettorale|scolastico)|programma (?:per|della|del) (?:il |la |l'|le )?(?:mi[ao] )?(?:matrimonio|festa|vacanz[ae]|giornata|settimana|serata|evento|compleanno|gita)|gioco (?:da tavolo|di carte|di ruolo|di parole|per la festa|da fare)|giochi (?:da|per)"),
    // si parla di app da scegliere/usare, non da costruire
    chooseApp: w("(?:che|quale|quali|migliore|migliori|consigliami|consigli|esiste|esistono|come (?:si )?(?:usa|scarico|installo|scaricare|installare)|come funziona)(?: [^ .?!]+){0,4} (?:app|software|programma|programmi|sito|siti)"),
    build: act(BUILD, SOFT, 5),
    modify: act(MODIFY + '|trova(?:re)?|controlla(?:re|mi)?|verifica(?:re)?|analizza(?:re)?|testa(?:re)?|prova(?:re)?', '(?:mi[ao]|quest[ao]|quell[ao]|nostr[ao]|l\'|il|la|tutt[ao])?[ \']*(?:' + SOFT + '|codice)', 7),
    // "il mio sito non si vede bene", "la mia app si blocca": un difetto raccontato, senza la parola bug
    ownSoftware: w("(?:mi[ao]|nostr[ao]|quest[ao]|quest') ?(?:nuov[ao] )?(?:" + SOFT + ")|(?:sito|app|software) (?:del|della|dei) (?:mi[ao]|nostr[ao])"),
    anySoftware: w("app|sito|software|programma|pagina|pulsante|bottone"),
    malfunction: w("non (?:si )?(?:funziona|va|vede|apre|carica|salva|parte|risponde|appare|compare)(?:no)?|si (?:blocca|chiude|pianta|impalla|rompe)|crash[a-z]*|lent[aoie]|lentissim[ao]|sistemal[oa]|aggiustal[oa]|si vede male|da errore|schermata bianca"),
    softwareIdea: w("idea (?:per|di) (?:un'|un |una |uno )?(?:nuov[ao] )?(?:" + SOFT + ")"),
    learning: w("imparare|studiare|lezioni di|corso di|da dove (?:inizio|comincio)|spiegami|cos'e|che cos'e|cosa (?:e|sono)|significato"),
    repo: w("multi-?file|refactoring|repository|repo|codebase|claude code|progetto intero|intero progetto|cartella del progetto|microservizi|architettura (?:software|di (?:un )?sistema|del sistema|dell'app|a microservizi)|pipeline di deploy|deploy|full-?stack|clone di"),
    automation: w("n8n|zapier|make\\.com|workflow|webhook|automazion[ei]|automatizza(?:re)?|power automate|cron ?job"),
    recurring: w("ogni (?:giorno|mattina|sera|notte|lunedi|settimana|ora|mese)(?: [^ .?!]+){0,3} (?:mandami|inviami|avvisami|invia|manda)"),
    trigger: w("(?:quando|ogni volta che|appena|ogni (?:giorno|mattina|sera|lunedi|settimana|ora|mese))(?: [^ .?!]+){1,12} (?:mandami|manda|invia|inviami|avvisami|avvisa|salva|salvalo|salvali|aggiungi|aggiungilo|notificami|scrivilo|scrivila|inseriscilo|aggiorna|copia|registra|crea|pubblica|scrivimi|rispondi)"),
    connect: w("(?:collega|collegare|sincronizza|sincronizzare|integra|integrare|connetti)(?: [^ .?!]+){0,4} (?:gmail|google|sheets|fogli|calendar|calendario|telegram|whatsapp|notion|slack|drive|email|crm|shopify|airtable|stripe)"),
    code: w("debug|bug|script|python|javascript|typescript|java|php|c\\+\\+|sql|html|css|codice|code|snippet|typeerror|stack ?trace|compilatore|regex|unit test|autenticazione|endpoint|funzione (?:python|javascript|js|che (?:somma|inverte|calcola|restituisce|converte|legge))|login"),
    codeError: w("pagina html|errore (?:[0-9]{3}|nel codice|di (?:compilazione|sintassi)|javascript|python)|exception"),
    data: w("json|csv|xml|yaml|regex|excel|foglio di calcolo|dataset|tabella dati"),
    dataAct: w("estrai|estrarre|converti|convertire|pulisci|formatta(?:re)?|unisci|trasforma"),
    makeVisual: act(BUILD + '|disegni', VISUAL + '|personaggio|fumetto', 4),
    makeMovie: act(BUILD + '|monta(?:re)?|anima(?:re)?', MOVIE, 4),
    editVisual: act('cancella(?:re)?|togli(?:ere)?|rimuovi|rimuovere|elimina(?:re)?|cambia(?:re)?|trasforma(?:re)?|modifica(?:re)?|ritocca(?:re)?|migliora(?:re)?|colora(?:re)?|ritaglia(?:re)?|scontorna(?:re)?|anima(?:re|mi)?|aggiungi', VISUAL + '|sfondo', 5),
    mediaPrompt: w('prompt(?: [^ .]+){0,4} (?:' + VISUAL + '|' + MOVIE + ')|text-to-(?:image|video)|higgsfield|google flow|midjourney|picsart|sora|veo|kling|runway|seedance|nano banana|muse\\.ai'),
    scriptText: w("sceneggiatura|copione|testo (?:per|di|del)|didascalia|caption|script per|storyboard|idee per"),
    song: w("(?:crea|fammi|componi|scrivi|genera|voglio)(?: [^ .]+){0,3} (?:musica|melodia|jingle|base musicale)|canzon[ei]|suno|testo di (?:una )?canzone|ritornello|strofa|brano musicale"),
    vision: w("screenshot|quest[ao] (?:immagine|foto|schermata|grafico|disegno)|quello che vedi|cosa vedi|(?:analizza|descrivi|guarda|leggi)(?: [^ .]+){0,3} (?:immagine|foto|grafico|schermata)|nell'immagine|nella foto"),
    av: w("trascrivi|trascrizione|sbobina|registrazione|podcast|timestamp|(?:analizza|riassumi|guarda|ascolta)(?: [^ .]+){0,3} (?:video|audio)|quest[oa] (?:video|audio)"),
    doc: w("contratt[oi]|bando|bandi|pdf|document[oi]|capitolato|manuale|bilancio|verbale|dispensa|visura"),
    docRisk: w("claus[a-z]+|risch[a-z]+|penal[ei]|verifica|conforme|confronta|bando|capitolato|bilancio|segnala"),
    math: /[a-z0-9)]\s*\^\s*\d|\d\s*[+\-*\/=]\s*\d+\s*=|=\s*0(?![0-9a-z])/,
    science: w("dimostra(?:re|mi)?|dimostrazione|teorema|equazion[ei]|derivat[ae]|integral[ei]|problema di (?:fisica|matematica|chimica)|esercizio di (?:fisica|matematica|chimica|statistica)|calcola la probabilita|algoritmo"),
    freshNews: w("notizi[ae] (?:di oggi|del giorno|recenti|della settimana)|ultime notizi[ae]"),
    news: w("notizi[ae]|news|ultim'?ora|ultima ora|attualita|trend(?:ing)?|cosa (?:sta )?succede(?:ndo)?|su twitter|tweet|andamento della borsa|borsa oggi|oggi in borsa"),
    liveFacts: w("(?:quali|che) (?:bandi|concorsi|corsi|eventi|mostre)(?: [^ .?!]+){0,3} (?:ci sono|aperti|disponibili)|quanto dura il (?:volo|viaggio)|quando (?:gioca|esce|inizia|comincia|apre|chiude)|novita|ultim[ei] (?:novita|aggiornament[oi]|versione)|confronta(?: [^ .?!]+){1,2} (?:e|con) [a-z0-9]+|stasera|a che ora|orario|ultimo treno|prossimo (?:treno|volo|autobus)|al cinema|in tv|chi e (?:il|la|l')(?: [^ .?!]+){0,2} (?:presidente|ministr[oa]|sindaco|papa|allenatore|campione)|quanto (?:guadagna|si guadagna|vale|consuma)|stipendio (?:medio|di)|(?:mi consigli|dove|consigliami)(?: [^ .?!]+){0,4} (?:mangiare|dormire|ristorante|pizzeria|hotel|albergo|comprare|andare)|uscit[ao] (?:di|del|della)|meteo|che tempo (?:fa|fara)|previsioni|ha vinto|hanno vinto|risultat[oi] (?:di|della|del|delle)|classifica di serie|orari[oi]|quanto costa(?:no)?|prezz[oi] (?:di|del|della|attual[ei])|dove (?:posso )?comprare|migliori? [a-z]+ (?:del|da comprare)|vicino a me|e aperto|in offerta|tariff[ae]|quotazione|cambio euro|(?:quale|che) (?:modello|marca)(?: [^ .?!]+){0,4} (?:consigli|comprare|scegliere|conviene)"),
    norms: w("detrazion[ei]|detrarre|detraibil[ei]|agevolazion[ei]|incentiv[oi]|irpef|iva|imposte|tasse|fiscal[ei]|bonus|normativ[ae]|decreto|legge|le leggi|gdpr|scadenz[ae]|requisiti"),
    search: w("cerca(?:re|mi)?|ricerca(?:re)? (?:su|sul|sulla|web|online)|fai una ricerca|fonti|fact-?check|sul web|cerca online|confronta (?:due|tre|i|le|prezzi|fornitori|offerte)"),
    year: /(?:^|[^0-9])20[2-3][0-9](?![0-9])/,
    social: w("instagram|facebook|threads|tiktok|linkedin|post social|social post|pubblica (?:su|un)|hashtag|didascalia|caption"),
    write: w("scriv[a-z]*|email|articolo|letter[ae]|traduci|tradurre|traduzione|riassumi|riassunto|correggi|riscrivi|racconto|storia per|inventa|poesia|slogan|post|messaggio|discorso|comunicato|relazione|report|curriculum|cv|sceneggiatura|copione|testo|rispondere|rispondi a|recensione|presentazione|slide|biglietto di auguri|auguri|idee per"),
    makeDoc: act(BUILD + '|scrivi|prepara(?:mi)?|compila', 'documento|relazione|preventivo|contratto|lettera|modulo|presentazione|powerpoint|slide|pdf|word|curriculum|verbale|fattura', 3),
    transform: w("traduci|tradurre|traduzione|riassumi|riassunto|riscrivi|correggi (?:il testo|questo testo|(?:tutti )?gli errori|l'ortografia)|parafrasa"),
    delicate: w("nodulo|pericolos[oa]|velenos[oa]|avvelena[a-z]*|tossic[oa]|sangue|ferita|farmac[a-z]+|medicin[ae]|dosaggio|dose|ibuprofene|paracetamolo|tachipirina|antibiotic[oi]|anticoagulant[ei]|sintom[oi]|febbre|gravidanza|incinta|mal di [a-z]+|dolore|diagnosi|terapia|allergi[ae]|pressione alta|diabete|esami del sangue|denuncia|querela|licenziament[oi]|licenziat[oa]|sfratto|causa legale|avvocato|eredita|testamento|mutuo|investi(?:re|menti)|debit[oi]|cartella esattoriale|tasso (?:fisso|variabile)|prestito|pensione|divorzio|affido|infortunio|multa|incidente|botta|svenut[oa]|vomit[oa]|bruciore|gonfi[oa]"),
    greeting: /^(?:ciao|salve|buongiorno|buonasera|hey|ehi|grazie|ok|perfetto)\b.{0,40}$/,
    broad: w("tutt[oiae]|tant[ie]|intero|intera|completamente|completo|completa|da zero|ogni|vari|diversi problemi"),
    techHeavy: w("microservizi|scalabile|failover|distribuito|crittografia|sicurezza|vulnerabilita|autenticazione|pagamenti|end-to-end|multi-?file|refactoring|architettura|alta disponibilita|concorrenza|migrazione|compilatore|multi-?agente"),
    thinking: w("presentazione|curriculum|cv|recensione|da zero|tema|matrimonio|settimana di studio|sceneggiatura|copione|racconto|storia per|discorso|viaggio|vacanza|programma di [a-z]+|dieta|strategia|business plan|piano (?:marketing|di|economico|finanziario)|piano|pianifica|roadmap|analizza|valuta|confronta|pro e contro|spiega[a-z]* (?:la |le |il |i )?differenz[ae]|differenz[ae]|organizza|itinerario|guida (?:completa|dettagliata|passo)|report|relazione")
  };
})();

// Restituisce { category, confidence: 'alta'|'bassa', alternatives, kind }
// "Correggi gli errori" di un testo è una trasformazione; di un'app o di un sito è lavoro sul codice
function isTextTransform(t) {
  if (!RULES.transform.test(t)) return false;
  return !(/correggi gli errori/.test(t.replace(/correggi (?:tutti )?gli errori/, 'correggi gli errori')) && RULES.anySoftware.test(t));
}

function classifyRequest(text) {
  const t = normalizeText(text).trim();
  const R = RULES;
  const cand = [];
  const add = (category, weight) => {
    const c = cand.find(x => x.category === category);
    if (c) c.weight = Math.max(c.weight, weight); else cand.push({ category, weight });
  };
  if (!t) return { category: 'Uso generale', confidence: 'alta', alternatives: [], kind: 'generale' };

  const noCode = /non voglio codice|senza codice/.test(t);
  const choosing = R.chooseApp.test(t);
  const software = !R.notSoftware.test(t) && !choosing && !noCode;
  const transforming = isTextTransform(t);
  const learning = R.learning.test(t);
  const song = R.song.test(t) && !learning;
  const scriptText = R.scriptText.test(t);

  // Trasformare un testo (tradurre, riassumere) prevale sull'argomento del testo
  if (R.freshNews.test(t)) add('News & Tempo Reale', 8);
  if (transforming && !R.codeError.test(t)) add('Scrittura & Strategia', 7);
  if (song) add('Scrittura & Strategia', 9);
  if (software && (!transforming || R.codeError.test(t))) {
    if (R.repo.test(t)) add('Architettura & Repo', 9);
    if (R.build.test(t)) add('Architettura & Repo', 8);
    if (R.softwareIdea.test(t)) add('Architettura & Repo', 8);
    if (R.malfunction.test(t) && R.anySoftware.test(t)) add('Coding & Debug', R.ownSoftware.test(t) ? 8.2 : 6);
    if (R.modify.test(t)) {
      // un difetto puntuale è debug; un intervento ampio è lavoro sul progetto
      const oneBug = /\b(bug|errore|non funziona|debug)\b/.test(t) && !R.broad.test(t) && countRequirements(t) < 3;
      add(oneBug ? 'Coding & Debug' : 'Architettura & Repo', 8);
    }
    if (R.codeError.test(t) || (R.code.test(t) && !R.vision.test(t) && !(learning && !/quest[oa] (?:codice|script|errore|funzione)/.test(t)))) add('Coding & Debug', 6);
  }
  const brokenSoftware = R.malfunction.test(t) && R.anySoftware.test(t);
  if ((R.trigger.test(t) || R.recurring.test(t) || R.connect.test(t)) && !noCode && !brokenSoftware) add('Automazioni', 8.5);
  if (R.automation.test(t) && !noCode && !learning) add('Automazioni', 10);
  if (R.data.test(t)) add('Dati & JSON', R.dataAct.test(t) ? 8 : 5);
  if (R.editVisual.test(t) && !R.anySoftware.test(t)) add('Creazione immagini & video', 9);
  if (!song && !R.vision.test(t)) {
    if (R.mediaPrompt.test(t)) add('Creazione immagini & video', 9);
    else if ((R.makeVisual.test(t) || R.makeMovie.test(t)) && !scriptText) add('Creazione immagini & video', 7.5);
  }
  if (/\bdisegna(?:mi|re)?\b|\bmi disegni\b/.test(t)) add('Creazione immagini & video', 7.5);
  if (R.vision.test(t)) add('Immagini & Vision', 8);
  if (R.av.test(t)) add('Video & Audio Nativo', 8.5);
  if (R.doc.test(t)) add('Documenti & PDF', transforming ? 7.5 : 5.5);
  if (R.math.test(t)) add('Scienza & Ragionamento', 7);
  if (R.science.test(t) && !(learning && /algoritmo/.test(t))) add('Scienza & Ragionamento', 6.5);
  if (R.news.test(t)) add('News & Tempo Reale', 7);
  const writing = R.write.test(t);
  if (R.liveFacts.test(t)) add('Ricerca Web', writing ? 3 : 7);
  if (choosing) add('Ricerca Web', 5);
  if (R.search.test(t)) add('Ricerca Web', 6.5);
  if (R.norms.test(t)) add('Ricerca Web', writing ? 3 : 6);
  if (R.year.test(t)) add('Ricerca Web', writing ? 3 : 5);
  if (R.social.test(t) && !transforming) add('Social & Deleghe', 6.8);
  if (writing) add('Scrittura & Strategia', 5);

  cand.sort((a, b) => b.weight - a.weight);
  const tokens = estimateTokens(text);
  let category = 'Uso generale';
  let confidence = 'alta';
  if (cand.length) {
    category = cand[0].category;
    if (cand[1] && cand[0].weight - cand[1].weight < 0.4) confidence = 'bassa';
  } else if (tokens > 0 && tokens <= 6 && !R.greeting.test(t) && !/\?/.test(t)) {
    confidence = 'bassa'; // "aiutami", "fammi una cosa utile": manca l'oggetto
  }
  const alternatives = cand.slice(1, 4).map(c => c.category);
  return { category, confidence, alternatives, kind: promptKind(t, category) };
}

// Quante cose distinte vengono chieste (elenchi, virgole, "e poi")
// Richieste riconoscibilmente elementari: solo queste vanno ai modelli piccoli se manca una categoria
const ELEMENTARY = /^(?:cos'e|che cos'e|cosa (?:e|significa|vuol dire)|chi era|quanto fa|come si (?:scrive|dice|chiama|calcola)|sinonim[oi]|racconta(?:mi)? una barzelletta|fammi una lista|dammi (?:un|dei) (?:nome|nomi|titolo|titoli)|spiegami .{0,60}parole semplici|can you explain|what is)/;

function countRequirements(t) {
  const items = t.split(/,|;|\n|\be poi\b|\binoltre\b|\binfine\b| e /).map(s => s.trim()).filter(s => s.length > 2);
  return items.length;
}

// Tipo di lavoro: sceglie le istruzioni con cui viene riscritto il prompt
function promptKind(t, category) {
  if (state.mode !== 'auto' && category === MODES[state.mode].category) return modeKind(state.mode);
  if (['Documenti & PDF', 'Scrittura & Strategia', 'Uso generale'].includes(category) && RULES.makeDoc.test(t)) return 'creadoc';
  if (RULES.song.test(t)) return 'canzone';
  if (category === 'Automazioni') return 'automazione';
  if (category === 'Creazione immagini & video') return new RegExp('(?:^|[^a-z])(?:' + RX.MOVIE + '|sora|veo|kling|runway|seedance|google flow)(?![a-z])').test(t) ? 'video' : 'immagine';
  if (category === 'Architettura & Repo') return 'app';
  if (category === 'Coding & Debug') return 'codice';
  if (category === 'Dati & JSON') return 'dati';
  if (category === 'Social & Deleghe') return 'social';
  if (category === 'Ricerca Web' || category === 'News & Tempo Reale') return 'ricerca';
  if (category === 'Documenti & PDF') return 'documento';
  if (isTextTransform(t)) return 'trasformazione';
  if (category === 'Scrittura & Strategia') return 'testo';
  return 'generale';
}

function isDelicate(text) { return RULES.delicate.test(normalizeText(text)); }

function detectCategory(text) { return classifyRequest(text).category; }

// Categoria effettiva: la correzione dell'utente (o dell'AI) vince sul riconoscimento automatico
function resolveRequest(text) {
  const c = classifyRequest(text);
  if (state.mode !== 'auto') {
    const category = MODES[state.mode].category;
    return { ...c, category, confidence: 'alta', alternatives: [], kind: modeKind(state.mode), overriddenBy: 'user' };
  }
  const o = state.categoryOverride;
  if (o && CATEGORIES.includes(o.category) && isSamePrompt(o.prompt, text)) {
    return { ...c, category: o.category, confidence: 'alta', kind: promptKind(normalizeText(text), o.category), overriddenBy: o.by };
  }
  return c;
}

// Due testi sono "lo stesso prompt" se condividono almeno metà del testo (ritocchi, aggiunte)
function isSamePrompt(a, b) {
  a = String(a || '').trim(); b = String(b || '').trim();
  if (a === b) return true;
  if (!a || !b) return false;
  const n = Math.min(a.length, b.length);
  let p = 0; while (p < n && a[p] === b[p]) p++;
  let s = 0; while (s < n - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  return (p + s) / Math.max(a.length, b.length) >= 0.5 || (p === a.length && p >= 12);
}

function assessTaskComplexity(text, category) {
  const t = normalizeText(text).trim();
  const tokens = estimateTokens(text);
  const reqs = countRequirements(t);
  const R = RULES;
  const out = level => ({ level, label: { semplice: 'Semplice', medio: 'Medio', complesso: 'Complesso' }[level], isSimple: level === 'semplice', delicate });
  const delicate = isDelicate(text);
  if (state.largeCtx) return out('complesso');
  if (tokens === 0 || (R.greeting.test(t) && !delicate)) return out('semplice');
  const tech = ['Architettura & Repo', 'Coding & Debug', 'Automazioni', 'Dati & JSON'].includes(category);

  if (tech) {
    const heavy = R.techHeavy.test(t);
    if (category === 'Architettura & Repo') return out(heavy || reqs >= 4 || tokens > 90 || (R.broad.test(t) && R.modify.test(t)) ? 'complesso' : 'medio');
    if (heavy || tokens > 160 || reqs >= 5) return out('complesso');
    if (category === 'Automazioni') return out('medio');
    // Un difetto in un'app esistente richiede di leggere il progetto: non è mai banale
    if (R.broad.test(t) || reqs >= 3 || tokens > 45 || touchesOwnSoftware(t, category)) return out('medio');
    return out('semplice');
  }
  if (state.mode === 'canzone') return out('medio');
  if (category === 'Scienza & Ragionamento') return out(/dimostra|teorema|rigoros/.test(t) || tokens > 60 ? 'complesso' : 'medio');
  if (category === 'Documenti & PDF') return out(R.docRisk.test(t) || tokens > 160 ? 'complesso' : 'medio');
  // Tradurre o riassumere resta semplice anche con un testo lungo incollato
  if (isTextTransform(t)) return out(tokens > 1500 ? 'medio' : 'semplice');
  if (tokens > 160) return out('complesso');
  if (delicate || ['Ricerca Web', 'News & Tempo Reale', 'Immagini & Vision', 'Video & Audio Nativo', 'Creazione immagini & video'].includes(category)) return out('medio');
  // Nessun segnale chiaro: meglio un modello equilibrato che il più piccolo
  if (category === 'Uso generale' && !ELEMENTARY.test(t)) return out(tokens > 60 || reqs >= 6 ? 'complesso' : 'medio');
  if (R.song.test(t) || R.thinking.test(t) || reqs >= 4 || tokens > 60) return out('medio');
  return out('semplice');
}

// La richiesta riguarda un'app o un sito che l'utente ha già (non un pezzo di codice incollato)
function touchesOwnSoftware(t, category) {
  return category === 'Coding & Debug' && (RULES.modify.test(t) || RULES.repo.test(t) || (RULES.ownSoftware.test(t) && RULES.malfunction.test(t)));
}

// Nomi mostrati all'utente (quelli interni restano per la logica e per i dati salvati)
const CATEGORY_LABELS = {
  'Architettura & Repo': 'Creare o modificare app e siti', 'Coding & Debug': 'Codice ed errori', 'Automazioni': 'Automazioni',
  'Creazione immagini & video': 'Creare immagini o video', 'Immagini & Vision': 'Leggere un\'immagine', 'Video & Audio Nativo': 'Analizzare video o audio',
  'Ricerca Web': 'Cercare informazioni sul web', 'News & Tempo Reale': 'Notizie del momento', 'Documenti & PDF': 'Lavorare su un documento',
  'Dati & JSON': 'Dati e tabelle', 'Scienza & Ragionamento': 'Matematica e scienza', 'Social & Deleghe': 'Social',
  'Scrittura & Strategia': 'Scrivere un testo', 'Uso generale': 'Domanda generale'
};
function categoryLabel(c) { return CATEGORY_LABELS[c] || c; }
