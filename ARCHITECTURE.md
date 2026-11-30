# Architettura

WeddingSite è un frontend React con TypeScript, Vite e CSS personalizzato.
Vite produce in `dist/` la pagina HTML e gli asset per un hosting statico.

## Aree applicative e pannello dimostrativo

La partecipazione usa `index.html` e `src/main.tsx` sul percorso `/`.
Il pannello usa l’ingresso separato `admin/index.html`, servito da Vite
in sviluppo attraverso `/admin/`. Il plugin di sviluppo reindirizza `/admin`
alla directory `/admin/`. Il pulsante RSVP della partecipazione conserva il suo
comportamento introduttivo.

Il pannello importa Manrope, Cormorant Garamond e `src/admin/styles/admin.css`.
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
| Dashboard e pagine segnaposto | `src/admin/pages/` |
| Dati aggregati dimostrativi | `src/admin/data/demoDashboard.ts` |
| Requisiti e decisioni aperte | `docs/RSVP_REQUIREMENTS.md` |

La navigazione usa gli hash nativi e `useSyncExternalStore`, con link come
`/admin/#/invitati` e `/admin/#/risposte`. Accesso diretto, refresh e cronologia
restano sul documento amministrativo. Le pagine amministrative condividono questo
documento, quindi non servono dipendenze di routing o fallback per le sottopagine.
I percorsi sconosciuti mostrano una pagina di indisponibilità con ritorno alla
Dashboard. La navigazione espone `aria-current`, un collegamento per saltare al
contenuto e sposta il focus sul contenuto al cambio di pagina.

Sotto i 900 px la sidebar è nascosta e `AdminBottomNavigation` mostra una barra
fissa flottante con Home, Invitati, Gruppi, Inviti e Altro. La selezione deriva
dalla route. `AdminMore`, sul percorso `/admin/#/altro`, raccoglie Risposte RSVP,
Notifiche, Impostazioni e il collegamento alla partecipazione. Altro rimane
selezionato anche nelle tre sottosezioni amministrative.

Su mobile l’header conserva il monogramma e l’identità degli sposi, con una
campanella per le notifiche. Le icone SVG di `AdminIcon` sono locali e decorative,
accompagnate da etichette o da un nome accessibile. L’HTML amministrativo usa
`viewport-fit=cover`. Gli inset di sicurezza e lo spazio riservato sotto i
contenuti sono gestiti con CSS, senza modifiche allo scroll.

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
esce di scena. Il cartoncino risale tra il retro e la tasca della busta
e comincia a ingrandirsi prima di raggiungere il punto più alto.
Il comando di salto,
il movimento ridotto e il recupero dopo un'interruzione portano direttamente
alla hero. La partecipazione prosegue con luoghi e orari, RSVP, regali e saluti.

Vite usa la configurazione del matrimonio per inserire titolo e metadati
direttamente nell'HTML. I riferimenti agli asset nella build sono relativi
alla pagina, così l'invito può essere servito anche da una sottocartella.

## Sezione RSVP

`RsvpSection.tsx` riceve il contenuto tipizzato `RsvpContent` dalla view
`WeddingInvitationView`, tra `LocationSection` e `GiftsSection`. La navigazione
interna include l’ancora `#rsvp`.

`wedding.config.ts` centralizza etichetta, titolo, introduzione, prefisso della
scadenza, data ISO `rsvp.deadline`, testo del pulsante e messaggio di disponibilità.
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
