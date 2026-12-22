# Requisiti funzionali RSVP e gestionale

Questo documento è il riferimento dei requisiti funzionali approvati e delle
decisioni ancora aperte. Le sezioni funzionali, eccetto «Decisioni aperte»,
descrivono requisiti approvati: non implicano che siano già tutti implementati.
Invitati, gruppi e ordinamento sono implementati nel frontend dimostrativo fino
alla fase 1.4.3; la 1.5.4 aggiunge collegamenti dimostrativi e condivisione
alle funzioni di composizione, generazione multipla e trasferimento degli inviti.
La fase 1.6 aggiunge il modulo individuale pubblico con contesto demo esclusivo
dello sviluppo. Risoluzione reale e registrazione RSVP restano da realizzare.
Stato, roadmap e verifiche residue sono in
[DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md); i dettagli tecnici in
[ARCHITECTURE.md](../ARCHITECTURE.md).

## Invitati

- Esiste una lista centralizzata, popolabile progressivamente.
- Ogni invitato è un’entità individuale con identificativo stabile.
- Nome e cognome non sono identificatori univoci.
- Gli sposi possono aggiungere, modificare e organizzare gli invitati.

## Gruppi e sottogruppi

- Gli sposi possono creare gruppi organizzativi contenenti persone e altri gruppi.
- L’appartenenza a un gruppo è facoltativa. Una persona può restare senza gruppo.
- Ogni invitato può appartenere direttamente a un solo gruppo; l’appartenenza
  indiretta ai gruppi superiori deriva dalla gerarchia.
- Ogni gruppo ha zero oppure un solo padre e può contenere persone e sottogruppi.
- Gli sposi definiscono liberamente la gerarchia organizzativa, senza un limite
  prestabilito alla profondità.
- Creare un gruppo non genera automaticamente un collegamento.
- Un gruppo superiore può esistere senza invito associato.
- L’appartenenza organizzativa è distinta dalle autorizzazioni dei collegamenti
  RSVP, inclusa l’eventuale associazione futura a più collegamenti.

## Ordinamento organizzativo — decisione della fase 1.4.3

- È approvato l'ordinamento manuale dei gruppi principali, dei gruppi contenuti
  e degli invitati all'interno di un gruppo. Sostituisce il precedente vincolo
  che lo escludeva dalla fase 1.4.3.
- Ogni contenitore ha due ordini indipendenti: gruppi e persone. Le posizioni
  sono relative al contenitore, non globali.
- La pagina Invitati e il pannello degli invitati senza gruppo restano alfabetici.
  Non simulano un ordine manuale destinato a scomparire dopo il rilascio.
- Durante il trascinamento la disposizione è soltanto un'anteprima locale.
  Un rilascio valido conferma appartenenza e posizione attraverso una sola
  operazione. Un rilascio invalido o Escape non modifica i dati.
- L'ultimo riordinamento o trasferimento può essere annullato, ripristinando
  appartenenza e ordine precedenti.
- Creazione e nuovi ingressi aggiungono in fondo alla rispettiva lista.
  Eliminazione ed estrazione rimuovono l'ID senza alterare l'ordine dei superstiti.
- L'ordine resta disponibile navigando tra le sezioni amministrative.
  Tutto lo stato rimane in memoria e si azzera al ricaricamento: nessun database,
  localStorage, sessionStorage o altra persistenza è introdotto.
- Il Domain rappresenta le posizioni tramite liste di ID per contenitore e tipo
  (`OrganizationOrder`); l'indice dell'ID è la posizione contigua da zero.
  È serializzabile e adattabile alla futura persistenza, senza implementarla ora.
- La gerarchia conserva Adjacency List, `parentGroupId`, `groupId`, ID stabili,
  appartenenza unica e facoltativa, profondità senza limite prestabilito,
  prevenzione dei cicli, discendenti e stato RSVP.
- Ordine e organizzazione non modificano autorizzazioni, collegamenti o altri
  requisiti RSVP concordati. Non viene anticipata la fase 1.5.

## Inviti e collegamenti

- La composizione permette singoli, gruppi, sottogruppi e combinazioni libere;
  selezionare un gruppo comprende tutti i membri dei discendenti.
- Si possono escludere singole persone; le esclusioni prevalgono sulle inclusioni.
- Ogni invito attivo ha un ID stabile e almeno un destinatario esistente, senza duplicati.
  La tipologia individuale/collettiva deriva dal numero di destinatari.
- I destinatari sono un insieme esplicito di ID degli invitati, risolto alla creazione:
  modifiche, spostamenti, riordini, cancellazioni dei gruppi o cambi di appartenenza
  non lo aggiornano automaticamente. I gruppi sono soltanto uno strumento di selezione.
- Composizione, autorizzazione RSVP e stato RSVP individuale sono distinti.
  Il modello rappresenta le associazioni tramite ID, mantenendo separate quelle
  storiche/inattive dalla composizione attiva. Ogni persona può appartenere al
  massimo a un invito attivo: è un'invariante, senza un campo invito nell'invitato.
- La pagina Inviti consente ricerca, consultazione dei destinatari e creazione
  con selezione, riepilogo e conferma. Il titolo è facoltativo.
- Crea invito nel menu dei gruppi apre lo stesso flusso con tutti i membri
  preselezionati, senza creare dati prima della conferma.
- Con una persona si crea un invito individuale. Con più persone il riepilogo
  permette N inviti individuali (modalità predefinita) oppure un invito collettivo.
  Per la generazione multipla i titoli sono automaticamente i nominativi.
  Il numero di inviti da creare è mostrato prima della conferma.
- Le associazioni attive esistenti sono mostrate con l'invito di appartenenza.
  Gli sposi possono escludere o trasferire esplicitamente le persone, anche
  risolvendo più associazioni insieme. Nessun trasferimento senza conferma.
- Creazione e trasferimenti sono un'unica operazione atomica, con rivalidazione
  di selezione, ID e inviti di provenienza alla conferma; nessuna creazione parziale.
- Un invito che perde tutti i destinatari diventa inattivo conservando ID e titolo.
  I trasferimenti non modificano identità o risposte RSVP individuali, né i gruppi.
  Queste regole definitive della 1.5.3 sostituiscono il blocco provvisorio della 1.5.2.
- Gli sposi possono generare collegamenti privati per singole persone o gruppi.
- Organizzazione dei gruppi e autorizzazioni degli inviti restano concettualmente separate.
- Spostamenti e modifiche organizzative non cambiano automaticamente le autorizzazioni
  dei collegamenti già distribuiti.
- La partecipazione conserva la stessa identità visiva per tutti i collegamenti.
- I collegamenti sono facilmente condivisibili tramite WhatsApp.
- Ogni invito attivo riceve automaticamente un collegamento. Il riferimento
  del link è distinto dall'ID stabile dell'invito; nella 1.5.4 è solo dimostrativo.
- Copia e WhatsApp sono disponibili nell'elenco e subito dopo la creazione,
  anche multipla, da Inviti o Gruppi senza navigazione obbligatoria.
- Il messaggio WhatsApp è personalizzabile e include sempre i nomi degli sposi
  e il link. Gli sposi scelgono destinatario e invio in WhatsApp; nessun numero
  di telefono è richiesto agli invitati. Copia e apertura non attestano un invio
  o una ricezione.
- Rigenerazione e revoca sono nel menu e richiedono conferma. La prima sostituisce
  il riferimento conservando ID, destinatari e RSVP. La seconda rende inattivo
  l'invito, conserva i destinatari storici e libera il vincolo di associazione attiva.
- Gli inattivi non consentono copia o condivisione. Queste operazioni della
  1.5.4 sono simulate in memoria, non controlli di sicurezza; i link non risolvono
  ancora un invito e il refresh azzera la demo.
- L’accesso tramite collegamento non verifica in modo assoluto l’identità di chi lo usa.

## Compilazione RSVP

- Gli invitati possono rispondere senza registrazione, email obbligatoria, password
  o codice da digitare.
- Non viene chiesto chi sta materialmente compilando la risposta.
- Sono mostrati soltanto i nominativi autorizzati per quel collegamento.
- È possibile vedere chi ha già risposto.
- Allergie, intolleranze e altri dati riservati degli altri invitati non sono visibili.
- La compilazione inizia con una sola persona e permette di aggiungerne altre
  alla medesima compilazione.
- Sono supportate risposte individuali, collettive e parziali.
- Ciascuna persona può confermare la partecipazione o dichiarare la propria assenza.
- Per chi partecipa si richiede l’età al giorno del matrimonio.
- Allergie e intolleranze alimentari sono facoltative.
- A chi non partecipa non si chiedono età o informazioni alimentari.

## Accompagnatori e persone aggiuntive

- Si possono aggiungere persone che non figurano ancora nella lista.
- Vanno richiesti nome, cognome, età ed eventuali allergie o intolleranze.
- Non si usano nominativi fittizi come «Ragazza di Lorenzo».
- Non è previsto un processo obbligatorio di approvazione degli accompagnatori.
- L’aggiunta produce una notifica amministrativa per gli sposi.
- Viene conservata la provenienza dell’inserimento.
- Gli sposi possono intervenire successivamente.
- I possibili duplicati sono gestiti senza associazioni automatiche fondate soltanto
  su nome e cognome.
- Il modulo RSVP non consente di consultare l’intera lista degli invitati.

## Funzioni del gestionale

Il pannello consentirà la gestione di invitati, gruppi e sottogruppi,
collegamenti degli inviti, risposte RSVP, notifiche e impostazioni.
Comprenderà statistiche, riepiloghi e strumenti per anomalie e duplicati.

## Sicurezza e integrità

- Le autorizzazioni definitive sono verificate lato server.
- Le risposte già inviate non sono sovrascritte automaticamente senza
  adeguata autorizzazione.
- Una persona associata a più collegamenti è conteggiata una sola volta.
- Le informazioni personali sono protette.
- Sono necessari controlli tecnici contro abusi e invii eccessivi.
- Allergie e intolleranze richiedono particolare attenzione in materia di privacy.
- L’autenticazione e le autorizzazioni amministrative reali precederanno
  l’introduzione di dati effettivi.

## Decisioni aperte

Questi punti richiedono una decisione nelle fasi successive e non costituiscono
soluzioni già approvate. Separazione tra organizzazione e autorizzazioni,
esclusività degli inviti attivi e trasferimenti confermati sono ora approvate.

- Modalità di modifica delle risposte già inviate.
- Recupero dell’autorizzazione alla modifica.
- Cancellazione degli invitati associati a inviti esistenti: operazioni consentite,
  conferme e trattamento dei destinatari, in particolare dell'ultimo destinatario.
  Nessuna cancellazione a cascata o modifica implicita è approvata.
- Visualizzazione dell’esito completo delle risposte degli altri componenti.
- Limiti gestionali e tecnici per gli accompagnatori.
- Ulteriori regole del ciclo di vita, oltre alla revoca e rigenerazione
  dimostrative definite nella 1.5.4; funzionamento reale e autorizzazioni lato server.
- Gestione definitiva delle anomalie.
- Tecnologia backend e database.
- Autenticazione amministrativa.
- Politiche di conservazione dei dati.
- Conferma definitiva della scadenza RSVP, attualmente proposta per il 31 luglio 2027.

## Stato storico al termine della fase 1.5.4

La sezione RSVP pubblica conserva il pulsante disabilitato: non esiste ancora
un modulo di compilazione. Il pannello, disponibile soltanto in sviluppo,
implementa CRUD degli invitati, gruppi gerarchici, assegnazioni, ordine manuale
e annullamento dell'ultimo spostamento. La Dashboard deriva i contatori dalla
lista condivisa; le attività recenti sono ancora illustrative.

Inviti implementa elenco, ricerca, consultazione dei destinatari e creazione
guidata con selezioni miste, gruppi esplorabili, esclusioni, riepilogo e titolo
facoltativo per l'invito singolo/collettivo, oppure nominativi automatici nella
generazione multipla. I destinatari restano espliciti e indipendenti dai gruppi;
esclusività attiva, trasferimenti confermati e creazione atomica sono implementati,
con inattivazione automatica degli inviti svuotati. Sono presenti anche collegamenti
dimostrativi automatici, copia, apertura WhatsApp, rigenerazione e revoca confermate.
Il ciclo di vita completo e i controlli reali non sono implementati.
Risposte RSVP, Notifiche e Impostazioni sono pagine segnaposto.
La demo inizializza gli inviti vuoti. In attesa della politica di cancellazione, Application sospende
esplicitamente la rimozione di un invitato associato, preservando tutti i dati:
è una protezione tecnica provvisoria, non una decisione funzionale definitiva.
Non sono implementati risoluzione pubblica degli inviti, token di produzione, accompagnatori,
notifiche effettive, backend, API, database o autenticazione. I dati sono
dimostrativi, restano in memoria e si ripristinano al refresh. La fase 1.6
non è iniziata; richiede una consegna esplicita, senza trasformare le decisioni
aperte in requisiti impliciti.

## Stato implementativo della fase 1.6

La partecipazione conserva animazione, hero, foto e sezioni approvate. Il CTA
RSVP apre un modulo inline quando il contesto individuale è valido. Mostra nome
e cognome non modificabili, scelta esplicita senza preselezione, età obbligatoria
per i presenti (intera, 0 incluso) ed esigenze alimentari facoltative. Per gli
assenti i campi aggiuntivi sono nascosti, cancellati dalla bozza ed esclusi dal
payload. Nessuna ulteriore identificazione è richiesta. Il testo alimentare ha
un limite tecnico di 1000 caratteri; la scadenza proviene dalla configurazione,
con giorno incluso fino alla fine in UTC nella demo frontend.

Il contratto applicativo asincrono espone solo il contesto pubblico minimo e
ricevute che distinguono simulazione e registrazione. L'adattatore implementato
è esclusivamente dimostrativo e disponibile in sviluppo, separato dai dati e dai
link del gestionale. Mancanza del link, riferimento invalido, invito inattivo,
scadenza superata, invito collettivo e risposta precedente impediscono il form
e non mostrano nominativi. La risposta simulata non registra né comunica dati
agli sposi e si azzera al refresh. Nessuna persistenza browser è introdotta.

In produzione i dati fittizi e l'adattatore sono esclusi dagli asset; il modulo
resta indisponibile fino al collegamento a un backend. Non sono implementati
risoluzione reale, autorizzazioni, persistenza, RSVP collettivo, accompagnatori,
modifica di risposte o notifiche. Le decisioni aperte restano invariate;
non è iniziata la fase 1.7.
