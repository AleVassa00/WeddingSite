# WeddingSite — Veronica & Maurizio

Partecipazione digitale con apertura della busta, informazioni sul matrimonio,
RSVP individuale e collettivo dimostrativo in sviluppo, regali e saluti, con un pannello amministrativo dimostrativo
disponibile soltanto in sviluppo.

Per riprendere il lavoro in una nuova conversazione, partire da
[docs/DEVELOPMENT_STATUS.md](docs/DEVELOPMENT_STATUS.md). Il consolidamento
frontend successivo alla 1.8.1.3 comprende gestione degli errori, navigazione,
paginazione, filtri e accessibilità del modulo pubblico. La fase 1.7.2
sugli accompagnatori è sospesa in attesa di chiarimenti con gli sposi.

## Installazione e avvio

Con Node.js `>=22.13.0` e npm:

```powershell
npm ci
npm run dev
```

Apri [http://localhost:5173/](http://localhost:5173/) o l'URL indicato da Vite.

## Visualizzazione dal telefono

Collega telefono e PC alla stessa rete locale e avvia Vite con:

```powershell
npm run dev -- --host 0.0.0.0
ipconfig
```

Apri `http://INDIRIZZO-IP-DEL-PC:5173/` dal telefono. Usa la porta mostrata da
Vite se è diversa. Tieni aperto il terminale mentre visualizzi l'anteprima.

## Verifica e build

```powershell
npm run validate
npm run preview
```

`validate` esegue typecheck, lint, test di IBAN, countdown, dominio degli invitati,
reducer Application, gerarchie dei gruppi, composizione degli inviti e confini
architetturali, validazione RSVP e adattatore demo, build e controllo dell'assenza
di fixture RSVP/amministrative negli asset di produzione.
`preview` serve localmente il risultato della build. Per la pubblicazione
statica è sufficiente servire il contenuto di `dist/`.

La suite browser dei gruppi si esegue separatamente con
`npm run test:groups-ui`. Richiede Playwright e un browser già disponibili;
le variabili opzionali `WEDDING_PLAYWRIGHT_MODULE` e `WEDDING_BROWSER_PATH`
sono descritte in [ARCHITECTURE.md](ARCHITECTURE.md#consolidamento-ux-e-collaudo--fase-143).
Non fa parte di `validate` e non scarica browser automaticamente.
`npm run test:invitations-ui` esegue soltanto i flussi Inviti su desktop e
smartphone emulato, usando le stesse variabili e senza produrre artefatti visivi.
`npm run test:rsvp-ui`, dopo `npm run validate`, verifica il modulo pubblico
a 1280 e 390 px, l'isolamento in produzione e la navigazione da tastiera
a 320 px anche con fotografie indisponibili.
`npm run test:admin-rsvp-ui` verifica modifica unificata, salvataggio atomico,
conferme, filtro alimentare e aggiornamento di Dashboard/Inviti a 1280 e 390 px,
senza artefatti.
Per verificare anche le scorciatoie della Dashboard, il ritorno alle liste,
la resa della lista, le schede mobile, gli otto ordinamenti
e le anteprime delle note, usare lo stesso ambiente con
`node --test --test-concurrency=1 tests/guests-mobile-ui.test.mjs tests/guests-sorting-ui.test.mjs tests/dietary-preview-ui.test.mjs`.

## Prova locale del modulo RSVP individuale — fase 1.6

Con `npm run dev`, apri
[l'invito individuale demo](http://localhost:5173/?invito=rsvp-demo-individual).
Adatta la porta a quella indicata da Vite. Apri la busta, raggiungi la sezione
RSVP e premi «Rispondi all'invito». Il nominativo fittizio è Andrea Esempio RSVP.
Scegli partecipazione o assenza; per la partecipazione l'età è obbligatoria
(anche 0), le esigenze alimentari sono facoltative. «Simula invio risposta»
mostra una conferma esplicita: nessuna risposta è registrata o inviata agli sposi.
Il refresh ripristina la demo. Non usare dati reali.

Per provare gli altri stati, sostituisci il valore di `invito` con
`rsvp-demo-inactive`, `rsvp-demo-expired`, `rsvp-demo-answered`
oppure un valore sconosciuto. Senza parametro è mostrata
l'indicazione di aprire il proprio collegamento. Tutti questi stati impediscono
la compilazione e non mostrano nominativi. La scadenza effettiva usa
`weddingConfig.rsvp.deadline`, includendo l'intero giorno UTC; `rsvp-demo-expired`
simula lo stato scaduto senza cambiare la configurazione.

I collegamenti creati nel gestionale (`demo-N`) restano indipendenti e non
risolvono questa fixture pubblica. Nessuna sincronizzazione o persistenza browser.
L'adattatore e il nominativo fittizio sono esclusi dalla build di produzione:
con `npm run preview` il modulo non è disponibile anche usando il link demo.
Resolver reale, registrazione, autorizzazioni e verifiche server sono futuri.

## Prova locale del modulo RSVP collettivo — fase 1.7.1

Con `npm run dev`, apri
[l'invito collettivo demo](http://localhost:5173/?invito=rsvp-demo-collective).
Adatta la porta, apri la busta e raggiungi RSVP. «Rispondi all'invito» mostra
Giulia e Luca Esempio RSVP in attesa, Sara Esempio RSVP con risposta già presente.
Scegli liberamente una persona in attesa e compila lo stesso modulo individuale.
Ogni invio simulato aggiorna soltanto quella persona: puoi fermarti oppure
selezionarne un'altra direttamente dalla lista, senza vedere dati delle risposte
precedenti. Chi ha già risposto non è modificabile. Quando tutti hanno risposto
compare il riepilogo completo senza altri moduli.

[L'invito collettivo già completato](http://localhost:5173/?invito=rsvp-demo-completed)
permette di verificare subito quest'ultimo stato. Tutti i dati sono fittizi:
nessuna risposta è effettivamente registrata o comunicata; il refresh ripristina
la fixture iniziale. La produzione resta priva di adattatore e nominativi demo.
`npm run test:rsvp-ui` verifica entrambi i flussi, anche con invii parziali,
destinatari già risposti, scadenza e completamento. Backend fuori ambito;
la fase 1.7.2 sugli accompagnatori è sospesa in attesa di chiarimenti con gli sposi.

## Configurazione

I contenuti si aggiornano in `src/config/wedding.config.ts`. Un elemento di
`locations` con entrambi gli eventi mostra un solo indirizzo e un solo link
Maps. Due elementi con un evento ciascuno mostrano due luoghi distinti.

Da ricevere o confermare dalla cliente

- Frase personalizzata per il cartoncino e saluto finale. Lasciare
  `hero.phrase` e `farewell` a `null` per ometterli fino alla consegna.
- Intestatario e IBAN confermati. Con `gifts.iban: null` compare il segnaposto. Il comando di copia appare quando è configurato un IBAN valido. La configurazione controlla la sintassi e il codice di controllo prima della build.
- Testo introduttivo per i regali e scadenza RSVP, ancora provvisori.

La copia automatica usa gli appunti del browser in un contesto sicuro, come
HTTPS o localhost. Se il browser la blocca, il codice rimane selezionabile.

Palette e tipografia sono definite in `src/styles/foundation.css`.

Gli effetti sonori della busta sono attivi per impostazione iniziale. Imposta
`ENABLE_ENVELOPE_SFX` a `false` in `src/config/envelope-sfx.config.ts` per
disattivare anche il caricamento delle clip. Le registrazioni e i dettagli
della licenza sono descritti in [ARCHITECTURE.md](ARCHITECTURE.md#effetti-sonori).

La configurazione amministrativa dei collegamenti è in
`src/config/invitation-sharing.config.ts`: testo iniziale del messaggio e URL
pubblico opzionale. Senza override l'URL è derivato dalla pagina amministrativa,
conservando host, porta ed eventuale sottocartella. Il messaggio è personalizzabile
anche dalla UI; nomi degli sposi e collegamento vengono aggiunti automaticamente.

La fase 1.9.2 dissolve automaticamente carta e cornice al termine dell’apertura.
La foto impostata in `hero.revealPhoto` si adatta all'orientamento. Se manca
o non si carica rimane leggibile il cartoncino. Dopo aver cambiato la foto
o inserito la frase, controllare il ritaglio e la leggibilità su telefono
sia in verticale sia in orizzontale.
I WebP orizzontali derivano da `immagini/tramonto orizzontale.png`.
Le foto dei luoghi si impostano in `locations[].venue.photo`. La cerimonia usa
una copia WebP della fotografia locale della navata e può essere impaginata anche senza foto.

La struttura del frontend è descritta in [ARCHITECTURE.md](ARCHITECTURE.md).

## Anteprima amministrativa in sviluppo

Con `npm run dev` attivo, apri [http://localhost:5173/admin/](http://localhost:5173/admin/)
usando la porta indicata da Vite. Il menu collega Dashboard, Invitati, Gruppi,
Inviti, Notifiche e Impostazioni. È disponibile anche l’accesso
diretto, per esempio a `/admin/#/invitati`, con refresh e cronologia del browser.

Il pannello usa nominativi inventati. Dalla Dashboard si può aprire l'elenco
completo o filtrarlo toccando Presenti, Assenti, In attesa oppure Con esigenze
alimentari. Il conteggio delle esigenze comprende persone già conteggiate tra
i presenti. Le attività recenti sono esempi statici.

Invitati consente aggiunta, modifica,
eliminazione confermata, ricerca e filtri. La lista è condivisa con la Dashboard
durante la navigazione e si ripristina al refresh. Gruppi consente di creare,
rinominare e spostare raggruppamenti gerarchici, assegnare o spostare invitati
e cancellare soltanto gruppi vuoti dopo conferma. I box si espandono al tap;
si può trascinare dalla maniglia, su smartphone con pressione prolungata, oppure
usare il menu a tre puntini. «Sposta» parte dalla posizione corrente. Scegliendo
un altro gruppo la posizione proposta è in fondo alla lista di destinazione.
È disponibile l’annullamento dell’ultimo spostamento.
L'ordine manuale riguarda gruppi e persone nei gruppi; Invitati e persone senza
gruppo restano alfabetici. La vista focalizzata offre ritorno compatto, conteggi
e azioni contestuali. Le conferme degli spostamenti usano una snackbar flottante,
con Annulla disponibile finché l'operazione rimane reversibile.
Inviti permette di cercare e consultare gli inviti e crearne di nuovi selezionando
persone, gruppi e sottogruppi, con esclusioni e riepilogo prima della conferma.
Un'esclusione resta valida anche selezionando poi un gruppo superiore. Per
reincludere una persona, selezionatela singolarmente. Se cambiano i destinatari,
le associazioni attive o gli inviti che rimarrebbero vuoti, la creazione si
interrompe e occorre verificare nuovamente il riepilogo.
Con più destinatari il riepilogo propone un invito individuale per persona,
con il nominativo come titolo, oppure un solo invito collettivo. Il numero di
inviti è visibile prima della conferma. Il menu dei gruppi apre lo stesso flusso
con il gruppo preselezionato. Ogni invitato può appartenere a un solo invito
attivo: le associazioni esistenti si risolvono con esclusione o trasferimento,
anche in blocco, con conferma esplicita. Il collegamento nel riepilogo porta
alle associazioni da verificare senza confermarle. Creazione e trasferimenti sono atomici;
gli inviti svuotati diventano inattivi conservando identità e titolo.
Ogni invito attivo riceve automaticamente un collegamento dimostrativo. Copia e
WhatsApp sono disponibili nell'elenco e subito dopo la creazione, nel medesimo
dialogo e senza lasciare Gruppi o Inviti. Nei lotti ciascun collegamento è
associato ai destinatari, con paginazione. Rigenerazione e revoca richiedono
conferma dal menu contestuale. La revoca conserva i destinatari storici e libera
l'associazione attiva; non modifica gli RSVP. Copiare o aprire WhatsApp non
registra un invio o una ricezione.
I collegamenti amministrativi aprono la partecipazione, ma non abilitano RSVP:
la risoluzione reale dell'invito non è implementata. Riferimenti, rigenerazione e revoca sono simulati in memoria,
senza autenticazione o garanzie di sicurezza; il refresh azzera la demo.
Le appartenenze organizzative non modificano gli inviti creati o le risposte RSVP.
Notifiche e Impostazioni restano segnaposto. Le notifiche sono
raggiungibili dalla campanella nell’header.
L’anteprima è esclusa dalla build predefinita e risponde con 404
in `npm run preview`. Per l’hosting statico pubblica soltanto `dist/` e consulta
le indicazioni sul fallback in [ARCHITECTURE.md](ARCHITECTURE.md#build-e-hosting).

Le decisioni funzionali e i punti ancora aperti sono raccolti in
[docs/RSVP_REQUIREMENTS.md](docs/RSVP_REQUIREMENTS.md).

## Modifica e risposte amministrative in Invitati — fase 1.8.1.1

Apri [Invitati](http://localhost:5173/admin/#/invitati) con `npm run dev`, adattando
la porta. Seleziona il nominativo per aprire la scheda. Puoi anche usare
«Modifica» sulla riga della persona o nel menu «…» su smartphone.
Il modulo unico presenta
«Dati anagrafici» e «Partecipazione». Lo stato in lista è informativo. La colonna
desktop «Esigenze alimentari» e la riga mobile mostrano il testo delle note dei
presenti. I testi che occupano fino a due righe si leggono per intero senza controlli;
solo quelli più lunghi mostrano una piccola freccia per espandere e richiudere
il contenuto nella riga, anche da tastiera, senza aprire Modifica. Per chi
non ha indicazioni rimane il trattino. Il filtro «Con esigenze
alimentari» si combina con ricerca e partecipazione prima della paginazione.
Su desktop la colonna Invitato mostra il nominativo completo con il gruppo sotto.
Il clic su Invitato ordina per cognome, con nome secondario, e inverte la direzione
al clic successivo. Restano ordinabili Partecipazione ed Esigenze alimentari;
la freccia indica l'ordinamento attivo. Su smartphone «Filtri» e «Ordina»
aprono pannelli dal basso. Le scelte si confermano con «Applica filtri» o
«Applica ordine». Sono disponibili tutti i criteri e le direzioni, incluso
l'ordinamento indipendente per nome. Cambiando pagina il focus torna al riepilogo
dei risultati. Passando tra sezioni, Invitati e Inviti conservano la ricerca,
la pagina e lo scorrimento. Invitati conserva anche filtri e ordine. Seleziona
di nuovo la sezione attiva per tornare in alto senza azzerare le scelte. Una
scorciatoia della Dashboard avvia una nuova ricerca con il filtro scelto
e mantiene l'ordine. «Apri partecipazione» apre una nuova scheda e conserva la sessione
dimostrativa del gestionale nella scheda originale.
Il criterio iniziale è cognome crescente, poi nome. Stato e alimentazione permettono
rispettivamente Presenti/Assenti/In attesa e persone con/senza indicazioni prima.
I dettagli nel modulo includono età, esigenze alimentari, data e
provenienza quando disponibili. Ada Esempio Alfa mostra un esempio alimentare e
un'età sconosciuta; Andrea Esempio Alfa ha 0 anni. I nominativi sono fittizi.

Il selettore nel modulo propone Presente, Assente e In attesa. L'età vuota indica
un'età non ancora nota, distinta da 0 anni. Il ritorno in attesa e la rimozione
di informazioni note richiedono una conferma nel modulo. «Salva modifiche» salva
anagrafica e RSVP insieme solo dopo validazione e conferme: nessun aggiornamento
parziale. Una modifica RSVP aggiorna data e provenienza dell'ultima registrazione;
la sola correzione del nome le conserva. Non è implementato uno storico delle modifiche.
Dashboard, filtri, gruppi e avanzamento degli inviti leggono lo stesso stato.
La vecchia voce Risposte RSVP è rimossa: `#/risposte` apre ora Invitati.

Tutte le operazioni rimangono in memoria e si azzerano al refresh. Nessuna
sincronizzazione con la partecipazione pubblica: l'integrazione reale è rinviata
al backend. Non sono implementate modifica autonoma degli invitati, notifiche,
autenticazione o persistenza. La fase 1.7.2 è intenzionalmente sospesa in attesa
di chiarimenti con gli sposi; la 1.8.2 non è iniziata.
