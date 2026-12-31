import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Certificate, Project } from '@/types';
import {
  evaluateTender, incompleteReasons, isCertificateIncomplete, parseAmount, pendingCertificates, projectShares, serviceKinds, summarizeByCategory,
  tenderPeriodStart, toCsv,
} from './tender';
import { NO_CATEGORY, TO_SPLIT, hasEquivalentComplexity, normalizeCategory } from './work-categories';

const project = (patch: Partial<Project>): Project => ({
  id: 'p', name: 'Chiesa', imageVersion: null, location: 'Isernia', startDate: '2020-01-01', endDate: '2022-01-01',
  classification: 'Enti pubblici', category: 'E.22', typology: '', intervention: '', client: 'Diocesi',
  service: 'Progetto Esecutivo', amount: 1000, worksAmount: 100, status: 'Completato', works: [], description: '',
  isPublic: true, categories: [{ code: patch.category ?? 'E.22', amount: patch.worksAmount ?? 100 }], ...patch,
});
const obtained = (amounts: Certificate['amounts']): Certificate => ({
  status: 'ottenuto', requestDate: '', issueDate: '2022-06-01', protocol: '12/2022', url: '', notes: '', amounts,
});

test('normalizeCategory', () => {
  for (const text of ['E.22', 'e22', 'E 22', 'E.22 - Edifici di culto']) assert.equal(normalizeCategory(text), 'E.22');
  assert.equal(normalizeCategory('IA.02'), 'IA.02');
  assert.equal(normalizeCategory('og 2'), 'OG2');
  assert.equal(normalizeCategory('OS 2-A'), 'OS2-A');
  assert.equal(normalizeCategory('  '), NO_CATEGORY);
  assert.equal(normalizeCategory(undefined), NO_CATEGORY);
  assert.equal(normalizeCategory('E.22, S.04'), TO_SPLIT);
  assert.equal(normalizeCategory('E.22 e E22'), 'E.22');
  assert.equal(normalizeCategory('Restauro'), 'Restauro');
});

test('hasEquivalentComplexity compares only E, S and V, inside the same family', () => {
  assert.equal(hasEquivalentComplexity('E.22', 'E.20'), true);
  assert.equal(hasEquivalentComplexity('E.20', 'E.22'), false);
  assert.equal(hasEquivalentComplexity('E.10', 'E.16'), true);
  assert.equal(hasEquivalentComplexity('S.06', 'E.20'), false);
  assert.equal(hasEquivalentComplexity('IA.04', 'IA.01'), false);
});

test('parseAmount accepts Italian and plain formats', () => {
  assert.equal(parseAmount('530.000,50'), 530000.5);
  assert.equal(parseAmount('530.000'), 530000);
  assert.equal(parseAmount('1.530.000'), 1530000);
  assert.equal(parseAmount('€ 205957.60'), 205957.6);
  assert.equal(parseAmount(''), 0);
  assert.equal(parseAmount(12.5), 12.5);
  assert.ok(Number.isNaN(parseAmount('abc')));
});

test('projectShares: several categories, repeated category', () => {
  assert.deepEqual(projectShares(project({})), [{ code: 'E.22', amount: 100 }]);
  assert.deepEqual(
    projectShares(project({ categories: [{ code: 'E.22', amount: 60 }, { code: 'S04', amount: 30 }, { code: 'e22', amount: 10 }] })),
    [{ code: 'E.22', amount: 70 }, { code: 'S.04', amount: 30 }],
  );
});

test('without the works amount, the total cost never counts for the requirements', () => {
  const old = [
    project({ id: 'a', categories: undefined, worksAmount: undefined }),
    project({ id: 'b', categories: [{ code: 'E.22', amount: 1000 }], worksAmount: undefined }),
  ];
  for (const p of old) {
    assert.deepEqual(projectShares(p), [{ code: 'E.22', amount: 0 }]);
    assert.deepEqual(incompleteReasons(p), ['importo lavori mancante']);
  }
  const [result] = evaluateTender(old, new Map(), { ...tender, requirements: [{ code: 'E.22', total: 1, peak: 0 }] });
  assert.equal(result.outcome, 'scoperto');
  assert.equal(result.services.length, 0);
});

test('summarizeByCategory counts only completed works, and finds missing certificates', () => {
  const projects = [
    project({ id: 'a', categories: [{ code: 'E.22', amount: 60 }, { code: 'S.04', amount: 40 }] }),
    project({ id: 'b', worksAmount: 200 }),
    project({ id: 'c', worksAmount: 500, status: 'In Corso' }),
  ];
  // The certificate of "a" does not mention S.04.
  const certificates = new Map([['a', obtained([{ code: 'E.22', amount: 60 }])]]);
  const rows = summarizeByCategory(projects, certificates);
  assert.deepEqual(
    rows.map(({ code, entries, completed, certified, inProgress, missing }) =>
      ({ code, n: entries.length, completed, certified, inProgress, missing })),
    [
      { code: 'E.22', n: 3, completed: 260, certified: 60, inProgress: 500, missing: 1 },
      { code: 'S.04', n: 1, completed: 40, certified: 0, inProgress: 0, missing: 1 },
    ],
  );
  assert.deepEqual(pendingCertificates(projects, certificates).map((p) => p.id), ['b', 'a']);
});

test('isCertificateIncomplete: obtained, but a category is missing', () => {
  const mixed = project({ categories: [{ code: 'E.22', amount: 100 }, { code: 'S.04', amount: 50 }] });
  assert.equal(isCertificateIncomplete(mixed, obtained([{ code: 'E.22', amount: 100 }])), true);
  assert.equal(isCertificateIncomplete(mixed, obtained([{ code: 'E.22', amount: 100 }, { code: 'S.04', amount: 50 }])), false);
  assert.equal(isCertificateIncomplete(mixed, undefined), false);
});

test('incompleteReasons', () => {
  assert.deepEqual(incompleteReasons(project({})), []);
  assert.equal(incompleteReasons(project({ category: '', worksAmount: 0 })).length, 2);
  assert.equal(incompleteReasons(project({ category: 'E.22, S.04' })).length, 1);
  assert.deepEqual(incompleteReasons(project({ worksAmount: 0, status: 'Concettuale' })), []);
});

const tender = { date: '2026-12-01', years: 10, peakCount: 2, onlyCertified: false };

test('tender period includes its limits', () => {
  assert.equal(tenderPeriodStart('2026-12-01', 10), '2016-12-01');
  const projects = ['2016-11-30', '2016-12-01', '2026-12-01', '2026-12-02'].map((endDate, i) =>
    project({ id: String(i), startDate: '2010-01-01', endDate }));
  const [result] = evaluateTender(projects, new Map(), { ...tender, requirements: [{ code: 'E.22', total: 200, peak: 0 }] });
  assert.equal(result.exact.total, 200);
  assert.equal(result.outcome, 'coperto');
});

test('evaluateTender: exact, higher complexity and not covered', () => {
  const projects = [project({ id: 'a', worksAmount: 300 }), project({ id: 'b', category: 'E.20', worksAmount: 100 })];
  const run = (code: string, total: number, peak = 0) =>
    evaluateTender(projects, new Map(), { ...tender, requirements: [{ code, total, peak }] })[0];
  assert.equal(run('E.20', 100).outcome, 'coperto');
  assert.equal(run('E.20', 350).outcome, 'coperto-complessita');
  assert.equal(run('E.20', 350).withHigher.total, 400);
  assert.equal(run('E.20', 500).outcome, 'scoperto');
  assert.equal(run('E.22', 350).outcome, 'scoperto');
  // The total is enough, the "servizi di punta" are not.
  assert.equal(run('E.20', 100, 150).outcome, 'coperto-complessita');
});

test('evaluateTender: only the best services count for "servizi di punta", one per project', () => {
  const projects = [
    project({ id: 'a', categories: [{ code: 'E.20', amount: 100 }, { code: 'E.22', amount: 100 }] }),
    project({ id: 'b', category: 'E.20', worksAmount: 50 }),
    project({ id: 'c', category: 'E.20', worksAmount: 40 }),
  ];
  const [result] = evaluateTender(projects, new Map(), { ...tender, requirements: [{ code: 'E.20', total: 0, peak: 250 }] });
  assert.equal(result.exact.peak, 150);
  assert.equal(result.withHigher.peak, 250);
});

test('evaluateTender: with no "servizi di punta" required, their amount is ignored', () => {
  const projects = [project({ id: 'a', worksAmount: 300 })];
  const [result] = evaluateTender(projects, new Map(), {
    ...tender, peakCount: 0, requirements: [{ code: 'E.22', total: 200, peak: 250 }],
  });
  assert.equal(result.outcome, 'coperto');
  assert.equal(result.requirement.peak, 0);
});

test('evaluateTender: certified amounts only, and certified projects suggested first', () => {
  const projects = [project({ id: 'a', worksAmount: 300 }), project({ id: 'b', worksAmount: 200 })];
  const certificates = new Map([['b', obtained([{ code: 'E.22', amount: 180 }])]]);
  const requirements = [{ code: 'E.22', total: 150, peak: 0 }];
  const [all] = evaluateTender(projects, certificates, { ...tender, requirements });
  assert.equal(all.exact.total, 500);
  assert.equal(all.exact.certified, 180);
  assert.deepEqual(all.services.filter((s) => s.suggested).map((s) => s.project.id), ['b']);
  const [certified] = evaluateTender(projects, certificates, { ...tender, onlyCertified: true, requirements });
  assert.equal(certified.exact.total, 180);
});

test('serviceKinds', () => {
  assert.deepEqual(serviceKinds('Progetto Esecutivo, D.L., C.S.E., C.R.E.'), ['Progettazione', 'Direzione lavori', 'Sicurezza', 'Collaudo']);
  assert.deepEqual(serviceKinds('Progetto Esecutivo e DL'), ['Progettazione', 'Direzione lavori']);
  assert.deepEqual(serviceKinds('Supporto al RUP'), ['Supporto al RUP']);
  assert.deepEqual(serviceKinds('Rilievo'), ['Altro']);
});

test('toCsv: Italian Excel format, quotes and formulas neutralised', () => {
  const csv = toCsv([project({ name: '=1+1;"x"', worksAmount: 1234.5 })], new Map());
  assert.ok(csv.startsWith('\uFEFFCategoria;'));
  assert.ok(csv.includes(`"'=1+1;""x"""`));
  assert.ok(csv.includes(';1234,50;'));
});
