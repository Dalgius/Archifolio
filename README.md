# GDAStudio — Portfolio progetti

Portfolio pubblico dei progetti di architettura con area admin per gestire i lavori ed esportare l'elenco in PDF.
Next.js 15 + Firebase (Firestore e Authentication).

Per usarlo con un altro studio (dati e sito separati) segui [docs/guida-nuovo-studio.md](docs/guida-nuovo-studio.md).

## Variabili d'ambiente

Crea `.env.local` (già in `.gitignore`) con la configurazione web del progetto Firebase:

```
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
```

Le stesse variabili vanno impostate nel pannello del provider di hosting (es. Netlify).

## Accesso admin e sicurezza

L'area `/admin` usa Firebase Authentication (email/password). La protezione vera dei dati è nelle
regole Firestore (`firestore.rules`): i visitatori leggono solo i progetti con `isPublic == true`,
solo l'admin può leggere i progetti privati e scrivere.

Configurazione (una tantum):

1. Firebase Console → Authentication → Sign-in method: abilita **Email/Password**.
2. Authentication → Users → **Add user**: crea l'utente admin e copia il suo **User UID**.
3. In `firestore.rules` inserisci quell'UID nella funzione `isAdmin()`.
4. Pubblica le regole: `firebase deploy --only firestore:rules`, oppure incollale in
   Firestore Database → Regole.
5. (Consigliato) Authentication → Settings → User actions: disattiva la registrazione di nuovi utenti.

## Requisiti di gara

`/admin/requisiti` riepiloga i progetti per categoria delle opere (ID Opere del DM 17/06/2016), segnala i
certificati mancanti e verifica i requisiti di un bando. Ogni progetto può avere più categorie, ciascuna con il
suo importo; contano nei requisiti solo i progetti completati.

I certificati stanno nella collezione `certificates` (stesso id del progetto), leggibile solo dall'admin:
**dopo l'aggiornamento vanno pubblicate le nuove `firestore.rules`** (vedi sopra, punto 4).
Il certificato si compila nella scheda del progetto, sezione "Certificato" (solo progetti completati); in
`/admin/requisiti` se ne vede il riepilogo. Il file non viene caricato: si salva un link (es. Google Drive).

I calcoli sono in `src/lib/tender.ts`, il catalogo delle categorie e i gradi di complessità in
`src/lib/work-categories.ts`; i test si eseguono con `npm test`.

## Preferiti

La stella sulle card di `/admin` mette il progetto in testa all'elenco (campo `isFavorite`). Vale solo per l'area admin:
il sito pubblico e il PDF mantengono il loro ordine.

## Immagini

Le immagini non stanno nei documenti `projects` ma nella collezione `projectImages` (stesso id del
progetto), così l'elenco dei progetti resta leggero. Il sito pubblico le serve da
`/images/<id>/<versione>` con cache permanente (la versione cambia a ogni nuovo caricamento).
Per le card dell'admin c'è una miniatura in `projectImages/<id>_thumb`, creata al caricamento dell'immagine
(o alla prima visualizzazione in `/admin`, per le immagini già presenti).
I documenti nel vecchio formato (campo `image`) vengono convertiti automaticamente al primo accesso in `/admin`.

## Backup

In `/admin` il menu con l'icona dell'archivio scarica un file ZIP con tutto il contenuto di Firestore: progetti
(anche privati), certificati e immagini. Un pallino arancione avvisa se l'ultimo backup da quel browser ha più di 30 giorni.

"Ripristina da backup" confronta il file con i dati online e mostra un riepilogo prima di scrivere. Ricrea i progetti
mancanti e, solo se richiesto, riporta alla versione del backup quelli modificati (prima scarica un backup della situazione
attuale). I progetti aggiunti dopo il backup non vengono mai toccati.

Il formato è descritto in `src/lib/backup.ts`, le regole del ripristino sono in `src/lib/restore.ts`.

## Sito pubblico e Google

Home e pagine dei progetti sono generate sul server (titolo, descrizione e anteprima per i social)
e tenute in cache. A ogni salvataggio l'admin chiama `/api/revalidate`, che le fa rigenerare subito; se la chiamata
non riesce, o se i dati vengono modificati dalla Firebase Console, la cache scade comunque dopo 10 minuti.
`/sitemap.xml` e `/robots.txt` sono generati automaticamente. Per usare un dominio personalizzato
negli URL della sitemap e delle anteprime imposta `NEXT_PUBLIC_SITE_URL` (es. `https://www.gdastudio.it`);
altrimenti viene usato l'indirizzo Netlify.

## Dati dello studio

Nome, descrizione, logo e contatti mostrati sul sito e nei PDF si modificano solo in `src/lib/site.ts`.
Un campo vuoto (`''`) viene nascosto.

## Dati di esempio

Se la collezione `projects` è vuota, in `/admin` compare il pulsante "Carica progetti di esempio":
tre progetti inventati (dati in `src/lib/seed.ts`).

## Build pubblica

Con `NEXT_PUBLIC_BUILD_MODE=public` il pulsante "Accesso Admin" viene nascosto dall'header.

## Sviluppo

Con gli emulatori Firebase (`firebase emulators:start --only firestore,auth`) imposta
`NEXT_PUBLIC_FIREBASE_EMULATORS=true` e `NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-gdastudio`.

```
npm install
npm run dev        # http://localhost:9002
npm run typecheck
npm run build
```
