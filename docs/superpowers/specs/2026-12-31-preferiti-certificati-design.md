# Preferiti e certificati nella scheda progetto — design

**Scopo.** In Gestisci Portfolio i lavori più importanti sono subito in vista e il certificato si gestisce nella
scheda del progetto; Requisiti di gara resta il posto dove si analizza, non dove si inseriscono i dati.

**Approcci.** Per i certificati: (a) file nel database Firestore, a blocchi: gratuito, ma occupa lo spazio condiviso con
le immagini; (b) Firebase Storage: adatto ad archivi grandi, ma richiede il piano a consumo; (c) link esterno
(es. Google Drive): nessuno spazio occupato, già previsto dai dati attuali. **Scelto (c).**

**Decisioni**
- Preferiti solo in admin: stella sulla card, preferiti sempre in testa, poi l'ordinamento scelto. Il sito pubblico
  e il PDF mantengono il loro ordine.
- Un solo certificato per progetto, come oggi. Nessun cambiamento ai dati salvati né alle regole Firestore.
- La scheda progetto ha due sezioni, "Dati" e "Certificato", con un unico salvataggio (atomico).
- Il certificato si compila solo per i progetti completati; la card ne mostra lo stato.
- In Requisiti di gara i certificati sono un recap in sola lettura, con il link al documento; un clic apre la scheda.
- Numero di servizi di punta: ammesso 0, che esclude il requisito dalla verifica.

**Fuori ambito.** Upload dei file, più certificati per progetto, preferiti sul sito pubblico.
