// Content of the backup file: a ZIP with all the data and images, readable without this app.
// Pure functions: the data is read from Firestore in download-backup.ts.
import { strToU8, zipSync, type Zippable } from 'fflate';
import type { Certificate, Project } from '@/types';
import { fileNamePart } from './file-name';
import { toCsv } from './tender';

// Documents exactly as stored, by id.
export type Documents = Record<string, Record<string, unknown>>;

export interface BackupSource {
  projects: Documents;
  certificates: Documents;
  images: Record<string, string>; // Data URLs by project id
}

// Written to dati.json: enough to rebuild the Firestore collections.
export interface BackupData {
  format: 'portfolio-backup';
  version: 1;
  createdAt: string;
  projects: Documents;
  certificates: Documents;
  images: Record<string, string>; // File names in the ZIP by project id
  missingImages: string[]; // Ids of the projects whose image was not found
}

const README = `BACKUP DEL PORTFOLIO

dati.json                  tutti i progetti e i certificati, completi: serve per "Ripristina da backup"
immagini/                  le immagini dei progetti
lavori-per-categoria.csv   riepilogo da aprire con Excel (un lavoro con più categorie ha più righe)

Contiene anche i progetti privati e i dati dei certificati: conservalo in un luogo riservato.
Per il ripristino usa il file ZIP così com'è, senza estrarlo o modificarlo.
I file dei certificati non sono inclusi: nel portfolio è salvato solo il loro link.
`;

// Where the file extension differs from the image type.
export const IMAGE_EXTENSIONS: Record<string, string> = { jpeg: 'jpg', 'svg+xml': 'svg' };

function decodeImage(dataUrl: string) {
  const match = /^data:image\/([\w.+-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  return {
    extension: IMAGE_EXTENSIONS[match[1]] ?? match[1],
    bytes: Uint8Array.from(atob(match[2]), (char) => char.charCodeAt(0)),
  };
}

export function buildBackup({ projects, certificates, images }: BackupSource, createdAt: Date) {
  const files: Zippable = {};
  const data: BackupData = {
    format: 'portfolio-backup', version: 1, createdAt: createdAt.toISOString(), projects, certificates, images: {}, missingImages: [],
  };

  for (const [id, project] of Object.entries(projects)) {
    const image = images[id] ? decodeImage(images[id]) : null;
    if (image) {
      const title = fileNamePart(String(project.name ?? '')).slice(0, 60);
      const fileName = `immagini/${title}_${id}.${image.extension}`;
      // Already compressed: stored as they are.
      files[fileName] = [image.bytes, { level: 0 }];
      data.images[id] = fileName;
    } else if (project.imageVersion) {
      data.missingImages.push(id);
    }
  }

  const list = Object.entries(projects).map(([id, project]) => ({ id, ...project }) as Project);
  files['dati.json'] = strToU8(JSON.stringify(data, null, 2));
  files['lavori-per-categoria.csv'] = strToU8(toCsv(list, new Map(Object.entries(certificates) as unknown as [string, Certificate][])));
  files['LEGGIMI.txt'] = strToU8(README.replace(/\n/g, '\r\n'));

  return { zip: zipSync(files), missingImages: data.missingImages };
}

export const BACKUP_REMINDER_DAYS = 30;

// True when there is no backup yet, or the last one is too old.
export const isBackupDue = (last: Date | null, now: Date) =>
  !last || now.getTime() - last.getTime() > BACKUP_REMINDER_DAYS * 24 * 60 * 60 * 1000;
