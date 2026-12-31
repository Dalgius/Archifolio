# Preferiti e certificati nella scheda progetto — piano

**Spec:** `docs/superpowers/specs/2026-12-31-preferiti-certificati-design.md`
**Stack:** Next.js 15, Firestore, `tsx --test` per la logica pura.

- [x] 1. Verifica bando: `peakCount` 0 (`src/lib/tender.ts`, `tender-check.tsx`)
- [x] 2. `Project.isFavorite?`, `favoritesFirst(projects)` in `src/lib/project-filters.ts` (stabile, non modifica l'elenco);
      `setProjectFavorite` in `use-projects.ts` (senza rigenerare il sito pubblico); stella in `project-card.tsx`
- [x] 3. `src/lib/certificate-draft.ts`: `toDraft(certificate)`, `amountText(draft, share)`, `readDraft(draft, shares)`
      → `{ certificate } | { error }`; `isCertificateIncomplete(project, certificate)` in `tender.ts`
- [x] 4. `certificate-fields.tsx` al posto di `certificate-dialog.tsx`; sezioni nella form; `addProject` e `updateProject`
      scrivono il certificato nello stesso batch
- [x] 5. Stato del certificato sulla card; recap in sola lettura in `/admin/requisiti`
- [x] 6. Verifica con emulatori Firebase, README

**Casi critici:** certificati non ancora caricati o non leggibili: la form non deve sovrascriverli; categoria aggiunta
dopo il certificato: resta non certificata, non viene proposta come tale; errore in una sezione nascosta: la form la
apre; progetto non più completato: le modifiche al certificato non si salvano.
