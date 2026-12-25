# Changelog

## 2.3 — non ancora pubblicata

**Corretto**
- Calibrazione consumo: il modulo rifiutava i numeri di token non multipli di 100, anche quelli compilati con «Precompila».
- «Copia» e «Condividi» sotto «Prompt migliorato» portavano via il testo originale, non quello mostrato, se la richiesta era stata ritoccata. Ora c'è anche l'avviso «questo prompt è di prima».
- «Annulla pulizia» non sovrascrive più un prompt ricaricato dall'Archivio.
- La categoria corretta a mano resta anche dopo aver ricaricato la pagina.
- Esc chiude anche le finestre quando il fuoco è su un menu a tendina (Impostazioni API si apre proprio lì).
- Il vecchio errore dell'AI sparisce quando si cambia la richiesta; il controllo della risposta avvisa subito se è superato.
- Una risposta illeggibile del fornitore non mostra più un errore in inglese; guasti (5xx) e credito esaurito hanno un messaggio proprio.
- Telefono: la tabella dei piani in «Costi» non ha più righe altissime con una colonna strettissima.

**Testi (25/12/2026, solo sul PC)**
- Riscritte circa 300 frasi in italiano più naturale: via i nomi in inglese e le parole tecniche dove non servono.
- La riga «Modelli pronti / Detta / Pulisci» non esce più dallo schermo mentre si detta.

**Più facile**
- Riquadro vuoto con il primo passo: «Guarda i modelli pronti» o «Apri le opzioni».
- Dopo un errore dell'AI c'è anche «Copia per la chat». Gli avvisi lunghi restano più a lungo.
- Tastiera: finestre con il fuoco che resta dentro e torna dov'era; scelta del modello, carta e colonne ordinabili si usano senza mouse.
- Lettori di schermo: nomi ai campi e ai pulsanti senza testo, scelta attiva annunciata, esito del quiz letto.
- Con il dito le scritte piccole hanno un'area di tocco più grande (l'aspetto non cambia).
- Messaggi per Costi senza risultati, Archivio già vuoto, copia di sicurezza salvata.

**Velocità**
- Archivio lungo: le voci fuori schermo non vengono calcolate (con 500 prompt da circa mezzo secondo a pochi centesimi).

## 2.2 — 2026-12-23

**Nuovo**
- Modalità App, Immagine, Video, Documento, Testo, Canzone e Automazione, ognuna con le sue scelte (formato, durata, stile, file, tono…): decidono il tipo di lavoro e finiscono nel prompt.
- Guida interattiva: 18 lezioni in 4 livelli, ognuna con una prova. I progressi restano salvati.
- Dettagli mancanti: sotto la richiesta si vede cosa conviene aggiungere, senza usare l'AI.
- 21 modelli pronti con campi {{…}} da riempire. I prompt salvati con campi diventano modelli personali.
- Profili: modalità, scelte, impostazioni e note da ricordare sempre, riattivabili con un tocco.
- Prompt migliorato: caselle per i dati [DA COMPLETARE], ritocchi rapidi o scritti a parole, versioni, modifica a mano, condivisione, differenze evidenziate parola per parola.
- Controllo della risposta ricevuta: cosa è fatto, cosa manca, cosa verificare e il messaggio per farla sistemare. Senza chiave API si copia il controllo in una chat.
- Archivio: preferiti, filtri per tipo, copia di sicurezza (anche dei profili) e ripristino che unisce senza doppioni.
- Dettatura vocale, dove il browser la offre. Bozza salvata da sola. «Pulisci» si può annullare.

**Corretto**
- «Controlla la mia app e correggi tutti gli errori» e «la mia app si blocca quando premo salva» sono riconosciuti come lavoro sull'app.
- Creare un preventivo o una lettera non viene più confuso con leggere un documento.

## 2.1 — 2026-12-23

**Consiglio del modello**
- Riconoscimento della richiesta riscritto (`js/intent.js`): stessa richiesta detta in modi diversi = stesso consiglio; nuove categorie per automazioni (n8n) e creazione di immagini/video; difetti raccontati a parole ("la mia app non salva") riconosciuti come lavoro sul codice.
- Salute, soldi e legge non vanno mai a un modello piccolo. Se la richiesta non è riconosciuta si consiglia un modello equilibrato.
- "Ho capito: …" mostra come è stata letta la richiesta e permette di correggerla. Anche l'AI può correggere la categoria.
- Aggiunti Claude Opus 5.6 e Sonnet 5.6 (accesso con Claude Pro verificato solo in parte).
- Giudizi a parole al posto di punteggi che sembravano misure.

**Prompt migliorato**
- Nuove impostazioni: Fedele / Migliora / Arricchisci, numero esatto di regole, lunghezza, forma, lingua, parti da includere. Restano salvate. Se l'AI sbaglia il numero di regole, l'app avvisa.
- Istruzioni diverse per app, codice, automazioni, video, immagini, canzoni, testi, ricerche, documenti e dati.
- L'AI fa domande sui dati mancanti: si risponde nell'app e si rigenera.
- Senza chiave API: "Copia per la chat" prepara le istruzioni da incollare in una chat qualsiasi.

**Interfaccia**
- Modello, dove usarlo, effort e abbonamento in un unico riquadro accanto alla richiesta; opzioni e dettagli chiusi finché non servono.
- Casella vuota o abbonamenti tutti esclusi: nessun consiglio residuo. La scelta manuale non resta attaccata a un prompt diverso.
- Archivio fino a 500 voci (prima 40, eliminate in silenzio), con note, domande e modello scelto dall'AI.
- Telefono: niente più scorrimento laterale, testo minimo 12px.

## 2.0.1 — 2026-12-21

- Causa dei modelli Gemini "ovunque": il bonus per poche allucinazioni (+14, lo prendono solo Neon e Helium) valeva anche per codice e scrittura. Ora vale solo per risposte fattuali (ricerca, documenti, scienza, notizie).
- Ottimizza con AI: la scelta dell'AI vale solo se è tra i primi 3 del motore locale (l'AI tende a preferire i modelli del proprio vendor); altrimenti resta il 1° locale e il motivo lo dichiara.
- Domande su norme, tasse, incentivi, prezzi o un anno preciso (es. "detrazioni fiscali 2026") = Ricerca Web, non più "Uso generale semplice" con Haiku.
- Bug o funzione descritti in poche righe = task semplice (modelli economici, effort low).
- Ricerca ordinaria: Helium davanti a Neon (Neon per ricerche complesse). Effort: Max Qualità non alza più i task semplici; i task medi non arrivano a "max".

- Ottimizza con AI: all'AI viene passato il suggerimento del motore locale e la regola "creare app/siti/repo = ambiente che scrive file". Dopo la risposta, un controllo locale (reconcileRouting) rimette Sonnet 5.5 + Claude Code in cima per Architettura & Repo e lo dichiara nel motivo. Prima l'AI poteva mettere Neon in chat normale per "Crea un'app… gioco per bambini".

- "Creare/realizzare/sviluppare un'applicazione, un sito, un gioco…" (tutte le forme verbali) ora è Architettura & Repo e mai "semplice": prima "Creare un'applicazione da zero" finiva in Coding medio con Helium in cima, ora Sonnet 5.5 con Claude Code.

- Menu a tendina (es. Provider nelle impostazioni API): voci con sfondo e testo espliciti nei due temi; Esc su un menu non chiude più la finestra.

- Tema scuro: il testo selezionato col mouse ora è leggibile (evidenziazione gialla con testo scuro, prima blu illeggibile).

- Classifica ordinata sul punteggio grezzo: prima le affinità si appiattivano a 99 e a parità vinceva il modello più economico (es. Helium davanti a Neon su un teorema).
- Equazioni banali: bonus ridotto ai modelli di punta. Refactoring di repository: Sonnet 5.5 con Claude Code ha la precedenza. Domande generiche medie: Neon penalizzato.
- Effort: con priorità Qualità un task semplice sale al massimo di +8 (prima +18, e un saluto finiva a Medium).

- Priorità **Qualità**: il bonus ora cresce con la complessità del prompt e il malus ai modelli di punta resta (attenuato) sui prompt semplici. Prima una domanda banale ("che materiale uso per pitturare i muri?") faceva salire Gemini 4 Neon al primo posto.

## 2.0 — 2026-12-21

Revisione completa partendo dall'audit (backup dell'originale in `backup/`).

**Affidabilità delle decisioni**
- Ambiente di esecuzione legato al vendor del modello (prima: Claude Code anche per modelli non Anthropic).
- Riconoscimento categorie a parola intera (niente più "x" o "notizi" che attivano categorie sbagliate).
- Effort proporzionato: task semplici non arrivano a high/max; soglie e colori in un'unica tabella.
- Multi-agente solo se il task è parallelizzabile e ci sono almeno 2 agenti accessibili.
- Disponibilità per piano da `data/plans.json` con stato di verifica (es. GPT-6.3 Astra solo Perplexity Max; ChatGPT Go senza GPT-5.6 Sol).
- Costi con scaglioni reali "oltre N token" (prima: ×2 generico), intervallo basso/alto, formula unica.
- "% affinità" (era 98 − posizione×8) sostituita da punteggio euristico o posizione assegnata dall'AI.

**Nuove funzioni**
- Listino prezzi aggiornato automaticamente (GitHub Action giornaliera), con fonte e data in app.
- Stima del consumo dell'abbonamento tramite calibrazione sui contatori del provider.
- Provider AI multipli per l'ottimizzazione (Gemini, Anthropic, OpenAI, OpenRouter, endpoint compatibile) con scelta del modello.
- Nuovo stile chiaro in stile dashboard e tema scuro con interruttore.

**Robustezza e sicurezza**
- Risposte dell'AI validate per tipo e whitelist; risposte tardive scartate; timeout di 30 s.
- Chiave Gemini in header (non più nell'URL); nessun salvataggio silenzioso fallito.
- Archivio validato al caricamento, conferme prima di sostituire/eliminare.
- Test automatici (32).
