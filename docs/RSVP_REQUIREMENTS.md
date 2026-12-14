# Requisiti funzionali RSVP e gestionale

Questo documento è il riferimento dei requisiti funzionali approvati e delle
decisioni ancora aperte. Le sezioni funzionali, eccetto «Decisioni aperte»,
descrivono requisiti approvati: non implicano che siano già tutti implementati.
Invitati, gruppi e ordinamento sono implementati nel frontend dimostrativo fino
alla fase 1.4.3; inviti personalizzati e compilazione RSVP restano da realizzare.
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

- Gli sposi possono generare collegamenti privati per singole persone o gruppi.
- Organizzazione dei gruppi e autorizzazioni degli inviti restano concettualmente separate.
- Spostamenti e modifiche organizzative non cambiano automaticamente le autorizzazioni
  dei collegamenti già distribuiti.
- La partecipazione conserva la stessa identità visiva per tutti i collegamenti.
- I collegamenti sono facilmente condivisibili tramite WhatsApp.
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
soluzioni già approvate. In particolare, la separazione tra organizzazione e
autorizzazioni è approvata; le regole operative delle sovrapposizioni restano aperte.

- Modalità di modifica delle risposte già inviate.
- Recupero dell’autorizzazione alla modifica.
- Sovrapposizione dei collegamenti.
- Visualizzazione dell’esito completo delle risposte degli altri componenti.
- Limiti gestionali e tecnici per gli accompagnatori.
- Ciclo di vita, revoca e rigenerazione dei collegamenti.
- Gestione definitiva delle anomalie.
- Tecnologia backend e database.
- Autenticazione amministrativa.
- Politiche di conservazione dei dati.
- Conferma definitiva della scadenza RSVP, attualmente proposta per il 31 luglio 2027.

## Stato implementativo al termine della fase 1.4.3

La sezione RSVP pubblica conserva il pulsante disabilitato: non esiste ancora
un modulo di compilazione. Il pannello, disponibile soltanto in sviluppo,
implementa CRUD degli invitati, gruppi gerarchici, assegnazioni, ordine manuale
e annullamento dell'ultimo spostamento. La Dashboard deriva i contatori dalla
lista condivisa; le attività recenti sono ancora illustrative.

Inviti, Risposte RSVP, Notifiche e Impostazioni sono pagine segnaposto.
Non sono implementati collegamenti personalizzati, token, accompagnatori,
notifiche effettive, backend, API, database o autenticazione. I dati sono
dimostrativi, restano in memoria e si ripristinano al refresh. La prossima fase
è la 1.5 — Gestione degli inviti personalizzati; il suo dettaglio operativo va
definito senza trasformare le decisioni aperte in requisiti impliciti.
