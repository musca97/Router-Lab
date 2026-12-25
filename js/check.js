// =========================================================================
// CONTROLLO DELLA RICHIESTA: che cosa conviene aggiungere, per tipo di lavoro (senza AI)
// =========================================================================
const w1 = s => new RegExp('(?:^|[^a-z0-9])(?:' + s + ')(?![a-z0-9])');
const CHECK_FORMAT = w1('[0-9]{1,2}:[0-9]{1,2}|verticale|orizzontale|quadrat[ao]|formato|storia|reel');
const CHECK_TONE = w1('ton[oi]|formale|informale|amichevole|professionale|simpatic[oa]|ironic[oa]|diretto|serio|elegante|semplice');
const CHECK_LENGTH = w1('[0-9]+ (?:parole|righe|pagine|pagina|caratteri|punti|paragrafi)|una pagina|brevissim[oa]|breve|cort[oa]|lung[oa]|lunghezza');
const CHECK_STYLE = w1('stile|fotorealistic[oa]|realistic[oa]|cinematografic[oa]|illustrazione|cartone|cartoon|anime|3d|minimal|acquerello|vintage|disegno|pubblicitari[oa]');
const CHECK_PLACE = w1("(?:in|su|sopra|dentro|davanti a|vicino a|accanto a) (?:un|una|uno|il|la|lo|l'|dei|delle) ?[a-z]+|(?:sulla|sul|sullo|nel|nella|nello|al|alla|allo|all'|sull'|nell') ?[a-z]+|sfondo|ambiente|studio|esterno|interno");
const CHECK_LIGHT = w1('luce|luci|alba|tramonto|notte|giorno|ombr[ae]|soft|controluce|golden hour|illuminat[oa]');

// [etichetta da aggiungere, come riconoscerla nel testo, scelta di modalità equivalente]
const CHECKS = {
  app: [
    ['Per chi è', w1("per (?:chi|me|la mia|il mio|i miei|le mie|uso personale|clienti|bambini|anziani|famiglia|amici|colleghi|negozio)|utenti|clienti")],
    ['Cosa deve fare', w1('che (?:mi |ti |ci )?(?:permett[ae]|calcol[aie]|salv[aie]|mostr[aie]|gestisc[ae]|ricord[aie]|aiut[aie])|con cui|deve|devo poter|voglio poter|funzion[ie]|dove posso|segnare|registrare|gestire|tenere')],
    ['Dove si usa', w1('telefono|cellulare|smartphone|computer|pc|tablet|browser|web|android|iphone|desktop'), 'dispositivo'],
    ['Dati da salvare', w1('salva(?:re|ti|to)?|dati|database|online|cloud|account|login|locale|offline'), 'dati'],
    ['Aspetto', w1('grafica|stile|colori|colore|aspetto|moderna|pulita|semplice|tema scuro|design'), 'grafica']
  ],
  codice: [
    ['Cosa succede adesso', w1('errore|non (?:si )?[a-z]+|si blocca|invece|dice|succede|esce')],
    ['Cosa dovrebbe succedere', w1('dovrebbe|vorrei|voglio|deve|aspetto|corrett[oa]')],
    ['Quando succede', w1('quando|dopo|appena|ogni volta|se premo|cliccando|aprendo')]
  ],
  automazione: [
    ['Quando parte', w1('quando|ogni|appena|alle [0-9]+|al mattino|se arriva'), 'avvio'],
    ['Servizi collegati', w1('gmail|email|mail|telegram|whatsapp|google|notion|sheets|foglio|calendar|calendario|drive|slack|instagram|facebook|webhook')],
    ['Cosa deve fare', w1('mand[aio]|invi[aio]|salv[aio]|avvis[aio]|aggiung[aio]|scriv[aio]|crea|rispond[aei]|copia')],
    ['In caso di errore', w1('errore|errori|se non|fallisce|doppioni|riprova')]
  ],
  video: [
    ['Azione', w1('che [a-z]+|mentre|cammina|corre|gira|ruota|mostra|versa|apre|appare|cade|balla|parla')],
    ['Ambiente', CHECK_PLACE],
    ['Movimento di camera', w1('camera|inquadratura|primo piano|zoom|carrellata|panoramica|drone|dall\'alto|macro|fissa')],
    ['Luce', CHECK_LIGHT],
    ['Durata', w1('[0-9]+ ?(?:secondi|sec|s|minuti|minuto)'), 'durata'],
    ['Formato', CHECK_FORMAT, 'formato'],
    ['Stile', CHECK_STYLE, 'stile'],
    ['Audio', w1('audio|musica|voce|suon[oi]|parlato|silenzio|muto|colonna sonora'), 'audio']
  ],
  immagine: [
    ['Ambiente', CHECK_PLACE],
    ['Inquadratura', w1('primo piano|dall\'alto|frontale|macro|campo largo|inquadratura|di profilo|a figura intera|dettaglio')],
    ['Luce', CHECK_LIGHT],
    ['Colori', w1('color[ei]|ross[oaie]|blu|verd[ei]|giall[oaie]|bianc[oa]|bianch[ie]|ner[oaie]|azzurr[oaie]|dorat[oaie]|pastello|rosa|viola|arancion[ei]')],
    ['Stile', CHECK_STYLE, 'stile'],
    ['Formato', CHECK_FORMAT, 'formato'],
    ['Scritte', w1('scritt[ae]|testo|senza testo|titolo|slogan'), 'scritte']
  ],
  canzone: [
    ['Tema', w1("su|sul|sulla|sull'|sui|che parla|dedicata|d'amore|di natale")],
    ['Genere', w1('pop|rock|rap|trap|jazz|blues|folk|metal|reggaeton|reggae|disco|techno|house|indie|cantautorale|ballad|ballata|classica|lo-?fi|country|soul|funk'), 'genere'],
    ['Umore', w1('triste|allegr[oa]|malinconic[oa]|energic[oa]|dolce|rilassant[ei]|romantic[oa]|cup[oa]|epic[oa]|nostalgic[oa]'), 'umore'],
    ['Voce', w1('voce|maschile|femminile|coro|strumentale|duetto'), 'voce']
  ],
  testo: [
    ['A chi è rivolto', w1("(?:a|al|alla|allo|ai|agli|alle|all'|per) ?(?:un |una |il |la |i |le |mio |mia |miei )*(?:client[ei]|colleg[ah][i]?|capo|amic[oaih]+|professor[ei]|insegnante|azienda|lettori|bambini|persone|vicin[oi]|datore|fornitor[ei]|scuola|comune|famiglia|follower)")],
    ['Scopo', w1("per (?:dire|dirgli|dirle|chiedere|informare|convincere|vendere|scusarmi|ringraziare|invitare|disdire|avvisare|spiegare|comunicare|promuovere|presentare)|scopo|obiettivo|invit[oa]")],
    ['Tono', CHECK_TONE, 'tono'],
    ['Lunghezza', CHECK_LENGTH, 'lunghezza']
  ],
  creadoc: [
    ['Contenuto', w1('con|include|contiene|sezioni|capitoli|voci|punti|deve|dati|prezz[oi]')],
    ['Destinatario', w1("client[ei]|scuola|comune|azienda|capo|colleghi|avvocato|banca|destinatario|per (?:un|una|il|la|i|le) [a-z]+")],
    ['Tipo di file', w1('word|docx|pdf|powerpoint|pptx|excel|xlsx|google docs|solo testo|slide'), 'file'],
    ['Lunghezza', CHECK_LENGTH, 'lunghezza'],
    ['Tono', CHECK_TONE, 'tono']
  ],
  social: [
    ['Piattaforma', w1('instagram|facebook|tiktok|linkedin|youtube|threads|whatsapp|twitter|x')],
    ['A chi è rivolto', w1('per (?:chi|i|le|gli|un|una|clienti|giovani|mamme|famiglie|appassionati)|pubblico|follower|clienti')],
    ['Obiettivo', w1('vendere|far conoscere|promuovere|visite|like|commenti|follower|obiettivo|invitare|crescere')],
    ['Tono', CHECK_TONE]
  ],
  ricerca: [
    ['Luogo', w1("(?:a|in|nel|nella) (?:[a-z]+)|italia|europa|vicino a me|online")],
    ['Periodo', w1('oggi|domani|ieri|adesso|ora|20[0-9]{2}|settimana|mese|anno|recent[ei]|ultim[ioae]|stasera|weekend')],
    ['Criteri', w1('miglior[ei]?|economic[oaih]+|prezzo|budget|meno di|massimo|almeno|qualita|confronta|rispetto a|con')]
  ],
  documento: [
    ['Cosa cercare', w1('trova|estrai|dimmi|cerca|quant[oaie]|clausole|scadenz[ae]|punti|riassumi|controlla|rischi')],
    ['Forma della risposta', w1('elenco|tabella|righe|punti|schema|breve|riassunto|pagine?')]
  ],
  dati: [
    ['Da dove partono i dati', w1('file|foglio|excel|csv|json|tabella|elenco|testo|qui sotto')],
    ['Risultato voluto', w1('in (?:un|una|json|csv|excel|tabella)|totale|somma|media|grafico|colonn[ae]|formula|ordina|converti|trasforma')]
  ],
  generale: [
    ['Situazione', w1('ho|sono|devo|vorrei|voglio|sto|abbiamo|mio|mia|miei')],
    ['Forma della risposta', w1('elenco|lista|tabella|passi|passo passo|breve|schema|esempi|spiega(?:mi)?|consigli[oa]')]
  ]
};

function checkItems(text, kind, chosen) {
  const t = normalizeText(text).trim();
  const lines = t.split('\n').map(l => l.trim());
  // una riga "Luce:" senza niente dopo non vale come risposta
  const rest = lines.filter(l => !/^[^:]{2,30}:$/.test(l)).join('\n');
  return CHECKS[kind].map(([label, rx, opt]) => {
    const key = normalizeText(label);
    const line = lines.find(l => l.startsWith(key + ':'));
    const ok = !!(opt && chosen[opt]) || (line !== undefined ? line.length > key.length + 2 : rx.test(rest));
    return { label, ok };
  });
}

// null = niente da suggerire (saluti, domande elementari, trasformazioni di un testo)
function checkRequest(text) {
  if (!normalizeText(text).trim()) return null;
  const req = resolveRequest(text);
  if (!CHECKS[req.kind] || (req.kind === 'generale' && assessTaskComplexity(text, req.category).isSimple)) return null;
  const items = checkItems(text, req.kind, sanitizeModeOptions(state.mode, state.modeOptions));
  return { kind: req.kind, items, done: items.filter(i => i.ok).length };
}

function renderRequestCheck() {
  const box = document.getElementById('request-check');
  const res = checkRequest(document.getElementById('prompt-input').value);
  if (!res) { box.innerHTML = ''; return; }
  const missing = res.items.filter(i => !i.ok);
  box.innerHTML = missing.length
    ? `<div class="flex flex-wrap items-center gap-1.5"><span class="text-xs text-[#666a7c]"><strong class="text-[#3d4050]">${res.done} su ${res.items.length}</strong> dettagli utili. Aggiungi, se vuoi:</span>
       ${missing.slice(0, 5).map(i => `<button type="button" data-add-detail="${escHtml(i.label)}" class="px-2.5 py-1 rounded-full text-xs font-medium border border-dashed border-[#0b8a5c]/40 text-[#0b8a5c] hover:bg-[#10d990]/15">+ ${escHtml(i.label)}</button>`).join('')}</div>`
    : '<p class="text-xs font-semibold text-[#0b8a5c]">✓ La richiesta ha tutti i dettagli utili.</p>';
}

function initRequestCheck() {
  document.getElementById('request-check').addEventListener('click', e => {
    const b = e.target.closest('[data-add-detail]');
    if (!b) return;
    const input = document.getElementById('prompt-input');
    input.value = input.value.replace(/\s+$/, '') + '\n' + b.dataset.addDetail + ': ';
    input.dispatchEvent(new Event('input'));
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
    input.scrollTop = input.scrollHeight;
  });
}
