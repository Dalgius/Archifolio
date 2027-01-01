import { collection, getDocFromServer, getDocsFromServer } from 'firebase/firestore';
import { CERTIFICATES_COLLECTION } from '@/hooks/use-certificates';
import { buildBackup, type Documents } from './backup';
import { db } from './firebase';
import { fileNamePart } from './file-name';
import { projectImageRef } from './project-images';
import { SITE_NAME } from './site';

const PARALLEL_IMAGES = 5;

// Always from the server: a backup must not contain stale or partial data.
export async function readCollection(name: string): Promise<Documents> {
  const snapshot = await getDocsFromServer(collection(db, name));
  return Object.fromEntries(snapshot.docs.map((d) => [d.id, d.data()]));
}

async function readImages(ids: string[]) {
  const images: Record<string, string> = {};
  for (let i = 0; i < ids.length; i += PARALLEL_IMAGES) {
    await Promise.all(ids.slice(i, i + PARALLEL_IMAGES).map(async (id) => {
      const data = (await getDocFromServer(projectImageRef(id))).data()?.data;
      if (typeof data === 'string') images[id] = data;
    }));
  }
  return images;
}

// Reads everything and downloads it as a ZIP. If any read fails it throws and downloads nothing.
export async function downloadBackup() {
  const [projects, certificates] = await Promise.all([readCollection('projects'), readCollection(CERTIFICATES_COLLECTION)]);
  const images = await readImages(Object.keys(projects).filter((id) => projects[id].imageVersion));
  const now = new Date();
  const { zip, missingImages } = buildBackup({ projects, certificates, images }, now);

  const url = URL.createObjectURL(new Blob([zip], { type: 'application/zip' }));
  const link = document.createElement('a');
  link.href = url;
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  link.download = `Backup-${fileNamePart(SITE_NAME)}-${day}.zip`;
  link.click();
  // Large files: some browsers still need the URL right after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);

  return {
    projects: Object.keys(projects).length,
    images: Object.keys(images).length,
    missingImages: missingImages.map((id) => String(projects[id].name ?? id)),
  };
}
