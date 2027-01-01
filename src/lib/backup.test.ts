import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strFromU8, unzipSync } from 'fflate';
import { buildBackup, isBackupDue, type BackupData } from './backup';

const project = {
  name: 'Chiesa di S. Martino: città', imageVersion: 1, location: 'Isernia', startDate: '2020-01-01', endDate: '2022-01-01',
  classification: 'Enti pubblici', category: 'E.22', categories: [{ code: 'E.22', amount: 1000.5 }], worksAmount: 1000.5,
  typology: 'Chiesa', intervention: 'Restauro', client: 'Diocesi', service: 'D.L.', amount: 2000, status: 'Completato',
  works: ['Tetto'], description: 'à è ì', isPublic: false, isFavorite: true,
};
const certificate = { status: 'ottenuto', requestDate: '', issueDate: '2024-05-01', protocol: '12', url: '', notes: '', amounts: [] };
const bytes = Uint8Array.from({ length: 256 }, (_, i) => i);
const image = `data:image/jpeg;base64,${Buffer.from(bytes).toString('base64')}`;
const date = new Date('2027-01-01T10:00:00Z');

const open = (zip: Uint8Array) => {
  const files = unzipSync(zip);
  return { files, data: JSON.parse(strFromU8(files['dati.json'])) as BackupData };
};

test('projects, certificates and images can be read back unchanged', () => {
  const { zip, missingImages } = buildBackup({ projects: { a: project }, certificates: { a: certificate }, images: { a: image } }, date);
  const { files, data } = open(zip);
  assert.deepEqual(data.projects, { a: project });
  assert.deepEqual(data.certificates, { a: certificate });
  assert.equal(data.createdAt, '2027-01-01T10:00:00.000Z');
  assert.equal(data.images.a, 'immagini/Chiesa-di-S-Martino-citta_a.jpg');
  assert.deepEqual(files[data.images.a], bytes);
  assert.deepEqual(missingImages, []);
  assert.match(strFromU8(files['lavori-per-categoria.csv']), /Chiesa di S\. Martino: città/);
  assert.ok(files['LEGGIMI.txt']);
});

test('unknown fields, old documents and orphan certificates are kept', () => {
  const old = { name: 'Vecchio', category: 'E.20', amount: 10, status: 'Completato', startDate: '2010-01-01', endDate: '', image: 'https://x/y.png' };
  const { data } = open(buildBackup({ projects: { b: old }, certificates: { deleted: certificate }, images: {} }, date).zip);
  assert.deepEqual(data.projects.b, old);
  assert.deepEqual(data.certificates.deleted, certificate);
});

test('images that are missing or unreadable are reported', () => {
  const projects = { a: project, b: project, c: { ...project, imageVersion: null } };
  const { zip, missingImages } = buildBackup({ projects, certificates: {}, images: { b: 'not an image' } }, date);
  assert.deepEqual(missingImages, ['a', 'b']);
  assert.deepEqual(open(zip).data.missingImages, ['a', 'b']);
});

test('projects with the same title keep separate images', () => {
  const { data } = open(buildBackup({ projects: { a: project, b: project }, certificates: {}, images: { a: image, b: image } }, date).zip);
  assert.notEqual(data.images.a, data.images.b);
});

test('a backup is due when missing or older than 30 days', () => {
  assert.equal(isBackupDue(null, date), true);
  assert.equal(isBackupDue(new Date('2026-12-10T10:00:00Z'), date), false);
  assert.equal(isBackupDue(new Date('2026-11-30T10:00:00Z'), date), true);
});
