// Server-side reads for the public site (server components, sitemap, image route).
// Uses Firestore Lite (plain HTTPS, no streaming connection) and reads anonymously,
// so the Firestore rules only return public projects and their images.
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import {
  collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, query, where,
  type DocumentData,
} from 'firebase/firestore/lite';
import type { Project } from '@/types';
import { app } from './firebase';
import { PROJECT_IMAGES_COLLECTION } from './project-images';

const db = getFirestore(app);
if (process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === 'true') {
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

const toProject = (id: string, data: DocumentData): Project => {
  // Documents not yet migrated may still carry a large base64 `image`: never pass it on.
  const { image: _legacyImage, ...rest } = data;
  return { id, ...rest, imageVersion: rest.imageVersion ?? null } as Project;
};

export const PUBLIC_PROJECTS_TAG = 'public-projects';

// Hosts keep the build cache between deploys: a unique key makes every build read fresh data.
const cacheKey = process.env.NEXT_PHASE === 'phase-production-build' ? `build-${process.pid}-${Date.now()}` : 'runtime';

// One Firestore query shared by all the public pages, until it expires or the admin changes something.
const readPublicProjects = unstable_cache(async (): Promise<Project[]> => {
  const snapshot = await getDocs(query(collection(db, 'projects'), where('isPublic', '==', true)));
  return snapshot.docs
    .map((d) => toProject(d.id, d.data()))
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
}, ['public-projects', cacheKey], { tags: [PUBLIC_PROJECTS_TAG], revalidate: 600 });

// Reading a cached value that expires after 60 seconds makes the page expire with it.
const expireSoon = unstable_cache(async () => null, ['expire-soon'], { revalidate: 60 });

export const getPublicProjects = cache(async (): Promise<Project[]> => {
  try {
    return await readPublicProjects();
  } catch (error) {
    // During `next build` without Firebase credentials, render an empty page (retried soon) instead
    // of failing; at runtime the error propagates so Next keeps serving the previously generated page.
    if (process.env.NEXT_PHASE !== 'phase-production-build') throw error;
    console.warn('Firestore not reachable during build, rendering without data:', (error as Error).message);
    await expireSoon();
    return [];
  }
});

export async function getPublicProject(id: string): Promise<Project | null> {
  return (await getPublicProjects()).find((project) => project.id === id) ?? null;
}

// Returns the image data URL of a public project, or null.
export async function getPublicProjectImage(id: string): Promise<string | null> {
  try {
    const snapshot = await getDoc(doc(db, PROJECT_IMAGES_COLLECTION, id));
    const data = snapshot.data()?.data;
    return typeof data === 'string' ? data : null;
  } catch (error) {
    if ((error as { code?: string }).code !== 'permission-denied') {
      console.error(`Error loading image for project ${id}:`, error);
    }
    return null;
  }
}
