
export type ProjectStatus = "Completato" | "In Corso" | "Concettuale" | "Da fare";

// One "categoria delle opere" (e.g. "E.22") with its share of the works amount.
export interface CategoryAmount {
  code: string;
  amount: number;
}

export interface Project {
  id: string;
  name: string; // Titolo
  // Versione dell'immagine salvata in projectImages/{id} (timestamp); null = nessuna immagine
  imageVersion: number | null;
  location: string; // Località
  startDate: string; // Data Inizio, "YYYY-MM-DD"
  endDate: string; // Data Fine, "YYYY-MM-DD"
  classification: string; // Classificazione
  category: string; // Categorie delle opere (derived from `categories`: "E.22, S.04")
  categories?: CategoryAmount[]; // Missing on older documents: see projectShares()
  typology: string; // Tipologia
  intervention: string; // Intervento
  client: string; // Committente
  service: string; // Prestazione
  amount: number; // Costo complessivo dell'intervento (lavori + somme a disposizione)
  // Importo dei lavori (total of `categories`). Missing on older documents, whose category amounts
  // are shares of the total cost: they must not be used as works amounts, see projectShares().
  worksAmount?: number;
  status: ProjectStatus; // Avanzamento
  works: string[]; // Lavori
  description: string; // Note / Descrizione
  isPublic: boolean;
  isFavorite?: boolean; // Admin only: shown first in "Gestisci Portfolio"
}

// Project fields edited in the form (the image and the favourite star are saved separately).
export type ProjectFields = Omit<Project, 'id' | 'imageVersion' | 'isFavorite'>;

export type CertificateStatus = "mancante" | "richiesto" | "ottenuto";

// Private data, stored in certificates/{projectId}: never on the project, which can be public.
export interface Certificate {
  status: CertificateStatus;
  requestDate: string; // "YYYY-MM-DD" or ""
  issueDate: string; // "YYYY-MM-DD" or ""
  protocol: string;
  url: string;
  notes: string;
  amounts: CategoryAmount[]; // Certified amount per category
}
