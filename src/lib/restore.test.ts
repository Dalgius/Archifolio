import assert from 'node:assert/strict';
import { test } from 'node:test';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { buildBackup, type Documents } from './backup';
import { BackupFileError, planRestore, projectRestore, readBackup } from './restore';

const project = { name: 'Chiesa', startDate: '2020-01-01', category: 'E.22', status: 'Completato', isPublic: true, imageVersion: 5, works: ['a'] };
const certificate = { status: 'ottenuto', protocol: '12', amounts: [{ code: 'E.22', amount: 10 }] };
const image = `data:image/jpeg;base64,${Buffer.from(Uint8Array.from({ length: 70000 }, (_, i) => i % 256)).toString('base64')}`;
const zipOf = (projects: Documents, certificates: Documents = {}, images: Record<string, string> = {}) =>
  buildBackup({ projects, certificates, images }, new Date('2027-01-01T10:00:00Z')).zip;

test('a backup is read back exactly as it was', () => {
  const backup = readBackup(zipOf({ a: project }, { a: certificate }, { a: image }));
  assert.deepEqual(backup.projects, { a: project });
  assert.deepEqual(backup.certificates, { a: certificate });
  assert.equal(backup.getImage('a'), image);
  assert.equal(backup.getImage('b'), null);
  assert.equal(backup.createdAt.toISOString(), '2027-01-01T10:00:00.000Z');
});

test('files that are not valid backups are refused', () => {
  const json = (data: unknown) => zipSync({ 'dati.json': strToU8(JSON.stringify(data)) });
  const valid = { format: 'portfolio-backup', version: 1, createdAt: '2027-01-01T10:00:00Z', projects: {}, certificates: {}, images: {} };
  assert.doesNotThrow(() => readBackup(json(valid)));
  const wrong = [
    strToU8('hello'), zipSync({ 'x.txt': strToU8('x') }), json(null), json({ ...valid, format: 'x' }), json({ ...valid, version: 2 }),
    json({ ...valid, projects: [] }), json({ ...valid, projects: { 'a/b': project } }), json({ ...valid, projects: { a: { name: 'x' } } }),
    json({ ...valid, createdAt: 'x' }),
  ];
  wrong.forEach((zip) => assert.throws(() => readBackup(zip), BackupFileError));
});

test('a backup that lost its images is refused', () => {
  const { 'dati.json': data } = unzipSync(zipOf({ a: project }, {}, { a: image }));
  assert.throws(() => readBackup(zipSync({ 'dati.json': data })), BackupFileError);
});

test('the plan tells missing, changed, equal and newer projects apart', () => {
  const backup = { projects: { a: project, b: project, c: project, d: project }, certificates: { c: certificate } };
  const reordered = Object.fromEntries(Object.entries(project).reverse());
  const plan = planRestore(backup, {
    projects: { b: { ...project, name: 'Nuovo nome' }, c: project, d: reordered, e: project },
    certificates: { c: { ...certificate, protocol: '13' }, d: certificate },
  });
  assert.deepEqual(plan.missing.map(({ id }) => id), ['a']);
  assert.deepEqual(plan.changed, [{ id: 'b', name: 'Chiesa' }, { id: 'c', name: 'Chiesa' }]);
  // d: a certificate added after the backup is not a difference to undo.
  assert.equal(plan.unchanged, 1);
  assert.equal(plan.onlyOnline, 1);
});

test('the image is written only when it differs from the one online', () => {
  const backup = readBackup(zipOf({ a: project, none: { ...project, imageVersion: null } }, { a: certificate }, { a: image }));
  assert.deepEqual(projectRestore(backup, 'a', undefined), { project, certificate, image: { data: image, version: 5 } });
  assert.equal(projectRestore(backup, 'a', { imageVersion: 5 }).image, 'keep');
  assert.deepEqual(projectRestore(backup, 'a', { imageVersion: 9 }).image, { data: image, version: 5 });
  assert.equal(projectRestore(backup, 'none', { imageVersion: 9 }).image, 'delete');
  assert.equal(projectRestore(backup, 'none', undefined).image, 'keep');
  assert.equal(projectRestore(backup, 'none', undefined).certificate, null);
});

test('an image already missing in the backup never breaks the project', () => {
  const backup = readBackup(zipOf({ a: project }));
  assert.equal(projectRestore(backup, 'a', undefined).project.imageVersion, null);
  const kept = projectRestore(backup, 'a', { imageVersion: 9 });
  assert.equal(kept.project.imageVersion, 9);
  assert.equal(kept.image, 'keep');
});
