# Usare il portfolio per un altro studio

Ogni studio ha la propria copia: un fork del codice, un progetto Firebase per i dati e un sito Netlify.
Le copie sono indipendenti: nessuno studio vede o modifica i dati dell'altro.

Servono un account GitHub, uno Google e uno Netlify. Non serve installare nulla sul computer.

## 1. Copiare il codice

Accedi a GitHub, apri il repository originale e premi **Fork → Create fork**.
Da qui in poi lavora solo sul tuo fork.

## 2. Creare il database

Su [console.firebase.google.com](https://console.firebase.google.com):

1. **Crea un progetto** (Google Analytics non serve).
2. **Firestore Database → Crea database**: lascia l'ID `(default)`, scegli una località europea
   (non si può cambiare in seguito) e la **modalità di produzione**.
3. **Authentication → Sign-in method**: abilita **Email/Password**.
4. **Authentication → Users → Add user**: crea il tuo utente e copia il suo **User UID**.
5. **Authentication → Settings → User actions**: disattiva la registrazione di nuovi utenti.
6. **Impostazioni progetto → Le tue app**: aggiungi un'app **Web** (senza Firebase Hosting).
   Compare un blocco `firebaseConfig` con sei valori: servono al punto 5.

## 3. Autorizzare il tuo utente

1. Nel fork apri `firestore.rules`, premi la matita e sostituisci l'UID nella funzione `isAdmin()` con il tuo.
   Salva con **Commit changes**.
2. Copia **tutto** il contenuto del file in Firebase → **Firestore Database → Regole** e premi **Pubblica**.

Il commit su GitHub da solo non basta: valgono le regole pubblicate su Firebase. Se manca questo passaggio
l'accesso riesce, ma i progetti non si caricano e non si salvano.

## 4. Inserire i dati dello studio

Nel fork apri `src/lib/site.ts`, premi la matita e modifica i testi tra apici:

| Voce | Dove compare |
|---|---|
| `SITE_NAME` | Scheda del browser, Google, anteprime social, PDF |
| `SITE_DESCRIPTION` | Descrizione su Google e nelle anteprime social |
| `LOGO` | Iniziali e seconda riga del logo, sul sito e nei PDF |
| `STUDIO` | Intestazione, contatti e piè di pagina |

Non togliere gli apici e le virgole. Se un testo contiene un apostrofo usa quello tipografico (`’`).
Un campo vuoto (`''`) viene nascosto; per non mostrare link cancella le righe che iniziano con `{ label:`.

Facoltativo: per cambiare l'icona della scheda del browser sostituisci `src/app/favicon.ico`.

## 5. Pubblicare il sito

Su [app.netlify.com](https://app.netlify.com):

1. **Add new project → Import an existing project → GitHub** e scegli il tuo fork.
2. Prima di pubblicare aggiungi le variabili d'ambiente con i valori di `firebaseConfig`:

   | Variabile | Valore |
   |---|---|
   | `NEXT_PUBLIC_FIREBASE_API_KEY` | `apiKey` |
   | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `authDomain` |
   | `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `projectId` |
   | `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
   | `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
   | `NEXT_PUBLIC_FIREBASE_APP_ID` | `appId` |

   Non contrassegnarle come segrete: questi valori sono pubblici per natura, i dati sono protetti dalle regole.
3. Avvia la pubblicazione. Se cambi una variabile in seguito, ripubblica il sito.

Usa sempre i valori del **tuo** progetto Firebase: con quelli di un altro studio il sito mostrerebbe i suoi lavori.

## 6. Primo accesso

Apri `https://<nome-del-sito>.netlify.app/admin` ed entra con l'utente creato al punto 2. Poi:

- inserisci i tuoi progetti, oppure
- premi **Carica progetti di esempio** per provare: sono tre progetti inventati, due dei quali visibili
  sul sito pubblico. Eliminali quando hai finito.

## Ricevere gli aggiornamenti

Quando il repository originale cambia, nel tuo fork compare **Sync fork**: premi **Update branch** e Netlify
ripubblica il sito.

- Se GitHub segnala un conflitto non premere **Discard commits**: perderesti le tue personalizzazioni.
  Il conflitto si risolve a mano, tenendo i tuoi dati in `site.ts` e il tuo UID in `firestore.rules`.
- Se è cambiato `firestore.rules`, ripeti la copia su Firebase (punto 3.2), controllando che ci sia il tuo UID.

## Copia di sicurezza

Il codice è su GitHub, i dati solo su Firestore. In `/admin` apri il menu con
l'icona dell'archivio e scegli **Scarica backup completo**: ottieni un file ZIP con tutti i progetti, i certificati e le
immagini. Fallo almeno una volta al mese (un pallino arancione lo ricorda) e conserva il file anche fuori dal PC, in un
luogo riservato: contiene pure i progetti privati.

Per recuperare un progetto cancellato scegli **Ripristina da backup** dallo stesso menu e seleziona il file ZIP, senza
estrarlo. Prima di scrivere viene mostrato che cosa cambia.
