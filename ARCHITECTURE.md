# Architettura

WeddingSite è un frontend React con TypeScript, Vite e CSS personalizzato.
Vite produce in `dist/` la pagina HTML e gli asset per un hosting statico.

Stato di riferimento: consolidamento del frontend successivo alla fase 1.8.1.3,
con RSVP pubblico individuale/collettivo dimostrativo preservato. La fase 1.7.2
è sospesa in attesa di chiarimenti con gli sposi. Il punto di
ripresa, la roadmap e i collaudi residui sono in
[docs/DEVELOPMENT_STATUS.md](docs/DEVELOPMENT_STATUS.md); i requisiti approvati
e le decisioni funzionali aperte rimangono in
[docs/RSVP_REQUIREMENTS.md](docs/RSVP_REQUIREMENTS.md).

## Livelli e direzione delle dipendenze

Il frontend è un monolite modulare. I livelli descrivono responsabilità,
senza imporre Controller di classe o il ciclo MVC tradizionale a React.

| Livello attuale | Responsabilità |
| --- | --- |
| `src/domain/wedding/`, `src/domain/guests/`, `src/domain/groups/`, `src/domain/invitations/` e `src/domain/rsvp/` | Tipi, invarianti, normalizzazione, validazione e operazioni pure |
| `src/application/guests/`, `src/application/groups/`, `src/application/invitations/` e `src/application/rsvp/` | Contratti, reducer e servizi; coordinamento e adattatori React |
| `src/admin/` | Presentazione amministrativa, routing browser, moduli, dialoghi e stato locale dell'interfaccia |
| `src/presentation/` | View, componenti e hook della partecipazione pubblica |
| `src/shared/ui/` | `Monogram` e `Ampersand`, condivisi dalle due aree e configurati tramite props |
| `src/composition/admin.ts` | Collegamento delle dipendenze concrete amministrative e dell'identità del matrimonio |
| `src/composition/rsvp.ts` e `src/infrastructure/rsvp/` | Composizione del servizio RSVP pubblico e adattatore demo solo in sviluppo |
| `src/config/` | Contenuti e opzioni della singola partecipazione |

La presentazione amministrativa usa Application e Domain. Application dipende
da Domain, senza importare pagine, fixture o configurazione concreta. Domain
non dipende da React, browser, Application o presentazione. I componenti condivisi
possono usare React e tipi di dominio, senza importare le due aree applicative.
Composition può conoscere i moduli concreti che deve collegare.

La partecipazione conserva la propria organizzazione: `WeddingInvitationView`
compone le sezioni usando la configurazione centralizzata. Gli hook che gestiscono
animazioni, DOM e audio restano adattatori di presentazione. Questa fase non
riorganizza l'intera area pubblica. Infrastructure contiene soltanto l'adattatore
RSVP demo delle fasi 1.6 e 1.7.1; non esistono repository o client HTTP reali.

### Contratti e composizione del modulo Invitati

`application/guests/contracts.ts` espone tre contratti espliciti:

- `GuestsState`: lista corrente in sola lettura ed esito dell'ultima operazione.
- `GuestsController`: stato e operazioni sincrone `saveGuest`, `editGuest` e `deleteGuest`,
  con conferme esplicite; `AdminGuests` dipende da questo contratto, non dal
  tipo inferito dell'hook.
- `GuestsDependencies`: factory dei dati iniziali e funzione di generazione ID.

`state.ts` inizializza lo stato e applica il reducer puro `reduceGuests`, delegando
le regole ad `addGuest`, `updateGuest` e `removeGuest` del dominio. Gli errori e
le richieste di conferma mantengono la collezione precedente. Non vengono
duplicate normalizzazione, validazione o regole sugli omonimi.

`groups/useOrganization.ts` collega reducer e callback a React. Le dipendenze entrano tramite
parametri, senza container o import delle fixture. Il generatore è chiamato
prima del dispatch solo per le aggiunte; le modifiche riutilizzano l'ID esistente.
L'inizializzatore deve essere puro, perché React StrictMode può verificarlo
più volte. I test possono fornire fixture e identificativi deterministici.

`composition/admin.ts` seleziona `createDemoGuests`, i gruppi e le appartenenze
dimostrative, i generatori basati su `crypto.getRandomValues()` e l'identità
derivata da `weddingConfig`.
`mountAdmin.tsx` passa queste dipendenze ad `AdminApp`. `AdminIdentity`, in
`admin/identity.ts`, contiene soltanto coppia e data: `AdminLayout` non importa
più la configurazione completa. L'istanza del controller vive in `AdminApp`,
al di sopra delle pagine: navigazione e Dashboard condividono la stessa lista,
mentre ricerca, filtri, pagina corrente e dialoghi restano stato della UI.

### Confini verificati e strategia di test

`eslint.config.mjs` usa regole native sugli import relativi e tramite alias:

- Domain rifiuta React, JSX, globali browser e import da Application, UI,
  configurazione, Composition e futura Infrastructure.
- Application rifiuta presentazione amministrativa e pubblica, configurazione,
  Composition e futura Infrastructure. Gli hook possono usare React; i file
  `state` e `contracts` rimangono indipendenti da React e globali browser.
- Shared rifiuta dipendenze dalle aree applicative e da Application.

Questi controlli prevengono dipendenze dirette significative. Non sono un
analizzatore completo del grafo: nuovi alias, re-export e integrazioni browser
richiedono comunque revisione. Non impongono una riorganizzazione generale.

`npm run validate` esegue typecheck, lint, test Node e build. I test del dominio
restano invariati. `application/guests/state.test.ts` verifica inizializzazione,
CRUD, conferme, omonimi, transizioni non valide, ID e stato RSVP, immutabilità,
determinismo e statistiche. `tests/architecture.test.mjs` verifica sia import
vietati sia dipendenze legittime tramite l'API di ESLint, senza creare file.
Il collaudo browser integra questi test per moduli, navigazione, aggiornamento
della Dashboard, refresh e confronto visivo. La build pubblica viene confrontata
con quella precedente e deve continuare a escludere il pannello dimostrativo.

### Convenzioni per le prossime funzionalità

Per gruppi, sottogruppi, inviti e RSVP, introdurre tipi e invarianti nel modulo
Domain pertinente, coordinamento e contratti in Application, form e interazioni
in Presentation. Collegare le dipendenze concrete in Composition. Le relazioni
future dovranno riferirsi a identificativi stabili, senza duplicare gli invitati
come nuova fonte di verità. La fase 1.4 applica queste convenzioni ai gruppi.

L'integrazione backend richiederà contratti asincroni e una gestione esplicita di
caricamento, errori, annullamento e correlazione degli esiti alle richieste.
Il confronto corrente degli esiti sincroni in `AdminGuests` (`initialOutcome`
e `submittedName`) è conservato intenzionalmente: non è un protocollo per
richieste concorrenti. Anche generazione ID e inizializzazione andranno rivalutate
con il backend. Gli adattatori dati futuri apparterranno a Infrastructure,
implementeranno contratti necessari al momento e saranno collegati in Composition.
La futura separazione Controller/Service/Repository del server non viene simulata
nel frontend. I requisiti e le decisioni aperte di `docs/RSVP_REQUIREMENTS.md`
rimangono invariati.

### Gruppi gerarchici e coordinamento applicativo — fase 1.4

`domain/groups/types.ts` definisce un solo `Group` con `id`, `name` e
`parentGroupId: string | null`. Il modello è una adjacency list: nessun elenco
di figli o copie degli invitati viene memorizzato. `Guest.groupId: string | null`
esprime l'unica appartenenza diretta, facoltativa. La somma nei gruppi superiori
è derivata e non cambia lo stato RSVP. Gruppi omonimi sono permessi e distinti
per ID; le opzioni di destinazione omonime ricevono un riferimento visuale per
essere distinguibili. I nominativi di esempio rimangono i 120 della fase precedente.

`domain/groups/groups.ts` costruisce un indice temporaneo con mappe per ID,
figli e persone dirette. Parte dalle radici ed effettua un attraversamento
iterativo: riferimenti mancanti e nodi irraggiungibili per cicli vengono rifiutati.
La validazione e il calcolo dei totali richiedono O(gruppi + invitati); i totali
dei discendenti sono aggregati percorrendo l'ordine a ritroso. Percorsi,
discendenti e righe espanse sono calcolati iterativamente, senza ricorsione
e senza un limite prestabilito di profondità. I test includono 20.000 livelli.

Il salvataggio normalizza il nome, ne verifica il contenuto e rifiuta ID
duplicati o padri inesistenti. Lo spostamento controlla tutta la catena dei
padri della destinazione: non è possibile assegnare un gruppo a sé stesso
o a un proprio discendente. Modifica soltanto il record del gruppo interessato,
conservando ID, figli, discendenti e appartenenze. Il selettore delle destinazioni
esclude inoltre le scelte circolari dall'interfaccia.

L'assegnazione aggiorna soltanto `groupId` degli invitati selezionati. Un gruppo
inesistente o anche un solo invitato inesistente causa il rifiuto dell'intera
operazione; ID, nominativo, RSVP ed eventuali ulteriori campi individuali sono
conservati. Riassegnare allo stesso gruppo non duplica né ricrea gli invitati.
La rimozione dell'appartenenza imposta `null`. L'eliminazione di un gruppo
richiede conferma ed è consentita soltanto senza persone dirette e senza
sottogruppi, anche se vuoti. Non avvengono cancellazioni ricorsive o trasferimenti
impliciti.

`application/groups/state.ts` mantiene `OrganizationState` con una sola
collezione di invitati, gruppi e due esiti distinti. Le azioni sugli invitati
riutilizzano `reduceGuests`; le altre delegano alle funzioni di dominio.
Gli errori gerarchici producono esiti espliciti mantenendo entrambe le
collezioni precedenti. `GroupsController` espone salvataggio, eliminazione
e assegnazione; `GuestsController` conserva il contratto della fase 1.3.1.
Entrambi sono proiezioni dello stesso reducer in `AdminApp`, senza effetti
di sincronizzazione o stato duplicato. `OrganizationDependencies` estende le
dipendenze iniziali con factory e generatore ID dei gruppi. Il vecchio hook
autonomo `useGuests` è sostituito dall'adattatore condiviso `useOrganization`;
contratti, reducer e test del modulo Invitati rimangono riutilizzati.

`AdminGroups` presenta statistiche derivate e navigazione contestuale. La fase
1.4.1 sostituisce la lista ad albero con i box espandibili descritti sotto.
I membri diretti sono ricercabili e paginati in gruppi di 20, senza limiti alla
dimensione della lista. I totali dei box includono le persone dei gruppi contenuti,
consultabili espandendoli. I dialoghi separano creazione, rinomina, spostamento,
conferma di eliminazione e selezione multipla. Prima della conferma mostrano gli
spostamenti di appartenenza, senza creare nuovi invitati. La pagina Invitati
mostra una piccola etichetta del gruppo.
Il refresh ripristina sette gruppi di esempio, inclusi cinque livelli, un gruppo
vuoto, 24 appartenenze e 96 persone senza gruppo, senza alcuna persistenza.

Le regole ESLint esistenti si applicano automaticamente ai nuovi moduli e
sono verificate anche con import vietati dei gruppi. I test di Domain e
Application coprono cicli, profondità, mutazioni, conteggi, assegnazioni,
eliminazione e coordinamento con le statistiche degli invitati. I 33 test
precedenti sono mantenuti; le fixture Guest e le asserzioni di creazione
includono ora `groupId: null`.

La rappresentazione è compatibile con future chiavi esterne relazionali
`groups.parentGroupId` e `guests.groupId`. Non è uno schema database definitivo:
vincoli, concorrenza, transazioni e autorizzazioni dovranno essere verificati
dal server nella fase dedicata. L'organizzazione dei gruppi resta indipendente
da generazione di collegamenti, token e autorizzazioni RSVP. I debiti relativi
agli esiti sincroni e alla persistenza temporanea rimangono intenzionali.

### Interazione con i gruppi e Drag & Drop — fase 1.4.1

Le descrizioni delle fasi 1.4.1 e 1.4.2 documentano le decisioni di allora.
Il divieto di ordinamento manuale è stato successivamente sostituito dalla
decisione descritta nella fase 1.4.3 qui sotto.

La presentazione usa `GroupBox`, `GroupGuestRow`, `GroupActions` e
`GroupDragContext`, in `admin/components/groups/`. Il box mostra nome, icona,
conteggio complessivo, eventuali gruppi contenuti, maniglia e menu a tre puntini.
Il tap espande il contenuto all'interno del box; maniglia e menu sono comandi
distinti. Le espansioni sono indipendenti. `Nuovo gruppo` usa il contesto
corrente, la rinomina conserva la posizione e `GroupMoveDialog` consente di
cambiarla esplicitamente, evitando i termini tecnici dei riferimenti al padre.

La composizione mostra al massimo tre box per percorso, poi propone l'esplorazione
del gruppo. È un limite visuale: `Apri gruppo` focalizza qualsiasi contenitore a
tutta larghezza e consente di continuare a qualsiasi profondità. La ricorsione
React è quindi contenuta, mentre gli attraversamenti di dominio restano iterativi.
I percorsi lunghi sono consultabili nei breadcrumb. I box mostrano fino a cinque
persone in anteprima e consentono di consultarle tutte nel contesto focalizzato.

È usato `@dnd-kit/core@6.3.1` (MIT), senza il modulo Sortable. Sono stati valutati
HTML Drag & Drop, gestione manuale degli eventi e dnd-kit, considerando anche la
nuova API `@dnd-kit/react`. Il core offre sensori, overlay, autoscroll e supporto
accessibile senza ricostruire queste responsabilità. La sua API stabile è
documentata ufficialmente come legacy: l'eventuale migrazione al nuovo adattatore
resta una valutazione futura. Le dipendenze transitive sono accessibility,
utilities e tslib. Tutti gli import sono amministrativi, esclusi dalla build pubblica.
Le regole ESLint vietano inoltre gli import `@dnd-kit/*` da Domain e Application;
i test verificano il divieto e l'import legittimo in Presentation.

- Mouse: attivazione dopo 6 px sulla maniglia.
- Touch: pressione di 280 ms con tolleranza di 8 px e `touch-action: manipulation`.
  Uno swipe prima dell'attivazione continua a scorrere normalmente.
- Tastiera: Spazio/Invio attivano e confermano, frecce scelgono le destinazioni
  valide, Escape annulla. Istruzioni e annunci sono in italiano; menu e dialoghi
  forniscono sempre alternative equivalenti.
- L'autoscroll è fornito dalla libreria vicino ai bordi. Un contenitore valido
  si espande dopo 650 ms di permanenza; il timer si annulla uscendo o terminando
  il gesto. Nessun aggiornamento dello stato applicativo segue ogni pixel.
- L'overlay rimane nella viewport. La bottom navigation è nascosta solo durante
  il drag. Zone esplicite permettono il rilascio fuori dai gruppi o nel
  contenitore superiore, senza cambi di altezza all'attivazione.
- Le collisioni scelgono il contenitore più interno sotto il puntatore, anche
  invalido, senza ripiegare su un antenato valido. Rilasciare fuori dalle zone
  o su un menu annulla l'operazione. Il rilevamento usa l'elemento DOM realmente
  sotto il puntatore, evitando rettangoli memorizzati non allineati allo sticky
  durante l'autoscroll. L'intero wrapper dell'overlay usa `pointer-events: none`.
  La tastiera seleziona esplicitamente le destinazioni valide nell'ordine DOM.
  Le transizioni rispettano reduced-motion; l'overlay non ha animazione di rilascio.

`OrganizationItem` descrive tipo e ID dell'entità. `moveTargetIds` deriva le
destinazioni per il feedback; le invarianti non sono ricostruite negli handler.
`moveOrganizationItem` riutilizza le mutazioni esistenti, aggiornando soltanto
`groupId` o `parentGroupId`. `GroupsController.moveItem` è l'ingresso comune per
drag e dialogo; il reducer verifica nuovamente tutti i vincoli. Non sono aggiunti
campi di ordinamento, copie di persone o modifiche ai requisiti RSVP.

`lastMove` conserva soltanto entità e destinazioni precedente/successiva.
`undoMove` applica la mutazione inversa senza snapshot delle collezioni. Altre
mutazioni riuscite invalidano l'annullamento, mentre rilasci invalidi e gesti
annullati conservano l'ultimo spostamento valido. È una singola operazione
reversibile in memoria, non una cronologia persistente.

I test Node aggiunti coprono destinazioni, spostamenti, no-op, cicli, conservazione
dei dati e undo. Il collaudo browser integra `npm run validate` con mouse,
tastiera, touch emulato, autoscroll, alternative da menu e layout responsive,
senza aggiungere dipendenze di testing al progetto. Restano da verificare
dispositivi fisici Chrome Android/Safari iOS e screen reader reali.

Riferimenti: [touch](https://dndkit.com/legacy/api-documentation/sensors/touch/),
[tastiera](https://dndkit.com/legacy/api-documentation/sensors/keyboard/),
[accessibilità](https://dndkit.com/legacy/guides/accessibility/).

### Perfezionamento delle destinazioni e dell'interfaccia — fase 1.4.2

`dropTargets.ts` definisce descrittori esclusivamente di Presentation: destinazione,
intento (`inside`, `beside`, `outside`) e feedback. `GroupDropGap` registra zone
prima, tra e dopo i box, comprese le liste vuote. Le zone appartengono al contenitore
comune dei box; il corpo del box appartiene invece al gruppo stesso. La posizione
individua un contenitore, non un ordine da salvare. I loro ID sono stabili e
codificano separatamente radice e ID dei gruppi, senza collisioni con separatori.
Le zone conservano un piccolo spazio durante la consultazione e si evidenziano
durante il drag, senza spostare i box all'attivazione.

Il rilevamento DOM raccoglie il percorso dei target sotto il puntatore.
`resolveDropTarget` sceglie soltanto il target più interno: se è invalido o non
più registrato, non ripiega su un antenato valido. Fuori da una zona registrata
non viene assegnata implicitamente la radice. Tutti i rilasci validi continuano
a invocare lo stesso `GroupsController.moveItem`, con invarianti nel Domain.
Domain, Application, Composition e modello gerarchico non cambiano in questa fase.

Nella vista generale la barra di ritorno non è presente; compare durante il drag
come destinazione flottante per estrarre gli elementi da qualsiasi profondità.
Il suo contenitore resta sticky, con spazio invariato: una destinazione fixed
interrompeva la catena degli antenati scrollabili rilevata da dnd-kit e fermava
l'autoscroll vicino al bordo. Il collaudo touch verifica anche questo caso.
Nel contesto focalizzato restano ritorno e breadcrumb. `Nuovo gruppo` è accanto
al titolo della lista e ne usa il contesto; un secondo punto finale compare solo
per liste di almeno sei gruppi. Gli spazi vuoti iniziali sono ridotti.

Il comando di esplorazione dei box profondi è anche un target con permanenza:
dopo 650 ms può aprire la vista focalizzata senza interrompere il gesto.
La permanenza sulla destinazione superiore permette anche di tornare alla vista
generale e proseguire verso altri rami, senza applicare spostamenti intermedi.
Durante questi cambi di vista viene mantenuta temporaneamente l'altezza già
occupata dall'area di lavoro, così il browser non comprime la pagina e non sposta
la destinazione sotto il dito. La riserva termina con il gesto e non modifica
la lunghezza della pagina durante la normale consultazione.
Il descrittore UI di tipo/ID/etichetta dell'elemento attivo resta disponibile
quando la sorgente esce dal DOM; non vengono copiate le entità né applicati
spostamenti intermedi. Il rilascio conferma soltanto la destinazione finale.

`GroupActions` riutilizza il dialog nativo di `AdminDialog`: menu compatto ancorato
su desktop e pannello inferiore su smartphone. Il top layer evita clipping e
problemi di stacking dei box annidati. Icone uniformi, pulsanti da almeno 44 px,
separatore e token distruttivo distinguono l'eliminazione. Escape, chiusura sul
backdrop e ripristino del focus restano gestiti dal dialog. Le nuove proprietà
opzionali di stile e backdrop non alterano gli altri dialoghi amministrativi.

`GroupGuestRow` è condiviso da anteprime, persone senza gruppo e vista focalizzata:
superficie chiara, bordo sottile, avatar con iniziali e controlli compatti.
I token `--admin-person-surface`, `--admin-attending`, `--admin-declined`,
`--admin-pending` e `--admin-danger` sono centralizzati in `admin.css`.
Le etichette RSVP conservano testo e punto colorato: salvia, mattone e ocra
desaturati. I contrasti sui tre fondi amministrativi verificati sono almeno
4,73:1. La pagina Invitati riceve soltanto questi colori semantici, senza redesign.

I 64 test preesistenti sono mantenuti. I nuovi test di Presentation verificano
gli slot, le identità delle zone, la distinzione interno/fratello, i rilasci
invalidi annidati e i messaggi. Il collaudo browser copre menu, focus, estrazioni,
zone vuote, mouse, touch emulato, tastiera e prosecuzione nelle viste profonde.
Non sono introdotte nuove dipendenze, persistenza o modifiche ai requisiti RSVP.

### Consolidamento UX e collaudo — fase 1.4.3

La revisione iniziale ha riprodotto rilasci annullati appena oltre lo slot
finale: il puntatore usciva dall'area di 30 px e finiva nello spazio tra le
colonne. Le destinazioni intermedie ora accettano almeno 44 px; quella finale
occupa almeno 40 px, con area estesa, e su desktop include lo spazio libero
della colonna già occupato in altezza dal pannello invitati. Non allunga la
pagina. I target sono invisibili, senza barre o riquadri tecnici.

La decisione aggiornata introduce ufficialmente l'ordine manuale. Il Domain
definisce `OrganizationOrder`: una lista serializzabile di contenitori, ognuno
con `containerId`, `groupIds` e `guestIds`. L'indice dell'ID è la sua posizione
contigua da zero nel contenitore e nella rispettiva tipologia. Questa
rappresentazione equivalente a `position` preserva le entità esistenti,
`parentGroupId`, `groupId`, identificativi e campi RSVP. Non mescola tipi o
contenitori e non richiede chiavi frazionarie o algoritmi di ranking.

`normalizeOrganizationOrder` conserva i superstiti, rimuove ID usciti e aggiunge
i nuovi in fondo. `moveOrderedItem` valida destinazione e ancora `beforeId`,
poi aggiorna appartenenza e ordine insieme. `null` significa fine lista;
l'assenza dell'argomento mantiene il precedente comportamento di trasferimento.
I cicli e le ancore obsolete o di altro tipo sono rifiutati senza modifiche.
La radice degli invitati resta alfabetica e rifiuta il riordinamento manuale.
Anche la pagina Invitati continua a usare il collator alfabetico.

Application conserva l'ordine accanto alle entità. Un solo `move-item` conferma
la transazione; l'undo conserva l'ordine precedente e la provenienza e ripristina
entrambi senza alterare gli RSVP. Creazione, eliminazione, rinomina e assegnazione
riconciliano gli ID. Il controller espone ordine e ultimo spostamento; il
pannello può mostrare la pagina effettiva dell'invitato appena spostato, anche
quando la posizione scelta si trova oltre la pagina corrente.

`GroupOrderList` è il componente Presentation condiviso per gruppi e persone.
Durante il gesto rimuove solo dalla vista la sorgente e riserva il suo ingombro
nella posizione proposta; gli altri elementi si spostano prima del rilascio.
La proiezione è locale a `GroupDragContext`: non modifica reducer o entità.
Escape e rilascio invalido la eliminano. Animazioni FLIP native di 160 ms
muovono i contenuti, mentre i target restano sulle geometrie di layout.
Un target di riordinamento (`beside`) resta selezionato con il puntatore fermo
durante la sola riproiezione; uno scroll o un movimento reale riattiva il
rilevamento. I target di inserimento ed esplorazione continuano invece a
riconoscere i controlli emersi dopo un'espansione o un cambio vista. Le zone
esplicite annidate conservano il proprio intento rispetto al corpo del box.
Il placeholder mantiene il target
selezionato ed è trasparente. Il corpo centrale di un gruppo comunica invece
l'inserimento gerarchico, con evidenziazione e auto-espansione dopo 650 ms.

Sono conservati core, sensori, overlay, hit testing annidato, esplorazione
profonda e autoscroll di dnd-kit. Non è stato aggiunto `@dnd-kit/sortable`:
la proiezione riusa il sistema presente e gestisce anche cambio di contenitore,
viste focalizzate e sorgenti smontate. Non serve sostituire i sensori o
introdurre un secondo motore di collisione. Le animazioni native sono escluse
con `prefers-reduced-motion`; il cambio di posizione resta immediato e leggibile.

Su desktop da 1100 px il pannello membri è sticky entro la griglia. Soltanto
l'elenco ha altezza adattiva e scorrimento proprio; ricerca e paginazione restano
esterne. Il target dell'elenco è all'interno del contenitore scrollabile:
dnd-kit rileva così sia lo scroller interno sia la pagina. La regione è
raggiungibile e scrollabile da tastiera. Ricerca e cambio pagina ne azzerano
lo scorrimento. Sotto questa larghezza rimane il flusso naturale della pagina.
L'autoscroll dà priorità allo scroller interno prima della pagina.
La rifinitura finale restringe la zona di attivazione al 9% verticale e all'8%
orizzontale, con `acceleration: 5` e `interval: 16` del core esistente. La
velocità cresce avvicinandosi al bordo e lo scorrimento si arresta uscendo dalla
zona. Nel cambio vista durante il drag, lo scroll verso il titolo è limitato
all'altezza naturale del contenuto finale: il rilascio della riserva temporanea
non deve provocare una correzione della posizione da parte del browser.

Nella vista focalizzata `AdminGroups` nasconde intestazione e statistiche
generali. Il gruppo corrente è l'unico H1, seguito dai totali aggregati e dai
sottogruppi; ritorno al padre, vista generale e azioni contestuali restano
accessibili. I percorsi profondi raccolgono gli antenati in un dettaglio
espandibile, senza ripetere il nome corrente. Durante il drag rimangono le
destinazioni per estrarre gli elementi e navigare ai contenitori superiori.

`GroupOperationSnackbar` presenta gli esiti di spostamento, riordinamento e
annullamento senza occupare spazio nel flusso. Riutilizza i token amministrativi,
rimane sopra la navigazione mobile e la safe area ed è nascosta durante il drag.
L'azione Annulla non scade finché `canUndoMove` e `lastMove` la consentono;
un'operazione successiva aggiorna l'unica azione disponibile. La conferma dopo
l'undo scompare dopo 5 secondi, senza essere riproposta al rientro nella pagina.
Il messaggio transitorio di gesto annullato ha priorità visiva per 2,5 secondi,
poi torna l'eventuale undo ancora valido. Una regione live annuncia gli esiti
senza acquisire il focus. Gli errori dei form restano contestuali. Si tratta
di feedback di Presentation, distinto dalla futura sezione Notifiche: la
logica applicativa di annullamento non viene modificata.

Il dialogo di assegnazione mostrava 1000 checkbox contemporaneamente. Ora
visualizza 30 risultati per pagina, mantenendo selezioni, ricerca, anteprima
e conferma atomica tra tutte le pagine. Non pone un limite agli invitati.
Nessuna virtualizzazione o dipendenza aggiunta.
Lo stato di drag condiviso mantiene un riferimento stabile durante il cambio
del solo hover; la ricerca dei membri non riordina nuovamente la lista quando
cambia soltanto la pagina. La profilazione disponibile è svolta in sviluppo.
Il profilo CPU ha attribuito circa 42 ms alla ricreazione ripetuta di
`GroupIcon` nel campione esaminato. Soltanto questo componente puro è
memoizzato per tipo di icona; colori e stati continuano a dipendere dal CSS.
Non sono congelati eventi, riferimenti ai gruppi o risposte RSVP.

Dopo uno spostamento da tastiera, il focus torna alla maniglia se ancora
visibile, altrimenti al titolo del contesto. Anche l'annullamento riporta
il focus al titolo. I dialoghi hanno ID accessibili univoci. Token amministrativi
comuni regolano raggi, feedback e ombra flottante; i controlli mantengono
44 px e rispettano il movimento ridotto. La palette pubblica è invariata.

`npm run test:groups-ui` esegue sedici flussi browser (17 voci TAP includendo
il test contenitore), separati dagli
82 test di `npm run validate` (70 precedenti più 12 sull'ordine): estrazione in entrambi i sensi anche ai bordi
dell'area estesa, distinzione interno/fratello, invalidità e annullamento,
tastiera/focus/RSVP, autoscroll, selezioni su 1000 invitati, nove viewport,
touch, navigazione su 40 livelli, riordinamento prima/dopo il rilascio, cancel,
undo, navigazione, ordine degli invitati e alternative accessibili.
Le quattro verifiche finali aggiungono navigazione focalizzata e ritorno,
snackbar e operazioni consecutive, autoscroll touch progressivo fino a una
destinazione distante e assenza di salti al cambio vista durante il drag.
Coprono in particolare 320, 390, 768 e 1280 px e il movimento ridotto.
Una prova con 998 persone nello stesso gruppo verifica anche il confine tra
pagine, la visibilità del risultato e l'annullamento. I cambi di pagina e
ricerca non animano elementi provenienti da finestre di risultati diverse.
Richiede un'installazione Playwright già
disponibile. `WEDDING_PLAYWRIGHT_MODULE` può indicare il modulo locale;
`WEDDING_BROWSER_PATH` un eseguibile Chromium/Edge. Lo script non scarica
browser, non aggiunge dipendenze e non entra nella build pubblica.
I test iniettano fixture tramite la Composition soltanto nel browser di prova;
non modificano i dati dimostrativi dell'applicazione.

Il collaudo emulato non certifica WCAG né sostituisce Android/iOS, tastiera
virtuale, safe area reali o screen reader. Non sono state introdotte API,
persistenza, autenticazione o fase 1.5. I contratti applicativi sono estesi
soltanto per ordine, ancora di inserimento e metadati dell'ultimo spostamento.

### Composizione degli inviti — fase 1.5.1

Questa sezione descrive la base della 1.5.1; l'evoluzione di UI e controlli
applicativi della 1.5.2 è descritta subito dopo.

`domain/invitations/types.ts` definisce `Invitation` con ID stabile e
`recipientIds`: una lista serializzabile che rappresenta un insieme esplicito,
non vuoto, senza duplicati e riferito a invitati esistenti. Non contiene
gruppi, tipologia memorizzata, stato RSVP, token o autorizzazioni.
`invitationKind` deriva individuale/collettivo dal numero dei destinatari.

`InvitationSelection` è soltanto un input transitorio: `guestIds`, `groupIds`
ed `excludedGuestIds`. `resolveInvitationRecipients` riusa `indexOrganization`,
propaga la selezione nell'ordine padre-figli iterativamente e applica infine
le esclusioni, che prevalgono anche sui singoli selezionati esplicitamente.
Gruppi sovrapposti e selezioni ripetute non duplicano persone. Riferimenti
mancanti, anche nelle esclusioni, sono rifiutati. La risoluzione è lineare
rispetto a gruppi, invitati e selezione, senza limite di profondità.
Una bozza può risolversi in zero persone; la creazione lo rifiuta.
L'ordine degli ID segue la collezione sorgente per determinismo, senza
attribuirgli significato organizzativo. L'invito conserva solo il risultato:
modifiche ai gruppi, appartenenze, riordini e undo non lo ricalcolano.

`findInvitationOverlaps` restituisce per ogni persona condivisa gli ID degli
inviti coinvolti; `guestInvitationIds` fornisce le associazioni individuali.
Sono informazioni sulla composizione: il modello ammette più associazioni
senza decidere la politica sui futuri inviti attivi o concedere accesso RSVP.

`application/invitations/` espone contratti, inizializzazione validata e reducer
puro di creazione con esiti espliciti. `OrganizationState` aggiunge inviti ed
esito separato; `reduceOrganization` passa al reducer le collezioni correnti,
senza copiarle in un secondo stato. `useOrganization` espone anche
`InvitationsController`, con creazione e sovrapposizioni derivate. Composition
fornisce factory iniziale vuota e generatore ID, chiamato prima del dispatch.
Tutto resta in memoria e si azzera al refresh; la pagina Inviti resta segnaposto.

In attesa della decisione sulla cancellazione di invitati destinatari,
Application sospende la cancellazione confermata e restituisce
`guestDeletionBlock`, esposto come `GuestsController.deletionBlock`, con codice
`invitation-deletion-policy-pending`, persona, inviti coinvolti e messaggio.
Non modifica collezioni, destinatari o undo e azzera l'eventuale vecchio esito
CRUD. La successiva azione sugli invitati azzera questo blocco transitorio.
È una protezione tecnica provvisoria, non una politica definitiva: nessuna
cancellazione a cascata, rimozione silenziosa di destinatari o riferimento orfano.
Il suo consumo visivo resta da implementare insieme all'interfaccia; la demo
attuale parte senza inviti e non permette ancora di crearli dall'interfaccia.

I test mirati coprono invarianti, selezioni miste, esclusioni, sovrapposizioni,
20.000 livelli, immutabilità, determinismo, integrazione, stabilità dei
destinatari dopo modifiche organizzative e cancellazione sospesa. I confini
ESLint si applicano ai nuovi moduli e sono verificati dai test architetturali.
Non sono implementati modifica/eliminazione degli inviti, collegamenti,
condivisione, revoca, autorizzazioni o compilazione pubblica.

### Interfaccia e creazione degli inviti — fase 1.5.2

Questa sezione documenta la 1.5.2; la 1.5.3 qui sotto sostituisce il controllo
provvisorio delle sovrapposizioni con le regole definitive approvate.

`Invitation` ammette ora un titolo facoltativo, normalizzato NFC/spazi e validato
fino a 120 caratteri dal dominio. La UI propone `Invito N` se lasciato vuoto;
gli inviti iniziali privi di titolo restano validi. Nessun campo di ciclo di
vita o autorizzazione è aggiunto.

`application/invitations/selection.ts` espone `previewInvitation` e
`changeInvitationSelection`, disponibili tramite `InvitationsController`.
La prima riusa la risoluzione di dominio, deriva tipologia, conteggi aggregati
e stato completo/parziale/non selezionato dei gruppi con attraversamenti
iterativi. La seconda applica selezioni/esclusioni di persone o interi
sottoalberi al risultato risolto e restituisce una selezione esplicita di ID.
Presentation conserva questa bozza, ricerca e pagine; non risolve autonomamente
destinatari o sovrapposizioni.

Il rilevatore della 1.5.1 confronta un candidato transitorio con gli inviti
esistenti. La preview restituisce persona e ID degli inviti coinvolti.
`reduceInvitations` ricontrolla alla conferma lo stato corrente e restituisce
`overlap-blocked`, preservando tutte le collezioni. È la sospensione
applicativa provvisoria richiesta per la 1.5.2: il dominio e l'inizializzazione
continuano a rappresentare associazioni multiple; la politica definitiva sugli
inviti attivi resta aperta.

`AdminInvitations` presenta riepilogo con persone distinte, ricerca per titolo
o nominativo, righe adattive e consultazione dei destinatari. Liste di inviti,
selezione e destinatari usano pagine da 20. `InvitationCreateDialog` riusa
`AdminDialog`, con corpo scrollabile e conferma sempre visibile. I due passaggi
consentono selezione, riepilogo, titolo facoltativo e conferma; tornare indietro
conserva selezione e titolo. Checkbox native indeterminate, testo e bordi
distinguono le selezioni parziali. La navigazione dei gruppi esplora un livello
alla volta, senza ricorsione React o limiti alla gerarchia; la ricerca dei
gruppi è globale e mostra i percorsi. La ricerca delle persone è globale.

`AdminApp` mantiene l'unico dialogo condiviso: Nuovo invito parte vuoto; Crea
invito nel menu dei box passa soltanto l'ID del gruppo. La conferma usa lo stesso
controller e porta a Inviti, mentre annullare non crea dati. Inviti sovrapposti
sono indicati per persona con i titoli coinvolti e disabilitano la conferma.
`GuestDeleteDialog` mostra anche la protezione applicativa della 1.5.1, ora
raggiungibile nell'uso normale. Token, font e componenti esistenti sono riusati;
`invitations.css` entra soltanto dal montaggio amministrativo.

`npm run test:invitations-ui` esegue sette scenari mirati (otto voci TAP con
il contenitore) a 1280 e 390 px, incluso touch emulato: selezioni miste,
sottogruppi, stati parziali, ricerca, pagine, riepilogo, sovrapposizioni, menu
Gruppi, annullamento, focus, cancellazione sospesa e reset al refresh.
Riusa Playwright/browser installati e le variabili `WEDDING_PLAYWRIGHT_MODULE`
e `WEDDING_BROWSER_PATH`; non scarica browser o genera screenshot, registrazioni
o report esterni. La vecchia matrice Gruppi e le prove prestazionali non sono
ripetute. Non sono implementati collegamenti, condivisione, revoca, persistenza
o compilazione RSVP. La fase 1.5.3 è descritta sotto.

### Generazione multipla e trasferimenti — fase 1.5.3

Questa sezione documenta la base della 1.5.3; collegamenti e revoca dimostrativa
sono aggiunti dalla 1.5.4 descritta sotto.

`Invitation.status` rappresenta soltanto `active`/`inactive`; le vecchie fixture
senza il campo sono interpretate come attive. I nuovi inviti hanno stato esplicito.
`validateInvitations` impone almeno un destinatario per gli attivi ed esclusività
per ID dell'invitato. Gli inattivi possono essere vuoti e non partecipano al
rilevamento delle sovrapposizioni attive. Il modello resta una collezione di
associazioni, senza aggiungere riferimenti agli inviti dentro `Guest`.

`createInvitations` è la transazione pura di dominio condivisa anche dal precedente
`createInvitation`: valida tutto il lotto e le autorizzazioni di trasferimento
`{ guestId, fromInvitationId }` con conferma esplicita. Rivalida la provenienza
attiva esatta, rifiuta richieste obsolete, ID duplicati e destinatari condivisi
tra nuovi inviti; restituisce soltanto un risultato interamente valido.
I vecchi inviti perdono esclusivamente i destinatari trasferiti. Se svuotati,
diventano inattivi conservando ID, titolo e altri campi; non vengono cancellati.
Non è un registro storico dei trasferimenti o una gestione completa del ciclo
di vita. Invitati, gruppi, ordine, undo e RSVP non vengono modificati.

Application conserva un'unica azione `create`, ora con tutti gli ID del lotto,
modalità, selezione e conferme di provenienza. Il reducer pianifica N inviti
individuali o uno collettivo e invoca la stessa transazione. Gli ID sono generati
prima dell'unico dispatch nell'adattatore React; nessuna iterazione di dispatch
o aggiornamento parziale. L'esito riporta tutti gli ID creati e gli eventuali
trasferimenti/inattivazioni. La preview mostra conteggi, associazioni da risolvere
e inviti che diventeranno inattivi, ma non autorizza implicitamente trasferimenti.

Nel riepilogo, più persone attivano la scelta predefinita «Un invito per ciascuna
persona» e l'alternativa collettiva; una persona conserva il flusso precedente.
I titoli multipli sono i nominativi completi. Il limite del titolo passa da 120
a `2 * guestNameMaxLength + 1` (161), per rispettare entrambi i campi nome/cognome
già validi da 80 caratteri senza troncarli. Titoli omonimi sono distinti nella
sola presentazione con il numero dell'invito, senza vincoli di unicità sui titoli.

Per le associazioni esistenti, il riepilogo offre Escludi/Trasferisci per persona
e azioni in blocco. Un'unica checkbox conferma i trasferimenti indicati prima
del pulsante finale; cambiare selezione, modalità o intenzioni di trasferimento
azzera il consenso. Il controller ricontrolla alla conferma la provenienza
esatta. La pagina Inviti distingue gli inattivi e conta le persone associate
agli attivi. Non espone revoca manuale, riattivazione o comandi sul ciclo di vita.
Il blocco provvisorio sulla cancellazione degli invitati associati resta invariato.

I test mirati coprono lotti individuali/collettivi, omonimi e nomi lunghi,
esclusività attiva, trasferimenti parziali/completi, provenienze obsolete e
fallimenti nell'ultimo invito senza modifiche parziali. La suite Inviti verifica
anche generazione multipla dal menu Gruppi, risoluzioni singole/in blocco,
consenso, inattivazione e conservazione RSVP su desktop e smartphone emulato.
Nessun backend, storage, link, WhatsApp o nuova dipendenza introdotto.

### Collegamenti dimostrativi e condivisione — fase 1.5.4

`InvitationLink` conserva `invitationId` e `reference`, separati dall'identità
stabile e dalla composizione dell'invito. `InvitationLinkState` contiene i
collegamenti e un contatore puro `nextReferenceNumber`. `ensureInvitationLinks`
assegna automaticamente `demo-1`, `demo-2`, ecc. agli attivi senza riferimento,
sia nell'inizializzazione sia nella stessa operazione atomica di creazione del
lotto. Un fallimento conserva inviti, trasferimenti e collegamenti precedenti.
Il contatore impedisce il riuso dei riferimenti durante la stessa anteprima;
si azzera con lo stato in memoria e non genera token o unicità tra sessioni.

`domain/invitations/links.ts` verifica associazioni, unicità dei riferimenti e
presenza di un collegamento per ogni attivo. La rigenerazione richiede conferma
e cambia soltanto il riferimento, mantenendo la collezione degli inviti.
La revoca confermata imposta `inactive` e conserva ID, titolo e destinatari
presenti al momento della revoca. Questi diventano disponibili per altri inviti
attivi. I riferimenti storici restano nel modello, ma `activeInvitationReference`
non li rende condivisibili. Trasferimenti parziali conservano il riferimento
della sorgente; trasferimenti che la svuotano la rendono inattiva come prima.
RSVP, invitati, gruppi e ordinamento non cambiano. Resta il blocco provvisorio
sulla cancellazione degli invitati associati, anche a inviti revocati.

Application aggiunge le azioni confermate `regenerate-link` e `revoke`, con esiti
separati. Il dominio conserva regole pure, mentre `useOrganization` espone
le operazioni e il riferimento attivo senza copie di invitati o gruppi.
`application/invitations/sharing.ts` centralizza URL e messaggio: formato
`<base-pubblica>/?invito=demo-N`, compatibile con sottocartelle e ancore esistenti.
Non include nominativi o ID amministrativi nel riferimento. La chiave query
`invito` è riservata alla futura risoluzione pubblica; oggi viene ignorata dalla
partecipazione. Nessun resolver pubblico o controllo di accesso viene simulato.

`composition/invitationSharing.ts` deriva la base dall'URL amministrativo (o
dall'override in `config/invitation-sharing.config.ts`) e i nomi da `weddingConfig`.
Il testo introduttivo personalizzabile è condiviso in memoria tra le viste.
Nomi e link sono sempre aggiunti dal builder. WhatsApp usa il link di apertura
con il solo parametro `text`, senza destinatario o numero di telefono: scelta
del contatto e invio rimangono agli sposi. Non sono memorizzati stati di invio,
ricezione o apertura.

`InvitationLinkActions` e `InvitationMessageEditor` sono riusati in elenco e
nell'esito della creazione. Il medesimo dialogo passa al riepilogo dei collegamenti
appena creati, paginati per 20 e associati ai destinatari. Non cambia route;
Fine chiude l'anteprima senza obbligare a cercare gli inviti. Copia/WhatsApp sono
immediati; rigenerazione e revoca usano il menu esistente e un dialogo di conferma.
La copia usa Clipboard API; in caso di assenza o rifiuto mostra un campo
selezionabile. Una copia in attesa rileva riferimenti sostituiti o resi inattivi.
Feedback temporanei e messaggi contestuali restano distinti dalle notifiche.

La UI dichiara che i link sono dimostrativi, si azzerano al refresh e aprono
soltanto la partecipazione generica. Revoca e rigenerazione non bloccano accessi
reali. Tutti i nuovi moduli entrano solo dall'ingresso amministrativo: configurazione,
dati dimostrativi e controlli gestionali restano esclusi dalla build pubblica.
Non sono aggiunti backend, persistenza, autenticazione, dipendenze o RSVP pubblico.
Il modulo individuale della successiva fase 1.6 è descritto nella sezione RSVP;
non modifica la natura dimostrativa dei collegamenti amministrativi della 1.5.4.

La verifica della 1.5.4 comprende undici test mirati di dominio/Application e
venti scenari browser nella suite Inviti (21 voci TAP con il contenitore),
inclusi copia negata, copia in attesa durante una rigenerazione, condivisione
immediata da Gruppi e lotto di 25 collegamenti. WhatsApp e appunti sono
intercettati/simulati in test: nessun messaggio viene inviato. Non è un collaudo
dell'app nativa WhatsApp o dei dispositivi fisici.

### Riutilizzo per altre coppie

La logica degli invitati non contiene nomi, date, fotografie o palette del
matrimonio corrente. L'identità amministrativa è fornita dall'esterno; contenuti
pubblici e metadati continuano a usare `wedding.config.ts`. Font, token CSS e
asset sono ancora selezionati staticamente per questa istanza. Etichette italiane,
formattazione e dati dimostrativi restano scelte dichiarate dell'attuale frontend.

Per istanze indipendenti destinate ad altre coppie si potranno definire preset
di contenuti, token, font e asset, mantenendo la logica gestionale riutilizzabile.
È un'evoluzione futura, insieme a eventuale localizzazione e configurazione del
deploy. Non sono introdotti profili multipli, temi dinamici, editor, pagamenti
o multi-tenancy. La pubblicazione del gestionale con dati reali richiederà inoltre
il backend e controlli di accesso; l'isolamento della build attuale rimane invariato.

## Aree applicative e pannello dimostrativo

La partecipazione usa `index.html` e `src/main.tsx` sul percorso `/`.
Il pannello usa l’ingresso separato `admin/index.html`, servito da Vite
in sviluppo attraverso `/admin/`. Il plugin di sviluppo reindirizza `/admin`
alla directory `/admin/`. Il pulsante RSVP della partecipazione conserva il suo
comportamento introduttivo.

Il pannello importa Manrope, Cormorant Garamond e i fogli `admin.css`, `guests.css` e `groups.css`
da `src/admin/styles/`.
I selettori amministrativi e i relativi token hanno prefisso `admin-`.
La partecipazione mantiene i propri fogli di stile e il proprio ingresso.
L’identità del matrimonio è letta dalla configurazione esistente.

I token amministrativi riprendono avorio, panna, champagne, ocra e inchiostro
della partecipazione, rimanendo circoscritti a `.admin-app`. Cormorant è usato
per titoli e identità degli sposi, Manrope per dati e controlli. Il monogramma
riutilizza il componente `Monogram` con stili amministrativi dedicati.
Gli indicatori condividono un prospetto con divisori, mentre le attività
recenti sono presentate lungo una linea sottile.

| Responsabilità amministrativa | Percorso |
| --- | --- |
| Ingresso riservato allo sviluppo | `src/admin/main.tsx` |
| Montaggio React e import degli stili | `src/admin/mountAdmin.tsx` |
| Composizione e selezione della pagina | `src/admin/AdminApp.tsx` |
| Percorsi e sottoscrizione a hashchange | `src/admin/routing.ts` |
| Layout e navigazione | `src/admin/components/` |
| Dashboard, Invitati, Gruppi e pagine segnaposto | `src/admin/pages/` |
| Nominativi dimostrativi | `src/admin/data/demoGuests.ts` |
| Attività illustrative | `src/admin/data/demoDashboard.ts` |
| Modello, validazione, operazioni e statistiche degli invitati | `src/domain/guests/` |
| Stato, reducer puro e contratti degli invitati | `src/application/guests/` |
| Dipendenze concrete e identità amministrativa | `src/composition/admin.ts` |
| Componenti condivisi tra le due aree | `src/shared/ui/` |
| Requisiti e decisioni aperte | `docs/RSVP_REQUIREMENTS.md` |

La navigazione usa gli hash nativi e `useSyncExternalStore`, con link come
`/admin/#/invitati` e `/admin/#/inviti`. Accesso diretto, refresh e cronologia
restano sul documento amministrativo. Le pagine amministrative condividono questo
documento, quindi non servono dipendenze di routing o fallback per le sottopagine.
I percorsi sconosciuti mostrano una pagina di indisponibilità con ritorno alla
Dashboard. La navigazione espone `aria-current`, un collegamento per saltare al
contenuto e sposta il focus sul contenuto al cambio di pagina.

Sotto i 900 px la sidebar è nascosta e `AdminBottomNavigation` mostra una barra
fissa flottante con Home, Invitati, Gruppi, Inviti e Altro. La selezione deriva
dalla route. `AdminMore`, sul percorso `/admin/#/altro`, raccoglie Impostazioni
e il collegamento alla partecipazione. Altro rimane selezionato anche nelle
Impostazioni. Le risposte sono integrate in Invitati dalla fase 1.8.1.

Su mobile l’header conserva il monogramma e l’identità degli sposi, con una
campanella per le notifiche. La stessa campanella è usata su desktop ed è
l’unico accesso visibile alle notifiche. La route `#/notifiche` resta disponibile.
Un elemento nascosto e i relativi stili predisponono un futuro indicatore,
senza simulare notifiche non lette. Le icone SVG di `AdminIcon` sono locali e decorative,
accompagnate da etichette o da un nome accessibile. L’HTML amministrativo usa
`viewport-fit=cover`. Gli inset di sicurezza e lo spazio riservato sotto i
contenuti sono gestiti con CSS. Il contenitore amministrativo adatta i controlli
anche allo spazio disponibile in rem quando si ingrandisce il testo.

### Invitati e statistiche condivise

La fase 1.8.1 aggiunge i dettagli e la gestione delle risposte descritti sotto;
`Guest.status` continua a essere l'unica fonte della partecipazione.

`AdminApp` mantiene l’istanza di `useOrganization` durante i cambi di route.
Il reducer puro, collegato a React dall'hook, applica operazioni alla lista corrente e conserva
l’esito dell’ultima operazione per i messaggi del modulo. Dashboard e
`AdminGuests` ricevono questa stessa fonte di dati. Il refresh completo
ricrea la lista dimostrativa, senza storage, cookie o richieste dati.

Il modello `Guest` contiene ID, nome, cognome, gruppo diretto facoltativo e stato
`pending`, `attending` o `declined`. Gli ID dei nuovi record sono generati
con 128 bit casuali da `crypto.getRandomValues()` prima del dispatch, compatibile
anche con l’anteprima HTTP in rete locale. Il reducer rimane puro anche
con React StrictMode. L’aggiunta imposta lo stato in attesa, mentre la
modifica conserva ID e stato. Le funzioni di dominio verificano anche
le conferme esplicite per omonimi ed eliminazione.

`guests.ts` normalizza Unicode NFC e spazi, accetta lettere Unicode,
apostrofi e trattini e limita ciascun campo a 80 unità UTF-16, coerentemente
con `maxLength` degli input. Per i possibili duplicati confronta i nominativi
senza distinzione tra maiuscole e minuscole, uniformando apostrofi e trattini
tipografici. Gli accenti restano significativi nel controllo degli omonimi.
La ricerca è invece insensibile agli accenti e combina i termini con il filtro
di partecipazione. L’ordinamento usa il collator italiano per cognome e nome,
con l’ID come criterio stabile in caso di parità.

La pagina Invitati usa 20 righe per pagina, una tabella desktop e una disposizione
verticale su mobile. `GuestList`, `GuestFormDialog` e `GuestDeleteDialog`
separano consultazione, inserimento/modifica e conferma della rimozione.
`AdminDialog` usa il dialog modale nativo, gestisce Escape, focus iniziale
e ripristino del focus. Su smartphone diventa un pannello inferiore scrollabile,
con altezza dinamica e safe area. Gli input da 16 px e il viewport amministrativo
con `interactive-widget=resizes-content` favoriscono l’uso della tastiera virtuale
nei browser compatibili.

La lista iniziale contiene 120 combinazioni di nomi inventati con cognomi
esplicitamente dimostrativi, come «Esempio Alfa». La distribuzione iniziale
è 72 presenti, 12 assenti e 36 in attesa. `getGuestStatistics` calcola i
contatori RSVP e la percentuale dalla lista, gestendo anche lo zero.
Il conteggio alimentare riusa `hasDietaryNeeds`, come il filtro in Invitati.
Le attività recenti rimangono esempi statici dichiarati, separati dalle operazioni
temporanee della lista. I requisiti e le decisioni aperte in
`docs/RSVP_REQUIREMENTS.md` restano il riferimento per le fasi successive.

### Risposte amministrative integrate — fase 1.8.1

Il record canonico di ogni invitato conserva `status` e i metadati facoltativi
`response: RsvpDetails | null`. Il tipo dei dettagli è in `domain/rsvp/details.ts`:
età `number | null`, testo alimentare, `recordedAt` ISO e `source` (`invitation`
o `administrative`). Non contiene un secondo stato di partecipazione. L'identità
è l'ID stabile del proprietario del record; non si introducono liste parallele
di risposte o riferimenti duplicati in inviti/gruppi/Dashboard. I record storici
senza dettagli restano consultabili con informazioni mancanti dichiarate.
Questa rappresentazione in memoria non impone lo schema del futuro database.

`domain/rsvp/administrative.ts` espone mutazioni pure per registrare/correggere e
ripristinare. Riusa la validazione pubblica per scelta, età intera non negativa e
limite del testo alimentare; soltanto la registrazione amministrativa permette
età vuota, memorizzata come `null`, mai come zero. L'assenza elimina informazioni
alimentari/età correnti. Il reset richiede `confirmed: true`, imposta `pending`
e rimuove i metadati, conservando identità, nome e appartenenza. Una correzione
riporta data e provenienza dell'ultima registrazione amministrativa: non è un
audit storico e non ricostruisce informazioni non disponibili. La scadenza
pubblica non impedisce agli sposi di gestire le risposte; il modulo pubblico
conserva i propri vincoli ed esclude la modifica autonoma.

Nella 1.8.1 i comandi separati erano `save-response` e `reset-response`, con esito
`responseOutcome`. La 1.8.1.2 li rimuove a favore di `edit-guest`. La modifica
della sola risposta aggiorna l'unica collezione di invitati e conserva gruppi, ordine, destinatari,
link o il precedente undo organizzativo. L'undo continua ad applicarsi ai dati
correnti e non ripristina una risposta precedente. I normali spostamenti, rename,
trasferimenti, revoca e rigenerazione preservano i dettagli. `useOrganization` genera il timestamp prima
del dispatch tramite `createResponseTimestamp`, fornito da Composition, mantenendo
il reducer deterministico. La gestione rimane sincrona e solo in memoria.

La 1.8.1 introduceva un dialogo separato della risposta; la 1.8.1.1 lo sostituisce
con il modulo Modifica unificato descritto sotto. CSS, pulsanti e tipografia
amministrativi sono riusati, con textarea a 16 px.

Dashboard, filtri e box Gruppi leggono sempre `Guest.status`. Inviti deriva il
riepilogo attraverso `invitationResponseProgress` usando gli ID dei destinatari
e la stessa mappa degli invitati, senza contatori memorizzati. Il dialogo
destinatari mostra lo stato sintetico ma non è una seconda gestione RSVP.
La voce/pagina segnaposto Risposte RSVP è rimossa dalla navigazione; il vecchio
hash `#/risposte` è un alias di Invitati. Altro raccoglie ora Impostazioni e
il collegamento alla partecipazione; Notifiche rimane un segnaposto.

Le fixture amministrative conservano i 120 nominativi e le distribuzioni originali,
aggiungendo dettagli fittizi completi/parziali, età sconosciuta e zero. Non sono
sincronizzate con il gateway pubblico. Il suo contratto continua a proiettare
solo ID, nome/cognome e stato sintetico: i dettagli amministrativi non entrano
nell'esperienza pubblica o negli asset di produzione. Non si aggiungono dipendenze.
I test verificano mutazioni, contatori, filtri, associazioni e conservazione dei
dettagli; `test:admin-rsvp-ui` usa Playwright/browser già installati senza artefatti.

La 1.7.2 relativa agli accompagnatori è intenzionalmente sospesa in attesa di
chiarimenti con gli sposi. Non sono implementati accompagnatori, notifiche,
autenticazione, database, backend o fase 1.8.2.

### Modifica unificata e filtro alimentare — fase 1.8.1.1

`GuestFormDialog` rimane il solo modulo di aggiunta/modifica anagrafica e, per
gli invitati esistenti, include la sezione Partecipazione con i tre stati, età
e note quando presenti. Conserva la conferma degli omonimi e usa la stessa bozza
per il salvataggio complessivo. Il precedente `GuestResponseDialog` è rimosso:
lo stato in tabella non è interattivo e non esiste un secondo flusso di modifica.
Data e provenienza salvate restano consultabili nel modulo. Solo bozza, errori
visibili e conferme sono stato locale della UI.

`application/guests/edit.ts` coordina `updateGuest`, `recordAdministrativeResponse`
e `resetAdministrativeResponse`, senza duplicare le validazioni. Calcola tutte
le modifiche in collezioni transitorie e pubblica il risultato solo se l'intera
operazione riesce. `edit-guest` effettua un unico dispatch e aggiorna la sola
collezione canonica, con un esito dedicato senza ulteriori raccolte di invitati.
Errori in una sezione, omonimi o consenso mancante non applicano l'altra metà
del salvataggio. La verifica viene ripetuta sullo stato corrente del reducer.

La regola pura `responseRemovalMessage` individua ritorno in attesa e rimozione
di età nota o note alimentari registrate, anche passando ad Assente o svuotando i campi di un presente.
La UI usa lo stesso messaggio e richiede una checkbox; un cambio della bozza
azzera il consenso. Il reducer rifiuta l'operazione non confermata anche se
invocata fuori dalla UI. Le mutazioni RSVP precedenti restano riutilizzabili,
senza aggiungere nuovi moduli di compilazione.

Se la risposta normalizzata non cambia, data/provenienza e dettagli originali
restano intatti: una correzione del nome non registra una risposta amministrativa.
Zero ed età sconosciuta restano distinti. I salvataggi esclusivamente RSVP
preservano l'undo organizzativo; una modifica anagrafica lo invalida come il CRUD
precedente. Identità, gruppi, ordine e destinatari non vengono modificati.

`hasDietaryNeeds` è il criterio comune per badge e filtro: presente con testo
alimentare non vuoto dopo trim. `GuestQuery.dietaryOnly` è opzionale e viene
applicato da `selectGuests` con ricerca/stato prima di ordinamento e paginazione;
gli altri consumatori mantengono il comportamento precedente. La tabella desktop
ha la colonna Esigenze alimentari; su mobile il contenuto entra nella riga e le
celle vuote sono nascoste. Il badge iniziale è sostituito dal testo effettivo:
`DietaryPreview` misura le righe effettive nella larghezza disponibile tramite
un elemento di misura non visibile, `ResizeObserver` e il caricamento dei font.
I testi brevi non hanno controlli. Solo se superano due righe compare una piccola
freccia con area di tocco di 44 px, nome accessibile e `aria-expanded`/`aria-controls`;
il pulsante permette espansione e riduzione inline con touch o tastiera, senza
aprire Modifica. La misura usa l'intera colonna per evitare che la freccia stessa
produca falsi troncamenti. Ridimensionando la colonna, il controllo scompare se
il testo torna a rientrare in due righe. Il testo completo
conserva i ritorni a capo. Le persone senza indicazioni mantengono il trattino
desktop. La checkbox del filtro riporta alla prima pagina; criteri e stato
applicativo restano invariati.

Typecheck, lint, test mirati e suite browser Invitati verificano atomicità,
conferme, conservazione dei metadati, filtri e paginazione su desktop/mobile.
La build pubblica mantiene gli asset precedenti e l'esclusione amministrativa.
Non sono aggiunte dipendenze, persistenza o modifiche alla partecipazione pubblica.
La 1.8.2 non è iniziata; gli accompagnatori restano sospesi.

L'ulteriore rifinitura dell'ordinamento rimane esclusivamente amministrativa:
`admin/guests/sorting.ts` riusa `filterGuests` per i filtri esistenti e applica
l'ordine della vista una sola volta prima della paginazione. `selectGuests`
aggiunge l'ordine alfabetico per le altre viste. `AdminGuests` conserva un solo stato `{ key, direction }`
condiviso tra intestazioni desktop e controllo compatto mobile. Un secondo clic
sulla stessa intestazione inverte la direzione; una nuova colonna parte crescente.
Ogni cambio di ordine riporta alla prima pagina, conservando ricerca e filtri.

Nome e cognome restano campi distinti del modello ma sono riuniti nella colonna
Invitato, con nominativo completo e gruppo sottostante su desktop e mobile.
Invitato ordina per cognome con nome secondario e inverte la direzione al secondo
clic. I pulsanti nativi delle tre
intestazioni supportano Enter/Spazio, frecce neutre/attive e `aria-sort` sulla sola
colonna attiva. Nel layout mobile i pulsanti nascosti non sono raggiungibili da
tastiera e rimangono le etichette statiche delle colonne. Il pannello Ordina offre
tutti gli otto ordinamenti, incluso quello indipendente per nome, e mantiene lo
stato anche cambiando larghezza. La colonna unificata riflette anche un ordine
per nome selezionato da mobile; il suo clic passa al criterio cognome.

Predefinito: cognome crescente, nome crescente e ID come spareggio deterministico.
Nome/cognome usano il collator italiano; la direzione riguarda il criterio primario,
con cognome, nome e ID crescenti nelle parità. Per partecipazione, crescente indica
Presenti → Assenti → In attesa; decrescente inverte i gruppi. Per esigenze alimentari
crescente mette prima i presenti con note effettive, decrescente quelli senza.
Nessun ordine viene memorizzato negli invitati o nei gruppi organizzativi.

### Conferme RSVP e composizione degli inviti — fase 1.8.1.2

Per le risposte amministrative `GuestsController.editGuest` e l'azione `edit-guest`
passano sempre da `applyGuestEdit`, anche per il ritorno in attesa. Il reducer
ignora eventuali comandi ritirati ricevuti a runtime.

`changeInvitationSelection` materializza la selezione corrente e conserva
`excludedGuestIds` nelle modifiche successive. Deselezionare un gruppo rimuove
i suoi membri dalla selezione senza creare esclusioni personali. Solo la selezione
diretta di un invitato rimuove la sua esclusione, anche dopo un'esclusione in blocco.

`InvitationCreateDialog` conserva un oggetto `InvitationReview` all'ingresso nel
riepilogo. Contiene gli ID dei destinatari, le coppie persona/invito di origine
e gli ID delle sorgenti che si svuoterebbero trasferendo tutti gli associati
selezionati. Le esclusioni intenzionali nel riepilogo aggiornano questi dati e
azzerano il consenso. Un aggiornamento esterno non sostituisce il riepilogo
già esaminato. Il reducer rivalida questi insiemi sullo stato corrente prima di
creare il lotto e usa l'ordine degli ID verificati per abbinare i nuovi inviti
individuali. Le intenzioni di trasferimento e la loro conferma restano controlli
separati di `createInvitations`. Una discrepanza lascia invariati inviti e collegamenti.

### Annullamento, esiti di copia e titoli — fase 1.8.1.3

`AssignGuestsDialog` abilita la conferma solo per spostamenti effettivi. Quando
`assignGuests` restituisce la collezione originale, `reduceOrganization` conserva
lo stato, inclusi ordine, ultimo spostamento ed esito precedente.

`useInvitationSharing` associa ogni tentativo a un ID progressivo e all'invito.
Solo il tentativo più recente può mostrare un messaggio o attivare la copia
manuale. L'hook elimina il messaggio dopo cinque secondi. Cambiare sezione o
entrare e uscire dal dialogo invalida anche le copie pendenti, mantenendo il
testo WhatsApp. Il riepilogo mostra solo gli esiti dei propri inviti.

La generazione multipla individuale registra `titleSource: "guest-name"`.
Al salvataggio del nominativo, `updateGuestInvitationTitle` usa l'ID personale
per aggiornare il solo titolo generato dell'invito individuale attivo. Gli inviti
inattivi conservano l'ultimo titolo. I titoli senza marcatore restano fissi,
anche se coincidono con il nominativo precedente.

### Consolidamento del frontend prima del backend

Il reducer conserva l'undo anche per rinomine di gruppo senza effetti. Se la
factory produce un ID invitato vuoto o già usato, l'esito `id-conflict` lascia
intatti lista e bozza e consente di riprovare. I filtri dei membri dei gruppi
rispettano l'ordine manuale. Inviti e Invitati condividono la normalizzazione
della ricerca anche per apostrofi, trattini e accenti.

La preview ricava le associazioni dalla selezione e dagli inviti attivi senza
creare un ID candidato. Gli eventuali conflitti sono esposti nella preview,
senza un secondo calcolo sull'intero controller. La bozza ricorda la scelta
di trasferimento solo per la stessa coppia persona/invito di origine. Ogni
variazione della selezione annulla il consenso. `recipientLabels` aggiunge
gruppo e progressivo agli omonimi nel gestionale. Sono indicazioni derivate
dalla lista completa, escluse dai titoli salvati e dai collegamenti.
La conferma finale resta
vincolata al riepilogo verificato. Il cambio di sezione chiude la bozza aperta
e riporta il focus al contenuto. Gli elenchi paginati riportano l'utente
all'inizio dei nuovi risultati anche all'interno dei dialoghi.

### Rifinitura dell'interfaccia amministrativa dopo la fase 1.9

Le scelte di consultazione delle liste e le posizioni di scorrimento di
Invitati e Inviti appartengono ad `AdminApp`. Restano in memoria sul documento
corrente e non entrano negli URL. Le pagine mantengono locali dialoghi e bozze.
Il ripristino dello scorrimento al cambio di hash avviene prima del disegno
della nuova vista. Una scorciatoia dalla Dashboard apre la prima pagina di
Invitati con il filtro richiesto e senza testo di ricerca.

Le due navigazioni condividono titoli e icone di `adminSections`. I token,
gli stili del pannello e le regole per i testi ingranditi restano in
`src/admin/styles/`. I dialoghi nativi ripristinano il focus alla chiusura.
Il modulo anagrafico mantiene i comandi visibili quando lo spazio lo consente.
Il riepilogo di creazione mostra il campo di ricerca oltre cinque persone o
con ricerca in corso. Nel dettaglio di un invito rimane sempre disponibile
se esistono destinatari. Il salto alle associazioni non modifica la selezione.

Nel dialogo Sposta, l'ancora iniziale è il successore nella lista corrente.
Durante il drag la barra di uscita lascia libera la prima posizione ordinabile.
Al termine dell'attesa per entrare in un gruppo, il controllo sotto il puntatore
viene ricontrollato per lo stesso gruppo anche se si è spostato con l'animazione.
I messaggi di esito temporanei scadono dopo cinque secondi. L'azione di undo
rimane disponibile per tutto il tempo in cui è applicabile.

### Build e hosting

Gli input predefiniti di Vite comprendono soltanto `index.html`. La cartella
`admin/` è sorgente e non fa parte di `public/`. La build predefinita esclude
HTML, componenti, CSS e dati dimostrativi amministrativi. L’ingresso amministrativo
ha inoltre un controllo `import.meta.env.DEV`.

Il plugin `development-only-admin` risponde con 404 a `/admin` e `/admin/*`
durante `vite preview`, prima del fallback SPA. Su hosting statico si pubblica
soltanto `dist/`. Se l’hosting ha un fallback globale verso `index.html`, occorre
escludere `/admin` e `/admin/*` con una risposta 404 per mantenere la stessa
semantica. Senza tale esclusione può comparire la partecipazione, mentre il
pannello rimane comunque assente dagli asset pubblicati.

La `base: "./"` e i percorsi relativi delle risorse della partecipazione restano
invariati. Il documento amministrativo di sviluppo usa un ingresso assoluto
gestito da Vite. I futuri URL personalizzati degli inviti richiederanno una
valutazione dedicata di routing, fallback dell’hosting e risoluzione degli asset
sotto percorsi annidati.

L’isolamento della build serve a limitare questa anteprima allo sviluppo.
Il routing frontend non è un controllo di autorizzazione. Prima di gestire dati
reali saranno necessarie autenticazione e autorizzazioni lato server. Il pannello
attuale non legge o scrive storage del browser, cookie o servizi esterni.

| Responsabilità | Percorso |
| --- | --- |
| Avvio del frontend | `index.html` e `src/main.tsx` |
| Testi, date, luoghi, coordinate bancarie e metadati | `src/config/wedding.config.ts` |
| Tipi, validazione della configurazione e normalizzazione dell’IBAN | `src/domain/wedding/` |
| Composizione della pagina e sezioni | `src/presentation/views/` e `src/presentation/components/` |
| Token, tipografia e regole condivise | `src/styles/foundation.css` |
| Stili della busta, del cartoncino e delle sezioni | `src/styles/` |
| Texture e risorse statiche | `public/` |

`useInvitationOpening` misura la busta e il cartoncino e coordina i cinque
stati dell'apertura. Due marcatori leggono il tempo dell'animazione CSS
in corso. `Animation.finished` porta alla hero. Durante i 4,35 secondi
della sequenza il sigillo scivola sulla tasca e segue la busta quando
esce di scena. La patta ruota mentre la sua ombra si ritira sul piano della
tasca senza ruotare il filtro in prospettiva. Il cartoncino risale
tra il retro e la tasca della busta e si ingrandisce una volta liberati gli
angoli. L'appoggio precede la dissolvenza automatica sulla foto decodificata.
Il comando di salto,
il movimento ridotto e il recupero dopo un'interruzione portano direttamente
alla hero. La partecipazione prosegue con luoghi e orari, RSVP, regali e saluti.

Nella fase 1.9.2 il richiamo allo scorrimento punta al conto alla rovescia
quando configurato. La sfumatura tra fotografia e carta usa una timeline CSS
legata allo scorrimento della pagina. Con movimento ridotto o senza supporto
alla timeline rimane un passaggio statico. Il timer React aggiorna solo il
tempo rimanente. Le foto dei luoghi condividono la stessa larghezza massima
e le indicazioni restano consultabili anche in caso di errore delle immagini.
Il modulo porta in vista il nominativo quando le opzioni di risposta
risulterebbero fuori schermo. Contratti e regole RSVP restano invariati.

Vite usa la configurazione del matrimonio per inserire titolo e metadati
direttamente nell'HTML. I riferimenti agli asset nella build sono relativi
alla pagina, così l'invito può essere servito anche da una sottocartella.

## Sezione RSVP

### Base del modulo individuale — fase 1.6

La sezione esistente ospita il modulo RSVP (ora composto da `InvitationRsvp`
e `RsvpPersonForm` nella 1.7.1), senza modificare busta, hero,
fotografie o altre sezioni. Il CTA apre direttamente il form inline e porta
il focus sul nominativo non modificabile. Nessuna scelta di presenza iniziale;
età intera non negativa (0 incluso) obbligatoria per i presenti, testo alimentare
facoltativo fino a 1000 caratteri. Non è introdotto un limite massimo anagrafico
funzionale: sono accettati interi rappresentabili esattamente da JavaScript.
Assenza nasconde e cancella i due campi e il dominio li esclude dal payload.
Errori contestuali e riepilogo focalizzato, controlli da almeno 48 px, input da
16 px e token/font pubblici in `styles/rsvp.css` completano il modulo breve.

`domain/rsvp/rsvp.ts` riusa `AttendanceStatus` e contiene validazione pura e
scadenza inclusiva fino alle 23:59:59.999 UTC del giorno configurato. La data
proviene unicamente da `weddingConfig.rsvp.deadline`. Il controllo frontend
non è un'autorità temporale o un'autorizzazione di sicurezza.

`application/rsvp/contracts.ts` definisce `RsvpGateway`, `RsvpService`, contesto
individuale e risultati discriminati. Il contesto valido usa un `Pick<Guest>`
con ID, nome e cognome, senza copiare la lista amministrativa o risposte private.
Gli altri contesti non contengono nominativi. Il gateway asincrono risolve un
riferimento e invia una risposta associata al riferimento, con `AbortSignal`.
La ricevuta distingue `simulated` da `recorded`; soltanto la prima è implementata.
Nella 1.7.1 il contesto usa una lista di destinatari e l'invio include l'ID
della singola persona, come descritto sotto.
`service.ts` gestisce riferimento mancante, scadenza, rivalidazione del contesto
prima dell'invio e validazione del payload. `useRsvp` è l'adattatore React:
caricamento, abort/risultati obsoleti, errori con retry, invio disabilitato e
blocco dei doppi invii; un timer invalida il form alla scadenza anche se aperto.
La modifica di risposte precedenti non è esposta.

`composition/rsvp.ts` collega subito il servizio all'ingresso pubblico. La busta
e le altre sezioni non attendono il caricamento dell'adattatore. Il servizio
respinge le liste vuote o con ID mancanti o duplicati, verifica l'annullamento
anche dopo la risposta del gateway e condivide la scadenza UTC con il timer.
Il cambio di riferimento ricrea il modulo e la sua bozza. La composizione importa
dinamicamente `infrastructure/rsvp/demoRsvpGateway.ts` alla prima risoluzione solo sotto
`import.meta.env.DEV`. È il primo adattatore Infrastructure, esclusivamente demo:
non è un client HTTP o un repository reale. Non dipende dall'amministrazione.
In produzione il gateway restituisce indisponibilità e non registra risposte;
il ramo demo, i riferimenti di prova e l'identità fittizia sono eliminati dalla build.
Non viene simulato un backend né introdotta persistenza o sincronizzazione browser.

L'ingresso legge una sola query `invito` all'apertura del documento; parametri
duplicati sono invalidi. `rsvp-demo-individual` risolve Andrea Esempio RSVP;
`rsvp-demo-inactive`, `rsvp-demo-expired`, `rsvp-demo-answered` e
il precedente stato collettivo bloccato permettevano di provare l'indisponibilità.
Nella 1.7.1 `rsvp-demo-collective` è invece compilabile. Gli altri valori,
compresi i riferimenti amministrativi `demo-N`, sono invalidi. Il riferimento
scaduto simula uno stato e non sostituisce la data della configurazione.
Il solo flag di simulazione completata vive nell'istanza del gateway e si azzera
al refresh; non sono conservate informazioni alimentari o una risposta persistente.
Revoca e rigenerazione amministrative non hanno effetti su questo adattatore.

Risoluzione reale, autorizzazioni, persistenza, validazione server e gestione
della concorrenza spettano alla fase backend. Accompagnatori,
modifica risposte e notifiche restano fuori ambito. `npm run validate` include
test puri, integrazione del servizio/adattatore e controllo degli asset dopo
la build. `npm run test:rsvp-ui` usa browser installati separatamente, verifica
desktop/smartphone emulato e preview di produzione, senza artefatti visivi.

### Inviti collettivi, una persona alla volta — fase 1.7.1

`RsvpContext.ready.recipients` sostituisce il precedente singolo `guest` con una
lista di proiezioni `RsvpRecipient`: `Pick<Guest, id | firstName | lastName>` più
`responseStatus: pending | answered`. Non contiene età, dati alimentari o l'esito
presente/assente. Non è una seconda lista gestionale né un'estensione di `Guest`:
è il contratto pubblico del resolver, ristretto ai destinatari espliciti del link.
Gruppi organizzativi, inviti e risposte restano separati. La tipologia individuale
o collettiva deriva dal numero di destinatari, senza un nuovo campo memorizzato.

`RsvpService.submit` e `RsvpGateway.submit` ricevono il `guestId` stabile oltre al
riferimento. Il servizio risolve nuovamente il contesto e riusa la funzione pura
`rsvpRecipientState` prima della validazione esistente: persona estranea o già
risposta non viene inviata al gateway. Il gateway ricontrolla i medesimi vincoli
e, dopo l'attesa, il blocco contro la sovrascrittura. L'acknowledgement distingue
simulazione/registrazione; il servizio lo correla al `guestId` nella ricevuta.
Il demo conserva un `Set` degli ID già risposti separato dai destinatari, senza
trattenere risposte private. La verifica del Set e l'aggiornamento sono sincroni
dopo l'ultimo confine asincrono: due invii concorrenti per la stessa persona non
producono due simulazioni. Non è una transazione server né una garanzia reale.

`useRsvp` è l'unico adattatore React per entrambi i casi: selezione ammessa solo
per persone in attesa, blocco di selezione e submit durante un invio, errori/retry,
proiezione dello stato aggiornato per ID dopo la ricevuta e invalidazione a scadenza.
Una risposta divenuta già presente tra selezione e invio aggiorna la riga senza
bloccare le altre persone. Non si applica uno stato “risposto” all'intero invito.

`InvitationRsvp` coordina CTA, lista e ricevuta. I destinatari in attesa sono
pulsanti ampi, quelli già risposti mostrano solo nome e stato. La lista rimane
nella sezione e permette direttamente una nuova selezione dopo ogni simulazione;
gli inviti completi mostrano solo il riepilogo. `RsvpPersonForm` è l'unico form,
estratto dalla 1.6 con gli stessi campi, validazione e stile: viene montato con
chiave `guestId` per azzerare bozza, errori e campi privati passando a un'altra
persona. Il focus va al nominativo e poi alla conferma; la selezione collettiva
mantiene anche istruzioni e stato accessibili. Nessuna tabella amministrativa.

`rsvp-demo-collective` contiene Giulia e Luca in attesa e Sara già risposta.
`rsvp-demo-completed` è completo all'apertura. La fixture individuale rimane
indipendente e conserva il proprio flusso. Tutte le fixture rimangono nel ramo DEV,
senza storage, liste amministrative, nuovi servizi o collegamenti reali.
Il refresh ripristina i dati iniziali. Le verifiche coprono parziali, completamento,
IDs estranei/omonimi, no overwrite, concorrenza, riservatezza delle proiezioni,
scadenza e regressioni individuali, oltre all'esclusione degli asset demo dalla build.
La 1.7.2 non è implementata.

### Base introduttiva precedente alla fase 1.6

`RsvpSection.tsx` riceve il contenuto tipizzato `RsvpContent` dalla view
`WeddingInvitationView`, tra `LocationSection` e `GiftsSection`. La navigazione
interna include l’ancora `#rsvp`.

`wedding.config.ts` centralizza etichetta, titolo, introduzione, prefisso della
scadenza, data ISO `rsvp.deadline` e testo del pulsante. I messaggi di disponibilità
sono associati agli esiti del servizio in `InvitationRsvp`.
La scadenza provvisoria è il 31 luglio 2027. La configurazione verifica la data
con `formatWeddingDate` e il componente la mostra in italiano con fuso UTC,
così il giorno rimane lo stesso anche per chi consulta l’invito all’estero.

In questa fase il pulsante «Rispondi all’invito» usa `disabled` nativo e
`aria-describedby` per collegare la nota visibile sulla futura disponibilità
del modulo. La sezione è introduttiva e non raccoglie o invia dati. Gli stili
risiedono in `sections.css` e riutilizzano i token editoriali e cromatici
esistenti.

## Effetti sonori

Con `ENABLE_ENVELOPE_SFX` attivo, le clip locali si precaricano in silenzio.
Web Audio si attiva nel gesto di apertura. I tre attacchi seguono il distacco
del sigillo, l'inizio della rotazione della patta e l'inizio della salita del
cartoncino, leggendo i keyframe e il ritardo delle animazioni CSS. Lo skip e
le interruzioni scollegano l'uscita audio. Con il movimento ridotto si passa
direttamente alla hero in silenzio.

Le tre clip sono ritagli di registrazioni su Freesound, convertiti in WAV
mono a 22,05 kHz con livelli attenuati e brevi dissolvenze ai bordi.

| Clip | Registrazione originale e ritaglio |
| --- | --- |
| `seal-release.wav` | [Wax seal](https://freesound.org/people/Cerise_Virtuelle/sounds/759526/) di Cerise_Virtuelle, 0,981–1,159 s. Foley con un timbro premuto su pasta adesiva e carta. |
| `envelope-flap.wav` | [Paper drawn with rustle](https://freesound.org/people/Mafon2/sounds/360646/) di Mafon2, 1,090–2,030 s. Carta di una busta in movimento. |
| `card-extraction.wav` | [Handling a letter](https://freesound.org/people/MarcelWagner/sounds/632116/) di MarcelWagner, 9,340–10,510 s. Fruscio da una registrazione di una busta e una lettera. |

Le sorgenti sono pubblicate con [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), che permette modifica e redistribuzione senza obbligo di attribuzione.

## Identità visiva

`foundation.css` definisce `--accent` per l'ocra, `--paper` per l'avorio,
`--champagne` per i dettagli caldi e `--ink` per il testo. I token
`--accent-ink` e `--ink-muted` forniscono varianti leggibili sulle superfici
chiare. `--gutter`, `--section-space` e `--text-title` adattano le proporzioni
alla larghezza dello schermo. `--duration-feedback` e `--ease-out` regolano
il feedback dei comandi. `--opening-duration` definisce la durata della
sequenza del cartoncino. Le facce della patta usano livelli separati e
ombre statiche, mentre il movimento usa trasformazioni e opacità.

Cormorant Garamond è il carattere dei nomi, dei titoli e dei monogrammi.
EB Garamond è destinato alla lettura, Manrope ai comandi e alle etichette.
La busta usa una grana di carta cotone ripresa da ritagli diversi della
stessa texture. Il cartoncino usa la trama avorio. Il sigillo usa una
texture trasparente con le iniziali sovrapposte dal componente React.

### Risorse dei materiali

[Carta cotone](public/textures/cotton-paper.webp) e
[ceralacca champagne](public/textures/champagne-wax-seal.webp) sono state
generate con ImageGen a partire dai due riferimenti e ottimizzate in WebP.

La Fase 3.1 aggiunge [cotone con luce radente](public/textures/envelope-cotton.webp)
e [ceralacca satinata](public/textures/champagne-wax-seal-satin.webp).
ImageGen ha elaborato gli asset esistenti usando un fotogramma del video come
riferimento per materiali e illuminazione. L'ombra di contatto segue la forma
del bordo, mentre le pieghe hanno ombre e riflessi locali.

<details>
<summary>Prompt ImageGen</summary>

**Carta.** Use case: product-mockup. Material asset for a wedding invitation website. Both supplied images are references solely for the realistic densely felted cotton-paper grain. Create a square seamless edge-to-edge flat-lay macro photograph of a sheet of pale warm neutral ivory handmade cotton rag paper, with visible fine short irregular fibers and gently pressed, uneven tooth. The sheet fills the entire image. Subtle neutral even lighting so the asset can be colored and lit in CSS. Matte, tactile, delicate and premium, no stains, wrinkles, blotches, large flecks, gradients, vignette, lettering, edges, cuts, folds, borders, shadows, seal, or any other object. Low contrast uniform sample, suitable as a repeating background texture.

**Sigillo.** Use case: product-mockup. Create a photorealistic isolated alpha cutout for a live wedding website. Both supplied screenshots are references for the hand-poured ivory wax seal material only. Photograph directly overhead one blank champagne-ivory circular hand-poured wax seal with a very subtly irregular thick outer lip and a smooth slightly recessed inner stamp face, like the ivory seal in the reference. The material is real warm creamy sealing wax with translucent edges and subtle pearlescent highlights, not metal. Soft directional light from the upper left, realistic self-shadow and warm reflected light. The single wax disk fills 88% of the square. Transparent background everywhere outside the disk, no cast shadow outside the object. Blank clean center for an HTML monogram overlay. No letters, no emblem, no gold, no extra objects, no border outside the wax.

**Carta, Fase 3.1.** Use case: precise-object-edit. First image is the edit target, the existing cotton paper material swatch. Second image is the style reference solely for the grain and fine surface relief in the photographed paper; disregard its color and all objects or graphics. Refine the swatch into an edge-to-edge square macro material photograph of matte, tightly felted, handmade cotton rag envelope paper, neutral pearl/ivory with subtle multiscale fibers and small uneven pressed depressions, visibly tactile in soft raking window light from the upper left. Fine irregular overlapping fibers with random orientations and soft self-shadows, tiny localized variation rather than a flat noise pattern. Keep the overall lightness uniform so the material can be tinted ochre in CSS; moderately defined microcontrast but no large gradients, banding, repeating pattern, cracks, folds, flecks, cut edges, text, seals or objects. The whole frame is one sheet, perpendicular camera, editorial macro photography.

**Sigillo, Fase 3.1.** Use case: precise-object-edit. First image is the edit target: isolated blank ivory-champagne hand-poured sealing wax stamp. Second image is a material and lighting reference for the wax only; ignore its monogram, green paper, and graphics. Keep one near-circular blank wax seal, seen from directly overhead, centered, diameter about 92% of square frame. Maintain transparent alpha outside the entire seal. Refine the wax from a glossy and fairly regular disk into premium authentic pale champagne wax with subtly uneven hand-poured perimeter, a slightly irregular rolled rim and compressed shallow blank central face. Make the surface finely satin, with a broad soft upper-left window highlight that breaks subtly along the rim, believable warmer shadows below-right and tiny natural casting imperfections. Delicate translucent wax at the edge, quiet warm neutral color. No dark outer cast shadow; it will be added in the website. Absolutely no monogram, no lettering, no decoration, no background or extraneous pixels outside the wax. Keep the blank face large enough for live letterforms.

</details>
