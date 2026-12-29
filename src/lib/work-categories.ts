// "ID Opere" of DM 17/06/2016, Tavola Z-1. Short descriptions; codes and G checked against the official table.
// `complexity` (parameter G) is only set for the families where a higher degree always
// qualifies for lower ones (art. 8): Edilizia, Strutture, Infrastrutture per la mobilità.
export interface CategoryInfo {
  label: string;
  complexity?: number;
}

export const WORK_CATEGORIES: Record<string, CategoryInfo> = {
  'E.01': { label: 'Edifici rurali e industriali semplici', complexity: 0.65 },
  'E.02': { label: 'Edifici rurali e industriali complessi', complexity: 0.95 },
  'E.03': { label: 'Ostelli, pensioni, negozi, mercati semplici', complexity: 0.95 },
  'E.04': { label: 'Alberghi, villaggi turistici, centri commerciali', complexity: 1.2 },
  'E.05': { label: 'Edifici e autorimesse semplici, edifici provvisori', complexity: 0.65 },
  'E.06': { label: 'Edilizia residenziale corrente', complexity: 0.95 },
  'E.07': { label: 'Edifici residenziali di pregio', complexity: 1.2 },
  'E.08': { label: 'Scuole fino a 24-25 classi, asili, ambulatori, sedi ASL', complexity: 0.95 },
  'E.09': { label: 'Scuole secondarie oltre 24-25 classi, case di cura', complexity: 1.15 },
  'E.10': { label: 'Ospedali, poliambulatori, poli scolastici, università', complexity: 1.2 },
  'E.11': { label: 'Oratori, case parrocchiali, cimiteri e campi sportivi semplici', complexity: 0.95 },
  'E.12': { label: 'Impianti sportivi complessi, palestre, piscine coperte', complexity: 1.15 },
  'E.13': { label: 'Biblioteche, cinema, teatri, musei, stadi, chiese', complexity: 1.2 },
  'E.14': { label: 'Edifici provvisori a servizio di caserme', complexity: 0.65 },
  'E.15': { label: 'Caserme con corredi tecnici correnti', complexity: 0.95 },
  'E.16': { label: 'Sedi e uffici di enti e società, tribunali, penitenziari', complexity: 1.2 },
  'E.17': { label: 'Verde e opere di arredo urbano semplici', complexity: 0.65 },
  'E.18': { label: 'Arredamenti correnti, giardini, parchi gioco, piazze', complexity: 0.95 },
  'E.19': { label: 'Arredamenti singolari, parchi urbani, giardini e piazze storiche', complexity: 1.2 },
  'E.20': { label: 'Manutenzione e ristrutturazione su edifici esistenti', complexity: 0.95 },
  'E.21': { label: 'Restauro su edifici di interesse storico non tutelati', complexity: 1.2 },
  'E.22': { label: 'Restauro su edifici tutelati (D.Lgs. 42/2004)', complexity: 1.55 },
  'S.01': { label: 'Strutture in c.a. non soggette ad azioni sismiche', complexity: 0.7 },
  'S.02': { label: 'Strutture in muratura, legno, metallo non sismiche', complexity: 0.5 },
  'S.03': { label: 'Strutture in c.a., verifiche sismiche', complexity: 0.95 },
  'S.04': { label: 'Strutture in muratura, legno, metallo, consolidamenti, ponti', complexity: 0.9 },
  'S.05': { label: 'Dighe, opere di difesa, gallerie, fondazioni speciali', complexity: 1.05 },
  'S.06': { label: 'Strutture speciali e complesse', complexity: 1.15 },
  'IA.01': { label: 'Impianti idrico-sanitari e antincendio' },
  'IA.02': { label: 'Impianti di riscaldamento e climatizzazione' },
  'IA.03': { label: 'Impianti elettrici e speciali semplici' },
  'IA.04': { label: 'Impianti elettrici e speciali complessi' },
  'IB.04': { label: 'Depositi e discariche senza trattamento' },
  'IB.05': { label: 'Impianti per industrie molitorie e simili' },
  'IB.06': { label: 'Impianti chimici, siderurgici, di trattamento rifiuti' },
  'IB.07': { label: 'Impianti industriali complessi' },
  'IB.08': { label: 'Linee e reti elettriche e telefoniche' },
  'IB.09': { label: 'Centrali idroelettriche ordinarie' },
  'IB.10': { label: 'Impianti termoelettrici e elettrochimici' },
  'IB.11': { label: 'Campi fotovoltaici, parchi eolici' },
  'IB.12': { label: 'Microcentrali e impianti termoelettrici complessi' },
  'V.01': { label: 'Manutenzione stradale', complexity: 0.4 },
  'V.02': { label: 'Strade e ferrovie ordinarie, piste ciclabili', complexity: 0.45 },
  'V.03': { label: 'Strade e ferrovie complesse, aeroporti', complexity: 0.75 },
  'D.01': { label: 'Opere di navigazione interna e portuali' },
  'D.02': { label: 'Bonifiche e irrigazioni a deflusso naturale' },
  'D.03': { label: 'Bonifiche e irrigazioni con sollevamento' },
  'D.04': { label: 'Acquedotti e fognature semplici' },
  'D.05': { label: 'Acquedotti e fognature complessi' },
  'T.01': { label: 'Sistemi informativi' },
  'T.02': { label: 'Sistemi e reti di telecomunicazione' },
  'T.03': { label: 'Sistemi elettronici e automazione' },
  'P.01': { label: 'Sistemazione naturalistica e restauro paesaggistico' },
  'P.02': { label: 'Opere a verde' },
  'P.03': { label: 'Recupero e riqualificazione ambientale' },
  'P.04': { label: 'Sfruttamento di cave e torbiere' },
  'P.05': { label: 'Opere forestali' },
  'P.06': { label: 'Miglioramenti fondiari agrari e rurali' },
  'U.01': { label: 'Valorizzazione delle filiere agroalimentari e zootecniche' },
  'U.02': { label: 'Valorizzazione della filiera naturalistica e faunistica' },
  'U.03': { label: 'Pianificazione urbanistica' },
};

export const NO_CATEGORY = 'Senza categoria';
export const TO_SPLIT = 'Da ripartire';

const ID_OPERA = /\b(IA|IB|[ESVDTPU])[.\s-]?(\d{2})\b/gi;
const SOA = /\b(OG|OS)[.\s-]?(\d{1,2})(?:[\s-]?([AB]))?\b/gi;

// "E22", "e.22 - Edifici di culto" → "E.22". A text with several different codes can't be
// attributed to one category (TO_SPLIT); a text without a known code is kept as it is.
export function normalizeCategory(text: string | undefined): string {
  const trimmed = (text ?? '').trim();
  if (!trimmed) return NO_CATEGORY;
  const codes = new Set<string>();
  for (const [, family, number] of trimmed.matchAll(ID_OPERA)) codes.add(`${family.toUpperCase()}.${number}`);
  for (const [, family, number, variant] of trimmed.matchAll(SOA)) {
    codes.add(`${family.toUpperCase()}${Number(number)}${variant ? `-${variant.toUpperCase()}` : ''}`);
  }
  if (codes.size > 1) return TO_SPLIT;
  return codes.size === 1 ? [...codes][0] : trimmed;
}

const family = (code: string) => code.split('.')[0];

// True when works in `code` are of the same family as `required`, with equal or higher complexity.
export function hasEquivalentComplexity(code: string, required: string) {
  const a = WORK_CATEGORIES[code]?.complexity;
  const b = WORK_CATEGORIES[required]?.complexity;
  return code !== required && family(code) === family(required) && a !== undefined && b !== undefined && a >= b;
}
