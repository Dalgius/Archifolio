# Requisiti di gara — piano

**Spec:** `docs/superpowers/specs/2026-12-29-requisiti-gara-design.md`
**Stack:** Next.js 15, Firestore, `tsx --test` per la logica pura.

- [x] 1. `src/lib/work-categories.ts`: catalogo ID Opere, `normalizeCategory(text)`; test in `src/lib/tender.test.ts`
- [x] 2. `src/lib/tender.ts`: `projectShares`, `summarizeByCategory`, `evaluateTender`, `toCsv`; stessi test
- [x] 3. Form progetto: righe categoria + importo, totale derivato; PDF: riepilogo e filtro per singola categoria
- [x] 4. `certificates`: regole Firestore, hook `useCertificates`, pulizia all'eliminazione del progetto
- [x] 5. Pagina `/admin/requisiti` (riepilogo, certificati, verifica bando) e voce di menu
- [x] 6. Verifica con emulatori Firebase (regole e interfaccia), README

**Casi critici coperti dai test:** progetti nel vecchio formato; più codici in un solo testo; importi in formato
italiano; progetto con due categorie conteggiato una sola volta come servizio di punta; formule nel CSV.
