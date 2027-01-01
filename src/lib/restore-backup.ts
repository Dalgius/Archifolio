import { doc, writeBatch } from 'firebase/firestore';
import { CERTIFICATES_COLLECTION } from '@/hooks/use-certificates';
import { downloadBackup, readCollection } from './download-backup';
import { db } from './firebase';
import { deleteImage, setImage } from './project-images';
import { refreshPublicSite } from './refresh-public-site';
import { planRestore, projectRestore, readBackup, type BackupFile, type RestoreEntry, type RestorePlan } from './restore';

const readOnline = async () => {
  const [projects, certificates] = await Promise.all([readCollection('projects'), readCollection(CERTIFICATES_COLLECTION)]);
  return { projects, certificates };
};

// Reads the file and compares it with the data online. Writes nothing.
export async function prepareRestore(file: File): Promise<{ backup: BackupFile; plan: RestorePlan }> {
  const backup = readBackup(new Uint8Array(await file.arrayBuffer()));
  return { backup, plan: planRestore(backup, await readOnline()) };
}

// Writes the chosen projects, one at a time: if it stops halfway every project is either restored or
// untouched, and it can be run again. Nothing is ever deleted except an image the backup doesn't have.
export async function runRestore(
  backup: BackupFile, entries: RestoreEntry[], overwrites: boolean, onProgress: (done: number) => void,
) {
  // What is about to be overwritten is saved first; if that fails nothing is written.
  if (overwrites) await downloadBackup();
  const online = await readOnline();
  let done = 0;
  try {
    for (const { id } of entries) {
      const { project, certificate, image } = projectRestore(backup, id, online.projects[id]);
      const batch = writeBatch(db);
      batch.set(doc(db, 'projects', id), project);
      if (certificate) batch.set(doc(db, CERTIFICATES_COLLECTION, id), certificate);
      if (image === 'delete') deleteImage(batch, id);
      else if (image !== 'keep') await setImage(batch, id, image.data, image.version);
      await batch.commit();
      onProgress(++done);
    }
  } finally {
    if (done > 0) refreshPublicSite();
  }
}
