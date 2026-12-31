// Calculations behind the "Requisiti di gara" dashboard. Pure functions, no Firestore.
import type { CategoryAmount, Certificate, Project } from '@/types';
import { NO_CATEGORY, TO_SPLIT, WORK_CATEGORIES, hasEquivalentComplexity, normalizeCategory } from './work-categories';

export type Certificates = ReadonlyMap<string, Certificate>;

// "530.000,50", "530.000" and "530000.5" are all accepted; NaN when there is no number.
export function parseAmount(value: unknown): number {
  if (typeof value === 'number') return value;
  const text = String(value ?? '').replace(/[€\s]/g, '');
  if (!text) return 0;
  const isItalian = text.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(text);
  return Number(isItalian ? text.replace(/\./g, '').replace(',', '.') : text);
}

export function mergeByCode(amounts: CategoryAmount[]): CategoryAmount[] {
  const merged = new Map<string, number>();
  for (const { code, amount } of amounts) {
    const key = normalizeCategory(code);
    merged.set(key, (merged.get(key) ?? 0) + (amount || 0));
  }
  return [...merged].map(([code, amount]) => ({ code, amount }));
}

// Works amount of the project per normalized category. Older documents have no works amount:
// their figures come from the total cost, so they count as 0 until the form is filled in.
export const projectShares = (project: Project): CategoryAmount[] => {
  const shares = mergeByCode(project.categories?.length ? project.categories : [{ code: project.category, amount: 0 }]);
  return project.worksAmount === undefined ? shares.map(({ code }) => ({ code, amount: 0 })) : shares;
};

export const byWorksAmountDesc = (a: Project, b: Project) =>
  (b.worksAmount ?? 0) - (a.worksAmount ?? 0) || b.amount - a.amount;

const certifiedShare = (certificate: Certificate | undefined, code: string) =>
  certificate?.status === 'ottenuto'
    ? mergeByCode(certificate.amounts ?? []).find((share) => share.code === code)?.amount ?? 0
    : 0;

// A certificate that doesn't mention a category doesn't prove it.
const lacksCertificate = (certificate: Certificate | undefined, share: CategoryAmount) =>
  certificate?.status !== 'ottenuto' || (share.amount > 0 && certifiedShare(certificate, share.code) <= 0);

const lacksFullCertificate = (project: Project, certificate: Certificate | undefined) =>
  projectShares(project).some((share) => lacksCertificate(certificate, share));

// Obtained, but some category of the project is not certified.
export const isCertificateIncomplete = (project: Project, certificate: Certificate | undefined) =>
  certificate?.status === 'ottenuto' && lacksFullCertificate(project, certificate);

export interface CategoryEntry {
  project: Project;
  amount: number;
  certified: number;
  missing: boolean;
}

export interface CategoryRow {
  code: string;
  entries: CategoryEntry[];
  completed: number;
  certified: number;
  inProgress: number;
  missing: number;
}

export function summarizeByCategory(projects: Project[], certificates: Certificates): CategoryRow[] {
  const rows = new Map<string, CategoryRow>();
  for (const project of projects) {
    const certificate = certificates.get(project.id);
    for (const share of projectShares(project)) {
      const { code, amount } = share;
      const row = rows.get(code) ?? { code, entries: [], completed: 0, certified: 0, inProgress: 0, missing: 0 };
      rows.set(code, row);
      const isCompleted = project.status === 'Completato';
      const certified = isCompleted ? certifiedShare(certificate, code) : 0;
      const missing = isCompleted && lacksCertificate(certificate, share);
      row.entries.push({ project, amount, certified, missing });
      if (isCompleted) row.completed += amount;
      if (project.status === 'In Corso') row.inProgress += amount;
      row.certified += certified;
      if (missing) row.missing++;
    }
  }
  const isSpecial = (code: string) => code === NO_CATEGORY || code === TO_SPLIT;
  return [...rows.values()].sort((a, b) =>
    Number(isSpecial(a.code)) - Number(isSpecial(b.code)) || a.code.localeCompare(b.code, 'it'));
}

// Completed projects without a full certificate, the largest first.
export const pendingCertificates = (projects: Project[], certificates: Certificates) =>
  projects
    .filter((project) => project.status === 'Completato'
      && lacksFullCertificate(project, certificates.get(project.id)))
    .sort(byWorksAmountDesc);

// Why a completed or ongoing project can't be used properly for the requirements.
export function incompleteReasons(project: Project): string[] {
  if (project.status !== 'Completato' && project.status !== 'In Corso') return [];
  const shares = projectShares(project);
  const reasons: string[] = [];
  if (shares.some(({ code }) => code === NO_CATEGORY)) reasons.push('categoria mancante');
  if (shares.some(({ code }) => code === TO_SPLIT)) reasons.push('importo da ripartire tra le categorie');
  if (shares.some(({ amount }) => amount <= 0)) reasons.push('importo lavori mancante');
  return reasons;
}

const SERVICE_KINDS: [string, RegExp][] = [
  ['Progettazione', /progett|p\.?f\.?t\.?e/i],
  ['Direzione lavori', /direzione (dei )?lavori|\bd\.?\s?l\b/i],
  ['Sicurezza', /sicurezza|\bc\.?s\.?[pe]\b/i],
  ['Collaudo', /collaudo|regolare esecuzione|\bc\.?r\.?e\b/i],
  ['Supporto al RUP', /\br\.?u\.?p\b/i],
];
const OTHER_SERVICE = 'Altro';
export const SERVICE_KIND_LABELS = [...SERVICE_KINDS.map(([label]) => label), OTHER_SERVICE];

// "Prestazione" is free text: recognise the usual kinds of service.
export function serviceKinds(service: string | undefined): string[] {
  const kinds = SERVICE_KINDS.filter(([, pattern]) => pattern.test(service ?? '')).map(([label]) => label);
  return kinds.length > 0 ? kinds : [OTHER_SERVICE];
}

export interface TenderRequirement {
  code: string;
  total: number; // Importo complessivo richiesto
  peak: number; // Importo richiesto per i servizi di punta (somma)
}

export interface TenderQuery {
  requirements: TenderRequirement[];
  date: string; // "YYYY-MM-DD"
  years: number;
  peakCount: number; // 0 = no "servizi di punta" required
  onlyCertified: boolean;
}

export interface TenderTotals {
  total: number;
  certified: number;
  peak: number;
}

export interface TenderService {
  project: Project;
  codes: string[];
  amount: number;
  certified: number;
  isExact: boolean; // Includes works in the very category required
  startedBefore: boolean; // Started before the period: only a part may be accepted
  suggested: boolean;
}

export interface TenderResult {
  code: string;
  requirement: TenderRequirement;
  outcome: 'coperto' | 'coperto-complessita' | 'scoperto';
  exact: TenderTotals;
  withHigher: TenderTotals;
  services: TenderService[];
}

export const tenderPeriodStart = (date: string, years: number) =>
  `${String(Number(date.slice(0, 4)) - years).padStart(4, '0')}${date.slice(4)}`;

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function evaluateTender(projects: Project[], certificates: Certificates, query: TenderQuery): TenderResult[] {
  const from = tenderPeriodStart(query.date, query.years);
  const inPeriod = projects.filter(({ status, endDate }) =>
    status === 'Completato' && endDate >= from && endDate <= query.date);

  return query.requirements.map((required) => {
    // Tenders that ask for no "servizi di punta": an amount left in that field doesn't count.
    const requirement = query.peakCount > 0 ? required : { ...required, peak: 0 };
    const code = normalizeCategory(requirement.code);

    // One service per project, with the works that match the accepted categories.
    const servicesFor = (accepts: (candidate: string) => boolean): TenderService[] =>
      inPeriod.flatMap((project) => {
        const certificate = certificates.get(project.id);
        const shares = projectShares(project).filter((share) => accepts(share.code));
        const certified = sum(shares.map((share) => certifiedShare(certificate, share.code)));
        const amount = query.onlyCertified ? certified : sum(shares.map((share) => share.amount));
        if (amount <= 0) return [];
        const codes = shares.map((share) => share.code);
        return [{
          project, codes, amount, certified,
          isExact: codes.includes(code), startedBefore: project.startDate < from, suggested: false,
        }];
      }).sort((a, b) => b.amount - a.amount);

    const totals = (services: TenderService[]): TenderTotals => ({
      total: sum(services.map((service) => service.amount)),
      certified: sum(services.map((service) => service.certified)),
      peak: sum(services.slice(0, query.peakCount).map((service) => service.amount)),
    });
    const covers = ({ total, peak }: TenderTotals) => total >= requirement.total && peak >= requirement.peak;

    const exactServices = servicesFor((candidate) => candidate === code);
    const allServices = servicesFor((candidate) => candidate === code || hasEquivalentComplexity(candidate, code));
    const exact = totals(exactServices);
    const withHigher = totals(allServices);
    const outcome = covers(exact) ? 'coperto' : covers(withHigher) ? 'coperto-complessita' : 'scoperto';

    // Suggest the fewest needed: the "punta" services, then certified ones, up to the required total.
    const services = outcome === 'coperto' ? exactServices : allServices;
    const peaks = requirement.peak > 0 ? services.slice(0, query.peakCount) : [];
    const others = services.filter((service) => !peaks.includes(service))
      .sort((a, b) => Number(b.certified > 0) - Number(a.certified > 0)
        || Number(b.isExact) - Number(a.isExact) || b.amount - a.amount);
    let covered = 0;
    peaks.forEach((service) => { service.suggested = true; covered += service.amount; });
    for (const service of others) {
      if (covered >= requirement.total) break;
      service.suggested = true;
      covered += service.amount;
    }
    return { code, requirement, outcome, exact, withHigher, services };
  });
}

// Semicolons, decimal comma and BOM: opens directly in Excel with Italian settings.
export function toCsv(projects: Project[], certificates: Certificates): string {
  const text = (value: string | undefined) => {
    // A leading =, +, - or @ would be run as a formula by the spreadsheet.
    const safe = /^[=+\-@\t\r]/.test(value ?? '') ? `'${value}` : value ?? '';
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const number = (value: number) => value.toFixed(2).replace('.', ',');
  const header = [
    'Categoria', 'Descrizione', 'Progetto', 'Committente', 'Classificazione', 'Località', 'Prestazione', 'Inizio', 'Fine',
    'Stato', 'Importo lavori', 'Importo certificato', 'Certificato', 'Data certificato', 'Protocollo', 'Link',
  ];
  const lines = summarizeByCategory(projects, certificates).flatMap((row) =>
    row.entries.map(({ project, amount, certified }) => {
      const certificate = certificates.get(project.id);
      return [
        text(row.code), text(WORK_CATEGORIES[row.code]?.label), text(project.name), text(project.client),
        text(project.classification), text(project.location), text(project.service), project.startDate,
        project.status === 'Completato' ? project.endDate : '', text(project.status), number(amount), number(certified),
        certificate?.status ?? (project.status === 'Completato' ? 'mancante' : ''), certificate?.issueDate ?? '',
        text(certificate?.protocol), text(certificate?.url),
      ].join(';');
    }));
  return `\uFEFF${[header.join(';'), ...lines].join('\r\n')}`;
}
