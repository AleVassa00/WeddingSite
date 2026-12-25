# Continuità dello sviluppo — WeddingSite

**Frontend consolidato nella fase 1.9, interfaccia amministrativa rifinita
e partecipazione pubblica rivista nella 1.9.2.
Il prossimo lavoro è la progettazione
dell'integrazione reale.** La fase 1.4.3 rimane conclusa
a livello implementativo; restano i suoi collaudi reali indicati sotto.
**La 1.7.2 sugli accompagnatori è intenzionalmente sospesa in attesa di chiarimenti
con gli sposi. La 1.8.2 non è iniziata.**

## Riferimenti e punto di ripresa

- [README](../README.md): avvio, configurazione, build e accesso al pannello.
- [ARCHITECTURE](../ARCHITECTURE.md): responsabilità, contratti, interazioni e hosting.
- [RSVP_REQUIREMENTS](RSVP_REQUIREMENTS.md): requisiti funzionali approvati e
  elenco delle decisioni aperte. È il riferimento funzionale; questo documento
  non ne ridefinisce le regole.

Workspace: `C:\Users\aless\Documents\Sito`. Branch corrente:
`codex/phase-2-rsvp-frontend`. Preservare lo stato locale e le modifiche non
committate, senza sostituire i file con versioni remote. Non assumere che il
branch remoto contenga lo stesso stato. Questa sottofase non effettua commit o push.

## Fasi completate e stato attuale

| Ambito | Esito implementativo |
| --- | --- |
| Partecipazione pubblica e precedenti revisioni estetiche | Busta, suoni, cartoncino e dissolvenza automatica sulla foto orizzontale, countdown, location, regali e saluti; design approvato da preservare |
| 1.1–1.1.2 | Sezione RSVP introduttiva e rifiniture estetiche della partecipazione; CTA abilitato dalla 1.6, esteso ai collettivi nella 1.7.1 |
| 1.2–1.2.2 | Struttura, identità visiva e navigazione mobile amministrative |
| 1.3–1.3.1 | Gestione frontend degli invitati e consolidamento dell'architettura |
| 1.4–1.4.2 | Gruppi/sottogruppi gerarchici, box esplorabili, Drag & Drop e alternative da menu/tastiera |
| 1.4.3, incluse rifiniture finali | Ordine manuale, consolidamento interazioni, navigazione focalizzata compatta, snackbar con undo e autoscroll corretto |
| 1.5.1 | Inviti con destinatari espliciti, selezione mista ed esclusioni, rilevamento sovrapposizioni e integrazione nel reducer condiviso; nessuna UI o collegamento |
| 1.5.2 | Pagina Inviti, selezione guidata e riepilogo, titolo facoltativo, creazione dal menu Gruppi e sospensione provvisoria delle sovrapposizioni |
| 1.5.3 | Generazione multipla predefinita o collettiva, esclusività attiva, trasferimenti singoli/in blocco confermati e atomici, inattivazione degli inviti svuotati |
| 1.5.4 | Riferimenti demo separati dagli ID, link automatici e subito condivisibili anche dopo creazione da Gruppi, messaggio personalizzabile, rigenerazione e revoca confermate |
| 1.6 | Modulo RSVP individuale inline, validazione, contesti bloccati, contratto asincrono e adattatore demo pubblico separato e solo DEV |
| 1.7.1 | Destinatari collettivi con stato sintetico, selezione di una persona, stesso form individuale, parziali/completamento e nessuna sovrascrittura |
| 1.7.2 | Accompagnatori intenzionalmente sospesi in attesa di chiarimenti con gli sposi |
| 1.8.1 | Dettagli e gestione manuale in Invitati; età sconosciuta distinta da 0; reset confermato; contatori e avanzamento inviti condivisi |
| 1.8.1.1 | Modifica unificata con salvataggio atomico; stato informativo; colonna desktop e indicatore mobile per esigenze alimentari; filtro prima della paginazione |
| 1.8.1.2 | Unico comando applicativo per le risposte amministrative, riepilogo vincolante per destinatari e trasferimenti, esclusioni individuali persistenti nella bozza |
| 1.8.1.3 | Annullamento conservato dopo assegnazioni senza effetti, esiti di copia per invito e tentativo, titoli nominativi aggiornati sugli inviti individuali attivi |
| 1.9 — Consolidamento frontend | Identità e omonimi, gestione degli errori, paginazione e navigazione, integrazione visiva del modulo pubblico e collaudi responsive |
| Rifinitura gestionale dopo la 1.9 | Dashboard con accesso alle liste filtrate, consultazione e modifica diretta, ripristino delle liste, menu e dialoghi adattivi, gerarchia visiva e controlli di spostamento e trasferimento |
| 1.9.2 — Partecipazione pubblica | Patta, ombra e appoggio del cartoncino, composizione fotografica adattiva, data e navigazione, conto alla rovescia, luoghi, RSVP e chiusura su carta avorio e ocra |

L'amministrazione è una **demo solo in sviluppo**, esclusa dalla build pubblica.
Invitati e gruppi condividono lo stato in memoria; il refresh ripristina le
fixture. Le risposte si gestiscono dentro Invitati; la voce/pagina separata
Risposte RSVP è rimossa e `#/risposte` apre Invitati. Notifiche e Impostazioni
sono ancora segnaposto.
Anche gli inviti vivono nello stesso stato: la factory iniziale restituisce una
lista vuota; la pagina Inviti permette di crearli e consultarli.
Non esistono backend, persistenza, autenticazione o autorizzazioni reali.

Frase degli sposi, intestatario e IBAN restano da ricevere; testi regali e saluto
restano da approvare/completare. La scadenza RSVP del 31 luglio 2027 è provvisoria.
Nomi, data e luoghi confermati sono centralizzati in `src/config/wedding.config.ts`.

## Decisioni consolidate da preservare

- Monolite modulare React/TypeScript: Domain puro; Application per stato,
  contratti e coordinamento; Presentation per interfaccia e adattatori browser;
  Composition per le dipendenze concrete. Infrastructure contiene ora il solo
  adattatore RSVP dimostrativo; nessun client server o repository reale.
- Una sola fonte di verità per gli invitati, ID stabili, gerarchia Adjacency List
  e appartenenza diretta unica/facoltativa. `OrganizationOrder` conserva ordini
  distinti per tipo e contenitore; liste generali degli invitati alfabetiche.
- Organizzazione dei gruppi separata dalle autorizzazioni degli inviti:
  modificare la gerarchia non deve cambiare automaticamente i permessi di
  collegamenti già distribuiti. Le regole complete sono nei requisiti.
- Gli inviti conservano ID stabile, titolo, destinatari espliciti e stato minimo
  attivo/inattivo, senza dipendenze
  dinamiche dai gruppi. Selezione mista, discendenti ed esclusioni compongono
  il risultato alla creazione. Ogni persona può appartenere al massimo a un
  invito attivo: regola definitiva della 1.5.3, che sostituisce il blocco provvisorio.
  Le associazioni restano modellate tramite ID; storico/inattivi non impongono
  esclusività strutturali. Gli inviti svuotati da un trasferimento diventano inattivi.
- Con più selezionati il riepilogo propone N inviti individuali con titoli dai
  nominativi oppure un collettivo. Creazione e trasferimenti esplicitamente
  confermati sono atomici e rivalidati; nessuna modifica a RSVP o gruppi.
- Ogni attivo ha un collegamento dimostrativo separato dall'ID. La rigenerazione
  cambia solo il riferimento; la revoca conserva i destinatari storici, rende
  inattivo l'invito e libera l'associazione attiva. Copia e WhatsApp non attestano
  un invio. La risoluzione pubblica non è implementata e la demo non offre
  controlli di sicurezza effettivi. Stato e riferimenti si azzerano al refresh.
- Undo singolo secondo il controller esistente; snackbar temporanea distinta
  dalle future notifiche amministrative. Nessuna persistenza implicita.
- Design pubblico, animazione e audio approvati; token/font esistenti e
  separazione degli stili amministrativi. Contenuti specifici della coppia
  separati dalla logica gestionale.
- Obiettivo strategico: base riutilizzabile per istanze indipendenti di altre
  coppie. Preset e configurazione del deploy sono evoluzioni da valutare;
  SaaS multi-tenant, pagamenti, abbonamenti ed editor non sono in scope.

## Roadmap e decisioni da discutere

1. **Fase 1.5.4 implementata.** Dominio e Application gestiscono anche link
   dimostrativi automatici, rigenerazione e revoca confermate.
   `useOrganization` espone `InvitationsController`; Composition fornisce factory
   vuota e generatore ID. Un unico flusso UI parte da Inviti o dal menu Gruppi.
   Il dialogo conserva la pagina di origine e offre subito i link appena creati,
   anche in lotti paginati e per destinatario. URL, messaggi e identità sono
   centralizzati; il testo è personalizzabile dalla UI o dalla configurazione.
   Risoluzione reale e token di produzione non sono implementati. La 1.6 aggiunge
   separatamente la prova del modulo pubblico individuale descritta sotto.
2. **Ambiti successivi già previsti dai requisiti:** ulteriori funzioni di gestione
   RSVP, accompagnatori, notifiche e impostazioni. Perimetro e ordine futuri
   restano da fissare; la 1.7.2 è sospesa in attesa di chiarimenti con gli sposi.
3. **Integrazione futura:** backend, accesso ai dati, autenticazione e controlli
   server prima di usare dati reali. Stack e piano attuativo restano da decidere.

4. **Fase 1.6 implementata:** nella sezione RSVP esistente il CTA apre un form
   individuale con nominativo fisso, presenza/assenza senza risposta iniziale,
   età intera obbligatoria per i presenti (anche 0) e testo alimentare facoltativo
   fino a 1000 caratteri. L'assenza esclude età ed esigenze alimentari dal payload.
   Contratto `RsvpGateway`, servizio Application e adattatore React gestiscono
   contesto, validazione, scadenza configurata, caricamento, errori/retry, abort,
   doppi invii e ricevuta esplicitamente simulata. Nessuna risposta è registrata.
   La demo include l'intero giorno configurato in UTC e invalida anche un form
   aperto al raggiungimento del termine. Questo controllo frontend non sostituisce
   quelli server futuri.

   Prova: `npm run dev`, poi
   `http://localhost:5173/?invito=rsvp-demo-individual` (adattare la porta).
   Aprire la busta e raggiungere RSVP. Il nominativo è Andrea Esempio RSVP.
   Le varianti `rsvp-demo-inactive`, `rsvp-demo-expired`, `rsvp-demo-answered`,
   un valore sconosciuto o il parametro mancante mostrano
   stati bloccati senza nominativi. Il refresh azzera la simulazione. La variante
   scaduta non cambia la data configurata. I link amministrativi `demo-N` restano
   indipendenti e non autorizzano questa fixture pubblica; nessuno storage o
   trasferimento artificiale tra le due aree. L'adattatore è importato soltanto
   nel ramo DEV e i dati fittizi sono assenti dalla build. In preview il modulo
   resta indisponibile anche con il link demo. Il collettivo è ora implementato
   nella 1.7.1 descritta sotto.

5. **Fase 1.7.1 implementata:** il contesto pubblico restituisce solo i destinatari
   del link con ID, nominativo e `responseStatus` sintetico. Il servizio invia
   una risposta per ID personale, rivalida appartenenza/scadenza e rifiuta chi ha
   già risposto. L'adattatore conserva gli ID risposti in un Set separato dai
   destinatari e non permette sovrascritture, anche con invii concorrenti.
   `InvitationRsvp` coordina selezione e ricevuta; `RsvpPersonForm` è l'unico form
   estratto dalla 1.6. `useRsvp`, servizio e validazione sono condivisi per
   individuali e collettivi. Un cambio persona azzera bozza ed errori; durante
   l'invio selezione e form sono disabilitati. Dopo la simulazione cambia solo
   lo stato della persona interessata e si può rispondere direttamente per un'altra.
   Non è obbligatorio completare l'invito; gli inviti completi restano consultabili
   senza comandi di modifica. Nessun dettaglio di risposta altrui è restituito.

   Prova: `http://localhost:5173/?invito=rsvp-demo-collective` con `npm run dev`,
   adattando la porta. Giulia e Luca Esempio RSVP sono in attesa, Sara ha già
   risposto. `?invito=rsvp-demo-completed` mostra un collettivo già completo.
   La demo resta indipendente dal gestionale: nessuna risposta effettiva, storage,
   notifica o sincronizzazione. Il refresh ripristina le fixture e la build
   pubblica le esclude. Backend, accompagnatori e modifica autonoma delle risposte
   restano fuori ambito. La 1.7.2 è sospesa in attesa di chiarimenti con gli sposi.

6. **Fase 1.8.1 implementata:** `Guest.status` resta la sola fonte dello stato RSVP;
   `Guest.response` contiene i metadati senza duplicare la partecipazione. Mutazioni
   pure e reducer condiviso gestiscono registrazione, correzione e ripristino
   confermato. `null` distingue l'età manualmente sconosciuta da zero; l'età resta
   obbligatoria sul pubblico. Provenienza e data si riferiscono all'ultima
   registrazione, senza inventare uno storico. I dati iniziali includono risposte
   da invito, amministrative e con informazioni parziali.

   Prova: `npm run dev`, poi `http://localhost:5173/admin/#/invitati`, adattando la
   porta. Nella base 1.8.1 lo stato apriva il dialogo separato della risposta;
   dalla 1.8.1.1 si usa invece Modifica, come descritto sotto. Le note alimentari sono segnalate senza
   esporle per intero in lista. Inviti mostra «N su M hanno risposto» e lo stato
   sintetico dei destinatari. Dashboard, filtri e Gruppi leggono gli stessi record.
   Spostamenti, undo organizzativo, rigenerazioni e trasferimenti non cancellano
   o ripristinano risposte precedenti. Nessuna voce o pagina RSVP separata.
   Stato in memoria, nessuna sincronizzazione tra le due demo: servirà il backend.
   La 1.8.2 non è iniziata e gli accompagnatori restano sospesi.

7. **Fase 1.8.1.1 implementata:** Modifica apre l'unico modulo con Dati anagrafici
   e Partecipazione. Consente i tre stati, età sconosciuta/zero ed esigenze
   alimentari. Le conferme degli omonimi e delle rimozioni sono nel modulo; il
   ritorno in attesa, lo svuotamento di dati noti e il passaggio ad assente con
   dettagli da eliminare richiedono consenso. Ogni cambio bozza azzera il consenso
   alla rimozione. Il salvataggio complessivo è un unico `edit-guest`, che riusa
   le validazioni/mutazioni precedenti e non applica modifiche parziali.
   La sola anagrafica conserva data/provenienza RSVP. Lo stato in lista è informativo,
   senza menu o secondo flusso. Il precedente GuestResponseDialog è rimosso.

   Esigenze alimentari ha una colonna desktop e un'anteprima mobile compatta.
   La rifinitura successiva mostra il testo effettivo, senza controlli per i testi
   brevi. Solo oltre due righe misurate nella larghezza disponibile compare una
   piccola freccia per espandere/richiudere nella riga, senza aprire Modifica.
   Il filtro Con esigenze alimentari si combina con ricerca/stato prima della
   paginazione e seleziona solo presenti con note non vuote. Identità, gruppi,
   destinatari e contatori rimangono condivisi; pubblico invariato. Nessuna nuova
   dipendenza o persistenza, nessun avanzamento della 1.8.2.

8. **Fase 1.8.1.2 implementata** sui soli punti A1, A2 e A3 della revisione
   di `daee28e`. La rimozione dei dettagli RSVP e il reset passano dal modulo
   unificato e da `edit-guest`. Il riepilogo viene ricontrollato per ID e
   condizioni di trasferimento prima della creazione atomica. Le esclusioni
   personali restano valide selezionando gruppi superiori fino alla reinclusione
   diretta. Il ciclo di vita dei collegamenti resta invariato, inclusi i
   trasferimenti parziali. Nessun avanzamento della 1.8.2.

9. **Fase 1.8.1.3 implementata** sui soli punti M2, M5 e M6. La conferma
   richiede almeno uno spostamento reale. Gli esiti di copia scadono e ignorano
   risposte tardive di tentativi superati. Le correzioni anagrafiche aggiornano
   i titoli generati dai nominativi e conservano i titoli personalizzati e storici.
   Restano valide le garanzie della 1.8.1.2.

10. **Consolidamento frontend dopo la 1.8.1.3.** Restano valide A1–A3 e M2,
    M5, M6. La ricerca uniforma apostrofi, trattini e accenti. Inviti mostra
    gruppo e progressivo per gli omonimi solo nel gestionale. Il progressivo
    serve alla lettura e può cambiare se cambia l'anagrafica. Gli ID restano
    la sola chiave. Le rinomine di gruppo senza effetti preservano l'undo.
    Paginazione e cambio di sezione riposizionano la vista. L'apertura della
    partecipazione in una nuova scheda mantiene la sessione amministrativa.
    Il modulo pubblico gestisce autonomamente l'indisponibilità dell'adattatore
    e porta il focus sul primo errore. L'ambiente di produzione resta statico.

Per le decisioni funzionali aperte usare esclusivamente l'elenco in
[RSVP_REQUIREMENTS — Decisioni aperte](RSVP_REQUIREMENTS.md#decisioni-aperte):
comprende ciclo di vita dei collegamenti, cancellazione degli
invitati destinatari, modifica autonoma delle risposte,
accompagnatori, anomalie, sicurezza e conservazione dei dati. Non assumere
soluzioni né introdurre nuovi vincoli per completare la 1.5.

La cancellazione confermata di un invitato associato è provvisoriamente sospesa
da Application con `GuestsController.deletionBlock` e gli ID degli inviti
coinvolti. Nessun dato viene modificato. La politica definitiva e le conferme
necessarie, incluso il caso dell'ultimo destinatario, restano aperte. Il blocco
è ora mostrato anche nel dialogo di cancellazione dell'invitato.

## Verifiche svolte e residue

**1.9.2** — Edge con viewport desktop e mobile emulate da 320 a 1920 px,
anche orizzontali. Controllati apertura, salto, rotazione, movimento ridotto,
tastiera, testo ingrandito, fotografie indisponibili, risposte individuali
e collettive, errori e conferme. La suite pubblica verifica anche il servizio
non disponibile e la copia di un IBAN di prova. Rimangono da provare su
dispositivi fisici l'apertura da WhatsApp, le barre dinamiche, la tastiera
virtuale, l'audio, Maps, gli appunti e i lettori di schermo. Ripetere il
controllo della composizione con i testi approvati dagli sposi.

**Revisione del gestionale dopo la 1.9.** Collaudo visivo locale su Edge
headless a 320, 375, 390, 430, 768, 1280 e 1920 px, più 844 × 390 in orizzontale.
Confrontati i flussi prima e dopo con i dati dimostrativi. Verifiche aggiuntive
con testo al 200%, tastiera, movimento ridotto e una lista sintetica di 1.000
invitati con casi limite di 80 caratteri per nome e cognome e note da 1.000
caratteri. Le schermate di confronto sono esterne al repository.

`npm run validate` superato con typecheck, lint, 190 test, build e controllo
separato di isolamento della produzione. Superati 70 scenari browser
amministrativi, contando una volta ogni caso dopo le correzioni mirate
(16 Gruppi, 25 Inviti, 11 RSVP amministrativi, 12 lista e navigazione, 4
ordinamento e 2 note alimentari). La suite browser pubblica resta documentata
nel collaudo 1.9. Verificati anche la posizione corrente iniziale del menu
Sposta, il salto alle associazioni senza conferma implicita, il ritorno con
Indietro a una lista filtrata e il nuovo tocco sulla sezione attiva.

Il controllo della tastiera e del contrasto non costituisce una certificazione
WCAG. Su iPhone e Android restano da verificare il comportamento della tastiera
virtuale e del tasto Indietro, gli inset effettivi, i gesti, lo scorrimento
durante il drag, l'integrazione con WhatsApp e appunti e l'uso con VoiceOver e
TalkBack. Nessuna modifica alla partecipazione pubblica in questa revisione.

**Consolidamento frontend dopo la 1.8.1.3.** `npm run validate` superato con
typecheck, lint, 190 test, build e verifica separata dell'esclusione dell'area
amministrativa e delle fixture RSVP dalla produzione. Superati 103 scenari
browser su Edge headless nelle rispettive suite, senza contare i contenitori
TAP o le ripetizioni dopo le correzioni.

| Area | Scenari | Controlli principali |
| --- | ---: | --- |
| Gruppi | 16 | Gerarchia, appartenenze, drag, scorrimento, tastiera e undo |
| Inviti | 25 | Selezione, omonimi, esclusioni, trasferimenti, copie, revoca e rigenerazione |
| Invitati e RSVP amministrativo | 11 | Modifica unificata, conferme, metadati, filtri e coerenza con Dashboard e Inviti |
| Invitati mobile | 10 | Menu, contatti, filtri, ordini e spazio sopra la barra inferiore |
| Ordinamento e note | 6 | Otto criteri e direzioni, paginazione, anteprime ed espansione |
| Partecipazione e RSVP | 35 | Apertura, navigazione, scadenza, errori, invii parziali, indisponibilità del modulo demo, IBAN di prova e produzione |

Controlli aggiuntivi sul layout renderizzato a 320, 390 e 1280 px e sul dialogo
orizzontale a 844 × 390. Verificati ingombri, scorrimento, immagini caricate,
nominativi lunghi e note di 1000 caratteri. Il campo WhatsApp aperto eccedeva
di 6 px la pagina mobile. Dopo la correzione rientra nella larghezza del
contenitore. La suite pubblica ora attende la comparsa dell'errore di validazione
asincrono. Le suite amministrative esercitano i pannelli mobile attuali.

Le verifiche del consolidamento 1.9 sono state eseguite tramite DOM, stili calcolati e interazioni
nel browser, senza immagini o registrazioni. Restano da verificare su dispositivi
fisici i gesti, la tastiera virtuale, le aree sicure, l'audio, gli appunti reali,
WhatsApp nativo e la resa con lettori di schermo.

Fase 1.8.1.3 — superati i 33 test applicativi mirati e i 40 scenari su Edge
headless (16 Gruppi e 24 Inviti). Verificati annullamento dopo assegnazioni
senza effetti, copie consecutive e fuori ordine, scadenza, riapertura del
dialogo, omonimi, titoli personalizzati coincidenti con il nome e storico.
La suite Inviti è stata ripetuta con esito positivo dopo un timeout a 390 px.

Fase 1.8.1.2 — superati i 46 test applicativi mirati e 33 scenari browser
su Edge headless (22 Inviti, 11 RSVP amministrativo), inclusi i flussi a
1280 e 390 px. Le regressioni coprono i comandi ritirati, lo scambio di persone
a parità di numero, il cambio degli inviti da disattivare e le esclusioni
seguite da selezione del gruppo superiore e reinclusione esplicita.

Collaudo storico della fase 1.4.3:

- `npm run validate`: typecheck, lint, 82 test e build superati.
- `npm run test:groups-ui`: 16 scenari superati (17 voci TAP con il contenitore),
  inclusi mouse, touch emulato, tastiera e controlli a 320, 390, 768 e 1280 px.
- I 55 file della build pubblica risultavano identici agli iniziali tramite SHA-256.

Restano da verificare smartphone fisici Chrome Android/Safari iOS, inerzia e
gesti reali, tastiera virtuale, barre dinamiche e safe area; inoltre screen
reader reali per annunci, focus, menu/dialoghi, navigazione e alternative al
trascinamento. L'emulazione non certifica l'accessibilità né sostituisce questi
collaudi. Non risultano altre criticità implementative aperte dall'ultimo
collaudo; le limitazioni della demo sono intenzionali.

Verifica della 1.5.1: `npm run validate` superato (typecheck, lint, 106 test
e build), inclusi 24 nuovi test di Domain, Application e confini architetturali.
La fixture della suite browser è solo adeguata alle nuove dipendenze; browser
e prove prestazionali della 1.4.3 non sono stati ripetuti. Nessun artefatto
visivo o report esterno generato.

Verifiche della 1.5.2: `npm run validate` superato (typecheck, lint, 112 test
e build), con sei nuovi test mirati su selezione, preview, titolo e sospensione
delle sovrapposizioni. `npm run test:invitations-ui` superato: sette scenari
(otto voci TAP con il contenitore) su Chromium installato, a 1280 e 390 px con
touch emulato. Incluse selezioni miste, sottogruppi, ricerca, paginazione,
riepilogo, sovrapposizioni e creazione dal menu Gruppi; verificati anche focus,
assenza di overflow, cancellazione sospesa e reset. Nessuna matrice Gruppi o
prova prestazionale ripetuta; nessuno screenshot, registrazione o report esterno.

Verifiche della 1.5.3: `npm run validate` superato con 126 test (14 nuovi),
typecheck, lint e build. Suite Inviti: dodici scenari mirati superati (13 voci TAP
con il contenitore) a 1280 e 390 px, anche touch emulato: generazione predefinita
multipla, alternativa collettiva, trasferimenti confermati singoli/in blocco,
inattivazione, titoli omonimi, RSVP e cancellazione protetta. Le prove precedenti
estranee alla modifica non sono state ripetute. Nessun artefatto visivo o report esterno.

Verifiche della 1.5.4: `npm run validate` superato con 137 test (11 nuovi),
typecheck, lint e build. Suite Inviti: venti scenari mirati superati (21 voci TAP
con il contenitore) a 1280 e 390 px, incluso touch emulato. Verificati anche
creazione e condivisione immediata da Gruppi, lotto paginato di 25 inviti,
messaggio personalizzato, rigenerazione/revoca con annullamento e conferma,
nuove associazioni dopo revoca, fallback copia e riferimento cambiato durante
una copia in attesa. WhatsApp è intercettato nella suite e gli appunti simulati:
si verificano apertura e contenuto del messaggio, senza invii o accesso agli
appunti reali. L'app nativa e i dispositivi fisici restano da collaudare.
Nessuna registrazione, GIF, screenshot o report esterno generato.

Verifiche della 1.6: `npm run validate` superato con typecheck, lint, 149 test
(12 nuovi su validazione, contesti/servizio/adattatore e confini architetturali),
build e un ulteriore test sugli asset di produzione che esclude adattatore,
identità demo e componenti amministrativi. `npm run test:rsvp-ui` supera 25 scenari
(26 voci TAP con il contenitore) su Chromium installato a 1280 e 390 px, con touch
emulato e controllo anche della preview di produzione. Inclusi animazione normale
e movimento ridotto, scelta obbligatoria, età mancante/non valida/0, testo
alimentare, assenza, feedback e focus, reset al refresh, assenza di overflow e
storage, riferimenti mancanti/invalidi/duplicati/inattivi/scaduti, risposte
precedenti, collettivi bloccati, scadenza configurata anche durante la compilazione,
errori con retry e invio disabilitato durante l'attesa. Nessuna registrazione,
GIF, screenshot o report esterno. Le suite amministrative e le prove prestazionali
non sono state ripetute; dispositivi fisici e screen reader restano da collaudare.

Verifiche della 1.7.1: verificata la base effettiva 1.6 con repository pulito e
11 test RSVP mirati superati prima delle modifiche. `npm run validate` supera
typecheck, lint, 156 test (7 nuovi su proiezioni/stati, ID stabili e omonimi,
parziali, no overwrite, concorrenza, appartenenza, completamento e scadenza),
build e controllo degli asset di produzione esteso anche alle fixture collettive.
`npm run test:rsvp-ui` supera 33 scenari (34 voci TAP con il contenitore) a 1280
e 390 px con Chromium installato e touch emulato: regressione individuale, selezione
libera dei destinatari, invio parziale e completamento, cambio persona senza
trasferire dati o errori, persone già risposte, contesto divenuto obsoleto,
blocchi durante l'invio, scadenza e produzione senza dati demo. Nessuna registrazione,
screenshot o report esterno. Le suite amministrative non sono ripetute; dispositivi
fisici, screen reader e funzionalità reali server restano da collaudare/implementare.

Verifiche della 1.8.1: `npm run validate` supera typecheck, lint, 166 test (10 nuovi
su registrazione/correzione, età nulla/zero, validazione pubblica preservata,
ripristino confermato, contatori e conservazione delle associazioni), build e
controllo degli asset senza fixture pubbliche/amministrative. Le risorse pubbliche
JS/CSS mantengono gli stessi nomi generati della build 1.7.1: i cambi runtime
riguardano solo il gestionale. `npm run test:admin-rsvp-ui` supera nove scenari
(dieci voci TAP con il contenitore) a 1280 e 390 px con Chromium installato e touch
emulato, inclusa la composizione reale: dettagli alimentari, origine/data, dati
storici parziali, età sconosciuta/zero, errori, conferma/annullamento, reset al refresh,
focus, filtri, Dashboard e avanzamento Inviti. Superata anche la regressione
`npm run test:invitations-ui`: venti scenari (21 voci TAP con il contenitore)
su desktop e smartphone emulato, inclusi generazione, trasferimenti e condivisione
intercettata, senza invii. La matrice Gruppi e la suite browser pubblica non sono
ripetute. Nessuna registrazione, GIF, screenshot o report esterno. Smartphone
fisici e screen reader restano da collaudare.

Verifiche pertinenti della 1.8.1.1: typecheck e lint superati. Eseguiti 54 test
mirati tra dominio Invitati/RSVP, reducer Invitati/risposte, modifica atomica e
confini architetturali (7 nuovi casi per salvataggio unificato e filtro). Build e
test di esclusione delle fixture amministrative superati; JS/CSS pubblici mantengono
gli stessi nomi generati. `test:admin-rsvp-ui` aggiornato al flusso unificato:
11 scenari (12 voci TAP con il contenitore) a 1280 e 390 px con Chromium e touch
emulato, inclusi errori senza aggiornamenti parziali, conferme annullate/azzerate,
omonimi, età sconosciuta/zero, metadati preservati, contatori, aggiunta e filtro
prima della paginazione su 47 persone. La suite validate completa e le matrici
estranee alla modifica non sono ripetute. Nessun artefatto visivo o report esterno.

Verifica mirata dell'anteprima alimentare: typecheck e lint dei componenti/test
interessati; due scenari browser a 1280 e 390 px in
`tests/dietary-preview-ui.test.mjs`. Verificati testo breve/lungo, limite di due
righe, contenuto completo con ritorni a capo, espansione touch/tastiera,
riduzione, assenza di controlli sui testi brevi, comparsa/scomparsa della freccia
al cambio di larghezza, trattino, assenza di overflow e filtro invariato. Nessuna modifica
alla logica applicativa o artefatto visivo; nessuna suite generale ripetuta.

Rifinitura ordinamento Invitati: logica condivisa in `admin/guests/sorting.ts`,
senza ulteriori modifiche a Domain. La revisione successiva riunisce nome/cognome
nella colonna Invitato, con nominativo completo e gruppo sottostante; il modello
mantiene i due campi distinti. Tre intestazioni native ordinabili con frecce e
`aria-sort`: Invitato (cognome, poi nome), Partecipazione ed Esigenze alimentari.
Il controllo Ordina mobile è sincronizzato con le intestazioni. Predefinito
cognome/nome crescenti; nelle parità l'ID garantisce stabilità. Partecipazione
segue Presenti/Assenti/In attesa, invertibile; alimentazione raggruppa con/senza
indicazioni. Filtri prima dell'ordine, paginazione dopo, nessun dato modificato.
Verifiche mirate: sei test unitari dell'ordine, quattro scenari browser dedicati,
due sulle anteprime alimentari e regressione Invitati; desktop 1280/960 e mobile
390 px, anche tastiera e cambio di layout. Typecheck e lint mirato superati.
Nessuna suite generale o artefatto visivo; nessun avanzamento della 1.8.2.

Verifica mirata della colonna Invitato riunita: typecheck, lint e sei scenari
browser per ordinamento/anteprime a 1280/960 e 390 px, anche tastiera, filtri,
paginazione e passaggio desktop/mobile. Nessuna modifica al dominio, al modello
o alle operazioni di gestione. Il controllo mobile conserva gli otto ordinamenti.

## Convenzioni operative

- Partire dallo stato locale e leggere i documenti sopra; preservare le modifiche
  non committate. Nessun commit, push o cambio/creazione di branch senza nuova
  istruzione esplicita.
- Limitare ogni fase al perimetro richiesto, senza anticipare funzionalità o
  decidere punti aperti. Distinguere sempre requisito approvato, proposta e demo.
- Rispettare dipendenze e contratti descritti nell'architettura; niente regole
  di business nei componenti, duplicazioni delle entità o dipendenze superflue.
- Per future modifiche al codice, mantenere i test esistenti e verificare i
  comportamenti interessati; la suite browser è separata da `validate`.
  Preservare l'esclusione amministrativa e la build pubblica nelle fasi gestionali.
- Non ripetere collaudi prestazionali approfonditi senza regressioni concrete.
  Nessun dato personale reale nella demo; mantenere espliciti i segnaposto.
