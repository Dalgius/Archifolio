# Dashboard "Requisiti di gara" — design

**Scopo.** Capire in fretta, dall'area riservata, se i progetti svolti coprono i requisiti di un bando
(servizi di ingegneria e architettura) e quali certificati mancano.

**Approcci.** (a) Una sola categoria per progetto: nessun reinserimento, ma nei progetti misti l'intero
importo finisce su una categoria. (b) Più categorie per progetto, ognuna con il suo importo. **Scelto (b).**

**Decisioni**
- `categories: {code, amount}[]` sul progetto; `category` (testo) resta, derivata,
  così sito pubblico e PDF continuano a funzionare. I progetti senza `categories` valgono come una sola voce.
- `amount` è il costo complessivo dell'intervento (lavori + somme a disposizione); `worksAmount` è l'importo dei
  lavori, somma delle categorie, ed è l'unico usato per i requisiti. Dove manca (progetti inseriti prima della
  distinzione) l'importo lavori vale 0 e il progetto è segnalato tra i dati da completare.
- Un testo con più codici (es. "E.22, S.04") e un solo importo non viene ripartito in automatico: è segnalato "Da ripartire".
- Certificati nella collezione `certificates` (id = id progetto), leggibile solo dall'admin.
  Stati: mancante, richiesto, ottenuto. File tramite link, nessun upload.
- Contano nei requisiti solo i progetti completati, in base alla data di fine.
- Categorie di complessità pari o superiore: solo nelle famiglie E, S, V, sempre in un totale separato.
- Verifica bando: importo complessivo e servizi di punta per categoria, periodo di 10 anni modificabile.
- Filtri per anno, prestazione, classificazione; esportazione CSV.

**Fuori ambito.** Fatturato, raggruppamenti, quote di prestazione, upload dei file, compilazione DGUE.
