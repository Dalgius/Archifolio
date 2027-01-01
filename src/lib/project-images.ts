import { doc, getDoc, setDoc, type WriteBatch } from 'firebase/firestore';
import { db } from './firebase';

// Project images live in projectImages/{projectId} as { data: "data:image/...;base64,..." },
// so the project documents (and the public project list) stay small.
export const PROJECT_IMAGES_COLLECTION = 'projectImages';

export const projectImageRef = (projectId: string) => doc(db, PROJECT_IMAGES_COLLECTION, projectId);

// Small copy for the admin cards: { data, version }, where `version` is the project's imageVersion.
// Same collection as the originals, so the same rules apply (no project has this id: admin only).
export const projectThumbnailRef = (projectId: string) => doc(db, PROJECT_IMAGES_COLLECTION, `${projectId}_thumb`);

const THUMBNAIL_MAX_SIZE = 480;

export async function createThumbnail(dataUrl: string): Promise<string> {
  const bitmap = await createImageBitmap(await (await fetch(dataUrl)).blob());
  const scale = Math.min(1, THUMBNAIL_MAX_SIZE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context not available');
  // JPEG has no transparency: PNGs get a white background.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.75);
}

// Adds a new image and its thumbnail to a batch.
export async function setImage(batch: WriteBatch, projectId: string, data: string, version: number) {
  batch.set(projectImageRef(projectId), { data });
  try {
    batch.set(projectThumbnailRef(projectId), { data: await createThumbnail(data), version });
  } catch (error) {
    // The admin cards create the missing thumbnail when they need it.
    console.error('Error creating thumbnail:', error);
  }
}

export function deleteImage(batch: WriteBatch, projectId: string) {
  batch.delete(projectImageRef(projectId));
  batch.delete(projectThumbnailRef(projectId));
}

export async function fetchProjectImageData(projectId: string): Promise<string | null> {
  const snapshot = await getDoc(projectImageRef(projectId));
  const data = snapshot.data()?.data;
  return typeof data === 'string' ? data : null;
}

async function loadThumbnail(projectId: string, imageVersion: number): Promise<string | null> {
  const saved = (await getDoc(projectThumbnailRef(projectId))).data();
  if (saved?.version === imageVersion && typeof saved.data === 'string') return saved.data;

  // Images uploaded before thumbnails existed: create it now and keep it for the next visits.
  const original = await fetchProjectImageData(projectId);
  if (!original) return null;
  try {
    const data = await createThumbnail(original);
    setDoc(projectThumbnailRef(projectId), { data, version: imageVersion })
      .catch((error) => console.error(`Error saving thumbnail for project ${projectId}:`, error));
    return data;
  } catch (error) {
    console.error(`Error creating thumbnail for project ${projectId}:`, error);
    return original;
  }
}

// Cards are unmounted when filtering or switching tab: don't read their thumbnail again.
const thumbnails = new Map<string, Promise<string | null>>();

export function fetchProjectThumbnail(projectId: string, imageVersion: number): Promise<string | null> {
  const key = `${projectId}/${imageVersion}`;
  let thumbnail = thumbnails.get(key);
  if (!thumbnail) {
    thumbnail = loadThumbnail(projectId, imageVersion);
    thumbnails.set(key, thumbnail);
    // A failed read must not be remembered.
    thumbnail.catch(() => thumbnails.delete(key));
  }
  return thumbnail;
}
