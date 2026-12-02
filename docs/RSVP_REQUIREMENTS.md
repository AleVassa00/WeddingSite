# Requisiti funzionali RSVP e gestionale

Questo documento raccoglie le decisioni per le successive fasi di WeddingSite.
La fase 1.2 realizza la separazione delle aree frontend e un pannello dimostrativo
disponibile in sviluppo. I requisiti funzionali seguenti sono destinati alle fasi future.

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

Questi punti richiedono una decisione nelle fasi successive.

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

## Stato della fase 1.2

La sezione RSVP della partecipazione mantiene il pulsante disabilitato.
Il pannello ha sette sezioni navigabili e una dashboard di esempio con 120
invitati, 72 presenti, 12 assenti e 36 persone in attesa. Le risposte ricevute
sono 84, pari al 70%. Le attività mostrate sono dimostrative e prive di nominativi.
Le altre pagine dichiarano la futura disponibilità delle funzioni.

Questa fase non introduce CRUD, backend, database, API, autenticazione, token,
inviti personalizzati, accompagnatori, notifiche effettive, raccolta fotografica
o persistenza. I dati dimostrativi rimangono in memoria nel codice di sviluppo.
