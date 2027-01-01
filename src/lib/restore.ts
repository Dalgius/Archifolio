// Reads a backup file (see backup.ts) and compares it with the data online. Pure functions: the
// Firestore reads and writes are in restore-backup.ts.
import { strFromU8, unzipSync } from 'fflate';
import { IMAGE_EXTENSIONS, type BackupData, type Documents } from './backup';

// Its message is meant for the user.
export class BackupFileError extends Error {}

export interface BackupFile {
  createdAt: Date;
  projects: Documents;
  certificates: Documents;
  getImage: (projectId: string) => string | null; // Data URL
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isDocuments = (value: unknown): value is Documents =>
  isObject(value) && Object.entries(value).every(([id, data]) => /^[\w-]+$/.test(id) && isObject(data));

// The admin page can't show a project without these fields.
const isProject = (data: Record<string, unknown>) =>
  typeof data.name === 'string' && typeof data.startDate === 'string' && !Number.isNaN(Date.parse(data.startDate));

function toDataUrl(fileName: string, bytes: Uint8Array) {
  const extension = fileName.slice(fileName.lastIndexOf('.') + 1);
  const type = Object.keys(IMAGE_EXTENSIONS).find((key) => IMAGE_EXTENSIONS[key] === extension) ?? extension;
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:image/${type};base64,${btoa(binary)}`;
}

export function readBackup(zip: Uint8Array): BackupFile {
  let files: Record<string, Uint8Array>;
  let data: BackupData;
  try {
    files = unzipSync(zip);
    data = JSON.parse(strFromU8(files['dati.json']));
  } catch {
    throw new BackupFileError('Il file non è un backup del portfolio, oppure è danneggiato.');
  }
  if (data?.format !== 'portfolio-backup') throw new BackupFileError('Il file non è un backup del portfolio.');
  if (data.version !== 1) throw new BackupFileError('Il backup è stato creato con una versione più recente del portfolio.');
  const createdAt = new Date(data.createdAt);
  if (!isDocuments(data.projects) || !isDocuments(data.certificates) || !isObject(data.images)
    || Number.isNaN(createdAt.getTime()) || !Object.values(data.projects).every(isProject)) {
    throw new BackupFileError('Il contenuto del backup non è valido.');
  }
  // A ZIP repacked without some images would silently lose them.
  const lost = Object.values(data.images).filter((fileName) => !files[fileName]);
  if (lost.length > 0) throw new BackupFileError(`Nel backup mancano ${lost.length} immagini che dovrebbero esserci.`);

  return {
    createdAt,
    projects: data.projects,
    certificates: data.certificates,
    getImage: (id) => (data.images[id] ? toDataUrl(data.images[id], files[data.images[id]]) : null),
  };
}

// Firestore doesn't keep the order of the fields.
const stable = (value: unknown): string => JSON.stringify(value, (_key, v) =>
  isObject(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);

export interface RestoreEntry {
  id: string;
  name: string;
}

export interface RestorePlan {
  missing: RestoreEntry[]; // In the backup but no longer online
  changed: RestoreEntry[]; // Different online
  unchanged: number;
  onlyOnline: number; // Added after the backup: never touched
}

export function planRestore(backup: Pick<BackupFile, 'projects' | 'certificates'>, online: { projects: Documents; certificates: Documents }): RestorePlan {
  const plan: RestorePlan = { missing: [], changed: [], unchanged: 0, onlyOnline: 0 };
  for (const [id, project] of Object.entries(backup.projects)) {
    const entry = { id, name: String(project.name) };
    const certificate = backup.certificates[id];
    if (!online.projects[id]) plan.missing.push(entry);
    else if (stable(project) !== stable(online.projects[id])
      || (certificate && stable(certificate) !== stable(online.certificates[id]))) plan.changed.push(entry);
    else plan.unchanged += 1;
  }
  plan.onlyOnline = Object.keys(online.projects).filter((id) => !backup.projects[id]).length;
  return plan;
}

export interface ProjectRestore {
  project: Record<string, unknown>;
  certificate: Record<string, unknown> | null; // null: leave the one online, if any
  image: 'keep' | 'delete' | { data: string; version: number };
}

// What to write to bring one project back to the backup.
export function projectRestore(backup: BackupFile, id: string, online: Record<string, unknown> | undefined): ProjectRestore {
  const project = backup.projects[id];
  const certificate = backup.certificates[id] ?? null;
  const version = project.imageVersion;
  if (typeof version !== 'number' || !version) {
    return { project, certificate, image: online?.imageVersion ? 'delete' : 'keep' };
  }
  // The version changes with every upload: same version, same image.
  if (online?.imageVersion === version) return { project, certificate, image: 'keep' };
  const data = backup.getImage(id);
  if (data) return { project, certificate, image: { data, version } };
  // Already missing when the backup was made: keep the image online, or none.
  return { project: { ...project, imageVersion: online?.imageVersion ?? null }, certificate, image: 'keep' };
}
