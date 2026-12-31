// The certificate while it is being edited in the project form. Pure functions, no Firestore.
import type { CategoryAmount, Certificate } from '@/types';
import { mergeByCode, parseAmount } from './tender';

export interface CertificateDraft extends Omit<Certificate, 'amounts'> {
  // Amounts of a certificate already obtained; null when there isn't one yet.
  saved: CategoryAmount[] | null;
  edited: Record<string, string>; // Amounts typed in, by category code
}

export const toDraft = (certificate: Certificate | undefined): CertificateDraft => ({
  status: certificate?.status ?? 'mancante',
  requestDate: certificate?.requestDate ?? '',
  issueDate: certificate?.issueDate ?? '',
  protocol: certificate?.protocol ?? '',
  url: certificate?.url ?? '',
  notes: certificate?.notes ?? '',
  saved: certificate?.status === 'ottenuto' ? mergeByCode(certificate.amounts ?? []) : null,
  edited: {},
});

// A new certificate proposes the amounts of the project. An obtained one doesn't: a category that it
// doesn't mention is not certified.
export function amountText({ edited, saved }: CertificateDraft, share: CategoryAmount): string {
  if (edited[share.code] !== undefined) return edited[share.code];
  const amount = saved ? saved.find(({ code }) => code === share.code)?.amount ?? 0 : share.amount;
  return String(amount).replace('.', ',');
}

export const isWebUrl = (url: string) => /^https?:\/\/\S+$/i.test(url);

// `shares`: the works amount of the project per category, as in the form.
export function readDraft(draft: CertificateDraft, shares: CategoryAmount[]): { certificate: Certificate } | { error: string } {
  const { status, requestDate, issueDate } = draft;
  const url = draft.url.trim();
  if (url && !isWebUrl(url)) return { error: 'Il link deve iniziare con http:// o https://' };
  const amounts = status === 'ottenuto'
    ? shares.map((share) => ({ code: share.code, amount: parseAmount(amountText(draft, share)) }))
    : [];
  if (amounts.some(({ amount }) => !(amount >= 0))) return { error: 'Gli importi certificati devono essere numeri positivi.' };
  return {
    certificate: { status, requestDate, issueDate, protocol: draft.protocol.trim(), url, notes: draft.notes.trim(), amounts },
  };
}
