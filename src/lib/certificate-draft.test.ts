import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Certificate } from '@/types';
import { amountText, readDraft, toDraft } from './certificate-draft';

const saved: Certificate = {
  status: 'ottenuto', requestDate: '', issueDate: '2024-05-01', protocol: '12', url: 'https://example.com/c.pdf', notes: '',
  amounts: [{ code: 'E22', amount: 1000.5 }],
};
const shares = [{ code: 'E.22', amount: 2000 }, { code: 'S.04', amount: 500 }];

test('a new certificate proposes the works amounts of the project', () => {
  const draft = { ...toDraft(undefined), status: 'ottenuto' as const };
  assert.deepEqual(shares.map((share) => amountText(draft, share)), ['2000', '500']);
  assert.deepEqual(readDraft(draft, shares), {
    certificate: { status: 'ottenuto', requestDate: '', issueDate: '', protocol: '', url: '', notes: '', amounts: shares },
  });
});

test('an obtained certificate never proposes a category it does not mention', () => {
  const draft = toDraft(saved);
  assert.deepEqual(shares.map((share) => amountText(draft, share)), ['1000,5', '0']);
});

test('edited amounts win, in Italian format', () => {
  const draft = { ...toDraft(saved), edited: { 'S.04': '1.250,75' } };
  const result = readDraft(draft, shares);
  assert.deepEqual('certificate' in result && result.certificate.amounts, [{ code: 'E.22', amount: 1000.5 }, { code: 'S.04', amount: 1250.75 }]);
});

test('amounts are saved only once the certificate is obtained', () => {
  const result = readDraft({ ...toDraft(saved), status: 'richiesto' }, shares);
  assert.deepEqual('certificate' in result && result.certificate.amounts, []);
});

test('unreadable amounts and unsafe links are refused', () => {
  assert.ok('error' in readDraft({ ...toDraft(saved), edited: { 'E.22': 'abc' } }, shares));
  assert.ok('error' in readDraft({ ...toDraft(saved), edited: { 'E.22': '-1' } }, shares));
  assert.ok('error' in readDraft({ ...toDraft(saved), url: 'javascript:alert(1)' }, shares));
});
