# Continuità dello sviluppo — WeddingSite

Aggiornato il 22 dicembre 2026. **La fase 1.6 aggiunge il modulo pubblico RSVP
individuale e un adattatore demo esclusivamente di sviluppo.** La fase 1.4.3 rimane conclusa
a livello implementativo; restano i suoi collaudi reali indicati sotto.
**La 1.7 non è iniziata e attende istruzioni esplicite.**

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
| 1.1–1.1.2 | Sezione RSVP introduttiva e rifiniture estetiche della partecipazione; CTA abilitato nella 1.6 soltanto con contesto individuale valido |
| 1.2–1.2.2 | Struttura, identità visiva e navigazione mobile amministrative |
| 1.3–1.3.1 | Gestione frontend degli invitati e consolidamento dell'architettura |
| 1.4–1.4.2 | Gruppi/sottogruppi gerarchici, box esplorabili, Drag & Drop e alternative da menu/tastiera |
| 1.4.3, incluse rifiniture finali | Ordine manuale, consolidamento interazioni, navigazione focalizzata compatta, snackbar con undo e autoscroll corretto |
| 1.5.1 | Inviti con destinatari espliciti, selezione mista ed esclusioni, rilevamento sovrapposizioni e integrazione nel reducer condiviso; nessuna UI o collegamento |
| 1.5.2 | Pagina Inviti, selezione guidata e riepilogo, titolo facoltativo, creazione dal menu Gruppi e sospensione provvisoria delle sovrapposizioni |
| 1.5.3 | Generazione multipla predefinita o collettiva, esclusività attiva, trasferimenti singoli/in blocco confermati e atomici, inattivazione degli inviti svuotati |
| 1.5.4 | Riferimenti demo separati dagli ID, link automatici e subito condivisibili anche dopo creazione da Gruppi, messaggio personalizzabile, rigenerazione e revoca confermate |
| 1.6 | Modulo RSVP individuale inline, validazione, contesti bloccati, contratto asincrono e adattatore demo pubblico separato e solo DEV |

L'amministrazione è una **demo solo in sviluppo**, esclusa dalla build pubblica.
Invitati e gruppi condividono lo stato in memoria; il refresh ripristina le
fixture. Risposte RSVP, Notifiche e Impostazioni sono ancora segnaposto.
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
2. **Ambiti successivi già previsti dai requisiti:** compilazione e gestione
   RSVP, accompagnatori, notifiche e impostazioni. Numerazione, ordine e
   perimetro delle relative fasi non sono ancora fissati.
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
   `rsvp-demo-collective`, un valore sconosciuto o il parametro mancante mostrano
   stati bloccati senza nominativi. Il refresh azzera la simulazione. La variante
   scaduta non cambia la data configurata. I link amministrativi `demo-N` restano
   indipendenti e non autorizzano questa fixture pubblica; nessuno storage o
   trasferimento artificiale tra le due aree. L'adattatore è importato soltanto
   nel ramo DEV e i dati fittizi sono assenti dalla build. In preview il modulo
   resta indisponibile anche con il link demo. La 1.7 non è avviata.

Per le decisioni funzionali aperte usare esclusivamente l'elenco in
[RSVP_REQUIREMENTS — Decisioni aperte](RSVP_REQUIREMENTS.md#decisioni-aperte):
comprende ciclo di vita dei collegamenti, cancellazione degli
invitati destinatari, modifica delle risposte,
accompagnatori, anomalie, sicurezza e conservazione dei dati. Non assumere
soluzioni né introdurre nuovi vincoli per completare la 1.5.

La cancellazione confermata di un invitato associato è provvisoriamente sospesa
da Application con `GuestsController.deletionBlock` e gli ID degli inviti
coinvolti. Nessun dato viene modificato. La politica definitiva e le conferme
necessarie, incluso il caso dell'ultimo destinatario, restano aperte. Il blocco
è ora mostrato anche nel dialogo di cancellazione dell'invitato.

## Verifiche svolte e residue

Collaudo storico della fase 1.4.3, non ripetuto in questa sottofase:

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
