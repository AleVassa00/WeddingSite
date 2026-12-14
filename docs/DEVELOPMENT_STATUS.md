# Continuità dello sviluppo — WeddingSite

Aggiornato il 14 dicembre 2026. **La fase 1.4.3 è conclusa a livello
implementativo**, come confermato dal committente. Restano i collaudi reali
indicati sotto. **Prossima fase: 1.5 — Gestione degli inviti personalizzati.**

## Riferimenti e punto di ripresa

- [README](../README.md): avvio, configurazione, build e accesso al pannello.
- [ARCHITECTURE](../ARCHITECTURE.md): responsabilità, contratti, interazioni e hosting.
- [RSVP_REQUIREMENTS](RSVP_REQUIREMENTS.md): requisiti funzionali approvati e
  elenco delle decisioni aperte. È il riferimento funzionale; questo documento
  non ne ridefinisce le regole.

Workspace: `C:\Users\aless\Documents\Sito`. Branch corrente:
`codex/phase-2-rsvp-frontend`. Le modifiche implementative della 1.4.3 sono
presenti localmente e non committate: preservarle, senza sostituire i file con
versioni remote. Non assumere che il branch remoto contenga lo stesso stato.

## Fasi completate e stato attuale

| Ambito | Esito implementativo |
| --- | --- |
| Partecipazione pubblica e precedenti revisioni estetiche | Busta, suoni, cartoncino e dissolvenza automatica sulla foto orizzontale, countdown, location, regali e saluti; design approvato da preservare |
| 1.1–1.1.2 | Sezione RSVP introduttiva e rifiniture estetiche della partecipazione; pulsante RSVP ancora disabilitato |
| 1.2–1.2.2 | Struttura, identità visiva e navigazione mobile amministrative |
| 1.3–1.3.1 | Gestione frontend degli invitati e consolidamento dell'architettura |
| 1.4–1.4.2 | Gruppi/sottogruppi gerarchici, box esplorabili, Drag & Drop e alternative da menu/tastiera |
| 1.4.3, incluse rifiniture finali | Ordine manuale, consolidamento interazioni, navigazione focalizzata compatta, snackbar con undo e autoscroll corretto |

L'amministrazione è una **demo solo in sviluppo**, esclusa dalla build pubblica.
Invitati e gruppi condividono lo stato in memoria; il refresh ripristina le
fixture. Inviti, Risposte RSVP, Notifiche e Impostazioni sono ancora segnaposto.
Non esistono backend, persistenza, autenticazione o autorizzazioni reali.

Frase degli sposi, intestatario e IBAN restano da ricevere; testi regali e saluto
restano da approvare/completare. La scadenza RSVP del 31 luglio 2027 è provvisoria.
Nomi, data e luoghi confermati sono centralizzati in `src/config/wedding.config.ts`.

## Decisioni consolidate da preservare

- Monolite modulare React/TypeScript: Domain puro; Application per stato,
  contratti e coordinamento; Presentation per interfaccia e adattatori browser;
  Composition per le dipendenze concrete. Infrastructure non ancora implementata.
- Una sola fonte di verità per gli invitati, ID stabili, gerarchia Adjacency List
  e appartenenza diretta unica/facoltativa. `OrganizationOrder` conserva ordini
  distinti per tipo e contenitore; liste generali degli invitati alfabetiche.
- Organizzazione dei gruppi separata dalle autorizzazioni degli inviti:
  modificare la gerarchia non deve cambiare automaticamente i permessi di
  collegamenti già distribuiti. Le regole complete sono nei requisiti.
- Undo singolo secondo il controller esistente; snackbar temporanea distinta
  dalle future notifiche amministrative. Nessuna persistenza implicita.
- Design pubblico, animazione e audio approvati; token/font esistenti e
  separazione degli stili amministrativi. Contenuti specifici della coppia
  separati dalla logica gestionale.
- Obiettivo strategico: base riutilizzabile per istanze indipendenti di altre
  coppie. Preset e configurazione del deploy sono evoluzioni da valutare;
  SaaS multi-tenant, pagamenti, abbonamenti ed editor non sono in scope.

## Roadmap e decisioni da discutere

1. **Prossima fase confermata: 1.5 — Gestione degli inviti personalizzati.**
   Ripartire dai requisiti approvati della sezione «Inviti e collegamenti».
   Non è ancora implementata. Ambito operativo, modello concreto, UI, routing
   e modalità di prova richiedono la consegna della fase; non sono definiti qui.
2. **Ambiti successivi già previsti dai requisiti:** compilazione e gestione
   RSVP, accompagnatori, notifiche e impostazioni. Numerazione, ordine e
   perimetro delle relative fasi non sono ancora fissati.
3. **Integrazione futura:** backend, accesso ai dati, autenticazione e controlli
   server prima di usare dati reali. Stack e piano attuativo restano da decidere.

Per le decisioni funzionali aperte usare esclusivamente l'elenco in
[RSVP_REQUIREMENTS — Decisioni aperte](RSVP_REQUIREMENTS.md#decisioni-aperte):
comprende sovrapposizione/ciclo di vita dei collegamenti, modifica delle risposte,
accompagnatori, anomalie, sicurezza e conservazione dei dati. Non assumere
soluzioni né introdurre nuovi vincoli per completare la 1.5.

## Verifiche svolte e residue

Ultimo collaudo della fase implementativa, **precedente a questo aggiornamento
documentale**:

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

In questa consegna sono stati soltanto letti codice/documenti e aggiornati i
documenti: nessun test rieseguito e nessun nuovo artefatto visivo generato.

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
